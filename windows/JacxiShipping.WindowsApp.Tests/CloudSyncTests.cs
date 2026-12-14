using JacxiShipping.WindowsApp.Models;
using JacxiShipping.WindowsApp.Services;
using JacxiShipping.WindowsApp.ViewModels;
using Xunit;

namespace JacxiShipping.WindowsApp.Tests;

public class CloudSyncTests
{
    private static AdminStoreService CreateConnectedStore(out string path, string token = "test-token")
    {
        path = Path.Combine(Path.GetTempPath(), $"jacxi-sync-{Guid.NewGuid():N}.json");
        var store = new AdminStoreService(path);
        store.Session.BearerToken = token;
        store.Session.IsCloudConnected = true;
        store.SaveState();
        return store;
    }

    private static void Cleanup(string path)
    {
        try
        {
            if (File.Exists(path)) File.Delete(path);
        }
        catch (IOException)
        {
            // Best-effort temp cleanup only.
        }
    }

    private static CloudSyncPayload EmptyCompletePayload() => new()
    {
        Success = true,
        Message = "Cloud snapshot",
        ShipmentsComplete = true,
        ContainersComplete = true,
        InvoicesComplete = true,
        UsersComplete = true,
        DispatchesComplete = true,
        TransitsComplete = true,
        GatePassesComplete = true
    };

    [Fact]
    public void Outbox_PersistsAcrossStoreReload()
    {
        var store = CreateConnectedStore(out var path);
        try
        {
            var shipment = store.GetShipments().First();
            store.UpdateShipmentSimpleStatus(shipment.Id, ShipmentSimpleStatus.ON_HAND);
            Assert.Equal(1, store.PendingCloudOperationCount);

            // The state file is exclusively owned for a store's lifetime.
            store.Dispose();
            using var reloaded = new AdminStoreService(path);
            var pending = Assert.Single(reloaded.GetPendingCloudOperations());
            Assert.Equal("PATCH", pending.Method);
            Assert.Equal(shipment.Id, pending.EntityKey);
            Assert.Equal("test-token", reloaded.Session.BearerToken);
        }
        finally
        {
            Cleanup(path);
        }
    }

    [Fact]
    public async Task SyncNow_FlushesQueuedMutationAndClearsOutbox()
    {
        var store = CreateConnectedStore(out var path);
        try
        {
            var fake = new FakeJacxiCloudClient();
            using var coordinator = new CloudSyncCoordinator(store, fake);
            store.UpdateShipmentSimpleStatus(store.GetShipments().First().Id, ShipmentSimpleStatus.ON_HAND);

            var status = await coordinator.SyncNowAsync();

            Assert.Equal(0, store.PendingCloudOperationCount);
            Assert.Single(fake.SentOperations);
            Assert.False(status.IsSyncing);
        }
        finally
        {
            Cleanup(path);
        }
    }

    [Fact]
    public async Task RetryableFailure_KeepsOperationAndIncrementsAttempts()
    {
        var store = CreateConnectedStore(out var path);
        try
        {
            var fake = new FakeJacxiCloudClient
            {
                OperationResult = _ => new CloudOperationResult
                {
                    Success = false,
                    Retryable = true,
                    StatusCode = 503,
                    Message = "Service unavailable"
                }
            };
            using var coordinator = new CloudSyncCoordinator(store, fake);
            store.UpdateShipmentSimpleStatus(store.GetShipments().First().Id, ShipmentSimpleStatus.ON_HAND);

            await coordinator.FlushNowAsync();

            var pending = Assert.Single(store.GetPendingCloudOperations());
            Assert.Equal(1, pending.Attempts);
            Assert.Equal("Service unavailable", pending.LastError);
        }
        finally
        {
            Cleanup(path);
        }
    }

