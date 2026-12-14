using Microsoft.UI.Xaml;
using Microsoft.Windows.AppNotifications;
using Microsoft.Windows.AppNotifications.Builder;

namespace JacxiShipping.WindowsApp.Services;

/// <summary>
/// Keeps a thread-safe snapshot of whether the main window is in the foreground
/// so the view model can decide whether an in-app notification needs a toast.
/// </summary>
public sealed class WindowActivationTracker : IWindowActivationState
{
    private volatile bool _isActive = true;

    public bool IsActive => _isActive;

    public void Attach(Window window)
    {
        window.Activated += (_, args) =>
            _isActive = args.WindowActivationState != WindowActivationState.Deactivated;
    }
}

/// <summary>
/// WinUI toast delivery through the Windows App SDK. Every operation fails soft:
/// notifications are optional and must never take down the admin shell.
/// </summary>
public sealed class WindowsToastNotificationService : IToastNotificationService, IDisposable
{
    private bool _registered;

    /// <summary>Raised on a background thread when the operator clicks a toast.</summary>
    public event Action? NotificationActivated;

    public bool IsRegistered => _registered;

    public void Register()
    {
        if (_registered) return;
        try
        {
            if (!AppNotificationManager.IsSupported()) return;
            var manager = AppNotificationManager.Default;

            // Subscribe before Register so an activation racing startup is not lost.
            manager.NotificationInvoked += OnNotificationInvoked;
            manager.Register();
            _registered = true;
        }
        catch
        {
            // Unsupported (elevated session, no identity) or registration failed.
        }
    }

    public void Show(string title, string message, string type = "INFO")
    {
        if (!_registered) return;
        try
        {
            var notification = new AppNotificationBuilder()
                .AddText(title)
                .AddText(message)
                .AddArgument("action", "open-notifications")
                .BuildNotification();
            AppNotificationManager.Default.Show(notification);
        }
        catch
        {
            // Best-effort delivery.
        }
    }

    private void OnNotificationInvoked(AppNotificationManager sender, AppNotificationActivatedEventArgs args)
        => NotificationActivated?.Invoke();

    public void Dispose()
    {
        if (!_registered) return;
        _registered = false;
        try
        {
            var manager = AppNotificationManager.Default;
            manager.NotificationInvoked -= OnNotificationInvoked;
            manager.Unregister();
        }
        catch
        {
            // Shutdown is best-effort.
        }
    }
}