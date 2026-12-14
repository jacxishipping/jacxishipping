using JacxiShipping.WindowsApp.ViewModels;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;

namespace JacxiShipping.WindowsApp.Views;

public partial class GatePassesView : UserControl
{
    public GatePassesView()
    {
        InitializeComponent();
    }

    private void CompleteGatePass_Click(object sender, RoutedEventArgs e)
    {
        if (DataContext is GatePassesViewModel vm && sender is FrameworkElement { Tag: { } item })
            vm.CompleteGatePassCommand.Execute(item);
    }
}