    [Fact]
    public async Task PermanentFailure_MovesOperationToReviewQueue()
    {
        var store = CreateConnectedStore(out var path);
        try
        {
            var fake = new FakeJacxiCloudClient
            {
                OperationResult = _ => new CloudOperationResult
                {
                    Success = false,
                    Retryable = false,
                    StatusCode = 422,
                    Message = "Validation failed"
                }
            };
            using var coordinator = new CloudSyncCoordinator(store, fake);
            store.UpdateShipmentSimpleStatus(store.GetShipments().First().Id, ShipmentSimpleStatus.ON_HAND);

            var status = await coordinator.FlushNowAsync();

            Assert.Equal(0, store.PendingCloudOperationCount);
            Assert.Equal(1, store.RejectedCloudOperationCount);
            Assert.Equal(1, status.RejectedOperations);
            var rejected = Assert.Single(store.GetRejectedCloudOperations());
            Assert.Equal(422, rejected.LastStatusCode);
            Assert.Equal("Validation failed", rejected.LastError);
            Assert.False(string.IsNullOrWhiteSpace(rejected.RejectedAt));
        }
        finally
        {
            Cleanup(path);
        }
    }

    [Fact]
    public async Task RejectedOperation_CanBeRetriedThenDismissed()
    {
        var store = CreateConnectedStore(out var path);
        try
        {
            var fake = new FakeJacxiCloudClient
            {
                OperationResult = _ => new CloudOperationResult
                {
                    Success = false,
                    Retryable = false,
                    StatusCode = 422,
                    Message = "Validation failed"
                }
            };
            using (var coordinator = new CloudSyncCoordinator(store, fake))
            {
                store.UpdateShipmentSimpleStatus(store.GetShipments().First().Id, ShipmentSimpleStatus.ON_HAND);
                await coordinator.FlushNowAsync();
            }

            var rejected = Assert.Single(store.GetRejectedCloudOperations());
            store.RetryRejectedCloudOperation(rejected.Id);

            Assert.Equal(0, store.RejectedCloudOperationCount);
            var pending = Assert.Single(store.GetPendingCloudOperations());
            Assert.Equal(rejected.Id, pending.Id);
            Assert.Equal(0, pending.Attempts);
            Assert.Null(pending.RejectedAt);

            store.FailCloudOperation(pending.Id, drop: true, "Rejected again", 400);
            var rejectedAgain = Assert.Single(store.GetRejectedCloudOperations());
            store.DismissRejectedCloudOperation(rejectedAgain.Id);

            Assert.Equal(0, store.RejectedCloudOperationCount);
            Assert.Equal(0, store.PendingCloudOperationCount);
        }
        finally
        {
            Cleanup(path);
        }
    }

    [Fact]
    public async Task RejectedOperation_ExportsJsonSnapshot()
    {
        var store = CreateConnectedStore(out var path);
        try
        {
            var fake = new FakeJacxiCloudClient
            {
                OperationResult = _ => new CloudOperationResult
                {
                    Success = false,
                    Retryable = false,
                    StatusCode = 422,
                    Message = "Validation failed"
                }
            };
            using (var coordinator = new CloudSyncCoordinator(store, fake))
            {
                store.UpdateShipmentSimpleStatus(store.GetShipments().First().Id, ShipmentSimpleStatus.ON_HAND);
                await coordinator.FlushNowAsync();
            }

            var json = store.ExportRejectedCloudOperationsJson();

            Assert.Contains("Validation failed", json);
            Assert.Contains("422", json);
            Assert.Contains("/api/shipments/", json);
        }
        finally
        {
            Cleanup(path);
        }
    }

    [Fact]
    public void CoalescedPatch_FlagsOverwrittenFields()
    {
        var store = CreateConnectedStore(out var path);
        try
        {
            var shipmentId = store.GetShipments().First().Id;
            store.UpdateShipmentSimpleStatus(shipmentId, ShipmentSimpleStatus.ON_HAND);
            store.UpdateShipmentSimpleStatus(shipmentId, ShipmentSimpleStatus.DELIVERED);

            var op = Assert.Single(store.GetPendingCloudOperations());
            Assert.True(op.ConflictDetected);
            Assert.Equal(1, op.CoalescedEdits);
            Assert.Contains("status", op.ConflictDetail);
            Assert.NotNull(op.FirstBodyJson);
            Assert.Contains("ON_HAND", op.FirstBodyJson);
            Assert.Contains("DELIVERED", op.BodyJson);
        }
        finally
        {
            Cleanup(path);
        }
    }

