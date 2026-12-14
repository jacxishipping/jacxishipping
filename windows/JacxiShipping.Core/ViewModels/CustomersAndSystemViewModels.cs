using System.Collections.ObjectModel;
using System.IO;
using JacxiShipping.WindowsApp.Models;
using JacxiShipping.WindowsApp.Services;

namespace JacxiShipping.WindowsApp.ViewModels;

public class CustomersViewModel : ViewModelBase
{
    private readonly IAdminStoreService _store;
    private AdminUser? _selectedUser;
    private string _searchQuery = string.Empty;
    private string _statusMessage = string.Empty;

    private string _newName = string.Empty;
    private string _newEmail = string.Empty;
    private string _newPhone = string.Empty;
    private string _newCity = string.Empty;
    private string _newCountry = string.Empty;
    private string _newRole = "user";
    private string _nameError = string.Empty;
    private string _emailError = string.Empty;

    public ObservableCollection<AdminUser> FilteredUsers { get; } = new();
    public ObservableCollection<string> AvailableRoles { get; } = new() { "user", "admin", "manager", "finance", "operations", "customer_service" };
    public Array CollectionStatuses => Enum.GetValues(typeof(CollectionStatus));

    public AdminUser? SelectedUser
    {
        get => _selectedUser;
        set => SetProperty(ref _selectedUser, value);
    }

    public string SearchQuery
    {
        get => _searchQuery;
        set { if (SetProperty(ref _searchQuery, value)) Refresh(); }
    }

    public string StatusMessage { get => _statusMessage; set => SetProperty(ref _statusMessage, value); }
    public string NewName { get => _newName; set { if (SetProperty(ref _newName, value)) NameError = string.Empty; } }
    public string NewEmail { get => _newEmail; set { if (SetProperty(ref _newEmail, value)) EmailError = string.Empty; } }
    public string NameError { get => _nameError; private set => SetProperty(ref _nameError, value); }
    public string EmailError { get => _emailError; private set => SetProperty(ref _emailError, value); }
    public string NewPhone { get => _newPhone; set => SetProperty(ref _newPhone, value); }
    public string NewCity { get => _newCity; set => SetProperty(ref _newCity, value); }
    public string NewCountry { get => _newCountry; set => SetProperty(ref _newCountry, value); }
    public string NewRole { get => _newRole; set => SetProperty(ref _newRole, value); }

    public RelayCommand CreateUserCommand { get; }
    public RelayCommand RegenerateCodeCommand { get; }
    public RelayCommand SaveUserChangesCommand { get; }
    public RelayCommand RefreshCommand { get; }

    public CustomersViewModel(IAdminStoreService store)
    {
        _store = store;

        RefreshCommand = new RelayCommand(Refresh);

        CreateUserCommand = new RelayCommand(() =>
        {
            NameError = string.IsNullOrWhiteSpace(NewName) ? "Name is required." : string.Empty;
            EmailError = string.IsNullOrWhiteSpace(NewEmail)
                ? "Email is required."
                : !IsValidEmail(NewEmail.Trim())
                    ? "Enter a valid email address."
                    : _store.GetUsers().Any(u => u.Email.Equals(NewEmail.Trim(), StringComparison.OrdinalIgnoreCase))
                        ? "An account with this email already exists."
                        : string.Empty;

            if (!string.IsNullOrEmpty(NameError) || !string.IsNullOrEmpty(EmailError))
            {
                StatusMessage = "Fix the highlighted account fields.";
                return;
            }

            var user = new AdminUser
            {
                Name = NewName.Trim(),
                Email = NewEmail.Trim(),
                Phone = NewPhone.Trim(),
                City = NewCity.Trim(),
                Country = NewCountry.Trim(),
                Role = NewRole
            };
            _store.AddUser(user);
            NewName = string.Empty;
            NewEmail = string.Empty;
            NewPhone = string.Empty;
            Refresh();
            SelectedUser = user;
            StatusMessage = $"Created user {user.Name} (Login Code: {user.LoginCode}).";
        });

        RegenerateCodeCommand = new RelayCommand(() =>
        {
            if (SelectedUser == null) return;
            var code = _store.RegenerateUserLoginCode(SelectedUser.Id);
            var uid = SelectedUser.Id;
            Refresh();
            SelectedUser = FilteredUsers.FirstOrDefault(x => x.Id == uid);
            StatusMessage = $"New 8-char Login Code for {SelectedUser?.Name}: {code}";
        });

        SaveUserChangesCommand = new RelayCommand(() =>
        {
            if (SelectedUser == null) return;
            _store.UpdateUserRole(SelectedUser.Id, SelectedUser.Role);
            _store.UpdateUserCollectionStatus(SelectedUser.Id, SelectedUser.CollectionStatus);
            StatusMessage = $"Saved role ({SelectedUser.Role}) & collection status for {SelectedUser.Name}.";
        });

        Refresh();
        SelectedUser = FilteredUsers.FirstOrDefault();
    }

