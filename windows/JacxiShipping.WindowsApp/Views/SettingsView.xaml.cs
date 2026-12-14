using JacxiShipping.WindowsApp.Services;
using JacxiShipping.WindowsApp.ViewModels;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;

namespace JacxiShipping.WindowsApp.Views;

public partial class SettingsView : UserControl
{
    private bool _isInitializingLanguage = true;

    public SettingsView()
    {
        InitializeComponent();

        LanguageComboBox.DisplayMemberPath = nameof(LanguageOption.DisplayName);
        LanguageComboBox.SelectedValuePath = nameof(LanguageOption.CultureName);
        LanguageComboBox.ItemsSource = LanguageCatalog.Supported;
        LanguageComboBox.SelectedValue = LanguageRuntime.Current.CultureName;
        Loaded += (_, _) => _isInitializingLanguage = false;
    }

    private void LanguageComboBox_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (_isInitializingLanguage) return;
        if (LanguageComboBox.SelectedItem is LanguageOption option)
            LanguageRuntime.SelectLanguage(option.CultureName);
    }

    private void AdminPasswordBox_PasswordChanged(object sender, RoutedEventArgs e)
    {
        if (DataContext is SettingsViewModel viewModel && sender is PasswordBox passwordBox)
            viewModel.AdminPassword = passwordBox.Password;
    }

    private void RevealPasswordToggle_Click(object sender, RoutedEventArgs e)
    {
        var reveal = RevealPasswordToggle.IsChecked == true;
        AdminPasswordBox.PasswordRevealMode = reveal ? PasswordRevealMode.Visible : PasswordRevealMode.Hidden;
        RevealPasswordToggle.Content = reveal ? "Hide" : "Show";
    }
}
