using System.Collections.ObjectModel;
using JacxiShipping.WindowsApp.Models;
using JacxiShipping.WindowsApp.Services;

namespace JacxiShipping.WindowsApp.ViewModels;

public class MainViewModel : ViewModelBase
{
    private readonly IAdminStoreService _store;
    private readonly IShipmentService _shipmentService;
    private readonly IRateCalculatorService _calculatorService;
    private readonly IDocumentService _documentService;
    private readonly IJacxiCloudClient _cloudClient;
    private readonly IPdfExportService _pdfService;
    private readonly IAdminCopilotService _copilotService;
    private readonly IPlatformInteractionService _platform;
    private readonly CloudSyncCoordinator _syncCoordinator;
    private readonly INetworkStatusService _networkStatus;
    private readonly IOnboardingStateStore _onboardingState;
    private readonly ISavedFilterStore? _savedFilterStore;
    private readonly SessionLockService _sessionLock;
    private readonly IToastNotificationService _toastNotifications;
    private readonly IWindowActivationState _windowActivation;
    private readonly SynchronizationContext? _uiSyncContext;
    private CancellationTokenSource? _sseCts;

    private string _currentTab = string.Empty;
    private object? _currentView;
    private string _globalSearchQuery = string.Empty;
    private NavBadges _badges = new();
    private bool _isAdminAuthenticated;
    private string _loginEmail = "admin@jacxishipping.com";
    private string _loginCodeInput = string.Empty;
    private string _loginStatus = string.Empty;
    private string _accessNotice = string.Empty;

    private bool _isNotificationsOpen;
    private bool _isCopilotDrawerOpen;
    private bool _isHelpOpen;
    private bool _isOnboardingOpen;
    private int _onboardingStepIndex;
    private bool _isSidebarCollapsed;
    private bool _isDarkMode;
    private bool _isSigningIn;
    private bool _rememberSession;
    private int _unreadNotificationCount;
    private bool _wasSyncing;
    private string _syncBadgeText = "Local mode - saved on this device";
    private bool _isSyncBusy;
    private bool _hasSyncWarning;
    private int _pendingCloudChanges;
    private int _rejectedCloudChanges;
    private bool _isOnline = true;

    // View models are created on first use: startup only pays for the active view.
    private DashboardViewModel? _dashboardVM;
    private ShipmentsViewModel? _shipmentsVM;
    private OperationsBoardViewModel? _operationsBoardVM;
    private ContainersViewModel? _containersVM;
    private DispatchesViewModel? _dispatchesVM;
    private TransitsViewModel? _transitsVM;
    private GatePassesViewModel? _gatePassesVM;
    private InspectionsViewModel? _inspectionsVM;
    private TrackingViewModel? _trackingVM;
    private TrackingDiagnosticsViewModel? _trackingDiagnosticsVM;
    private FinanceViewModel? _financeVM;
    private BankingViewModel? _bankingVM;
    private InvoicesViewModel? _invoicesVM;
    private OfficeExpensesViewModel? _officeExpensesVM;
    private CompanyLedgersViewModel? _companyLedgersVM;
    private PriceComparisonViewModel? _priceComparisonVM;
    private CustomersViewModel? _customersVM;
    private PartnerPortalsViewModel? _partnerPortalsVM;
    private CalculatorViewModel? _calculatorVM;
    private DocumentsViewModel? _documentsVM;
    private CommunicationsViewModel? _communicationsVM;
    private AiCopilotViewModel? _aiCopilotVM;
    private McpServerViewModel? _mcpServerVM;
    private CallAgentSettingsViewModel? _callAgentVM;
    private ProfileViewModel? _profileVM;
    private AnalyticsViewModel? _analyticsVM;
    private SettingsViewModel? _settingsVM;