    private static bool IsValidEmail(string email)
    {
        var at = email.IndexOf('@');
        return at > 0
            && at < email.Length - 1
            && email.IndexOf('.', at) > at + 1
            && !email.Contains(' ');
    }

    public void Refresh()
    {
        RunGuarded(() =>
        {
            var q = (SearchQuery ?? string.Empty).Trim().ToLowerInvariant();
            var users = _store.GetUsers().Where(u =>
                string.IsNullOrEmpty(q) ||
                u.Name.ToLowerInvariant().Contains(q) ||
                u.Email.ToLowerInvariant().Contains(q) ||
                u.LoginCode.ToLowerInvariant().Contains(q) ||
                u.Role.ToLowerInvariant().Contains(q));

            FilteredUsers.Clear();
            foreach (var u in users) FilteredUsers.Add(u);
        }, "Could not load customers");
    }
}

public class PartnerPortalsViewModel : ViewModelBase
{
    private readonly IAdminStoreService _store;
    private string _newName = string.Empty;
    private string _newCode = string.Empty;
    private string _newDomain = string.Empty;
    private string _statusMessage = string.Empty;

    public ObservableCollection<PartnerPortalRecord> Portals { get; } = new();

    public string NewName { get => _newName; set => SetProperty(ref _newName, value); }
    public string NewCode { get => _newCode; set => SetProperty(ref _newCode, value); }
    public string NewDomain { get => _newDomain; set => SetProperty(ref _newDomain, value); }
    public string StatusMessage { get => _statusMessage; set => SetProperty(ref _statusMessage, value); }

    public RelayCommand CreatePortalCommand { get; }
    public RelayCommand TogglePortalCommand { get; }

    public PartnerPortalsViewModel(IAdminStoreService store)
    {
        _store = store;

        CreatePortalCommand = new RelayCommand(() =>
        {
            if (string.IsNullOrWhiteSpace(NewName))
            {
                StatusMessage = "Portal name is required.";
                return;
            }
            var p = new PartnerPortalRecord
            {
                Name = NewName.Trim(),
                Code = string.IsNullOrWhiteSpace(NewCode) ? $"PRT-{Random.Shared.Next(100, 999)}" : NewCode.Trim().ToUpperInvariant(),
                CustomDomain = string.IsNullOrWhiteSpace(NewDomain) ? "partner.jacxishipping.com" : NewDomain.Trim(),
                IsActive = true
            };
            _store.AddPartnerPortal(p);
            NewName = string.Empty;
            NewCode = string.Empty;
            NewDomain = string.Empty;
            Refresh();
            StatusMessage = $"Provisioned Partner Portal: {p.Name}.";
        });

        TogglePortalCommand = new RelayCommand(param =>
        {
            if (param is not PartnerPortalRecord p) return;
            _store.TogglePartnerPortalActive(p.Id);
            Refresh();
            StatusMessage = $"Toggled status for {p.Name}.";
        });

        Refresh();
    }

    public void Refresh()
    {
        Portals.Clear();
        foreach (var p in _store.GetPartnerPortals()) Portals.Add(p);
    }
}

public class AnalyticsViewModel : ViewModelBase
{
    private readonly IAdminStoreService _store;
    private DashboardStats _stats = new();

    public DashboardStats Stats { get => _stats; set => SetProperty(ref _stats, value); }

