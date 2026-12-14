using JacxiShipping.WindowsApp.Services;
using JacxiShipping.WindowsApp.ViewModels;
using Xunit;

namespace JacxiShipping.WindowsApp.Tests;

public class OnboardingAndHelpTests
{
    private static AdminStoreService CreateIsolatedStore(out string path)
    {
        path = Path.Combine(Path.GetTempPath(), $"jacxi-onboarding-{Guid.NewGuid():N}.json");
        return new AdminStoreService(path);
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

    [Fact]
    public void FirstSignIn_StartsOnboarding_WhenItHasNotBeenSeen()
    {
        var store = CreateIsolatedStore(out var path);
        try
        {
            var onboarding = new InMemoryOnboardingStateStore();
            var main = new MainViewModel(store, onboardingStateStore: onboarding);

            Assert.False(main.IsOnboardingOpen);

            main.LoginCodeInput = "JX884910";
            main.SignInLocalCommand.Execute(null);

            Assert.True(main.IsAdminAuthenticated);
            Assert.True(main.IsOnboardingOpen);
            Assert.Equal("Step 1 of 3", main.OnboardingStepLabel);
            Assert.False(onboarding.HasSeenOnboarding);
        }
        finally
        {
            store.Dispose();
            Cleanup(path);
        }
    }

    [Fact]
    public void AdvancingThroughEveryStep_MarksOnboardingSeenAndCloses()
    {
        var store = CreateIsolatedStore(out var path);
        try
        {
            var onboarding = new InMemoryOnboardingStateStore();
            var main = new MainViewModel(store, onboardingStateStore: onboarding);
            main.StartOnboarding();

            Assert.Equal("Next", main.OnboardingPrimaryLabel);

            main.NextOnboardingCommand.Execute(null);
            Assert.Equal("Step 2 of 3", main.OnboardingStepLabel);
            Assert.True(main.IsOnboardingOpen);

            main.NextOnboardingCommand.Execute(null);
            Assert.Equal("Step 3 of 3", main.OnboardingStepLabel);
            Assert.Equal("Get started", main.OnboardingPrimaryLabel);

            main.NextOnboardingCommand.Execute(null);
            Assert.False(main.IsOnboardingOpen);
            Assert.True(onboarding.HasSeenOnboarding);
        }
        finally
        {
            store.Dispose();
            Cleanup(path);
        }
    }

    [Fact]
    public void SkippingOnboarding_MarksItSeen()
    {
        var store = CreateIsolatedStore(out var path);
        try
        {
            var onboarding = new InMemoryOnboardingStateStore();
            var main = new MainViewModel(store, onboardingStateStore: onboarding);
            main.StartOnboarding();

            main.SkipOnboardingCommand.Execute(null);

            Assert.False(main.IsOnboardingOpen);
            Assert.True(onboarding.HasSeenOnboarding);
        }
        finally
        {
            store.Dispose();
            Cleanup(path);
        }
    }

    [Fact]
    public void HelpDrawer_IsExclusiveAndContainsTopicsAndReleaseNotes()
    {
        var store = CreateIsolatedStore(out var path);
        try
        {
            var main = new MainViewModel(store);
            main.ToggleNotificationsCommand.Execute(null);
            Assert.True(main.IsNotificationsOpen);

            main.ToggleHelpCommand.Execute(null);

            Assert.True(main.IsHelpOpen);
            Assert.False(main.IsNotificationsOpen);
            Assert.False(main.IsCopilotDrawerOpen);
            Assert.True(main.IsDrawerOpen);
            Assert.NotEmpty(main.HelpTopics);
            Assert.NotEmpty(main.ReleaseNotes);

            main.ToggleHelpCommand.Execute(null);
            Assert.False(main.IsHelpOpen);
            Assert.False(main.IsDrawerOpen);
        }
        finally
        {
            store.Dispose();
            Cleanup(path);
        }
    }

    [Fact]
    public void ReplayFromHelp_StartsAtFirstStep_AndLockClosesOverlays()
    {
        var store = CreateIsolatedStore(out var path);
        try
        {
            var onboarding = new InMemoryOnboardingStateStore(hasSeenOnboarding: true);
            var main = new MainViewModel(store, onboardingStateStore: onboarding);
            main.ToggleHelpCommand.Execute(null);

            main.ReplayOnboardingCommand.Execute(null);

            Assert.False(main.IsHelpOpen);
            Assert.True(main.IsOnboardingOpen);
            Assert.Equal("Step 1 of 3", main.OnboardingStepLabel);

            main.LockSession();

            Assert.False(main.IsOnboardingOpen);
            Assert.False(main.IsDrawerOpen);
        }
        finally
        {
            store.Dispose();
            Cleanup(path);
        }
    }
}