    public DashboardViewModel DashboardVM => _dashboardVM ??= new DashboardViewModel(_store, Navigate);
    public ShipmentsViewModel ShipmentsVM => _shipmentsVM ??= new ShipmentsViewModel(_store, _shipmentService, _documentService, _platform, _cloudClient, _savedFilterStore);
    public OperationsBoardViewModel OperationsBoardVM => _operationsBoardVM ??= new OperationsBoardViewModel(_store);
    public ContainersViewModel ContainersVM => _containersVM ??= new ContainersViewModel(_store);
    public DispatchesViewModel DispatchesVM => _dispatchesVM ??= new DispatchesViewModel(_store);
    public TransitsViewModel TransitsVM => _transitsVM ??= new TransitsViewModel(_store);
    public GatePassesViewModel GatePassesVM => _gatePassesVM ??= new GatePassesViewModel(_store);
    public InspectionsViewModel InspectionsVM => _inspectionsVM ??= new InspectionsViewModel(_store, _platform);
    public TrackingViewModel TrackingVM => _trackingVM ??= new TrackingViewModel(_shipmentService);
    public TrackingDiagnosticsViewModel TrackingDiagnosticsVM => _trackingDiagnosticsVM ??= new TrackingDiagnosticsViewModel(_store, _platform);
    public FinanceViewModel FinanceVM => _financeVM ??= new FinanceViewModel(_store);
    public BankingViewModel BankingVM => _bankingVM ??= new BankingViewModel(_store, _platform);
    public InvoicesViewModel InvoicesVM => _invoicesVM ??= new InvoicesViewModel(_store);
    public OfficeExpensesViewModel OfficeExpensesVM => _officeExpensesVM ??= new OfficeExpensesViewModel(_store);
    public CompanyLedgersViewModel CompanyLedgersVM => _companyLedgersVM ??= new CompanyLedgersViewModel(_store);
    public PriceComparisonViewModel PriceComparisonVM => _priceComparisonVM ??= new PriceComparisonViewModel(_store);
    public CustomersViewModel CustomersVM => _customersVM ??= new CustomersViewModel(_store);
    public PartnerPortalsViewModel PartnerPortalsVM => _partnerPortalsVM ??= new PartnerPortalsViewModel(_store);
    public CalculatorViewModel CalculatorVM => _calculatorVM ??= new CalculatorViewModel(_calculatorService, _shipmentService, _platform);
    public DocumentsViewModel DocumentsVM => _documentsVM ??= new DocumentsViewModel(_documentService, _shipmentService, _store, _pdfService, _platform);
    public CommunicationsViewModel CommunicationsVM => _communicationsVM ??= new CommunicationsViewModel(_store, _cloudClient);
    public AiCopilotViewModel AiCopilotVM => _aiCopilotVM ??= new AiCopilotViewModel(_store, _copilotService);
    public McpServerViewModel McpServerVM => _mcpServerVM ??= new McpServerViewModel(_store, _cloudClient, _platform);
    public CallAgentSettingsViewModel CallAgentVM => _callAgentVM ??= new CallAgentSettingsViewModel(_store, _cloudClient, _platform);
    public ProfileViewModel ProfileVM => _profileVM ??= new ProfileViewModel(_store, _cloudClient, _platform);
    public AnalyticsViewModel AnalyticsVM => _analyticsVM ??= new AnalyticsViewModel(_store);
    public SettingsViewModel SettingsVM => _settingsVM ??= new SettingsViewModel(_store, _cloudClient, _platform, _syncCoordinator);

    public ObservableCollection<AdminNotificationItem> Notifications { get; } = new();

    public AdminUser CurrentAdmin => _store.Session.CurrentAdmin;
    public string CloudStatusLabel => _store.Session.IsCloudConnected ? "jacxishipping.com Synced" : "https://jacxishipping.com";

    /// <summary>Header badge text reflecting live sync state, pending and rejected changes.</summary>
    public string SyncBadgeText { get => _syncBadgeText; private set => SetProperty(ref _syncBadgeText, value); }
    public bool IsSyncBusy { get => _isSyncBusy; private set => SetProperty(ref _isSyncBusy, value); }
    public bool HasSyncWarning { get => _hasSyncWarning; private set => SetProperty(ref _hasSyncWarning, value); }
    public int PendingCloudChanges
    {
        get => _pendingCloudChanges;
        private set
        {
            if (!SetProperty(ref _pendingCloudChanges, value)) return;
            OnPropertyChanged(nameof(HasPendingCloudChanges));
            OnPropertyChanged(nameof(ConnectivityBannerText));
        }
    }
    public int RejectedCloudChanges { get => _rejectedCloudChanges; private set => SetProperty(ref _rejectedCloudChanges, value); }
    public bool IsOnline
    {
        get => _isOnline;
        private set
        {
            if (!SetProperty(ref _isOnline, value)) return;
            OnPropertyChanged(nameof(IsOffline));
            OnPropertyChanged(nameof(ConnectivityBannerText));
        }
    }
    public bool IsOffline => !IsOnline;
    public bool HasPendingCloudChanges => PendingCloudChanges > 0;
    public string ConnectivityBannerText => IsOffline
        ? PendingCloudChanges > 0
            ? $"{PendingCloudChanges} change(s) are saved on this device and will sync automatically when the connection returns."
            : "You can keep working - changes are saved on this device and will sync automatically when the connection returns."
        : PendingCloudChanges > 0
            ? $"{PendingCloudChanges} change(s) queued - syncing now that you're back online."
            : "Cloud sync is available.";