    [Fact]
    public void CoalescedPatch_KeepsFirstBodyAndCountsEveryEdit()
    {
        var store = CreateConnectedStore(out var path);
        try
        {
            var shipmentId = store.GetShipments().First().Id;
            store.UpdateShipmentSimpleStatus(shipmentId, ShipmentSimpleStatus.ON_HAND);
            store.UpdateShipmentSimpleStatus(shipmentId, ShipmentSimpleStatus.DELIVERED);
            store.UpdateShipmentSimpleStatus(shipmentId, ShipmentSimpleStatus.IN_TRANSIT);

            var op = Assert.Single(store.GetPendingCloudOperations());
            Assert.True(op.ConflictDetected);
            Assert.Equal(2, op.CoalescedEdits);
            Assert.Contains("ON_HAND", op.FirstBodyJson);
            Assert.Contains("IN_TRANSIT", op.BodyJson);
            Assert.Contains("status", op.ConflictDetail);
        }
        finally
        {
            Cleanup(path);
        }
    }

    [Fact]
    public void CoalescedPatch_ConflictMetadata_PersistsAcrossReload()
    {
        var store = CreateConnectedStore(out var path);
        try
        {
            var shipmentId = store.GetShipments().First().Id;
            store.UpdateShipmentSimpleStatus(shipmentId, ShipmentSimpleStatus.ON_HAND);
            store.UpdateShipmentSimpleStatus(shipmentId, ShipmentSimpleStatus.DELIVERED);

            store.Dispose();
            using var reloaded = new AdminStoreService(path);
            var op = Assert.Single(reloaded.GetPendingCloudOperations());
            Assert.True(op.ConflictDetected);
            Assert.Equal(1, op.CoalescedEdits);
            Assert.Contains("ON_HAND", op.FirstBodyJson);
            Assert.Contains("DELIVERED", op.BodyJson);
        }
        finally
        {
            Cleanup(path);
        }
    }

    [Fact]
    public async Task ServerConflict_RetainsCoalescedMetadataInReviewQueue()
    {
        var store = CreateConnectedStore(out var path);
        try
        {
            var fake = new FakeJacxiCloudClient
            {
                OperationResult = _ => new CloudOperationResult
                {
                    Success = false,
                    Retryable = false,
                    StatusCode = 409,
                    Message = "HTTP 409: Conflict: record was modified on the server"
                }
            };
            using var coordinator = new CloudSyncCoordinator(store, fake);
            var shipmentId = store.GetShipments().First().Id;
            store.UpdateShipmentSimpleStatus(shipmentId, ShipmentSimpleStatus.ON_HAND);
            store.UpdateShipmentSimpleStatus(shipmentId, ShipmentSimpleStatus.DELIVERED);

            var status = await coordinator.FlushNowAsync();

            Assert.Equal(0, store.PendingCloudOperationCount);
            Assert.Equal(1, store.RejectedCloudOperationCount);
            Assert.Equal(1, status.RejectedOperations);
            var rejected = Assert.Single(store.GetRejectedCloudOperations());
            Assert.Equal(409, rejected.LastStatusCode);
            Assert.Contains("Conflict", rejected.LastError);
            Assert.True(rejected.ConflictDetected);
            Assert.Equal(1, rejected.CoalescedEdits);
            Assert.Contains("ON_HAND", rejected.FirstBodyJson);
        }
        finally
        {
            Cleanup(path);
        }
    }

    [Fact]
    public async Task RetriedConflictOperation_IsResentWithMetadataIntact()
    {
        var store = CreateConnectedStore(out var path);
        try
        {
            var attempts = 0;
            var fake = new FakeJacxiCloudClient
            {
                OperationResult = _ => attempts++ == 0
                    ? new CloudOperationResult { Success = false, Retryable = false, StatusCode = 409, Message = "HTTP 409: Conflict" }
                    : new CloudOperationResult { Success = true, StatusCode = 200, Message = "OK" }
            };
            using var coordinator = new CloudSyncCoordinator(store, fake);
            var shipmentId = store.GetShipments().First().Id;
            store.UpdateShipmentSimpleStatus(shipmentId, ShipmentSimpleStatus.ON_HAND);
            store.UpdateShipmentSimpleStatus(shipmentId, ShipmentSimpleStatus.DELIVERED);

            await coordinator.FlushNowAsync();
            var rejected = Assert.Single(store.GetRejectedCloudOperations());
            store.RetryRejectedCloudOperation(rejected.Id);
            await coordinator.FlushNowAsync();

            Assert.Equal(0, store.RejectedCloudOperationCount);
            Assert.Equal(0, store.PendingCloudOperationCount);
            Assert.Equal(2, fake.SentOperations.Count);
            var resent = fake.SentOperations[1];
            Assert.True(resent.ConflictDetected);
            Assert.Equal(1, resent.CoalescedEdits);
            Assert.Contains("ON_HAND", resent.FirstBodyJson);
        }
        finally
        {
            Cleanup(path);
        }
    }

