using Windows.Networking.Connectivity;

namespace JacxiShipping.WindowsApp.Services;

/// <summary>
/// WinUI/WinRT connectivity source. NetworkStatusChanged can fire on a worker
/// thread; the view model marshals the resulting property updates to the UI thread.
/// </summary>
internal sealed class WindowsNetworkStatusService : INetworkStatusService, IDisposable
{
    private volatile bool _isOnline;
    private bool _disposed;

    public WindowsNetworkStatusService()
    {
        _isOnline = Probe();
        NetworkInformation.NetworkStatusChanged += OnNetworkStatusChanged;
    }

    public bool IsOnline => _isOnline;

    public event EventHandler<NetworkStatusChangedEventArgs>? StatusChanged;

    private void OnNetworkStatusChanged(object sender)
    {
        var isOnline = Probe();
        if (_disposed || isOnline == _isOnline) return;
        _isOnline = isOnline;
        StatusChanged?.Invoke(this, new NetworkStatusChangedEventArgs(isOnline));
    }

    private static bool Probe()
    {
        try
        {
            var profile = NetworkInformation.GetInternetConnectionProfile();
            if (profile is null) return false;

            var level = profile.GetNetworkConnectivityLevel();
            return level is NetworkConnectivityLevel.InternetAccess
                or NetworkConnectivityLevel.ConstrainedInternetAccess;
        }
        catch
        {
            // Connectivity APIs can be unavailable in restricted hosts. Prefer
            // assuming online so a probe failure never blocks cloud sync.
            return true;
        }
    }

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;
        NetworkInformation.NetworkStatusChanged -= OnNetworkStatusChanged;
    }
}