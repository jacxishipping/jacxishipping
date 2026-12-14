using System.Net;
using JacxiShipping.WindowsApp.Models;
using JacxiShipping.WindowsApp.Services;
using JacxiShipping.WindowsApp.ViewModels;
using Xunit;

namespace JacxiShipping.WindowsApp.Tests;

public class AppInstallerUpdateTests
{
    private const string FeedUrl = "https://example.com/JacxiShipping.appinstaller";

    private static string Feed(string version, string packageUri = "https://example.com/JacxiShipping-Admin-3.2.0-x64.msix") => $"""
        <?xml version="1.0" encoding="utf-8"?>
        <AppInstaller xmlns="http://schemas.microsoft.com/appx/appinstaller/2018" Uri="{FeedUrl}" Version="{version}">
          <MainPackage Name="JacxiShipping.WindowsApp" Version="{version}" Publisher="CN=JACXI Shipping LLC" ProcessorArchitecture="x64" Uri="{packageUri}" />
          <UpdateSettings>
            <OnLaunch HoursBetweenUpdateChecks="8" ShowPrompt="true" UpdateBlocksActivation="false" />
            <AutomaticBackgroundTask />
          </UpdateSettings>
        </AppInstaller>
        """;

    [Fact]
    public void Parse_NewerPackageVersion_ReportsUpdateAvailable()
    {
        var result = AppInstallerUpdateService.Parse(Feed("3.2.0.0"), "3.1.0", FeedUrl);

        Assert.True(result.UpdateAvailable);
        Assert.Equal("3.1.0", result.CurrentVersion);
        Assert.Equal("v3.2.0", result.LatestTag);
        Assert.Equal(FeedUrl, result.ReleaseUrl);
        Assert.Contains("3.2.0", result.Message);
    }

    [Fact]
    public void Parse_SameVersion_ReportsUpToDate()
    {
        var result = AppInstallerUpdateService.Parse(Feed("3.1.0.0"), "3.1.0", FeedUrl);

        Assert.False(result.UpdateAvailable);
        Assert.Equal("v3.1.0", result.LatestTag);
        Assert.Contains("Up to date", result.Message);
    }

    [Fact]
    public void Parse_MalformedXml_ReturnsFriendlyFailure()
    {
        var result = AppInstallerUpdateService.Parse("<not-xml", "3.1.0", FeedUrl);

        Assert.False(result.UpdateAvailable);
        Assert.Equal(FeedUrl, result.ReleaseUrl);
        Assert.Contains("Could not read", result.Message);
    }

    [Fact]
    public void Parse_MissingPackageUri_ReturnsFriendlyFailure()
    {
        var result = AppInstallerUpdateService.Parse(Feed("3.2.0.0", packageUri: ""), "3.1.0", FeedUrl);

        Assert.False(result.UpdateAvailable);
        Assert.Contains("download URI", result.Message);
    }

    [Fact]
    public void Settings_CheckUpdates_EnablesInstallAndOpensPreparedFeed()
    {
        var path = Path.Combine(Path.GetTempPath(), $"jacxi-update-{Guid.NewGuid():N}.json");
        var store = new AdminStoreService(path);
        try
        {
            var platform = new HeadlessPlatformInteractionService();
            var updater = new FakeUpdateService
            {
                CheckResult = new AppUpdateCheckResult
                {
                    UpdateAvailable = true,
                    CurrentVersion = "3.1.0",
                    LatestTag = "v3.2.0",
                    ReleaseUrl = FeedUrl,
                    Message = "Version 3.2.0 is ready to install through App Installer."
                },
                InstallerTarget = @"C:\Temp\JacxiShipping.appinstaller"
            };
            var viewModel = new SettingsViewModel(store, new JacxiCloudClient(), platform, updateService: updater);

            Assert.False(viewModel.IsUpdateAvailable);
            Assert.False(viewModel.InstallUpdateCommand.CanExecute(null));

            viewModel.CheckUpdatesCommand.Execute(null);

            Assert.True(viewModel.IsUpdateAvailable);
            Assert.True(viewModel.InstallUpdateCommand.CanExecute(null));
            Assert.Equal(updater.CheckResult.Message, viewModel.UpdateStatus);

            viewModel.InstallUpdateCommand.Execute(null);

            Assert.Equal(updater.InstallerTarget, platform.LastOpenedPath);
        }
        finally
        {
            try { if (File.Exists(path)) File.Delete(path); } catch (IOException) { }
        }
    }