    [Fact]
    public async Task PullAfterRetryableFlushFailure_KeepsPendingEditWhileCloudStatusWins()
    {
        var store = CreateConnectedStore(out var path);
        try
        {
            var fake = new FakeJacxiCloudClient
            {
                OperationResult = _ => new CloudOperationResult
                {
                    Success = false,
                    Retryable = true,
                    StatusCode = 503,
                    Message = "Service unavailable"
                },
                PullResult = new CloudSyncPayload
                {
                    Success = true,
                    Message = "Cloud snapshot",
                    Shipments = { new Shipment { Id = "shp-001", SimpleStatus = ShipmentSimpleStatus.DELIVERED } },
                    ShipmentsComplete = true
                }
            };
            using var coordinator = new CloudSyncCoordinator(store, fake);
            store.UpdateShipmentSimpleStatus("shp-001", ShipmentSimpleStatus.IN_TRANSIT);

            await coordinator.SyncNowAsync();

            // The local PATCH stays queued for retry ...
            var pending = Assert.Single(store.GetPendingCloudOperations());
            Assert.Equal("shp-001", pending.EntityKey);
            var local = Assert.Single(store.GetShipments());
            // ... but the pull merge is last-write-wins, so the cloud status shows until the PATCH is replayed.
            Assert.Equal(ShipmentSimpleStatus.DELIVERED, local.SimpleStatus);
        }
        finally
        {
            Cleanup(path);
        }
    }
    [Fact]
    public async Task SettingsViewModel_RefreshesRejectedChangeQueue()
    {
        var store = CreateConnectedStore(out var path);
        try
        {
            var fake = new FakeJacxiCloudClient
            {
                OperationResult = _ => new CloudOperationResult
                {
                    Success = false,
                    Retryable = false,
                    StatusCode = 422,
                    Message = "Validation failed"
                }
            };
            using (var coordinator = new CloudSyncCoordinator(store, fake))
            {
                store.UpdateShipmentSimpleStatus(store.GetShipments().First().Id, ShipmentSimpleStatus.ON_HAND);
                await coordinator.FlushNowAsync();
            }

            var viewModel = new SettingsViewModel(store, fake, new HeadlessPlatformInteractionService());

            Assert.True(viewModel.HasRejectedChanges);
            Assert.Equal(1, viewModel.RejectedChangeCount);
            var item = Assert.Single(viewModel.RejectedChanges);
            Assert.Equal("HTTP 422", item.StatusLabel);
            Assert.Contains("PATCH", item.MetaLabel);

            item.RetryCommand!.Execute(null);

            Assert.False(viewModel.HasRejectedChanges);
            Assert.Equal(1, store.PendingCloudOperationCount);
        }
        finally
        {
            Cleanup(path);
        }
    }

    [Fact]
    public async Task MainViewModel_RefreshesOpenViewAndBadgeAfterSyncCompletes()
    {
        var store = CreateConnectedStore(out var path);
        try
        {
            var fake = new FakeJacxiCloudClient();
            using var coordinator = new CloudSyncCoordinator(store, fake);
            var main = new MainViewModel(store, new HeadlessPlatformInteractionService(), fake, coordinator);
            main.Navigate("Shipments");
            Assert.DoesNotContain(main.ShipmentsVM.FilteredShipments, s => s.Id == "shp-cloud-1");

            var payload = EmptyCompletePayload();
            payload.Shipments.Add(new Shipment { Id = "shp-cloud-1", TrackingNumber = "JX-CLOUD-1" });
            fake.PullResult = payload;

            var status = await coordinator.SyncNowAsync();

            Assert.False(status.IsSyncing);
            Assert.Contains(main.ShipmentsVM.FilteredShipments, s => s.Id == "shp-cloud-1");
            Assert.Contains("Synced", main.SyncBadgeText);
            Assert.False(main.HasSyncWarning);
        }
        finally
        {
            Cleanup(path);
        }
    }

