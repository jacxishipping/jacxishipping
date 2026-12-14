using System.Text.RegularExpressions;
using System.Xml.Linq;

namespace JacxiShipping.WindowsApp.Tests;

public class XamlAccessibilityTests
{
    private static readonly string ViewsRoot = Path.Combine(FindRepoRoot(), "windows", "JacxiShipping.WindowsApp", "Views");

    private static string FindRepoRoot()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory is not null)
        {
            if (Directory.Exists(Path.Combine(directory.FullName, "windows", "JacxiShipping.WindowsApp", "Views")))
                return directory.FullName;
            directory = directory.Parent;
        }

        throw new DirectoryNotFoundException("Could not locate the repository root from the test output directory.");
    }

    private static IEnumerable<(string Name, XDocument Document)> LoadViews()
    {
        foreach (var path in Directory.EnumerateFiles(ViewsRoot, "*.xaml", SearchOption.AllDirectories))
            yield return (Path.GetFileName(path), XDocument.Load(path));
    }

    [Fact]
    public void EveryView_HasExactlyOneLevelOneHeading()
    {
        foreach (var (name, document) in LoadViews())
        {
            var headings = document.Descendants()
                .Count(element => element.Attribute("AutomationProperties.HeadingLevel")?.Value == "Level1");

            Assert.True(headings == 1, $"{name} should expose exactly one level-1 heading, but exposes {headings}.");
        }
    }

    [Fact]
    public void DynamicStatusAndErrorText_IsAnnounced()
    {
        var statusBinding = new Regex(@"\{(?:Binding|x:Bind)[^}]*(StatusMessage|StatusNotice|ErrorMessage|SuccessMessage|Error)", RegexOptions.Compiled);

        foreach (var (name, document) in LoadViews())
        {
            foreach (var textBlock in document.Descendants().Where(element => element.Name.LocalName == "TextBlock"))
            {
                var text = textBlock.Attribute("Text")?.Value ?? string.Empty;
                var match = statusBinding.Match(text);
                if (!match.Success)
                    continue;

                var liveSetting = textBlock.Attribute("AutomationProperties.LiveSetting")?.Value;
                var expected = match.Value.Contains("Error", StringComparison.Ordinal) ? "Assertive" : "Polite";

                Assert.Equal(expected, liveSetting);
            }
        }
    }

    [Fact]
    public void InteractiveControls_ExposeAccessibleNames()
    {
        var controlsRequiringNames = new HashSet<string>(StringComparer.Ordinal)
        {
            "AutoSuggestBox", "ComboBox", "DataGrid", "ListView", "NumberBox", "PasswordBox", "Slider", "TextBox"
        };

        foreach (var (name, document) in LoadViews())
        {
            foreach (var element in document.Descendants().Where(element => controlsRequiringNames.Contains(element.Name.LocalName)))
            {
                var accessibleName = element.Attribute("AutomationProperties.Name")?.Value;
                var header = element.Attribute("Header")?.Value;

                Assert.False(
                    string.IsNullOrWhiteSpace(accessibleName) && string.IsNullOrWhiteSpace(header),
                    $"{name}: <{element.Name.LocalName}> needs AutomationProperties.Name or a Header.");
            }
        }
    }

    [Fact]
    public void Buttons_AreNotEmpty()
    {
        foreach (var (name, document) in LoadViews())
        {
            foreach (var button in document.Descendants().Where(element => element.Name.LocalName == "Button"))
            {
                var content = button.Attribute("Content")?.Value;
                var accessibleName = button.Attribute("AutomationProperties.Name")?.Value;
                var hasElementContent = button.Elements().Any();

                Assert.False(
                    string.IsNullOrWhiteSpace(content) && string.IsNullOrWhiteSpace(accessibleName) && !hasElementContent,
                    $"{name}: a <Button> has no content and no accessible name.");
            }
        }
    }

    [Fact]
    public void DecorativeIcons_AreHiddenFromAssistiveTechnology()
    {
        var iconTypes = new HashSet<string>(StringComparer.Ordinal) { "FontIcon", "PathIcon", "SymbolIcon" };

        foreach (var (name, document) in LoadViews())
        {
            foreach (var icon in document.Descendants().Where(element => iconTypes.Contains(element.Name.LocalName)))
            {
                if (!string.IsNullOrWhiteSpace(icon.Attribute("AutomationProperties.Name")?.Value) ||
                    icon.Attribute("AutomationProperties.AccessibilityView")?.Value == "Raw")
                    continue;

                var describedByAncestor = icon.Ancestors().Any(ancestor =>
                    !string.IsNullOrWhiteSpace(ancestor.Attribute("AutomationProperties.Name")?.Value) ||
                    (ancestor.Name.LocalName == "Button" && !string.IsNullOrWhiteSpace(ancestor.Attribute("Content")?.Value)));

                Assert.True(describedByAncestor, $"{name}: decorative <{icon.Name.LocalName}> should be hidden with AccessibilityView=\"Raw\".");
            }
        }
    }
}