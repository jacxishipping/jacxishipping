namespace JacxiShipping.WindowsApp.Services;

internal sealed class UiPreferencesOnboardingStateStore : IOnboardingStateStore
{
    public bool HasSeenOnboarding => UiPreferences.HasSeenOnboarding;

    public void MarkSeen() => UiPreferences.HasSeenOnboarding = true;
}