    [Fact]
    public async Task CloudNotification_WhenWindowInactive_ShowsToast()
    {
        var store = CreateConnectedStore(out var path);
        var previousContext = SynchronizationContext.Current;
        SynchronizationContext.SetSynchronizationContext(null);
        try
        {
            var fake = new FakeJacxiCloudClient();
            using var coordinator = new CloudSyncCoordinator(store, fake);
            var toast = new RecordingToastNotificationService();
            var main = new MainViewModel(store, new HeadlessPlatformInteractionService(), fake, coordinator,
                toastNotificationService: toast,
                windowActivationState: new FixedWindowActivationState(isActive: false));
            main.IsAdminAuthenticated = true;

            var unreadBefore = main.UnreadNotificationCount;
            await WaitUntilAsync(() => fake.NotificationCallback is not null);
            fake.NotificationCallback!(new AdminNotificationItem
            {
                Title = "New shipment",
                Description = "JX-1 created",
                Type = "INFO"
            });

            var call = Assert.Single(toast.Calls);
            Assert.Equal("New shipment", call.Title);
            Assert.Equal("JX-1 created", call.Message);
            Assert.Equal("INFO", call.Type);
            Assert.Equal(unreadBefore + 1, main.UnreadNotificationCount);
        }
        finally
        {
            SynchronizationContext.SetSynchronizationContext(previousContext);
            Cleanup(path);
        }
    }

    [Fact]
    public async Task CloudNotification_WhenWindowActive_DoesNotShowToast()
    {
        var store = CreateConnectedStore(out var path);
        var previousContext = SynchronizationContext.Current;
        SynchronizationContext.SetSynchronizationContext(null);
        try
        {
            var fake = new FakeJacxiCloudClient();
            using var coordinator = new CloudSyncCoordinator(store, fake);
            var toast = new RecordingToastNotificationService();
            var main = new MainViewModel(store, new HeadlessPlatformInteractionService(), fake, coordinator,
                toastNotificationService: toast,
                windowActivationState: new FixedWindowActivationState(isActive: true));
            main.IsAdminAuthenticated = true;

            var unreadBefore = main.UnreadNotificationCount;
            await WaitUntilAsync(() => fake.NotificationCallback is not null);
            fake.NotificationCallback!(new AdminNotificationItem { Title = "Invoice paid", Description = "INV-9 settled" });

            Assert.Empty(toast.Calls);
            Assert.Equal(unreadBefore + 1, main.UnreadNotificationCount);
        }
        finally
        {
            SynchronizationContext.SetSynchronizationContext(previousContext);
            Cleanup(path);
        }
    }

    [Fact]
    public async Task CloudNotification_WhenSessionLocked_DoesNotShowToast()
    {
        var store = CreateConnectedStore(out var path);
        var previousContext = SynchronizationContext.Current;
        SynchronizationContext.SetSynchronizationContext(null);
        try
        {
            var fake = new FakeJacxiCloudClient();
            using var coordinator = new CloudSyncCoordinator(store, fake);
            var toast = new RecordingToastNotificationService();
            var main = new MainViewModel(store, new HeadlessPlatformInteractionService(), fake, coordinator,
                toastNotificationService: toast,
                windowActivationState: new FixedWindowActivationState(isActive: false));
            main.IsAdminAuthenticated = true;
            main.LockSession();

            var unreadBefore = main.UnreadNotificationCount;
            await WaitUntilAsync(() => fake.NotificationCallback is not null);
            fake.NotificationCallback!(new AdminNotificationItem { Title = "Container arrived", Description = "JXCT-1 discharged" });

            Assert.Empty(toast.Calls);
            Assert.Equal(unreadBefore + 1, main.UnreadNotificationCount);
        }
        finally
        {
            SynchronizationContext.SetSynchronizationContext(previousContext);
            Cleanup(path);
        }
    }

