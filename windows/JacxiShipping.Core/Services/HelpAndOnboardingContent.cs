namespace JacxiShipping.WindowsApp.Services;

public sealed record OnboardingStep(string Glyph, string Title, string Body);

public sealed record HelpTopic(string Title, string Body);

public sealed record ReleaseNote(string Version, string Date, string Summary);

public interface IOnboardingStateStore
{
    bool HasSeenOnboarding { get; }
    void MarkSeen();
}

public sealed class InMemoryOnboardingStateStore : IOnboardingStateStore
{
    public InMemoryOnboardingStateStore(bool hasSeenOnboarding = false)
        => HasSeenOnboarding = hasSeenOnboarding;

    public bool HasSeenOnboarding { get; private set; }

    public void MarkSeen() => HasSeenOnboarding = true;
}

/// <summary>
/// Static operator-facing guidance. Kept in Core so the content can be tested
/// independently of the WinUI shell.
/// </summary>
public static class HelpAndOnboardingContent
{
    public static IReadOnlyList<OnboardingStep> OnboardingSteps { get; } = new[]
    {
        new OnboardingStep(
            "\uE80F",
            "Welcome to JACXI Admin",
            "Run shipments, containers, finance, customers and tracking from one desktop workspace. Data is saved locally and syncs whenever a cloud session is available."),
        new OnboardingStep(
            "\uE753",
            "Work online or offline",
            "If the connection drops, keep working. Queued changes stay on this device and sync automatically when you are back online."),
        new OnboardingStep(
            "\uE72E",
            "Your session is protected",
            "The admin suite locks after inactivity. Use your 8-character login code to unlock it; 'Keep me signed in' is optional on trusted devices.")
    };

    public static IReadOnlyList<HelpTopic> HelpTopics { get; } = new[]
    {
        new HelpTopic(
            "Keyboard shortcuts",
            "Ctrl+K focuses global search, Ctrl+B toggles the sidebar, F5 refreshes the active view, and Esc closes open drawers."),
        new HelpTopic(
            "Offline and sync",
            "The header shows whether you are online, how many changes are queued, and whether the cloud rejected anything. Queued changes are saved on this device."),
        new HelpTopic(
            "Rejected changes",
            "Open Settings & Sync to review, retry, dismiss or export changes that the cloud permanently rejected."),
        new HelpTopic(
            "Session lock",
            "The suite locks after 15 minutes of inactivity. Your DPAPI-protected token can only auto-unlock when 'Keep me signed in' is enabled."),
        new HelpTopic(
            "Need more help?",
            "Contact your JACXI administrator or email support@jacxishipping.com with the time of the issue and any crash log path shown by the app.")
    };

    public static IReadOnlyList<ReleaseNote> ReleaseNotes { get; } = new[]
    {
        new ReleaseNote(
            "3.1.0",
            "December 2026",
            "Multilingual and RTL support, live connectivity messaging, saved filters, inline validation, crash diagnostics, hardened state-file locking, and session idle lock."),
        new ReleaseNote(
            "3.0.0",
            "September 2026",
            "WinUI 3 desktop admin suite with shipments, containers, finance, customer management, tracking, documents and cloud sync.")
    };
}