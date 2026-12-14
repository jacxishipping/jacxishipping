namespace JacxiShipping.WindowsApp.Services;

/// <summary>
/// Delivers an out-of-app notification. Implementations must fail soft: a
/// notification problem must never interrupt cloud sync or the admin shell.
/// </summary>
public interface IToastNotificationService
{
    void Show(string title, string message, string type = "INFO");
}

/// <summary>No-op delivery used by headless hosts and unit tests.</summary>
public sealed class NoOpToastNotificationService : IToastNotificationService
{
    public static NoOpToastNotificationService Instance { get; } = new();

    public void Show(string title, string message, string type = "INFO")
    {
    }
}

/// <summary>
/// Tracks whether the desktop window is in the foreground. The Core view
/// model only needs a thread-safe snapshot at notification time.
/// </summary>
public interface IWindowActivationState
{
    bool IsActive { get; }
}

/// <summary>Activation source for hosts without a window (tests, CLI, headless).</summary>
public sealed class AlwaysActiveWindowActivationState : IWindowActivationState
{
    public static AlwaysActiveWindowActivationState Instance { get; } = new();

    public bool IsActive => true;
}