    [Fact]
    public async Task CloudNotification_WhenToastDeliveryFails_StillStoresNotification()
    {
        var store = CreateConnectedStore(out var path);
        var previousContext = SynchronizationContext.Current;
        SynchronizationContext.SetSynchronizationContext(null);
        try
        {
            var fake = new FakeJacxiCloudClient();
            using var coordinator = new CloudSyncCoordinator(store, fake);
            var main = new MainViewModel(store, new HeadlessPlatformInteractionService(), fake, coordinator,
                toastNotificationService: new ThrowingToastNotificationService(),
                windowActivationState: new FixedWindowActivationState(isActive: false));
            main.IsAdminAuthenticated = true;

            var unreadBefore = main.UnreadNotificationCount;
            await WaitUntilAsync(() => fake.NotificationCallback is not null);
            fake.NotificationCallback!(new AdminNotificationItem { Title = "Gate pass", Description = "GP-2 approved" });

            Assert.Equal(unreadBefore + 1, main.UnreadNotificationCount);
        }
        finally
        {
            SynchronizationContext.SetSynchronizationContext(previousContext);
            Cleanup(path);
        }
    }

    private static async Task WaitUntilAsync(Func<bool> condition)
    {
        var deadline = DateTime.UtcNow.AddSeconds(5);
        while (!condition())
        {
            if (DateTime.UtcNow > deadline) throw new TimeoutException("Condition was not met in time.");
            await Task.Delay(10);
        }
    }

    [Fact]
    public void ApplyCloudPayload_WithCompleteSnapshot_PrunesDemoRecords()
    {
        var path = Path.Combine(Path.GetTempPath(), $"jacxi-sync-{Guid.NewGuid():N}.json");
        var store = new AdminStoreService(path);
        try
        {
            Assert.NotEmpty(store.GetShipments());

            store.ApplyCloudPayload(EmptyCompletePayload());

            Assert.Empty(store.GetShipments());
            Assert.Empty(store.GetContainers());
            Assert.Empty(store.GetInvoices());
            Assert.Empty(store.GetDispatches());
            Assert.Empty(store.GetTransits());
            Assert.Empty(store.GetGatePassRequests());
        }
        finally
        {
            Cleanup(path);
        }
    }

    [Fact]
    public void ApplyCloudPayload_PendingOperationProtectsEntityFromPrune()
    {
        var store = CreateConnectedStore(out var path);
        try
        {
            store.UpdateShipmentSimpleStatus("shp-001", ShipmentSimpleStatus.ON_HAND);

            store.ApplyCloudPayload(EmptyCompletePayload());

            var remaining = Assert.Single(store.GetShipments());
            Assert.Equal("shp-001", remaining.Id);
        }
        finally
        {
            Cleanup(path);
        }
    }

    [Fact]
    public async Task Unauthorized_RaisesSessionExpiredAndKeepsQueuedOperation()
    {
        var store = CreateConnectedStore(out var path);
        try
        {
            var fake = new FakeJacxiCloudClient
            {
                OperationResult = _ => new CloudOperationResult
                {
                    Success = false,
                    Unauthorized = true,
                    StatusCode = 401,
                    Message = "Unauthorized"
                }
            };
            using var coordinator = new CloudSyncCoordinator(store, fake);
            string? expiredMessage = null;
            coordinator.SessionExpired += message => expiredMessage = message;
            store.UpdateShipmentSimpleStatus(store.GetShipments().First().Id, ShipmentSimpleStatus.ON_HAND);

            await coordinator.FlushNowAsync();

            Assert.NotNull(expiredMessage);
            Assert.Contains("expired", expiredMessage, StringComparison.OrdinalIgnoreCase);
            Assert.Null(store.Session.BearerToken);
            Assert.False(store.Session.IsCloudConnected);
            Assert.Single(store.GetPendingCloudOperations());
        }
        finally
        {
            Cleanup(path);
        }
    }

    [Fact]
    public async Task UnauthorizedPull_RaisesSessionExpiredAndClearsToken()
    {
        var store = CreateConnectedStore(out var path);
        try
        {
            var fake = new FakeJacxiCloudClient
            {
                PullResult = new CloudSyncPayload { Success = false, Unauthorized = true, Message = "Unauthorized" }
            };
            using var coordinator = new CloudSyncCoordinator(store, fake);
            string? expiredMessage = null;
            coordinator.SessionExpired += message => expiredMessage = message;

            await coordinator.SyncNowAsync();

            Assert.NotNull(expiredMessage);
            Assert.Null(store.Session.BearerToken);
            Assert.False(store.Session.IsCloudConnected);
        }
        finally
        {
            Cleanup(path);
        }
    }

