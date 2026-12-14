using System.ComponentModel;
using System.Runtime.CompilerServices;

namespace JacxiShipping.WindowsApp.ViewModels;

public abstract class ViewModelBase : INotifyPropertyChanged
{
    private bool _isLoading;
    private string _errorMessage = string.Empty;

    public event PropertyChangedEventHandler? PropertyChanged;

    public bool IsLoading
    {
        get => _isLoading;
        protected set => SetProperty(ref _isLoading, value);
    }

    public string ErrorMessage
    {
        get => _errorMessage;
        protected set
        {
            if (SetProperty(ref _errorMessage, value))
                OnPropertyChanged(nameof(HasError));
        }
    }

    public bool HasError => !string.IsNullOrWhiteSpace(ErrorMessage);

    protected bool RunGuarded(Action operation, string? errorContext = null)
    {
        IsLoading = true;
        ErrorMessage = string.Empty;
        try
        {
            operation();
            return true;
        }
        catch (Exception ex)
        {
            ErrorMessage = string.IsNullOrWhiteSpace(errorContext)
                ? ex.Message
                : $"{errorContext}: {ex.Message}";
            return false;
        }
        finally
        {
            IsLoading = false;
        }
    }

    public void ClearError() => ErrorMessage = string.Empty;

    protected virtual void OnPropertyChanged([CallerMemberName] string? propertyName = null)
    {
        PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(propertyName));
    }

    protected bool SetProperty<T>(ref T field, T value, [CallerMemberName] string? propertyName = null)
    {
        if (EqualityComparer<T>.Default.Equals(field, value)) return false;
        field = value;
        OnPropertyChanged(propertyName);
        return true;
    }
}