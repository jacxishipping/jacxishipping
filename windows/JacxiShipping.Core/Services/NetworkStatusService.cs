namespace JacxiShipping.WindowsApp.Services;

/// <summary>
/// Supplies the desktop shell with real connectivity changes without coupling the
/// Core project to Windows.Networking.Connectivity.
/// </summary>
public interface INetworkStatusService
{
    bool IsOnline { get; }
    event EventHandler<NetworkStatusChangedEventArgs>? StatusChanged;
}

public sealed class NetworkStatusChangedEventArgs : EventArgs
{
    public NetworkStatusChangedEventArgs(bool isOnline) => IsOnline = isOnline;

    public bool IsOnline { get; }
}

/// <summary>
/// Deterministic connectivity source for headless hosts and unit tests.
/// </summary>
public sealed class FixedNetworkStatusService : INetworkStatusService
{
    private volatile bool _isOnline;

    public FixedNetworkStatusService(bool isOnline = true) => _isOnline = isOnline;

    public bool IsOnline => _isOnline;

    public event EventHandler<NetworkStatusChangedEventArgs>? StatusChanged;

    public void SetOnline(bool isOnline)
    {
        if (_isOnline == isOnline) return;
        _isOnline = isOnline;
        StatusChanged?.Invoke(this, new NetworkStatusChangedEventArgs(isOnline));
    }
}