    private sealed class FakeJacxiCloudClient : IJacxiCloudClient
    {
        public List<CloudOperation> SentOperations { get; } = new();
        public Func<CloudOperation, CloudOperationResult> OperationResult { get; set; } =
            _ => new CloudOperationResult { Success = true, StatusCode = 200, Message = "OK" };
        public CloudSyncPayload PullResult { get; set; } = new() { Success = true, Message = "No cloud records" };

        public Task<CloudOperationResult> SendCloudOperationAsync(string serverUrl, string bearerToken, CloudOperation operation)
        {
            SentOperations.Add(operation);
            return Task.FromResult(OperationResult(operation));
        }

        public Task<CloudSyncPayload> PullLiveOperationsFullAsync(string serverUrl, string bearerToken)
            => Task.FromResult(PullResult);

        public Task<CloudAuthResult> SignInAsync(string serverUrl, string email, string password)
            => Task.FromResult(new CloudAuthResult());

        public Task<CloudAuthResult> SignInWithCodeAsync(string serverUrl, string loginCode)
            => Task.FromResult(new CloudAuthResult());

        public Task<string> TestConnectionAndSyncAsync(string serverUrl, string bearerToken)
            => Task.FromResult("OK");

        public Task<CloudSessionState> CheckSessionAsync(string serverUrl, string bearerToken)
            => Task.FromResult(CloudSessionState.Valid);

        public Task<CloudSyncSummary> PullLiveOperationsAsync(string serverUrl, string bearerToken)
            => Task.FromResult(new CloudSyncSummary());

        public Task<bool> PushShipmentStatusAsync(string serverUrl, string bearerToken, string shipmentId, ShipmentSimpleStatus status)
            => Task.FromResult(true);

        public Task<bool> DispatchCommunicationAsync(string serverUrl, string bearerToken, CommunicationDispatchRecord dispatch)
            => Task.FromResult(true);

        public Task<string?> AskGeminiCopilotAsync(string serverUrl, string bearerToken, string prompt)
            => Task.FromResult<string?>(null);

        public Task<AdminUser?> FetchProfileAsync(string serverUrl, string bearerToken)
            => Task.FromResult<AdminUser?>(null);

        public Task<(bool Success, string Message)> UpdateProfileAsync(string serverUrl, string bearerToken, AdminUser profile)
            => Task.FromResult((true, "OK"));

        public Task<(bool Success, string Message)> UpdatePasswordAsync(string serverUrl, string bearerToken, string currentPassword, string newPassword)
            => Task.FromResult((true, "OK"));

        public Task<McpServerConfig?> FetchMcpConfigAsync(string serverUrl, string bearerToken)
            => Task.FromResult<McpServerConfig?>(null);

        public Task<CallAgentConfigModel?> FetchCallAgentConfigAsync(string serverUrl, string bearerToken)
            => Task.FromResult<CallAgentConfigModel?>(null);

        public Action<AdminNotificationItem>? NotificationCallback { get; private set; }

        public Task ListenNotificationStreamAsync(string serverUrl, string bearerToken, Action<AdminNotificationItem> onNotification, CancellationToken ct)
        {
            NotificationCallback = onNotification;
            return Task.CompletedTask;
        }

    }

    private sealed class RecordingToastNotificationService : IToastNotificationService
    {
        public List<(string Title, string Message, string Type)> Calls { get; } = new();

        public void Show(string title, string message, string type = "INFO")
            => Calls.Add((title, message, type));
    }

    private sealed class ThrowingToastNotificationService : IToastNotificationService
    {
        public void Show(string title, string message, string type = "INFO")
            => throw new InvalidOperationException("Toast delivery failed.");
    }

    private sealed class FixedWindowActivationState : IWindowActivationState
    {
        public FixedWindowActivationState(bool isActive) => IsActive = isActive;

        public bool IsActive { get; }
    }
}