    public ObservableCollection<ContainerRecord> ContainerPnL { get; } = new();
    public ObservableCollection<ArAgingBucket> ArAging { get; } = new();
    public ObservableCollection<ChartBarPoint> RevenueChartBars { get; } = new();

    public AnalyticsViewModel(IAdminStoreService store)
    {
        _store = store;
        Refresh();
    }

    public void Refresh()
    {
        Stats = _store.GetDashboardStats();

        ContainerPnL.Clear();
        foreach (var c in _store.GetContainers()) ContainerPnL.Add(c);

        var invoices = _store.GetInvoices();
        ArAging.Clear();
        ArAging.Add(new ArAgingBucket("Current (0-14 Days)", invoices.Where(i => i.Status == UserInvoiceStatus.PENDING).Sum(i => i.AmountRemaining)));
        ArAging.Add(new ArAgingBucket("15-30 Days Past Due", invoices.Where(i => i.Status == UserInvoiceStatus.PARTIALLY_PAID).Sum(i => i.AmountRemaining)));
        ArAging.Add(new ArAgingBucket("31+ Days Overdue", invoices.Where(i => i.Status == UserInvoiceStatus.OVERDUE).Sum(i => i.AmountRemaining)));
        ArAging.Add(new ArAgingBucket("Collected (Settled)", invoices.Where(i => i.Status == UserInvoiceStatus.PAID).Sum(i => i.AmountPaid)));

        RevenueChartBars.Clear();
        var rawPoints = new (string Label, decimal Value)[]
        {
            ("Jul", 18400m),
            ("Aug", 22900m),
            ("Sep", 19600m),
            ("Oct", 26400m),
            ("Nov", Math.Max(28000m, Stats.TotalRevenue)),
            ("Dec (Est)", Math.Max(31000m, Stats.TotalRevenue * 1.15m))
        };
        var max = rawPoints.Max(p => p.Value);
        foreach (var pt in rawPoints)
        {
            RevenueChartBars.Add(new ChartBarPoint
            {
                Label = pt.Label,
                Value = pt.Value,
                HeightRatio = max > 0 ? (double)(pt.Value / max) * 140.0 : 40.0
            });
        }
    }
}

public class ArAgingBucket
{
    public string Label { get; }
    public decimal Amount { get; }
    public string FormattedAmount => $"${Amount:N2}";

    public ArAgingBucket(string label, decimal amount)
    {
        Label = label;
        Amount = amount;
    }
}

/// <summary>Read-only projection of a rejected outbox entry for the review queue UI.</summary>
public sealed class RejectedChangeItem
{
    public string Id { get; init; } = string.Empty;
    public string Description { get; init; } = string.Empty;
    public string Method { get; init; } = string.Empty;
    public string Path { get; init; } = string.Empty;
    public string Error { get; init; } = string.Empty;
    public int StatusCode { get; init; }
    public int Attempts { get; init; }
    public string RejectedAtLabel { get; init; } = string.Empty;
    public bool ConflictDetected { get; init; }
    public string ConflictDetail { get; init; } = string.Empty;
    public RelayCommand? RetryCommand { get; init; }
    public RelayCommand? DismissCommand { get; init; }
    public string StatusLabel => StatusCode > 0 ? $"HTTP {StatusCode}" : "Rejected";
    public string MetaLabel => $"{Method} {Path} · {Attempts} attempt(s) · {RejectedAtLabel}";
}

public class SettingsViewModel : ViewModelBase
{
    private readonly IAdminStoreService _store;
    private readonly IJacxiCloudClient _cloudClient;
    private readonly IPlatformInteractionService _platform;
    private readonly CloudSyncCoordinator? _syncCoordinator;
    private readonly SynchronizationContext? _syncContext;
    private readonly IAutoUpdateService _updateService;
    private string _serverUrl;
    private string _adminEmail;
    private string _adminPassword = string.Empty;
    private string _connectionStatus = "Ready to sync with https://jacxishipping.com";
    private string _updateStatus = "Version 3.1.0 Enterprise Admin";
    private string _snapshotPreview = string.Empty;
    private string _persistenceStatus;
    private string _syncStatusText = "Local mode";
    private int _pendingSyncCount;
    private int _rejectedChangeCount;
    private bool _isSyncing;
    private AppUpdateCheckResult? _lastUpdate;
    private bool _isUpdateAvailable;

