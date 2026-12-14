using JacxiShipping.WindowsApp.Services;
using JacxiShipping.WindowsApp.ViewModels;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.UI.Xaml.Input;
using Windows.System;

namespace JacxiShipping.WindowsApp;

public sealed partial class MainPage : UserControl
{
    private static readonly TimeSpan IdleCheckInterval = TimeSpan.FromSeconds(20);

    private readonly DispatcherTimer _idleTimer;
    private readonly WindowsNetworkStatusService _networkStatus = new();
    private bool _userToggledSidebar;

    public MainViewModel ViewModel { get; }

    public MainPage()
    {
        InitializeComponent();
        var platform = new WinUiPlatformInteractionService();
        platform.SetThemeMode(UiPreferences.DarkMode);
        ViewModel = new MainViewModel(
            new AdminStoreService(),
            platform,
            savedFilterStore: new JsonSavedFilterStore(),
            networkStatusService: _networkStatus,
            onboardingStateStore: new UiPreferencesOnboardingStateStore(),
            toastNotificationService: App.ToastNotifications,
            windowActivationState: App.WindowActivation);
        DataContext = ViewModel;

        // The window does not exist until after this page is constructed; re-apply
        // once loaded so RequestedTheme is set on the live visual tree too.
        Loaded += (_, _) => platform.SetThemeMode(UiPreferences.DarkMode);
        Unloaded += (_, _) => _networkStatus.Dispose();

        _idleTimer = new DispatcherTimer { Interval = IdleCheckInterval };
        _idleTimer.Tick += (_, _) => ViewModel.CheckIdleLock();
        _idleTimer.Start();

        // handledEventsToo: inner controls may swallow input before it bubbles.
        AddHandler(PointerPressedEvent, new PointerEventHandler((_, _) => ViewModel.RecordUserActivity()), true);
        AddHandler(PointerMovedEvent, new PointerEventHandler((_, _) => ViewModel.RecordUserActivity()), true);
        AddHandler(PointerWheelChangedEvent, new PointerEventHandler((_, _) => ViewModel.RecordUserActivity()), true);
        AddHandler(KeyDownEvent, new KeyEventHandler((_, _) => ViewModel.RecordUserActivity()), true);
    }

    /// <summary>Opens the notification drawer, e.g. when a toast is clicked.</summary>
    public void OpenNotificationsDrawer()
    {
        if (!ViewModel.IsNotificationsOpen) ViewModel.ToggleNotificationsCommand.Execute(null);
    }

    private void MainPage_SizeChanged(object sender, SizeChangedEventArgs e)
    {
        var width = e.NewSize.Width;

        // Keep the navigation usable by auto-collapsing it to an icon rail.
        if (!_userToggledSidebar)
            ViewModel.IsSidebarCollapsed = width < 1160;

        // Progressive disclosure keeps the header from crowding at compact widths.
        if (BreadcrumbPanel is not null)
            BreadcrumbPanel.Visibility = width < 1080 ? Visibility.Collapsed : Visibility.Visible;

        if (GlobalSearchBox is not null)
            GlobalSearchBox.Width = width < 980 ? 180 : 250;

        if (WebPortalButton is not null)
            WebPortalButton.Visibility = width < 900 ? Visibility.Collapsed : Visibility.Visible;

        if (CopilotLabel is not null)
            CopilotLabel.Visibility = width < 1020 ? Visibility.Collapsed : Visibility.Visible;
    }

    private void GlobalSearchBox_KeyDown(object sender, KeyRoutedEventArgs e)
    {
        if (e.Key != VirtualKey.Enter) return;
        ViewModel.GlobalSearchCommand.Execute(null);
        e.Handled = true;
    }

    private void LoginCode_KeyDown(object sender, KeyRoutedEventArgs e)
    {
        if (e.Key != VirtualKey.Enter) return;
        ViewModel.SignInLocalCommand.Execute(null);
        e.Handled = true;
    }

    private void FocusSearch_Invoked(KeyboardAccelerator sender, KeyboardAcceleratorInvokedEventArgs args)
    {
        GlobalSearchBox.Focus(FocusState.Programmatic);
        GlobalSearchBox.SelectAll();
        args.Handled = true;
    }

    private void ToggleSidebar_Invoked(KeyboardAccelerator sender, KeyboardAcceleratorInvokedEventArgs args)
    {
        _userToggledSidebar = true;
        ViewModel.ToggleSidebarCommand.Execute(null);
        args.Handled = true;
    }

    private void Refresh_Invoked(KeyboardAccelerator sender, KeyboardAcceleratorInvokedEventArgs args)
    {
        ViewModel.RefreshAllCommand.Execute(null);
        args.Handled = true;
    }

    private void CloseDrawers_Invoked(KeyboardAccelerator sender, KeyboardAcceleratorInvokedEventArgs args)
    {
        ViewModel.IsNotificationsOpen = false;
        ViewModel.IsCopilotDrawerOpen = false;
        ViewModel.IsHelpOpen = false;
    }

    private void DrawerScrim_Tapped(object sender, TappedRoutedEventArgs e)
    {
        ViewModel.IsNotificationsOpen = false;
        ViewModel.IsCopilotDrawerOpen = false;
        ViewModel.IsHelpOpen = false;
        e.Handled = true;
    }
}