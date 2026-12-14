using JacxiShipping.WindowsApp.ViewModels;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;

namespace JacxiShipping.WindowsApp.Views;

public partial class DashboardView : UserControl
{
    public DashboardView()
    {
        InitializeComponent();
    }

    private void NavigateAlert_Click(object sender, RoutedEventArgs e)
    {
        if (DataContext is DashboardViewModel vm && sender is FrameworkElement { Tag: { } target })
            vm.NavigateAlertCommand.Execute(target);
    }
}

