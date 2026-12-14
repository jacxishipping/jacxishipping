using JacxiShipping.WindowsApp.Models;

namespace JacxiShipping.WindowsApp.Services;

/// <summary>
/// Runs the desktop side of the JACXI sync loop: queued web-equivalent writes are
/// flushed FIFO, then the authoritative cloud snapshot is pulled and applied.
/// </summary>
public sealed class CloudSyncCoordinator : IDisposable
{
    private static readonly TimeSpan FlushInterval = TimeSpan.FromSeconds(30);
    private static readonly TimeSpan PullInterval = TimeSpan.FromMinutes(5);

    private readonly IAdminStoreService _store;
    private readonly IJacxiCloudClient _cloud;
    private readonly SemaphoreSlim _gate = new(1, 1);
    private readonly object _statusLock = new();
    private readonly CloudSyncStatus _status = new();
    private CancellationTokenSource? _cts;
    private Task? _loop;
    private bool _disposed;

    public event Action<CloudSyncStatus>? StatusChanged;

    /// <summary>Raised when the cloud rejects the bearer token (HTTP 401/403).</summary>
    public event Action<string>? SessionExpired;

    public CloudSyncCoordinator(IAdminStoreService store, IJacxiCloudClient cloud)
    {
        _store = store;
        _cloud = cloud;
        _store.CloudMutationRequested += OnCloudMutationRequested;
        UpdateStatus(s => s.PendingOperations = _store.PendingCloudOperationCount);
    }

    public CloudSyncStatus Status
    {
        get { lock (_statusLock) return Snapshot(); }
    }

    public bool IsRunning => _loop is { IsCompleted: false };

    public void Start()
    {
        if (_disposed || IsRunning) return;
        _cts = new CancellationTokenSource();
        var token = _cts.Token;
        _loop = Task.Run(() => RunLoopAsync(token), token);
        UpdateStatus(s =>
        {
            s.IsConnected = IsConnected;
            s.Message = IsConnected ? "Sync service running" : "Local mode";
        });
    }

    public void Stop()
    {
        _cts?.Cancel();
        _cts?.Dispose();
        _cts = null;
        _loop = null;
        UpdateStatus(s => s.Message = "Sync service stopped");
    }

    private async Task RunLoopAsync(CancellationToken ct)
    {
        var ticks = 0;
        using var timer = new PeriodicTimer(FlushInterval);
        try
        {
            while (await timer.WaitForNextTickAsync(ct))
            {
                if (!IsConnected) continue;
                ticks++;
                var pullEvery = Math.Max(1, (int)(PullInterval / FlushInterval));
                await SyncOnceAsync(pull: ticks % pullEvery == 0, ct);
            }
        }
        catch (OperationCanceledException)
        {
            // Normal shutdown.
        }
    }

    public Task<CloudSyncStatus> SyncNowAsync(CancellationToken ct = default) => SyncOnceAsync(pull: true, ct);

    public Task<CloudSyncStatus> FlushNowAsync(CancellationToken ct = default) => SyncOnceAsync(pull: false, ct);

    private async Task<CloudSyncStatus> SyncOnceAsync(bool pull, CancellationToken ct)
    {
        await _gate.WaitAsync(ct);
        try
        {
            if (!IsConnected)
            {
                UpdateStatus(s =>
                {
                    s.IsConnected = false;
                    s.IsSyncing = false;
                    s.Message = "Local mode";
                });
                return Status;
            }

            UpdateStatus(s =>
            {
                s.IsConnected = true;
                s.IsSyncing = true;
                s.LastError = null;
                s.Message = pull ? "Flushing queued changes and pulling cloud data..." : "Flushing queued changes...";
            });

            await FlushPendingCoreAsync(ct);

            if (pull && IsConnected && !ct.IsCancellationRequested)
            {
                var payload = await _cloud.PullLiveOperationsFullAsync(_store.Session.ServerUrl, _store.Session.BearerToken!);
                if (payload.Unauthorized)
                {
                    _store.ClearCloudSession();
                    UpdateStatus(s =>
                    {
                        s.IsConnected = false;
                        s.LastError = "Cloud session expired. Sign in again.";
                        s.Message = "Session expired";
                        s.PendingOperations = _store.PendingCloudOperationCount;
                    });
                    SessionExpired?.Invoke("Your cloud session expired. Sign in again to resume sync - queued changes are safe on this device.");
                }
                else if (HasAuthoritativeData(payload))
                {
                    var applied = _store.ApplyCloudPayload(payload);
                    UpdateStatus(s =>
                    {
                        s.Message = $"Applied {applied} cloud records";
                        s.LastSyncAt = _store.Session.LastSyncAt;
                        s.LastError = payload.Success ? null : payload.Message;
                    });
                }
                else if (!payload.Success)
                {
                    UpdateStatus(s =>
                    {
                        s.Message = payload.Message;
                        s.LastError = payload.Message;
                    });
                }
                else
                {
                    UpdateStatus(s =>
                    {
                        s.Message = payload.Message;
                        s.LastSyncAt = _store.Session.LastSyncAt;
                    });
                }
            }

            UpdateStatus(s =>
            {
                s.IsSyncing = false;
                s.PendingOperations = _store.PendingCloudOperationCount;
                if (s.LastError == null) s.Message = pull ? "Cloud sync complete" : "Pending changes flushed";
                if (s.PendingOperations > 0 && s.LastError == null)
                    s.Message = $"{s.PendingOperations} change(s) waiting to sync";
            });
            return Status;
        }
        finally
        {
            UpdateStatus(s => s.IsSyncing = false);
            _gate.Release();
        }
    }