    public string ServerUrl { get => _serverUrl; set => SetProperty(ref _serverUrl, value); }
    public string AdminEmail { get => _adminEmail; set => SetProperty(ref _adminEmail, value); }
    public string AdminPassword { get => _adminPassword; set => SetProperty(ref _adminPassword, value); }
    public string ConnectionStatus { get => _connectionStatus; set => SetProperty(ref _connectionStatus, value); }
    public string UpdateStatus { get => _updateStatus; set => SetProperty(ref _updateStatus, value); }
    public bool IsUpdateAvailable
    {
        get => _isUpdateAvailable;
        private set
        {
            if (SetProperty(ref _isUpdateAvailable, value)) InstallUpdateCommand.RaiseCanExecuteChanged();
        }
    }
    public string SnapshotPreview { get => _snapshotPreview; set => SetProperty(ref _snapshotPreview, value); }
    public string PersistenceStatus { get => _persistenceStatus; set => SetProperty(ref _persistenceStatus, value); }
    public string SyncStatusText { get => _syncStatusText; set => SetProperty(ref _syncStatusText, value); }
    public int PendingSyncCount
    {
        get => _pendingSyncCount;
        set
        {
            if (SetProperty(ref _pendingSyncCount, value)) OnPropertyChanged(nameof(PendingSyncLabel));
        }
    }
    public string PendingSyncLabel => _pendingSyncCount == 0 ? "All queued changes synced" : $"{_pendingSyncCount} change(s) waiting to sync";
    public bool IsSyncing { get => _isSyncing; set => SetProperty(ref _isSyncing, value); }
    public ObservableCollection<RejectedChangeItem> RejectedChanges { get; } = new();
    public int RejectedChangeCount
    {
        get => _rejectedChangeCount;
        private set
        {
            if (!SetProperty(ref _rejectedChangeCount, value)) return;
            OnPropertyChanged(nameof(HasRejectedChanges));
            OnPropertyChanged(nameof(RejectedChangesLabel));
        }
    }
    public bool HasRejectedChanges => _rejectedChangeCount > 0;
    public string RejectedChangesLabel => _rejectedChangeCount == 0
        ? "No rejected changes - the review queue is clear."
        : $"{_rejectedChangeCount} rejected change(s) need review.";

    public RelayCommand ConnectCloudCommand { get; }
    public RelayCommand SyncNowCommand { get; }
    public RelayCommand PullCloudSyncCommand { get; }
    public RelayCommand CheckUpdatesCommand { get; }
    public RelayCommand InstallUpdateCommand { get; }
    public RelayCommand ExportBackupCommand { get; }
    public RelayCommand ResetDemoDataCommand { get; }
    public RelayCommand ToggleThemeCommand { get; }
    public RelayCommand OpenWebPortalCommand { get; }
    public RelayCommand RetryAllRejectedChangesCommand { get; }
    public RelayCommand ExportRejectedChangesCommand { get; }