    // RBAC Visibility Properties (from RbacService)
    public bool CanViewFinance => RbacService.HasPermission(CurrentAdmin.Role, "finance:view");
    public bool CanManageUsers => RbacService.HasPermission(CurrentAdmin.Role, "users:manage");
    public bool CanViewAnalytics => RbacService.HasPermission(CurrentAdmin.Role, "analytics:view");

    public NavBadges Badges { get => _badges; set => SetProperty(ref _badges, value); }
    public string CurrentTab
    {
        get => _currentTab;
        set
        {
            if (SetProperty(ref _currentTab, value))
            {
                UpdateCurrentView();
                OnPropertyChanged(nameof(CurrentPageTitle));
            }
        }
    }

    public string CurrentPageTitle => CurrentTab switch
    {
        "Dashboard" => "Dashboard",
        "Shipments" => "Shipments",
        "OperationsBoard" => "Operations Board",
        "Containers" => "Containers",
        "Dispatches" => "Dispatches",
        "Transits" => "Transits",
        "GatePasses" => "Gate Passes",
        "Inspections" => "Quality & Photos",
        "Tracking" => "Live Tracking",
        "TrackingDiagnostics" => "Tracking Diagnostics",
        "Finance" => "Finance & Ledgers",
        "Banking" => "Banking & CSV",
        "Invoices" => "Invoices",
        "OfficeExpenses" => "Office Expenses",
        "CompanyLedgers" => "Company Ledgers",
        "PriceComparison" => "Rates & FX",
        "Customers" => "Customers & Users",
        "PartnerPortals" => "Partner Portals",
        "Calculator" => "Rate Calculator",
        "Documents" => "Documents & PDFs",
        "Communications" => "Communications",
        "AiCopilot" => "AI Copilot & Voice",
        "McpServer" => "MCP AI Gateway",
        "CallAgent" => "Call Agent Settings",
        "Profile" => "My Admin Profile",
        "Analytics" => "Analytics & Charts",
        "Settings" => "Settings & Sync",
        _ => "Dashboard"
    };

    public object? CurrentView { get => _currentView; set => SetProperty(ref _currentView, value); }
    public string GlobalSearchQuery { get => _globalSearchQuery; set => SetProperty(ref _globalSearchQuery, value); }
    public bool IsAdminAuthenticated { get => _isAdminAuthenticated; set => SetProperty(ref _isAdminAuthenticated, value); }
    public string LoginEmail { get => _loginEmail; set => SetProperty(ref _loginEmail, value); }
    public string LoginCodeInput { get => _loginCodeInput; set => SetProperty(ref _loginCodeInput, value); }
    public string LoginStatus { get => _loginStatus; set => SetProperty(ref _loginStatus, value); }
    public string AccessNotice
    {
        get => _accessNotice;
        set
        {
            if (SetProperty(ref _accessNotice, value)) OnPropertyChanged(nameof(HasAccessNotice));
        }
    }
    public bool HasAccessNotice => !string.IsNullOrWhiteSpace(AccessNotice);

