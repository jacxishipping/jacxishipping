using System.Runtime.InteropServices;
using System.Text;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Media;
using Windows.ApplicationModel.DataTransfer;

namespace JacxiShipping.WindowsApp.Services;

/// <summary>
/// WinUI 3 implementation of the desktop interaction service.
/// The Core contract is synchronous, so file pickers use the native common dialogs
/// and confirmations use the native message box; clipboard and theming use WinUI APIs.
/// </summary>
public class WinUiPlatformInteractionService : IPlatformInteractionService
{
    public bool IsDarkMode { get; private set; }

    public string? OpenFileDialog(string title, string filter)
    {
        var buffer = new StringBuilder(4096);
        var ofn = CreateDialog(title, filter, buffer);
        ofn.Flags |= OfnFileMustExist | OfnPathMustExist;
        return GetOpenFileNameW(ref ofn) ? buffer.ToString() : null;
    }

    public string? SaveFileDialog(string title, string filter, string defaultFileName)
    {
        var buffer = new StringBuilder(defaultFileName ?? string.Empty, 4096);
        var ofn = CreateDialog(title, filter, buffer);
        ofn.Flags |= OfnOverwritePrompt | OfnPathMustExist;
        return GetSaveFileNameW(ref ofn) ? buffer.ToString() : null;
    }

    private static OpenFileName CreateDialog(string title, string filter, StringBuilder buffer) => new()
    {
        lStructSize = Marshal.SizeOf<OpenFileName>(),
        hwndOwner = OwnerHandle(),
        lpstrFilter = ToNativeFilter(filter),
        lpstrFile = buffer,
        nMaxFile = buffer.Capacity,
        lpstrTitle = title,
        Flags = OfnExplorer | OfnNoChangeDir
    };

    private static string ToNativeFilter(string filter)
    {
        var parts = (filter ?? string.Empty).Split('|');
        var sb = new StringBuilder();
        foreach (var part in parts) sb.Append(part).Append('\0');
        sb.Append('\0');
        return sb.ToString();
    }

    public bool ConfirmAction(string title, string message, string confirmText = "Confirm", bool isDestructive = false)
    {
        var body = string.IsNullOrWhiteSpace(confirmText) ? message : $"{message}\n\nAction: {confirmText}";
        var flags = MbYesNo | (isDestructive ? MbIconWarning : MbIconQuestion) | MbSetForeground;
        return MessageBoxW(OwnerHandle(), body, title, flags) == IdYes;
    }

    public bool OpenPathWithShell(string pathOrUrl) => ShellLauncher.TryOpen(pathOrUrl);

    public void CopyToClipboard(string text)
    {
        try
        {
            var package = new DataPackage();
            package.SetText(text ?? string.Empty);
            Clipboard.SetContent(package);
        }
        catch
        {
            // Clipboard may be locked transiently by another Windows process
        }
    }