    public SettingsViewModel(IAdminStoreService store, IJacxiCloudClient cloudClient, IPlatformInteractionService? platform = null, CloudSyncCoordinator? syncCoordinator = null, IAutoUpdateService? updateService = null)
    {
        _store = store;
        _cloudClient = cloudClient;
        _updateService = updateService ?? new AppInstallerUpdateService();
        _platform = platform ?? new HeadlessPlatformInteractionService();
        _syncCoordinator = syncCoordinator;
        _syncContext = SynchronizationContext.Current;
        _serverUrl = store.Session.ServerUrl;
        _adminEmail = store.Session.CurrentAdmin.Email;
        _persistenceStatus = DescribePersistenceState();
        if (_syncCoordinator != null)
        {
            _syncCoordinator.StatusChanged += OnSyncStatusChanged;
            ApplySyncStatus(_syncCoordinator.Status);
        }
        RefreshRejectedChanges();

        ConnectCloudCommand = new RelayCommand(async () =>
        {
            ConnectionStatus = $"Connecting to {ServerUrl}...";
            var res = await _cloudClient.SignInAsync(ServerUrl, AdminEmail, AdminPassword);
            if (res.Success && !string.IsNullOrWhiteSpace(res.Token))
            {
                _store.Session.ServerUrl = ServerUrl;
                _store.Session.BearerToken = res.Token;
                _store.Session.IsCloudConnected = true;
                _store.Session.LastSyncAt = DateTime.Now.ToString("yyyy-MM-dd HH:mm");
                if (res.User != null) _store.Session.CurrentAdmin = res.User;
                _store.SaveState();
                _syncCoordinator?.Start();
                var full = await _cloudClient.PullLiveOperationsFullAsync(ServerUrl, res.Token);
                var applied = _store.ApplyCloudPayload(full);
                ConnectionStatus = $"✓ Connected to {ServerUrl} as {res.User?.Name ?? AdminEmail} ({applied} live records applied)";
            }
            else
            {
                ConnectionStatus = $"Cloud unreachable or invalid credentials ({res.Message}). Running in Local Mode.";
            }
        });

        PullCloudSyncCommand = new RelayCommand(async () =>
        {
            if (!_store.Session.IsCloudConnected || string.IsNullOrWhiteSpace(_store.Session.BearerToken))
            {
                ConnectionStatus = $"Authenticate with {ServerUrl} first before syncing live records.";
                return;
            }
            if (_syncCoordinator != null)
            {
                var status = await _syncCoordinator.SyncNowAsync();
                ConnectionStatus = status.LastError ?? status.Message;
                return;
            }

            var full = await _cloudClient.PullLiveOperationsFullAsync(ServerUrl, _store.Session.BearerToken);
            var applied = _store.ApplyCloudPayload(full);
            ConnectionStatus = full.Success
                ? $"{full.Message} ({applied} records applied to the local store)"
                : full.Message;
        });

        SyncNowCommand = new RelayCommand(async () =>
        {
            if (_syncCoordinator == null)
            {
                ConnectionStatus = "Sync coordinator is not available in this view.";
                return;
            }

            var status = await _syncCoordinator.SyncNowAsync();
            ApplySyncStatus(status);
            ConnectionStatus = status.LastError ?? status.Message;
        });

        CheckUpdatesCommand = new RelayCommand(async () =>
        {
            UpdateStatus = "Checking the App Installer update feed...";
            var res = await _updateService.CheckForUpdatesAsync();
            _lastUpdate = res;
            IsUpdateAvailable = res.UpdateAvailable;
            UpdateStatus = res.Message;
        });

        InstallUpdateCommand = new RelayCommand(async () =>
        {
            if (_lastUpdate is not { UpdateAvailable: true })
            {
                UpdateStatus = "Check for updates first.";
                return;
            }

            UpdateStatus = "Opening App Installer...";
            try
            {
                var target = await _updateService.PrepareInstallerAsync(_lastUpdate) ?? _lastUpdate.ReleaseUrl;
                if (string.IsNullOrWhiteSpace(target) || !_platform.OpenPathWithShell(target))
                {
                    UpdateStatus = "Could not launch App Installer. Download the update from the release page instead.";
                }
            }
            catch (Exception ex)
            {
                UpdateStatus = $"Could not launch App Installer: {ex.Message}";
            }
        }, () => IsUpdateAvailable);

        ExportBackupCommand = new RelayCommand(() =>
        {
            SnapshotPreview = _store.ExportSnapshotJson();
            ConnectionStatus = $"Generated JSON backup snapshot ({SnapshotPreview.Length:N0} chars).";
        });

        ResetDemoDataCommand = new RelayCommand(() =>
        {
            if (!_platform.ConfirmAction("Reset Local Database", "Reset all local shipments, containers, and ledgers back to the JACXI Enterprise demo dataset? Unsynced local edits will be replaced.", "Reset Database", isDestructive: true))
                return;

            _store.ResetToDemoData();
            ConnectionStatus = "Database reset to default JACXI enterprise demo dataset.";
        });

        ToggleThemeCommand = new RelayCommand(() =>
        {
            _platform.SetThemeMode(!_platform.IsDarkMode);
            ConnectionStatus = _platform.IsDarkMode ? "Switched to Night Operations Dark Theme." : "Switched to JACXI Enterprise Light Theme.";
        });

        OpenWebPortalCommand = new RelayCommand(() =>
        {
            var baseUrl = (ServerUrl ?? "https://jacxishipping.com").TrimEnd('/');
            _platform.OpenPathWithShell($"{baseUrl}/dashboard");
            ConnectionStatus = $"Opened web admin portal: {baseUrl}/dashboard";
        });

        RetryAllRejectedChangesCommand = new RelayCommand(() =>
        {
            var count = _store.RetryAllRejectedCloudOperations();
            RefreshRejectedChanges();
            ConnectionStatus = count == 0
                ? "No rejected changes to retry."
                : $"{count} rejected change(s) requeued. They will sync on the next flush.";
        });

        ExportRejectedChangesCommand = new RelayCommand(() =>
        {
            if (RejectedChangeCount == 0)
            {
                ConnectionStatus = "No rejected changes to export.";
                return;
            }

            var path = _platform.SaveFileDialog(
                "Export rejected changes",
                "JSON|*.json",
                $"jacxi-rejected-changes-{DateTime.Now:yyyyMMdd-HHmm}.json");
            if (string.IsNullOrWhiteSpace(path)) return;

            File.WriteAllText(path, _store.ExportRejectedCloudOperationsJson());
            ConnectionStatus = $"Exported {RejectedChangeCount} rejected change(s) to {path}.";
        });
    }