    public bool IsNotificationsOpen
    {
        get => _isNotificationsOpen;
        set
        {
            if (SetProperty(ref _isNotificationsOpen, value)) OnPropertyChanged(nameof(IsDrawerOpen));
        }
    }
    public bool IsCopilotDrawerOpen
    {
        get => _isCopilotDrawerOpen;
        set
        {
            if (SetProperty(ref _isCopilotDrawerOpen, value)) OnPropertyChanged(nameof(IsDrawerOpen));
        }
    }
    public bool IsHelpOpen
    {
        get => _isHelpOpen;
        set
        {
            if (SetProperty(ref _isHelpOpen, value)) OnPropertyChanged(nameof(IsDrawerOpen));
        }
    }
    public bool IsDrawerOpen => IsNotificationsOpen || IsCopilotDrawerOpen || IsHelpOpen;
    public bool IsOnboardingOpen
    {
        get => _isOnboardingOpen;
        private set => SetProperty(ref _isOnboardingOpen, value);
    }
    public int OnboardingStepCount => HelpAndOnboardingContent.OnboardingSteps.Count;
    public OnboardingStep CurrentOnboardingStep =>
        HelpAndOnboardingContent.OnboardingSteps[Math.Clamp(_onboardingStepIndex, 0, OnboardingStepCount - 1)];
    public string OnboardingStepLabel => $"Step {_onboardingStepIndex + 1} of {OnboardingStepCount}";
    public string OnboardingPrimaryLabel => _onboardingStepIndex >= OnboardingStepCount - 1 ? "Get started" : "Next";
    public IReadOnlyList<HelpTopic> HelpTopics => HelpAndOnboardingContent.HelpTopics;
    public IReadOnlyList<ReleaseNote> ReleaseNotes => HelpAndOnboardingContent.ReleaseNotes;
    public bool IsSidebarCollapsed { get => _isSidebarCollapsed; set => SetProperty(ref _isSidebarCollapsed, value); }
    public bool IsDarkMode { get => _isDarkMode; set => SetProperty(ref _isDarkMode, value); }
    public bool IsSigningIn
    {
        get => _isSigningIn;
        set
        {
            if (SetProperty(ref _isSigningIn, value)) OnPropertyChanged(nameof(IsSignInIdle));
        }
    }
    public bool IsSignInIdle => !IsSigningIn;

    /// <summary>Opt-in to auto-unlock on this device using the DPAPI-protected token.</summary>
    public bool RememberSession
    {
        get => _rememberSession;
        set => SetProperty(ref _rememberSession, value);
    }
    public int UnreadNotificationCount { get => _unreadNotificationCount; set => SetProperty(ref _unreadNotificationCount, value); }

    public RelayCommand NavigateCommand { get; }
    public RelayCommand GlobalSearchCommand { get; }
    public RelayCommand SignOutCommand { get; }
    public RelayCommand SignInLocalCommand { get; }
    public RelayCommand ToggleNotificationsCommand { get; }
    public RelayCommand MarkNotificationsReadCommand { get; }
    public RelayCommand ToggleCopilotDrawerCommand { get; }
    public RelayCommand ToggleSidebarCommand { get; }
    public RelayCommand ToggleThemeCommand { get; }
    public RelayCommand OpenWebPortalCommand { get; }
    public RelayCommand RefreshAllCommand { get; }
    public RelayCommand NextOnboardingCommand { get; }
    public RelayCommand SkipOnboardingCommand { get; }
    public RelayCommand ToggleHelpCommand { get; }
    public RelayCommand ReplayOnboardingCommand { get; }

    public MainViewModel() : this(new AdminStoreService(), null)
    {
    }