    [Fact]
    public void Settings_InstallWithoutCheck_DoesNotOpenAnything()
    {
        var path = Path.Combine(Path.GetTempPath(), $"jacxi-update-{Guid.NewGuid():N}.json");
        var store = new AdminStoreService(path);
        try
        {
            var platform = new HeadlessPlatformInteractionService();
            var viewModel = new SettingsViewModel(store, new JacxiCloudClient(), platform, updateService: new FakeUpdateService());

            viewModel.InstallUpdateCommand.Execute(null);

            Assert.Null(platform.LastOpenedPath);
            Assert.Contains("Check for updates", viewModel.UpdateStatus);
        }
        finally
        {
            try { if (File.Exists(path)) File.Delete(path); } catch (IOException) { }
        }
    }

    [Fact]
    public async Task CheckForUpdates_HttpFailure_ReturnsFriendlyMessage()
    {
        using var http = new HttpClient(new StubHttpMessageHandler(_ => new HttpResponseMessage(HttpStatusCode.InternalServerError)));
        var service = new AppInstallerUpdateService(FeedUrl, http);

        var result = await service.CheckForUpdatesAsync("3.1.0");

        Assert.False(result.UpdateAvailable);
        Assert.Contains("HTTP 500", result.Message);
    }

    [Fact]
    public async Task PrepareInstaller_DownloadsFeedToLocalFile()
    {
        using var http = new HttpClient(new StubHttpMessageHandler(_ => new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(Feed("3.2.0.0"))
        }));
        var service = new AppInstallerUpdateService(FeedUrl, http);
        var update = AppInstallerUpdateService.Parse(Feed("3.2.0.0"), "3.1.0", FeedUrl);

        var path = await service.PrepareInstallerAsync(update);

        Assert.NotNull(path);
        try
        {
            Assert.True(File.Exists(path));
            Assert.Contains("MainPackage", await File.ReadAllTextAsync(path!));
        }
        finally
        {
            if (path != null && File.Exists(path)) File.Delete(path);
        }
    }

    [Fact]
    public async Task PrepareInstaller_WithoutAvailableUpdate_DoesNotDownload()
    {
        var handler = new StubHttpMessageHandler(_ => new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(Feed("3.2.0.0"))
        });
        using var http = new HttpClient(handler);
        var service = new AppInstallerUpdateService(FeedUrl, http);
        var update = new AppUpdateCheckResult { UpdateAvailable = false, ReleaseUrl = FeedUrl };

        var path = await service.PrepareInstallerAsync(update);

        Assert.Null(path);
        Assert.Equal(0, handler.RequestCount);
    }

    private sealed class StubHttpMessageHandler : HttpMessageHandler
    {
        private readonly Func<HttpRequestMessage, HttpResponseMessage> _handler;

        public StubHttpMessageHandler(Func<HttpRequestMessage, HttpResponseMessage> handler) => _handler = handler;

        public int RequestCount { get; private set; }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            RequestCount++;
            return Task.FromResult(_handler(request));
        }
    }

    private sealed class FakeUpdateService : IAutoUpdateService
    {
        public AppUpdateCheckResult CheckResult { get; set; } = new();
        public string? InstallerTarget { get; set; }

        public Task<AppUpdateCheckResult> CheckForUpdatesAsync(string? currentVersion = null)
            => Task.FromResult(CheckResult);

        public Task<string?> PrepareInstallerAsync(AppUpdateCheckResult update)
            => Task.FromResult(InstallerTarget);
    }
}