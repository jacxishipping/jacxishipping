using System.Runtime.InteropServices;
using JacxiShipping.WindowsApp.Services;
using Microsoft.UI.Windowing;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Media;
using Windows.ApplicationModel.DataTransfer;
using Windows.Graphics;

namespace JacxiShipping.WindowsApp;

public sealed partial class MainWindow : Window
{
    public MainWindow()
    {
        InitializeComponent();
        Title = "JACXI Shipping — Admin Suite";

        var (width, height) = UiPreferences.WindowSize;
        AppWindow.Resize(new SizeInt32(width, height));

        // Only restore a position that is still reachable (a monitor may be gone).
        if (UiPreferences.WindowPosition is { } position && IsOnScreen(position.X, position.Y, width, height))
            AppWindow.Move(new PointInt32(position.X, position.Y));

        if (Content is FrameworkElement root)
        {
            root.FlowDirection = LanguageRuntime.Current.IsRightToLeft
                ? FlowDirection.RightToLeft
                : FlowDirection.LeftToRight;
            if (UiPreferences.DarkMode)
                root.RequestedTheme = ElementTheme.Dark;
        }

        AppWindow.Closing += (sender, _) =>
            UiPreferences.SaveWindowBounds(sender.Position.X, sender.Position.Y, sender.Size.Width, sender.Size.Height);

        var icon = System.IO.Path.Combine(AppContext.BaseDirectory, "Assets", "jacxi.ico");
        if (System.IO.File.Exists(icon)) AppWindow.SetIcon(icon);
    }

    internal nint Handle => WinRT.Interop.WindowNative.GetWindowHandle(this);

    private static bool IsOnScreen(int x, int y, int width, int height)
    {
        try
        {
            var work = DisplayArea.GetFromPoint(new PointInt32(x + 40, y + 40), DisplayAreaFallback.Primary).WorkArea;
            return x < work.X + work.Width - 80 &&
                   x + width > work.X + 80 &&
                   y < work.Y + work.Height - 80 &&
                   y + height > work.Y + 80;
        }
        catch
        {
            return false;
        }
    }
}
