using System.Runtime.InteropServices;
using JacxiShipping.WindowsApp.Services;
using Microsoft.UI.Xaml;
using Microsoft.Windows.AppLifecycle;

namespace JacxiShipping.WindowsApp;

public partial class App : Application
{
    private const string SingleInstanceKey = "JacxiShipping.AdminSuite";
    private readonly CrashLogger _crashLogger = new();
    private readonly StartupProfiler _startup = new();
    private AppInstance? _mainInstance;

    public static Window? MainWindow { get; private set; }

    /// <summary>Toast delivery created before the window so the page can consume it.</summary>
    public static WindowsToastNotificationService? ToastNotifications { get; private set; }

    /// <summary>Foreground snapshot shared with the view model.</summary>
    public static WindowActivationTracker? WindowActivation { get; private set; }

    public App()
    {
        // Culture and MRT language must be set before XAML resources are loaded.
        LanguageRuntime.ApplySavedLanguage();
        InitializeComponent();

        UnhandledException += OnUnhandledException;
        AppDomain.CurrentDomain.UnhandledException += OnDomainUnhandledException;
        TaskScheduler.UnobservedTaskException += OnUnobservedTaskException;
        _startup.Mark("app-ctor");
    }

    protected override async void OnLaunched(LaunchActivatedEventArgs args)
    {
        _startup.Mark("launch");
        // WinUI recommends AppInstance for single-instancing: a second launch is
        // redirected to the running window instead of racing it on the state file.
        _mainInstance = AppInstance.FindOrRegisterForKey(SingleInstanceKey);
        if (!_mainInstance.IsCurrent)
        {
            try
            {
                var activationArgs = AppInstance.GetCurrent().GetActivatedEventArgs();
                await _mainInstance.RedirectActivationToAsync(activationArgs);
            }
            finally
            {
                _startup.Mark("redirected");
                _startup.Flush();
                Environment.Exit(0);
            }
            return;
        }

        _mainInstance.Activated += OnMainInstanceActivated;
        _startup.Mark("single-instance");

        try
        {
            // MainPage is created inside MainWindow, so the notification services
            // must exist before the window is constructed.
            ToastNotifications = new WindowsToastNotificationService();
            ToastNotifications.NotificationActivated += OnNotificationActivated;
            WindowActivation = new WindowActivationTracker();
            _startup.Mark("services");

            var activation = AppInstance.GetCurrent().GetActivatedEventArgs();
            var openNotifications = activation.Kind == ExtendedActivationKind.AppNotification;

            MainWindow = new MainWindow();
            _startup.Mark("window");
            WindowActivation.Attach(MainWindow);
            MainWindow.Closed += OnMainWindowClosed;
            MainWindow.Activate();
            _startup.Mark("activated");

            ToastNotifications.Register();
            _startup.Mark("notifications");

            if (openNotifications && MainWindow.Content is MainPage page)
                page.OpenNotificationsDrawer();

            _startup.Mark("ready");
            _startup.Flush();
        }
        catch (Exception ex) when (FindStateLock(ex) is not null)
        {
            MessageBoxW(IntPtr.Zero, FindStateLock(ex)!.Message, "JACXI Shipping", 0x00000010);
            Exit();
        }
    }

    private void OnMainInstanceActivated(object? sender, AppActivationArguments args)
    {
        MainWindow?.DispatcherQueue.TryEnqueue(() =>
        {
            if (MainWindow is null) return;
            MainWindow.Activate();
            var hwnd = WinRT.Interop.WindowNative.GetWindowHandle(MainWindow);
            ShowWindow(hwnd, 9); // SW_RESTORE
            SetForegroundWindow(hwnd);
            if (args.Kind == ExtendedActivationKind.AppNotification && MainWindow.Content is MainPage page)
                page.OpenNotificationsDrawer();
        });
    }

    private void OnNotificationActivated()
    {
        var window = MainWindow;
        if (window is null) return;

        window.DispatcherQueue.TryEnqueue(() =>
        {
            if (MainWindow is null) return;
            MainWindow.Activate();
            var hwnd = WinRT.Interop.WindowNative.GetWindowHandle(MainWindow);
            ShowWindow(hwnd, 9); // SW_RESTORE
            SetForegroundWindow(hwnd);
            if (MainWindow.Content is MainPage page)
                page.OpenNotificationsDrawer();
        });
    }

    private void OnMainWindowClosed(object sender, WindowEventArgs args)
        => ToastNotifications?.Dispose();

    private void OnUnhandledException(object sender, Microsoft.UI.Xaml.UnhandledExceptionEventArgs e)
    {
        var logPath = _crashLogger.TryLog("WinUI", e.Exception);
        var details = logPath is null
            ? "JACXI Shipping hit an unexpected error and needs to close."
            : $"JACXI Shipping hit an unexpected error and needs to close.{Environment.NewLine}{Environment.NewLine}Diagnostics were saved to:{Environment.NewLine}{logPath}";
        MessageBoxW(IntPtr.Zero, details, "JACXI Shipping", 0x00000010);
        e.Handled = true;
        Exit();
    }

    private void OnDomainUnhandledException(object sender, System.UnhandledExceptionEventArgs e)
    {
        if (e.ExceptionObject is Exception exception)
            _crashLogger.TryLog("AppDomain", exception);
    }

    private void OnUnobservedTaskException(object? sender, UnobservedTaskExceptionEventArgs e)
    {
        _crashLogger.TryLog("TaskScheduler", e.Exception);
        e.SetObserved();
    }

    private static StateFileLockedException? FindStateLock(Exception ex)
    {
        for (Exception? current = ex; current is not null; current = current.InnerException)
        {
            if (current is StateFileLockedException locked) return locked;
        }
        return null;
    }

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int MessageBoxW(IntPtr hWnd, string text, string caption, uint type);

    [DllImport("user32.dll")]
    private static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

    [DllImport("user32.dll")]
    private static extern bool SetForegroundWindow(IntPtr hWnd);
}
