using System.Xml.Linq;
using JacxiShipping.WindowsApp.Services;

namespace JacxiShipping.WindowsApp.Tests;

public class LocalizationTests
{
    private static readonly string AppRoot = Path.Combine(
        FindRepoRoot(), "windows", "JacxiShipping.WindowsApp");

    private static readonly string[] Cultures = { "en-US", "tr-TR", "ar-SA", "fa-AF", "ps-AF" };

    private static string FindRepoRoot()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory is not null)
        {
            if (Directory.Exists(Path.Combine(directory.FullName, "windows", "JacxiShipping.WindowsApp")))
                return directory.FullName;
            directory = directory.Parent;
        }

        throw new DirectoryNotFoundException("Could not locate the repository root from the test output directory.");
    }

    [Theory]
    [InlineData("en-US", "en-US", false)]
    [InlineData("en-GB", "en-US", false)]
    [InlineData("tr", "tr-TR", false)]
    [InlineData("ar-EG", "ar-SA", true)]
    [InlineData("fa-IR", "fa-AF", true)]
    [InlineData("ps", "ps-AF", true)]
    [InlineData("de-DE", "en-US", false)]
    [InlineData("", "en-US", false)]
    [InlineData(null, "en-US", false)]
    public void Resolve_MapsExactLanguageFamiliesAndFallback(string? requested, string expected, bool rightToLeft)
    {
        var option = LanguageCatalog.Resolve(requested);

        Assert.Equal(expected, option.CultureName);
        Assert.Equal(rightToLeft, option.IsRightToLeft);
    }

    [Fact]
    public void SupportedLanguages_AreUniqueAndOnlyRtlWhereExpected()
    {
        Assert.Equal(Cultures, LanguageCatalog.Supported.Select(option => option.CultureName));
        Assert.Equal(
            new[] { "ar-SA", "fa-AF", "ps-AF" },
            LanguageCatalog.Supported.Where(option => option.IsRightToLeft).Select(option => option.CultureName));
    }

    [Fact]
    public void EveryXamlUid_HasAResourceAndEveryCultureHasTheSameKeys()
    {
        var resourceKeys = Cultures.ToDictionary(
            culture => culture,
            LoadResourceKeys,
            StringComparer.Ordinal);

        foreach (var culture in Cultures)
        {
            Assert.Equal(
                resourceKeys["en-US"].OrderBy(key => key, StringComparer.Ordinal),
                resourceKeys[culture].OrderBy(key => key, StringComparer.Ordinal));
        }

        var uids = LoadXamlUids().Distinct(StringComparer.Ordinal).ToArray();
        Assert.NotEmpty(uids);

        foreach (var uid in uids)
        {
            Assert.Contains(resourceKeys["en-US"], key =>
                key.StartsWith(uid + ".", StringComparison.Ordinal));
        }
    }

    private static HashSet<string> LoadResourceKeys(string culture)
    {
        var path = Path.Combine(AppRoot, "Strings", culture, "Resources.resw");
        Assert.True(File.Exists(path), $"Missing resource file: {path}");

        return XDocument.Load(path)
            .Root!
            .Elements("data")
            .Select(element => element.Attribute("name")?.Value)
            .Where(name => !string.IsNullOrWhiteSpace(name))
            .Select(name => name!)
            .ToHashSet(StringComparer.Ordinal);
    }

    private static IEnumerable<string> LoadXamlUids()
    {
        foreach (var path in Directory.EnumerateFiles(AppRoot, "*.xaml", SearchOption.AllDirectories))
        {
            if (path.Contains($"{Path.DirectorySeparatorChar}obj{Path.DirectorySeparatorChar}", StringComparison.OrdinalIgnoreCase) ||
                path.Contains($"{Path.DirectorySeparatorChar}bin{Path.DirectorySeparatorChar}", StringComparison.OrdinalIgnoreCase))
                continue;

            var document = XDocument.Load(path);
            foreach (var attribute in document.Descendants().Attributes()
                         .Where(attribute => attribute.Name.LocalName == "Uid" &&
                                             attribute.Name.NamespaceName == "http://schemas.microsoft.com/winfx/2006/xaml"))
            {
                yield return attribute.Value;
            }
        }
    }
}