    private async Task FlushPendingCoreAsync(CancellationToken ct)
    {
        foreach (var op in _store.GetPendingCloudOperations())
        {
            if (ct.IsCancellationRequested || !IsConnected) return;

            CloudOperationResult result;
            try
            {
                result = await _cloud.SendCloudOperationAsync(_store.Session.ServerUrl, _store.Session.BearerToken!, op);
            }
            catch (Exception ex)
            {
                result = new CloudOperationResult { Success = false, Retryable = true, Message = ex.Message };
            }

            if (result.Success)
            {
                _store.CompleteCloudOperation(op.Id);
                continue;
            }

            if (result.Unauthorized)
            {
                _store.FailCloudOperation(op.Id, drop: false, result.Message);
                _store.ClearCloudSession();
                UpdateStatus(s =>
                {
                    s.IsConnected = false;
                    s.LastError = "Cloud session expired. Sign in again.";
                    s.Message = "Session expired";
                    s.PendingOperations = _store.PendingCloudOperationCount;
                });
                SessionExpired?.Invoke("Your cloud session expired. Sign in again to resume sync - queued changes are safe on this device.");
                return;
            }

            if (result.Retryable)
            {
                _store.FailCloudOperation(op.Id, drop: false, result.Message);
                UpdateStatus(s =>
                {
                    s.LastError = result.Message;
                    s.Message = "Cloud unavailable; queued changes will retry.";
                    s.PendingOperations = _store.PendingCloudOperationCount;
                });
                return;
            }

            _store.FailCloudOperation(op.Id, drop: true, result.Message, result.StatusCode);
            UpdateStatus(s =>
            {
                s.LastError = result.Message;
                s.Message = "Change rejected; review it in Settings";
                s.PendingOperations = _store.PendingCloudOperationCount;
            });
        }
    }

    private bool IsConnected =>
        _store.Session.IsCloudConnected && !string.IsNullOrWhiteSpace(_store.Session.BearerToken);

    private static bool HasAuthoritativeData(CloudSyncPayload payload) =>
        payload.Shipments.Count > 0 || payload.Containers.Count > 0 || payload.Invoices.Count > 0 ||
        payload.Users.Count > 0 || payload.Dispatches.Count > 0 || payload.Transits.Count > 0 || payload.GatePasses.Count > 0 ||
        payload.ShipmentsComplete || payload.ContainersComplete || payload.InvoicesComplete || payload.UsersComplete ||
        payload.DispatchesComplete || payload.TransitsComplete || payload.GatePassesComplete;

    private void OnCloudMutationRequested(CloudOperation operation)
        => UpdateStatus(s => s.PendingOperations = _store.PendingCloudOperationCount);

    private void UpdateStatus(Action<CloudSyncStatus> mutate)
    {
        CloudSyncStatus snapshot;
        lock (_statusLock)
        {
            mutate(_status);
            snapshot = Snapshot();
        }
        StatusChanged?.Invoke(snapshot);
    }

    private CloudSyncStatus Snapshot() => new()
    {
        IsConnected = _status.IsConnected,
        IsSyncing = _status.IsSyncing,
        PendingOperations = _status.PendingOperations,
        LastSyncAt = _status.LastSyncAt,
        LastError = _status.LastError,
        Message = _status.Message,
        RejectedOperations = _store.RejectedCloudOperationCount
    };

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;
        _store.CloudMutationRequested -= OnCloudMutationRequested;
        Stop();
        _gate.Dispose();
    }
}
