using System.Globalization;
using Microsoft.UI.Xaml;
using Microsoft.Windows.Globalization;

namespace JacxiShipping.WindowsApp.Services;

/// <summary>
/// Bridges the platform-neutral language catalog to WinUI: persisted preference,
/// MRT language override, and the root layout direction.
/// </summary>
internal static class LanguageRuntime
{
    public static LanguageOption Current =>
        LanguageCatalog.Resolve(UiPreferences.Language ?? CultureInfo.CurrentUICulture.Name);

    /// <summary>Must run before App.InitializeComponent so XAML resources load in the selected language.</summary>
    public static void ApplySavedLanguage()
    {
        var option = Current;
        LanguageCatalog.ApplyCulture(option.CultureName);
        SetPrimaryLanguageOverride(option.CultureName);
    }

    public static void SelectLanguage(string cultureName)
    {
        var option = LanguageCatalog.Resolve(cultureName);
        UiPreferences.Language = option.CultureName;
        LanguageCatalog.ApplyCulture(option.CultureName);
        SetPrimaryLanguageOverride(option.CultureName);

        // Existing x:Uid text needs a restart, but mirroring can apply immediately.
        ApplyFlowDirection(option);
    }

    public static void ApplyFlowDirection() => ApplyFlowDirection(Current);

    private static void ApplyFlowDirection(LanguageOption option)
    {
        if (App.MainWindow?.Content is FrameworkElement root)
            root.FlowDirection = option.IsRightToLeft ? FlowDirection.RightToLeft : FlowDirection.LeftToRight;
    }

    private static void SetPrimaryLanguageOverride(string cultureName)
    {
        try
        {
            ApplicationLanguages.PrimaryLanguageOverride = cultureName;
        }
        catch
        {
            // Older Windows builds may not support an in-process language override;
            // the .NET culture still drives formatting and date/number behavior.
        }
    }
}