    public MainViewModel(
        IAdminStoreService store,
        IPlatformInteractionService? platform = null,
        IJacxiCloudClient? cloudClient = null,
        CloudSyncCoordinator? syncCoordinator = null,
        ISavedFilterStore? savedFilterStore = null,
        INetworkStatusService? networkStatusService = null,
        IOnboardingStateStore? onboardingStateStore = null,
        IToastNotificationService? toastNotificationService = null,
        IWindowActivationState? windowActivationState = null)
    {
        _store = store;
        _platform = platform ?? new HeadlessPlatformInteractionService();
        IsDarkMode = _platform.IsDarkMode;
        _uiSyncContext = SynchronizationContext.Current;
        _shipmentService = new ShipmentService(_store);
        _calculatorService = new RateCalculatorService();
        _documentService = new DocumentService();
        _cloudClient = cloudClient ?? new JacxiCloudClient();
        _pdfService = new PdfExportService();
        _copilotService = new AdminCopilotService(_store, _cloudClient);
        _syncCoordinator = syncCoordinator ?? new CloudSyncCoordinator(_store, _cloudClient);
        _syncCoordinator.SessionExpired += OnSessionExpired;
        _syncCoordinator.StatusChanged += OnSyncStatusChanged;
        _networkStatus = networkStatusService ?? new FixedNetworkStatusService();
        _isOnline = _networkStatus.IsOnline;
        _networkStatus.StatusChanged += OnNetworkStatusChanged;
        _onboardingState = onboardingStateStore ?? new InMemoryOnboardingStateStore(hasSeenOnboarding: true);
        _savedFilterStore = savedFilterStore;
        _wasSyncing = _syncCoordinator.Status.IsSyncing;
        ApplySyncStatus(_syncCoordinator.Status);
        _sessionLock = new SessionLockService();
        _sessionLock.LockRequested += OnIdleLockRequested;
        _toastNotifications = toastNotificationService ?? NoOpToastNotificationService.Instance;
        _windowActivation = windowActivationState ?? AlwaysActiveWindowActivationState.Instance;


        NavigateCommand = new RelayCommand(param =>
        {
            if (param is string tab) Navigate(tab);
        });

        GlobalSearchCommand = new RelayCommand(() =>
        {
            if (string.IsNullOrWhiteSpace(GlobalSearchQuery)) return;
            ShipmentsVM.SearchQuery = GlobalSearchQuery;
            Navigate("Shipments");
        });

        SignOutCommand = new RelayCommand(() =>
        {
            if (!_platform.ConfirmAction("Lock Admin Session", "Lock JACXI Admin Suite and return to the sign-in screen?", "Lock Screen"))
                return;
            LockSession("Session locked. Sign in with your Admin Email and 8-character Login Code.");
        });

        SignInLocalCommand = new RelayCommand(async () =>
        {
            if (IsSigningIn) return;

            var code = (LoginCodeInput ?? string.Empty).Trim();
            var email = (LoginEmail ?? string.Empty).Trim();
            if (string.IsNullOrWhiteSpace(code))
            {
                IsAdminAuthenticated = false;
                LoginStatus = "Enter your 8-character login code to unlock the admin suite.";
                return;
            }

            var matched = _store.GetUsers().FirstOrDefault(u =>
                !string.IsNullOrWhiteSpace(u.LoginCode) &&
                u.LoginCode.Equals(code, StringComparison.OrdinalIgnoreCase) &&
                (string.IsNullOrWhiteSpace(email) || u.Email.Equals(email, StringComparison.OrdinalIgnoreCase)));

            if (matched != null)
            {
                _store.Session.CurrentAdmin = matched;
                PersistRememberChoice();
                _sessionLock.Unlock();
                IsAdminAuthenticated = true;
            }
            else
            {
                IsSigningIn = true;
                LoginStatus = "Checking login code with the cloud...";
                try
                {
                    var cloudAuth = await _cloudClient.SignInWithCodeAsync(_store.Session.ServerUrl, code);
                    if (!cloudAuth.Success || string.IsNullOrWhiteSpace(cloudAuth.Token))
                    {
                        IsAdminAuthenticated = false;
                        LoginStatus = string.IsNullOrWhiteSpace(cloudAuth.Message)
                            ? "Sign-in failed. Check the email and login code and try again."
                            : $"Sign-in failed. {cloudAuth.Message}";
                        return;
                    }

                    _store.Session.BearerToken = cloudAuth.Token;
                    _store.Session.IsCloudConnected = true;
                    if (cloudAuth.User != null) _store.Session.CurrentAdmin = cloudAuth.User;
                    PersistRememberChoice();
                    _sessionLock.Unlock();
                    _syncCoordinator.Start();
                    IsAdminAuthenticated = true;
                    StartNotificationStreamIfConnected();
                }
                catch
                {
                    IsAdminAuthenticated = false;
                    LoginStatus = "Sign-in failed. Check your connection and try again.";
                    return;
                }
                finally
                {
                    IsSigningIn = false;
                }
            }

            OnPropertyChanged(nameof(CurrentAdmin));
            OnPropertyChanged(nameof(CloudStatusLabel));
            OnPropertyChanged(nameof(CanViewFinance));
            OnPropertyChanged(nameof(CanManageUsers));
            OnPropertyChanged(nameof(CanViewAnalytics));

            MaybeStartOnboarding();
            LoginStatus = string.Empty;
            var target = CurrentTab;
            if (!RbacService.CanAccessTab(CurrentAdmin.Role, target)) target = "Dashboard";
            Navigate(target);
        });

        ToggleNotificationsCommand = new RelayCommand(() =>
        {
            IsNotificationsOpen = !IsNotificationsOpen;
            if (IsNotificationsOpen)
            {
                IsCopilotDrawerOpen = false;
                IsHelpOpen = false;
            }
            RefreshNotifications();
        });

        MarkNotificationsReadCommand = new RelayCommand(() =>
        {
            _store.MarkAllNotificationsRead();
            RefreshNotifications();
        });

        ToggleCopilotDrawerCommand = new RelayCommand(() =>
        {
            IsCopilotDrawerOpen = !IsCopilotDrawerOpen;
            if (IsCopilotDrawerOpen)
            {
                IsNotificationsOpen = false;
                IsHelpOpen = false;
            }
        });

        ToggleHelpCommand = new RelayCommand(() =>
        {
            IsHelpOpen = !IsHelpOpen;
            if (IsHelpOpen)
            {
                IsNotificationsOpen = false;
                IsCopilotDrawerOpen = false;
            }
        });

        NextOnboardingCommand = new RelayCommand(AdvanceOnboarding);
        SkipOnboardingCommand = new RelayCommand(CompleteOnboarding);
        ReplayOnboardingCommand = new RelayCommand(() =>
        {
            IsHelpOpen = false;
            StartOnboarding();
        });

        ToggleSidebarCommand = new RelayCommand(() => IsSidebarCollapsed = !IsSidebarCollapsed);

        ToggleThemeCommand = new RelayCommand(() =>
        {
            IsDarkMode = !IsDarkMode;
            _platform.SetThemeMode(IsDarkMode);
        });

        OpenWebPortalCommand = new RelayCommand(() =>
        {
            var baseUrl = (_store.Session.ServerUrl ?? "https://jacxishipping.com").TrimEnd('/');
            _platform.OpenPathWithShell($"{baseUrl}/dashboard");
        });

        RefreshAllCommand = new RelayCommand(() => Navigate(CurrentTab));

        Navigate("Dashboard");
        if (syncCoordinator == null && _store.Session.IsCloudConnected) _syncCoordinator.Start();
        StartNotificationStreamIfConnected();

        _loginEmail = string.IsNullOrWhiteSpace(_store.Session.SavedLoginEmail)
            ? (string.IsNullOrWhiteSpace(_store.Session.CurrentAdmin.Email) ? "admin@jacxishipping.com" : _store.Session.CurrentAdmin.Email)
            : _store.Session.SavedLoginEmail;
        _rememberSession = _store.Session.RememberMe;
        if (_rememberSession && _store.Session.IsCloudConnected && !string.IsNullOrWhiteSpace(_store.Session.BearerToken))
        {
            // "Remember me" is an explicit opt-in: the DPAPI-protected token may
            // unlock this device, but it is revalidated with the cloud first.
            IsAdminAuthenticated = true;
            _ = RevalidateRememberedSessionAsync();
        }

        MaybeStartOnboarding();
    }

