using Microsoft.UI;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.UI.Xaml.Media;
using JacxiShipping.WindowsApp.Models;

namespace JacxiShipping.WindowsApp.Controls;

public sealed partial class StatusBadge : UserControl
{
    public static readonly DependencyProperty StatusProperty =
        DependencyProperty.Register(nameof(Status), typeof(ShipmentStatus), typeof(StatusBadge),
            new PropertyMetadata(ShipmentStatus.Booked, OnStatusChanged));

    public ShipmentStatus Status
    {
        get => (ShipmentStatus)GetValue(StatusProperty);
        set => SetValue(StatusProperty, value);
    }

    public StatusBadge()
    {
        InitializeComponent();
        UpdateAppearance();
    }

    private static void OnStatusChanged(DependencyObject d, DependencyPropertyChangedEventArgs e)
    {
        if (d is StatusBadge badge) badge.UpdateAppearance();
    }

    private void UpdateAppearance()
    {
        Brush bgBrush, borderBrush, textBrush;
        string label;

        switch (Status)
        {
            case ShipmentStatus.Delivered:
                bgBrush = Resource("JacxiSuccessBgBrush", Colors.Honeydew);
                borderBrush = Resource("JacxiSuccessBorderBrush", Colors.LightGreen);
                textBrush = Resource("JacxiSuccessBrush", Colors.Green);
                label = "Delivered";
                break;
            case ShipmentStatus.InTransit:
                bgBrush = Resource("JacxiInfoBgBrush", Colors.AliceBlue);
                borderBrush = Resource("JacxiInfoBorderBrush", Colors.LightBlue);
                textBrush = Resource("JacxiInfoBrush", Colors.DodgerBlue);
                label = "In Transit";
                break;
            case ShipmentStatus.ContainerLoaded:
                bgBrush = Resource("JacxiInfoBgBrush", Colors.AliceBlue);
                borderBrush = Resource("JacxiInfoBorderBrush", Colors.LightBlue);
                textBrush = Resource("JacxiInfoBrush", Colors.DodgerBlue);
                label = "Container Loaded";
                break;
            case ShipmentStatus.VehicleReceived:
                bgBrush = Resource("JacxiGoldLightBrush", Colors.LightYellow);
                borderBrush = Resource("JacxiGoldBorderBrush", Colors.Goldenrod);
                textBrush = Resource("JacxiGoldActiveBrush", Colors.DarkGoldenrod);
                label = "Vehicle Received";
                break;
            case ShipmentStatus.CustomsHold:
                bgBrush = Resource("JacxiWarningBgBrush", Colors.LemonChiffon);
                borderBrush = Resource("JacxiWarningBorderBrush", Colors.Gold);
                textBrush = Resource("JacxiWarningBrush", Colors.Orange);
                label = "Customs Hold";
                break;
            case ShipmentStatus.CustomsCleared:
                bgBrush = Resource("JacxiSuccessBgBrush", Colors.Honeydew);
                borderBrush = Resource("JacxiSuccessBorderBrush", Colors.LightGreen);
                textBrush = Resource("JacxiSuccessBrush", Colors.Green);
                label = "Customs Cleared";
                break;
            case ShipmentStatus.Booked:
            default:
                bgBrush = Resource("JacxiBorderSubtleBrush", Colors.LightGray);
                borderBrush = Resource("JacxiBorderBrush", Colors.Silver);
                textBrush = Resource("JacxiTextSecondaryBrush", Colors.Gray);
                label = "Booked";
                break;
        }

        BadgeBorder.Background = bgBrush;
        BadgeBorder.BorderBrush = borderBrush;
        StatusDot.Fill = textBrush;
        StatusLabel.Foreground = textBrush;
        StatusLabel.Text = label;
    }

    internal static Brush Resource(string key, Windows.UI.Color fallback)
        => Application.Current.Resources.TryGetValue(key, out var res) && res is Brush brush
            ? brush
            : new SolidColorBrush(fallback);
}

