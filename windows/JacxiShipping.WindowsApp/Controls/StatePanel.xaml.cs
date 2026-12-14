using System.Windows.Input;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;

namespace JacxiShipping.WindowsApp.Controls;

/// <summary>
/// Shared loading / empty / error surface used by the data views.
/// It collapses itself when there is nothing to report, so it can be layered
/// over a DataGrid or list without affecting the normal state.
/// </summary>
public sealed partial class StatePanel : UserControl
{
    public static readonly DependencyProperty IsLoadingProperty =
        DependencyProperty.Register(nameof(IsLoading), typeof(bool), typeof(StatePanel),
            new PropertyMetadata(false, OnStateChanged));

    public static readonly DependencyProperty IsEmptyProperty =
        DependencyProperty.Register(nameof(IsEmpty), typeof(bool), typeof(StatePanel),
            new PropertyMetadata(false, OnStateChanged));

    public static readonly DependencyProperty ErrorMessageProperty =
        DependencyProperty.Register(nameof(ErrorMessage), typeof(string), typeof(StatePanel),
            new PropertyMetadata(string.Empty, OnErrorMessageChanged));

    public static readonly DependencyProperty LoadingTextProperty =
        DependencyProperty.Register(nameof(LoadingText), typeof(string), typeof(StatePanel),
            new PropertyMetadata("Loading…", OnStateChanged));

    public static readonly DependencyProperty EmptyTitleProperty =
        DependencyProperty.Register(nameof(EmptyTitle), typeof(string), typeof(StatePanel),
            new PropertyMetadata("Nothing here yet", OnStateChanged));

    public static readonly DependencyProperty EmptyMessageProperty =
        DependencyProperty.Register(nameof(EmptyMessage), typeof(string), typeof(StatePanel),
            new PropertyMetadata(string.Empty, OnStateChanged));

    public static readonly DependencyProperty ErrorTitleProperty =
        DependencyProperty.Register(nameof(ErrorTitle), typeof(string), typeof(StatePanel),
            new PropertyMetadata("Something went wrong", OnStateChanged));

    public static readonly DependencyProperty RetryCommandProperty =
        DependencyProperty.Register(nameof(RetryCommand), typeof(ICommand), typeof(StatePanel),
            new PropertyMetadata(null, OnStateChanged));

    public static readonly DependencyProperty ShowEmptyProperty =
        DependencyProperty.Register(nameof(ShowEmpty), typeof(bool), typeof(StatePanel),
            new PropertyMetadata(false));

    private bool _errorDismissed;

    public bool IsLoading
    {
        get => (bool)GetValue(IsLoadingProperty);
        set => SetValue(IsLoadingProperty, value);
    }

    public bool IsEmpty
    {
        get => (bool)GetValue(IsEmptyProperty);
        set => SetValue(IsEmptyProperty, value);
    }

    public string ErrorMessage
    {
        get => (string)GetValue(ErrorMessageProperty);
        set => SetValue(ErrorMessageProperty, value);
    }

    public string LoadingText
    {
        get => (string)GetValue(LoadingTextProperty);
        set => SetValue(LoadingTextProperty, value);
    }

    public string EmptyTitle
    {
        get => (string)GetValue(EmptyTitleProperty);
        set => SetValue(EmptyTitleProperty, value);
    }

    public string EmptyMessage
    {
        get => (string)GetValue(EmptyMessageProperty);
        set => SetValue(EmptyMessageProperty, value);
    }

    public string ErrorTitle
    {
        get => (string)GetValue(ErrorTitleProperty);
        set => SetValue(ErrorTitleProperty, value);
    }

    public ICommand? RetryCommand
    {
        get => (ICommand?)GetValue(RetryCommandProperty);
        set => SetValue(RetryCommandProperty, value);
    }

    public bool ShowEmpty
    {
        get => (bool)GetValue(ShowEmptyProperty);
        private set => SetValue(ShowEmptyProperty, value);
    }

    public StatePanel()
    {
        InitializeComponent();
        Refresh();
    }

    private static void OnStateChanged(DependencyObject d, DependencyPropertyChangedEventArgs e)
        => ((StatePanel)d).Refresh();

    private static void OnErrorMessageChanged(DependencyObject d, DependencyPropertyChangedEventArgs e)
    {
        var panel = (StatePanel)d;
        panel._errorDismissed = false;
        panel.Refresh();
    }

    private void ErrorBar_Closed(InfoBar sender, InfoBarClosedEventArgs args)
    {
        if (args.Reason == InfoBarCloseReason.CloseButton)
        {
            _errorDismissed = true;
            Refresh();
        }
    }

    private void RetryButton_Click(object sender, RoutedEventArgs e)
    {
        _errorDismissed = false;
        var command = RetryCommand;
        if (command is not null && command.CanExecute(null))
            command.Execute(null);
        else
            Refresh();
    }

    private void Refresh()
    {
        if (Root is null) return;

        var hasError = !_errorDismissed && !string.IsNullOrWhiteSpace(ErrorMessage);
        var showEmpty = IsEmpty && !IsLoading && !hasError;

        ShowEmpty = showEmpty;

        LoadingTextBlock.Text = LoadingText;
        EmptyTitleBlock.Text = EmptyTitle;
        EmptyMessageBlock.Text = EmptyMessage;
        EmptyMessageBlock.Visibility = string.IsNullOrWhiteSpace(EmptyMessage) ? Visibility.Collapsed : Visibility.Visible;

        ErrorBar.Title = ErrorTitle;
        ErrorBar.Message = ErrorMessage;
        ErrorBar.IsOpen = hasError;
        RetryButton.Visibility = RetryCommand is null ? Visibility.Collapsed : Visibility.Visible;

        LoadingPanel.Visibility = IsLoading ? Visibility.Visible : Visibility.Collapsed;
        EmptyPanel.Visibility = showEmpty ? Visibility.Visible : Visibility.Collapsed;
        Root.Visibility = IsLoading || hasError || showEmpty ? Visibility.Visible : Visibility.Collapsed;
    }
}