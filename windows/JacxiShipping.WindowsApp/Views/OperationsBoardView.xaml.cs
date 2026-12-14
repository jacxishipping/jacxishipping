using JacxiShipping.WindowsApp.ViewModels;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;

namespace JacxiShipping.WindowsApp.Views;

public partial class OperationsBoardView : UserControl
{
    public OperationsBoardView()
    {
        InitializeComponent();
    }

    private void AdvanceStage_Click(object sender, RoutedEventArgs e)
    {
        if (DataContext is OperationsBoardViewModel vm && sender is FrameworkElement { Tag: { } item })
            vm.AdvanceStageCommand.Execute(item);
    }
}

