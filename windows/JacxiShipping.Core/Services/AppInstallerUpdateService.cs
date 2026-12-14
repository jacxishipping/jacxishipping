using System.Text.RegularExpressions;
using System.Xml.Linq;
using JacxiShipping.WindowsApp.Models;

namespace JacxiShipping.WindowsApp.Services;

/// <summary>
/// Checks the App Installer (.appinstaller) feed that ships alongside the MSIX
/// package and prepares the feed file for App Installer to consume.
/// </summary>
public class AppInstallerUpdateService : IAutoUpdateService
{
    public const string DefaultFeedUrl =
        "https://github.com/jacxishipping/jacxishipping/releases/latest/download/JacxiShipping.appinstaller";

    private static readonly HttpClient SharedHttp = new() { Timeout = TimeSpan.FromSeconds(15) };

    private readonly HttpClient _http;
    private readonly string _feedUrl;

    public AppInstallerUpdateService(string? feedUrl = null, HttpClient? httpClient = null)
    {
        var configured = Environment.GetEnvironmentVariable("JACXI_APPINSTALLER_URL");
        _feedUrl = string.IsNullOrWhiteSpace(feedUrl)
            ? (string.IsNullOrWhiteSpace(configured) ? DefaultFeedUrl : configured.Trim())
            : feedUrl.Trim();
        _http = httpClient ?? SharedHttp;
    }

    public string FeedUrl => _feedUrl;

    public async Task<AppUpdateCheckResult> CheckForUpdatesAsync(string? currentVersion = null)
    {
        currentVersion = string.IsNullOrWhiteSpace(currentVersion)
            ? AutoUpdateService.GetCurrentVersion()
            : currentVersion.Trim();
        try
        {
            using var resp = await _http.GetAsync(_feedUrl);
            if (!resp.IsSuccessStatusCode)
            {
                return new AppUpdateCheckResult
                {
                    CurrentVersion = currentVersion,
                    UpdateAvailable = false,
                    ReleaseUrl = _feedUrl,
                    Message = $"Could not check for updates: the App Installer feed returned HTTP {(int)resp.StatusCode}."
                };
            }

            var xml = await resp.Content.ReadAsStringAsync();
            return Parse(xml, currentVersion, _feedUrl);
        }
        catch (Exception ex)
        {
            return new AppUpdateCheckResult
            {
                CurrentVersion = currentVersion,
                UpdateAvailable = false,
                ReleaseUrl = _feedUrl,
                Message = $"Update check unavailable (offline or feed unreachable): {ex.Message}"
            };
        }
    }

    /// <summary>
    /// Downloads the feed to a local .appinstaller file so the shell can hand it
    /// to App Installer (the ms-appinstaller protocol is disabled by default on
    /// current Windows versions). Returns null when the feed cannot be fetched.
    /// </summary>
    public async Task<string?> PrepareInstallerAsync(AppUpdateCheckResult update)
    {
        if (update is not { UpdateAvailable: true }) return null;
        try
        {
            using var resp = await _http.GetAsync(_feedUrl);
            if (!resp.IsSuccessStatusCode) return null;

            var xml = await resp.Content.ReadAsStringAsync();
            if (!TryReadMainPackage(xml, out var mainPackage) || mainPackage == null) return null;
            if (string.IsNullOrWhiteSpace(mainPackage.Attribute("Uri")?.Value)) return null;

            var directory = Path.Combine(Path.GetTempPath(), "JacxiShipping", "update");
            Directory.CreateDirectory(directory);
            var path = Path.Combine(directory, "JacxiShipping.appinstaller");
            await File.WriteAllTextAsync(path, xml);
            return path;
        }
        catch (Exception)
        {
            return null;
        }
    }

    /// <summary>
    /// Parses an .appinstaller document. Kept side-effect free for unit testing.
    /// </summary>
    public static AppUpdateCheckResult Parse(string xml, string currentVersion, string feedUrl)
    {
        currentVersion = string.IsNullOrWhiteSpace(currentVersion)
            ? AutoUpdateService.FallbackVersion
            : currentVersion.Trim();
        var releaseUrl = string.IsNullOrWhiteSpace(feedUrl) ? DefaultFeedUrl : feedUrl;

        if (!TryReadMainPackage(xml, out var mainPackage) || mainPackage == null)
        {
            return Unavailable(currentVersion, releaseUrl,
                "Could not read the App Installer feed. Try again later or download the update from the release page.");
        }

        var packageUri = mainPackage.Attribute("Uri")?.Value;
        if (string.IsNullOrWhiteSpace(packageUri))
        {
            return Unavailable(currentVersion, releaseUrl,
                "The App Installer feed is missing the package download URI.");
        }

        var versionText = mainPackage.Attribute("Version")?.Value?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(versionText))
        {
            return Unavailable(currentVersion, releaseUrl,
                "The App Installer feed is missing the package version.");
        }

        var isNewer = AutoUpdateService.IsNewerVersion(versionText, currentVersion);
        var latest = ToDisplayVersion(versionText);
        return new AppUpdateCheckResult
        {
            CurrentVersion = currentVersion,
            LatestTag = $"v{latest}",
            ReleaseUrl = releaseUrl,
            UpdateAvailable = isNewer,
            Message = isNewer
                ? $"Version {latest} is ready to install through App Installer."
                : $"Up to date (v{currentVersion})."
        };
    }

    private static AppUpdateCheckResult Unavailable(string currentVersion, string releaseUrl, string message) => new()
    {
        CurrentVersion = currentVersion,
        UpdateAvailable = false,
        ReleaseUrl = releaseUrl,
        Message = message
    };

    private static bool TryReadMainPackage(string xml, out XElement? mainPackage)
    {
        mainPackage = null;
        try
        {
            var doc = XDocument.Parse(xml);
            mainPackage = doc.Descendants().FirstOrDefault(e => e.Name.LocalName == "MainPackage");
            return mainPackage != null;
        }
        catch (Exception)
        {
            return false;
        }
    }

    private static string ToDisplayVersion(string raw)
    {
        var match = Regex.Match(raw, @"\d+(\.\d+)*");
        if (match.Success && Version.TryParse(match.Value, out var version))
        {
            return version.Revision > 0
                ? $"{version.Major}.{version.Minor}.{version.Build}.{version.Revision}"
                : $"{version.Major}.{version.Minor}.{version.Build}";
        }
        return raw.Trim().TrimStart('v', 'V');
    }
}