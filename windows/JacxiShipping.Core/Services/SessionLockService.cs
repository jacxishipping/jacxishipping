namespace JacxiShipping.WindowsApp.Services;

/// <summary>
/// Tracks operator activity and requests a UI lock after a period of idleness.
/// The clock is injectable so the policy can be unit-tested without a dispatcher.
/// </summary>
public sealed class SessionLockService
{
    public static readonly TimeSpan DefaultIdleTimeout = TimeSpan.FromMinutes(15);

    private readonly object _gate = new();
    private readonly Func<DateTimeOffset> _clock;
    private DateTimeOffset _lastActivityAt;
    private bool _isLocked;

    /// <summary>Raised once when idleness crosses the timeout. Invoked outside the internal lock.</summary>
    public event Action? LockRequested;

    public SessionLockService(TimeSpan? idleTimeout = null, Func<DateTimeOffset>? clock = null)
    {
        IdleTimeout = idleTimeout ?? DefaultIdleTimeout;
        if (IdleTimeout <= TimeSpan.Zero)
            throw new ArgumentOutOfRangeException(nameof(idleTimeout), "Idle timeout must be positive.");
        _clock = clock ?? (() => DateTimeOffset.UtcNow);
        _lastActivityAt = _clock();
    }

    public TimeSpan IdleTimeout { get; set; }

    public bool IsLocked
    {
        get { lock (_gate) return _isLocked; }
    }

    public DateTimeOffset LastActivityAt
    {
        get { lock (_gate) return _lastActivityAt; }
    }

    public TimeSpan IdleFor
    {
        get
        {
            lock (_gate)
            {
                var idle = _clock() - _lastActivityAt;
                return idle < TimeSpan.Zero ? TimeSpan.Zero : idle;
            }
        }
    }

    public TimeSpan TimeUntilLock
    {
        get
        {
            lock (_gate)
            {
                if (_isLocked) return TimeSpan.Zero;
                var remaining = IdleTimeout - (_clock() - _lastActivityAt);
                return remaining < TimeSpan.Zero ? TimeSpan.Zero : remaining;
            }
        }
    }

    /// <summary>Records pointer/keyboard activity. Ignored while locked.</summary>
    public void RecordActivity()
    {
        lock (_gate)
        {
            if (_isLocked) return;
            _lastActivityAt = _clock();
        }
    }

    /// <summary>Returns true when this call triggered the idle lock.</summary>
    public bool CheckIdle()
    {
        Action? notify;
        lock (_gate)
        {
            if (_isLocked) return false;
            if (_clock() - _lastActivityAt < IdleTimeout) return false;
            _isLocked = true;
            notify = LockRequested;
        }

        notify?.Invoke();
        return true;
    }

    /// <summary>Locks immediately without raising <see cref="LockRequested"/> (manual lock).</summary>
    public void Lock()
    {
        lock (_gate) _isLocked = true;
    }

    /// <summary>Clears the lock and restarts the idle window after a successful sign-in.</summary>
    public void Unlock()
    {
        lock (_gate)
        {
            _isLocked = false;
            _lastActivityAt = _clock();
        }
    }
}