    /// <summary>Called by the shell on pointer/key activity so the idle lock can be enforced.</summary>
    public void RecordUserActivity() => _sessionLock.RecordActivity();

    /// <summary>Called by the shell timer; returns true when the idle lock fired.</summary>
    public bool CheckIdleLock() => _sessionLock.CheckIdle();

    /// <summary>Locks the UI immediately. Queued cloud changes keep their outbox data.</summary>
    public void LockSession(string? reason = null)
    {
        _sessionLock.Lock();
        IsNotificationsOpen = false;
        IsCopilotDrawerOpen = false;
        IsHelpOpen = false;
        IsOnboardingOpen = false;
        IsAdminAuthenticated = false;
        LoginCodeInput = string.Empty;
        LoginStatus = string.IsNullOrWhiteSpace(reason)
            ? "Session locked. Sign in with your Admin Email and 8-character Login Code."
            : reason;
    }

    private void PersistRememberChoice()
    {
        _store.Session.RememberMe = RememberSession;
        _store.Session.SavedLoginEmail = (LoginEmail ?? string.Empty).Trim();
        _store.SaveState();
    }

    private void OnIdleLockRequested()
        => LockSession("Locked after inactivity. Sign in again to continue - unsynced changes are safe on this device.");

    private void MaybeStartOnboarding()
    {
        if (!IsAdminAuthenticated || IsOnboardingOpen || _onboardingState.HasSeenOnboarding) return;
        StartOnboarding();
    }

    public void StartOnboarding()
    {
        _onboardingStepIndex = 0;
        NotifyOnboardingStepChanged();
        IsOnboardingOpen = true;
    }

    private void AdvanceOnboarding()
    {
        if (!IsOnboardingOpen) return;
        if (_onboardingStepIndex >= OnboardingStepCount - 1)
        {
            CompleteOnboarding();
            return;
        }

        _onboardingStepIndex++;
        NotifyOnboardingStepChanged();
    }

    private void CompleteOnboarding()
    {
        _onboardingState.MarkSeen();
        IsOnboardingOpen = false;
    }

