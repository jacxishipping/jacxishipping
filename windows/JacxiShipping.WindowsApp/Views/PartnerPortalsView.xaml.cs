using JacxiShipping.WindowsApp.ViewModels;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;

namespace JacxiShipping.WindowsApp.Views;

public partial class PartnerPortalsView : UserControl
{
    public PartnerPortalsView()
    {
        InitializeComponent();
    }

    private void TogglePortal_Click(object sender, RoutedEventArgs e)
    {
        if (DataContext is PartnerPortalsViewModel vm && sender is FrameworkElement { Tag: { } item })
            vm.TogglePortalCommand.Execute(item);
    }
}