    /// <summary>Rebuilds the review queue from the durable rejected outbox.</summary>
    public void RefreshRejectedChanges()
    {
        RejectedChanges.Clear();
        foreach (var op in _store.GetRejectedCloudOperations())
        {
            var id = op.Id;
            RejectedChanges.Add(new RejectedChangeItem
            {
                Id = id,
                Description = string.IsNullOrWhiteSpace(op.Description) ? $"{op.Method} {op.Path}" : op.Description,
                Method = op.Method,
                Path = op.Path,
                Error = string.IsNullOrWhiteSpace(op.LastError) ? "Rejected by the cloud." : op.LastError,
                StatusCode = op.LastStatusCode,
                Attempts = op.Attempts,
                RejectedAtLabel = DateTime.TryParse(op.RejectedAt, out var rejectedAt)
                    ? rejectedAt.ToLocalTime().ToString("yyyy-MM-dd HH:mm")
                    : "unknown time",
                ConflictDetected = op.ConflictDetected,
                ConflictDetail = op.ConflictDetail ?? string.Empty,
                RetryCommand = new RelayCommand(() =>
                {
                    _store.RetryRejectedCloudOperation(id);
                    RefreshRejectedChanges();
                    ConnectionStatus = "Rejected change requeued. It will sync on the next flush.";
                }),
                DismissCommand = new RelayCommand(() =>
                {
                    if (!_platform.ConfirmAction(
                        "Dismiss Rejected Change",
                        "Remove this rejected change from the review queue? It will never be sent again.",
                        "Dismiss",
                        isDestructive: true)) return;
                    _store.DismissRejectedCloudOperation(id);
                    RefreshRejectedChanges();
                })
            });
        }
        RejectedChangeCount = RejectedChanges.Count;
    }

    public void RefreshPersistenceStatus() => PersistenceStatus = DescribePersistenceState();

    public void RefreshSyncStatus()
    {
        if (_syncCoordinator != null) ApplySyncStatus(_syncCoordinator.Status);
    }

    private void OnSyncStatusChanged(CloudSyncStatus status)
    {
        if (_syncContext != null) _syncContext.Post(_ => ApplySyncStatus(status), null);
        else ApplySyncStatus(status);
    }

    private void ApplySyncStatus(CloudSyncStatus status)
    {
        SyncStatusText = status.Message;
        PendingSyncCount = status.PendingOperations;
        IsSyncing = status.IsSyncing;
        if (!string.IsNullOrWhiteSpace(status.LastError)) ConnectionStatus = status.LastError;
        RefreshRejectedChanges();
    }

    private string DescribePersistenceState()
        => string.IsNullOrWhiteSpace(_store.LastPersistenceError)
            ? "Local state is encrypted with Windows DPAPI and saved atomically."
            : $"Persistence warning: {_store.LastPersistenceError}";
}