    public void SetThemeMode(bool isDarkMode)
    {
        IsDarkMode = isDarkMode;
        UiPreferences.DarkMode = isDarkMode;

        if (App.MainWindow?.Content is FrameworkElement root)
            root.RequestedTheme = isDarkMode ? ElementTheme.Dark : ElementTheme.Light;

        var res = Application.Current.Resources;
        if (res == null) return;

        if (isDarkMode)
        {
            UpdateBrush(res, "JacxiBackgroundBrush", "#0B1120");
            UpdateBrush(res, "JacxiPanelBrush", "#111827");
            UpdateBrush(res, "JacxiBorderBrush", "#1F2937");
            UpdateBrush(res, "JacxiBorderSubtleBrush", "#182235");
            UpdateBrush(res, "JacxiTextPrimaryBrush", "#F9FAFB");
            UpdateBrush(res, "JacxiTextSecondaryBrush", "#9CA3AF");
            UpdateBrush(res, "JacxiTextMutedBrush", "#9CA3AF");
            UpdateBrush(res, "JacxiGoldActiveBrush", "#FBBF24");
            UpdateBrush(res, "JacxiGoldLightBrush", "#292313");
            UpdateBrush(res, "JacxiGoldBorderBrush", "#57481D");
            UpdateBrush(res, "JacxiSuccessBrush", "#34D399");
            UpdateBrush(res, "JacxiSuccessBgBrush", "#052E16");
            UpdateBrush(res, "JacxiSuccessBorderBrush", "#166534");
            UpdateBrush(res, "JacxiWarningBrush", "#FBBF24");
            UpdateBrush(res, "JacxiWarningBgBrush", "#451A03");
            UpdateBrush(res, "JacxiWarningBorderBrush", "#92400E");
            UpdateBrush(res, "JacxiErrorBrush", "#F87171");
            UpdateBrush(res, "JacxiErrorBgBrush", "#450A0A");
            UpdateBrush(res, "JacxiErrorBorderBrush", "#991B1B");
            UpdateBrush(res, "JacxiInfoBrush", "#60A5FA");
            UpdateBrush(res, "JacxiInfoBgBrush", "#172554");
            UpdateBrush(res, "JacxiInfoBorderBrush", "#1E40AF");
        }
        else
        {
            UpdateBrush(res, "JacxiBackgroundBrush", "#F9FAFB");
            UpdateBrush(res, "JacxiPanelBrush", "#FFFFFF");
            UpdateBrush(res, "JacxiBorderBrush", "#E5E7EB");
            UpdateBrush(res, "JacxiBorderSubtleBrush", "#F3F4F6");
            UpdateBrush(res, "JacxiTextPrimaryBrush", "#1C1C1E");
            UpdateBrush(res, "JacxiTextSecondaryBrush", "#5F6368");
            UpdateBrush(res, "JacxiTextMutedBrush", "#6B7280");
            UpdateBrush(res, "JacxiGoldActiveBrush", "#8A6D1B");
            UpdateBrush(res, "JacxiGoldLightBrush", "#FEF9E7");
            UpdateBrush(res, "JacxiGoldBorderBrush", "#F3E5AB");
            UpdateBrush(res, "JacxiSuccessBrush", "#047857");
            UpdateBrush(res, "JacxiSuccessBgBrush", "#ECFDF5");
            UpdateBrush(res, "JacxiSuccessBorderBrush", "#A7F3D0");
            UpdateBrush(res, "JacxiWarningBrush", "#B45309");
            UpdateBrush(res, "JacxiWarningBgBrush", "#FFFBEB");
            UpdateBrush(res, "JacxiWarningBorderBrush", "#FDE68A");
            UpdateBrush(res, "JacxiErrorBrush", "#B91C1C");
            UpdateBrush(res, "JacxiErrorBgBrush", "#FEF2F2");
            UpdateBrush(res, "JacxiErrorBorderBrush", "#FECACA");
            UpdateBrush(res, "JacxiInfoBrush", "#1D4ED8");
            UpdateBrush(res, "JacxiInfoBgBrush", "#EFF6FF");
            UpdateBrush(res, "JacxiInfoBorderBrush", "#BFDBFE");
        }
    }

    private static void UpdateBrush(ResourceDictionary res, string key, string hex)
    {
        var color = ParseColor(hex);
        if (res.TryGetValue(key, out var value) && value is SolidColorBrush brush)
            brush.Color = color;
        else
            res[key] = new SolidColorBrush(color);
    }

    private static Windows.UI.Color ParseColor(string hex)
    {
        var h = hex.TrimStart('#');
        return Windows.UI.Color.FromArgb(255,
            System.Convert.ToByte(h[..2], 16),
            System.Convert.ToByte(h.Substring(2, 2), 16),
            System.Convert.ToByte(h.Substring(4, 2), 16));
    }

    private static nint OwnerHandle() => App.MainWindow is MainWindow w ? w.Handle : 0;

    // ---- Win32 interop ----

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct OpenFileName
    {
        public int lStructSize;
        public nint hwndOwner;
        public nint hInstance;
        [MarshalAs(UnmanagedType.LPWStr)] public string lpstrFilter;
        [MarshalAs(UnmanagedType.LPWStr)] public string? lpstrCustomFilter;
        public int nMaxCustFilter;
        public int nFilterIndex;
        [MarshalAs(UnmanagedType.LPWStr)] public StringBuilder lpstrFile;
        public int nMaxFile;
        [MarshalAs(UnmanagedType.LPWStr)] public string? lpstrFileTitle;
        public int nMaxFileTitle;
        [MarshalAs(UnmanagedType.LPWStr)] public string? lpstrInitialDir;
        [MarshalAs(UnmanagedType.LPWStr)] public string? lpstrTitle;
        public int Flags;
        public short nFileOffset;
        public short nFileExtension;
        [MarshalAs(UnmanagedType.LPWStr)] public string? lpstrDefExt;
        public nint lCustData;
        public nint lpfnHook;
        [MarshalAs(UnmanagedType.LPWStr)] public string? lpTemplateName;
        public nint pvReserved;
        public int dwReserved;
        public int flagsEx;
    }

    private const int OfnOverwritePrompt = 0x00000002;
    private const int OfnNoChangeDir = 0x00000008;
    private const int OfnPathMustExist = 0x00000800;
    private const int OfnFileMustExist = 0x00001000;
    private const int OfnExplorer = 0x00080000;

    private const uint MbYesNo = 0x00000004;
    private const uint MbIconQuestion = 0x00000020;
    private const uint MbIconWarning = 0x00000030;
    private const uint MbSetForeground = 0x00010000;
    private const int IdYes = 6;

    [DllImport("comdlg32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool GetOpenFileNameW(ref OpenFileName ofn);

    [DllImport("comdlg32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool GetSaveFileNameW(ref OpenFileName ofn);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int MessageBoxW(nint hWnd, string text, string caption, uint type);
}