    private void NotifyOnboardingStepChanged()
    {
        OnPropertyChanged(nameof(CurrentOnboardingStep));
        OnPropertyChanged(nameof(OnboardingStepLabel));
        OnPropertyChanged(nameof(OnboardingPrimaryLabel));
    }

    private void OnSessionExpired(string message)
    {
        void Apply() => LockSession(message);
        var context = _uiSyncContext;
        if (context != null && context != SynchronizationContext.Current) context.Post(_ => Apply(), null);
        else Apply();
    }

    private void OnNetworkStatusChanged(object? sender, NetworkStatusChangedEventArgs e)
    {
        void Apply()
        {
            IsOnline = e.IsOnline;
            ApplySyncStatus(_syncCoordinator.Status);
            if (IsOnline) _ = FlushQueuedChangesAfterReconnectAsync();
        }

        var context = _uiSyncContext;
        if (context != null && context != SynchronizationContext.Current) context.Post(_ => Apply(), null);
        else Apply();
    }

    private async Task FlushQueuedChangesAfterReconnectAsync()
    {
        if (!_store.Session.IsCloudConnected || string.IsNullOrWhiteSpace(_store.Session.BearerToken)) return;
        try
        {
            await _syncCoordinator.FlushNowAsync();
        }
        catch
        {
            // The background sync loop owns the next retry; reconnect should never crash the shell.
        }
    }

    private void OnSyncStatusChanged(CloudSyncStatus status)
    {
        void Apply()
        {
            var completed = _wasSyncing && !status.IsSyncing;
            _wasSyncing = status.IsSyncing;
            ApplySyncStatus(status);

            // A background pull can replace most of the store while a view is open;
            // re-run the active view's refresh so it never shows stale records.
            if (completed) Navigate(CurrentTab);
        }

        var context = _uiSyncContext;
        if (context != null && context != SynchronizationContext.Current) context.Post(_ => Apply(), null);
        else Apply();
    }

    private void ApplySyncStatus(CloudSyncStatus status)
    {
        IsSyncBusy = status.IsSyncing;
        PendingCloudChanges = status.PendingOperations;
        RejectedCloudChanges = status.RejectedOperations;
        var pendingLabel = status.PendingOperations == 1 ? "1 change" : $"{status.PendingOperations} changes";
        HasSyncWarning = IsOffline ||
                         status.RejectedOperations > 0 ||
                         (status.IsConnected && !string.IsNullOrWhiteSpace(status.LastError));
        SyncBadgeText = IsOffline
            ? status.PendingOperations > 0
                ? $"Offline - {pendingLabel} queued"
                : "Offline - saved on this device"
            : !status.IsConnected
                ? "Local mode - saved on this device"
                : status.IsSyncing
                    ? "Syncing..."
                    : status.RejectedOperations > 0
                        ? $"{status.RejectedOperations} change(s) need review"
                        : status.PendingOperations > 0
                            ? $"{pendingLabel} pending"
                            : !string.IsNullOrWhiteSpace(status.LastError)
                                ? "Sync error - will retry"
                                : "jacxishipping.com Synced";
    }

    private async Task RevalidateRememberedSessionAsync()
    {
        var token = _store.Session.BearerToken;
        if (string.IsNullOrWhiteSpace(token)) return;

        var state = await _cloudClient.CheckSessionAsync(_store.Session.ServerUrl, token);
        if (state != CloudSessionState.Unauthorized) return;

        _store.ClearCloudSession();
        OnSessionExpired("Your saved cloud session expired. Sign in again to resume sync - queued changes are safe on this device.");
    }

    public void StartNotificationStreamIfConnected()
    {
        if (!_store.Session.IsCloudConnected || string.IsNullOrWhiteSpace(_store.Session.BearerToken))
            return;

        _sseCts?.Cancel();
        _sseCts = new CancellationTokenSource();
        var ct = _sseCts.Token;

        _ = Task.Run(async () =>
        {
            try
            {
                await _cloudClient.ListenNotificationStreamAsync(_store.Session.ServerUrl, _store.Session.BearerToken, item =>
                {
                    void Apply()
                    {
                        _store.AddNotification(item.Title, item.Description, item.Type);
                        RefreshNotifications();
                        ShowToastIfWindowInactive(item);
                    }

                    if (_uiSyncContext != null) _uiSyncContext.Post(_ => Apply(), null);
                    else Apply();
                }, ct);
            }
            catch
            {
                // Cloud stream is best-effort
            }
        }, ct);
    }

