using JacxiShipping.WindowsApp.ViewModels;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;

namespace JacxiShipping.WindowsApp.Views;

public partial class ContainersView : UserControl
{
    public ContainersView()
    {
        InitializeComponent();
    }

    private void AssignShipment_Click(object sender, RoutedEventArgs e)
    {
        if (DataContext is ContainersViewModel vm && sender is FrameworkElement { Tag: { } item })
            vm.AssignShipmentCommand.Execute(item);
    }
}

