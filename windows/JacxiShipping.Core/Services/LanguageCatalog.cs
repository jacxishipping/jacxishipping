using System.Globalization;

namespace JacxiShipping.WindowsApp.Services;

/// <summary>
/// The languages the admin suite ships with. Culture names are BCP-47 tags used
/// by both .NET culture handling and WinUI/MRT resource qualifiers.
/// </summary>
public sealed record LanguageOption(string CultureName, string DisplayName, bool IsRightToLeft);

public static class LanguageCatalog
{
    public const string DefaultCultureName = "en-US";

    public static IReadOnlyList<LanguageOption> Supported { get; } = new[]
    {
        new LanguageOption("en-US", "English", false),
        new LanguageOption("tr-TR", "Türkçe", false),
        new LanguageOption("ar-SA", "العربية", true),
        new LanguageOption("fa-AF", "دری", true),
        new LanguageOption("ps-AF", "پښتو", true)
    };

    /// <summary>
    /// Resolves a saved or system culture to a shipped language. Exact tags win,
    /// then the language family (for example ar-EG -> ar-SA), then English.
    /// </summary>
    public static LanguageOption Resolve(string? cultureName)
    {
        if (string.IsNullOrWhiteSpace(cultureName))
            return Supported[0];

        var normalized = cultureName.Trim();
        var exact = Supported.FirstOrDefault(option =>
            string.Equals(option.CultureName, normalized, StringComparison.OrdinalIgnoreCase));
        if (exact is not null)
            return exact;

        try
        {
            var requested = CultureInfo.GetCultureInfo(normalized);
            var byLanguage = Supported.FirstOrDefault(option =>
                string.Equals(
                    CultureInfo.GetCultureInfo(option.CultureName).TwoLetterISOLanguageName,
                    requested.TwoLetterISOLanguageName,
                    StringComparison.OrdinalIgnoreCase));
            if (byLanguage is not null)
                return byLanguage;
        }
        catch (CultureNotFoundException)
        {
            // Fall through to the default language.
        }

        return Supported[0];
    }

    /// <summary>Applies the culture to the current and future threads.</summary>
    public static void ApplyCulture(string? cultureName)
    {
        var culture = CultureInfo.GetCultureInfo(Resolve(cultureName).CultureName);
        CultureInfo.DefaultThreadCurrentCulture = culture;
        CultureInfo.DefaultThreadCurrentUICulture = culture;
        CultureInfo.CurrentCulture = culture;
        CultureInfo.CurrentUICulture = culture;
    }
}