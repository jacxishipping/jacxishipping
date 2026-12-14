using JacxiShipping.WindowsApp.ViewModels;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using JacxiShipping.WindowsApp.Models;

namespace JacxiShipping.WindowsApp.Views;

public partial class DocumentsView : UserControl
{
    public DocumentsView()
    {
        InitializeComponent();
    }

    private void ExportDocument_Click(object sender, RoutedEventArgs e)
    {
        if (DataContext is DocumentsViewModel vm && sender is FrameworkElement { Tag: DocumentItem doc })
        {
            vm.SelectedDocument = doc;
            vm.ExportTextCommand.Execute(null);
        }
    }
}

