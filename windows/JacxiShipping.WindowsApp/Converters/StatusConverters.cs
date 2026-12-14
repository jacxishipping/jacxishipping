using Microsoft.UI;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Data;
using Microsoft.UI.Xaml.Media;
using JacxiShipping.WindowsApp.Models;

namespace JacxiShipping.WindowsApp.Converters;

public class StatusToBrushConverter : IValueConverter
{
    public object Convert(object value, Type targetType, object parameter, string language)
    {
        if (value is ShipmentStatus status)
        {
            return status switch
            {
                ShipmentStatus.Delivered => Lookup("JacxiSuccessBrush", Colors.Green),
                ShipmentStatus.InTransit => Lookup("JacxiInfoBrush", Colors.DodgerBlue),
                ShipmentStatus.ContainerLoaded => Lookup("JacxiInfoBrush", Colors.DodgerBlue),
                ShipmentStatus.VehicleReceived => Lookup("JacxiGoldActiveBrush", Colors.DarkGoldenrod),
                ShipmentStatus.Booked => Lookup("JacxiTextSecondaryBrush", Colors.Gray),
                ShipmentStatus.CustomsHold => Lookup("JacxiWarningBrush", Colors.Orange),
                ShipmentStatus.CustomsCleared => Lookup("JacxiSuccessBrush", Colors.Green),
                _ => Lookup("JacxiTextSecondaryBrush", Colors.Gray)
            };
        }
        return Lookup("JacxiTextSecondaryBrush", Colors.Gray);
    }

    public object ConvertBack(object value, Type targetType, object parameter, string language) => throw new NotImplementedException();

    protected static Brush Lookup(string key, Windows.UI.Color fallback)
        => Application.Current.Resources.TryGetValue(key, out var res) && res is Brush brush
            ? brush
            : new SolidColorBrush(fallback);
}

public class StatusToBackgroundConverter : IValueConverter
{
    public object Convert(object value, Type targetType, object parameter, string language)
    {
        if (value is ShipmentStatus status)
        {
            return status switch
            {
                ShipmentStatus.Delivered => Lookup("JacxiSuccessBgBrush", Colors.Honeydew),
                ShipmentStatus.InTransit => Lookup("JacxiInfoBgBrush", Colors.AliceBlue),
                ShipmentStatus.ContainerLoaded => Lookup("JacxiInfoBgBrush", Colors.AliceBlue),
                ShipmentStatus.VehicleReceived => Lookup("JacxiGoldLightBrush", Colors.LightYellow),
                ShipmentStatus.Booked => Lookup("JacxiBorderSubtleBrush", Colors.LightGray),
                ShipmentStatus.CustomsHold => Lookup("JacxiWarningBgBrush", Colors.LemonChiffon),
                ShipmentStatus.CustomsCleared => Lookup("JacxiSuccessBgBrush", Colors.Honeydew),
                _ => Lookup("JacxiBorderSubtleBrush", Colors.LightGray)
            };
        }
        return Lookup("JacxiBorderSubtleBrush", Colors.LightGray);
    }

    public object ConvertBack(object value, Type targetType, object parameter, string language) => throw new NotImplementedException();

    private static Brush Lookup(string key, Windows.UI.Color fallback)
        => Application.Current.Resources.TryGetValue(key, out var res) && res is Brush brush
            ? brush
            : new SolidColorBrush(fallback);
}

public class StatusToBorderConverter : IValueConverter
{
    public object Convert(object value, Type targetType, object parameter, string language)
    {
        if (value is ShipmentStatus status)
        {
            return status switch
            {
                ShipmentStatus.Delivered => Lookup("JacxiSuccessBorderBrush", Colors.LightGreen),
                ShipmentStatus.InTransit => Lookup("JacxiInfoBorderBrush", Colors.LightBlue),
                ShipmentStatus.ContainerLoaded => Lookup("JacxiInfoBorderBrush", Colors.LightBlue),
                ShipmentStatus.VehicleReceived => Lookup("JacxiGoldBorderBrush", Colors.Goldenrod),
                ShipmentStatus.Booked => Lookup("JacxiBorderBrush", Colors.Silver),
                ShipmentStatus.CustomsHold => Lookup("JacxiWarningBorderBrush", Colors.Gold),
                ShipmentStatus.CustomsCleared => Lookup("JacxiSuccessBorderBrush", Colors.LightGreen),
                _ => Lookup("JacxiBorderBrush", Colors.Silver)
            };
        }
        return Lookup("JacxiBorderBrush", Colors.Silver);
    }

    public object ConvertBack(object value, Type targetType, object parameter, string language) => throw new NotImplementedException();

    private static Brush Lookup(string key, Windows.UI.Color fallback)
        => Application.Current.Resources.TryGetValue(key, out var res) && res is Brush brush
            ? brush
            : new SolidColorBrush(fallback);
}