    public void Navigate(string tab)
    {
        if (string.IsNullOrWhiteSpace(tab)) tab = "Dashboard";
        if (!RbacService.CanAccessTab(CurrentAdmin.Role, tab))
        {
            AccessNotice = $"Access denied: role '{CurrentAdmin.Role}' cannot open {tab}.";
            return;
        }

        AccessNotice = string.Empty;
        CurrentTab = tab;
        Badges = _store.GetNavBadges();
        RefreshNotifications();

        switch (tab)
        {
            case "Dashboard": DashboardVM.RefreshData(); break;
            case "Shipments": ShipmentsVM.ApplyFilter(); break;
            case "OperationsBoard": OperationsBoardVM.Refresh(); break;
            case "Containers": ContainersVM.Refresh(); break;
            case "Dispatches": DispatchesVM.Refresh(); break;
            case "Transits": TransitsVM.Refresh(); break;
            case "GatePasses": GatePassesVM.Refresh(); break;
            case "Inspections": InspectionsVM.Refresh(); break;
            case "TrackingDiagnostics": TrackingDiagnosticsVM.Refresh(); break;
            case "Finance": FinanceVM.Refresh(); break;
            case "Banking": BankingVM.Refresh(); break;
            case "Invoices": InvoicesVM.Refresh(); break;
            case "OfficeExpenses": OfficeExpensesVM.Refresh(); break;
            case "CompanyLedgers": CompanyLedgersVM.Refresh(); break;
            case "PriceComparison": PriceComparisonVM.Refresh(); break;
            case "Customers": CustomersVM.Refresh(); break;
            case "PartnerPortals": PartnerPortalsVM.Refresh(); break;
            case "Documents": DocumentsVM.LoadDocuments(); break;
            case "Communications": CommunicationsVM.Refresh(); break;
            case "AiCopilot": AiCopilotVM.Refresh(); break;
            case "McpServer": McpServerVM.Refresh(); break;
            case "CallAgent": CallAgentVM.Refresh(); break;
            case "Profile": ProfileVM.Refresh(); break;
            case "Analytics": AnalyticsVM.Refresh(); break;
            case "Settings": SettingsVM.RefreshPersistenceStatus(); SettingsVM.RefreshSyncStatus(); break;
        }
    }

    /// <summary>
    /// Delivers an out-of-app toast only when the window is not in the foreground
    /// and the admin session is unlocked. Delivery failures are swallowed: a
    /// notification problem must never interrupt the cloud stream.
    /// </summary>
    private void ShowToastIfWindowInactive(AdminNotificationItem item)
    {
        if (_windowActivation.IsActive) return;
        if (_sessionLock.IsLocked || !IsAdminAuthenticated) return;

        try
        {
            _toastNotifications.Show(item.Title, item.Description, item.Type);
        }
        catch
        {
            // Toast delivery is best-effort.
        }
    }

    private void RefreshNotifications()
    {
        Notifications.Clear();
        foreach (var n in _store.GetNotifications()) Notifications.Add(n);
        UnreadNotificationCount = Notifications.Count(n => !n.IsRead);
    }

    private void UpdateCurrentView()
    {
        CurrentView = CurrentTab switch
        {
            "Dashboard" => DashboardVM,
            "Shipments" => ShipmentsVM,
            "OperationsBoard" => OperationsBoardVM,
            "Containers" => ContainersVM,
            "Dispatches" => DispatchesVM,
            "Transits" => TransitsVM,
            "GatePasses" => GatePassesVM,
            "Inspections" => InspectionsVM,
            "Tracking" => TrackingVM,
            "TrackingDiagnostics" => TrackingDiagnosticsVM,
            "Finance" => FinanceVM,
            "Banking" => BankingVM,
            "Invoices" => InvoicesVM,
            "OfficeExpenses" => OfficeExpensesVM,
            "CompanyLedgers" => CompanyLedgersVM,
            "PriceComparison" => PriceComparisonVM,
            "Customers" => CustomersVM,
            "PartnerPortals" => PartnerPortalsVM,
            "Calculator" => CalculatorVM,
            "Documents" => DocumentsVM,
            "Communications" => CommunicationsVM,
            "AiCopilot" => AiCopilotVM,
            "McpServer" => McpServerVM,
            "CallAgent" => CallAgentVM,
            "Profile" => ProfileVM,
            "Analytics" => AnalyticsVM,
            "Settings" => SettingsVM,
            _ => DashboardVM
        };
    }
}

