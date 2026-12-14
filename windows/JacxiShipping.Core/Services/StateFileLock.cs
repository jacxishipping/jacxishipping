using System.Text;

namespace JacxiShipping.WindowsApp.Services;

/// <summary>
/// Holds an exclusive, process-lifetime lease on the local state file so that two
/// JACXI processes can never load, mutate and save the same encrypted state/outbox.
/// The OS releases the lease automatically if the process exits unexpectedly.
/// </summary>
public sealed class StateFileLock : IDisposable
{
    private readonly FileStream _stream;
    private bool _disposed;

    private StateFileLock(FileStream stream)
    {
        _stream = stream;
    }

    public static StateFileLock Acquire(string statePath)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(statePath);

        var lockPath = statePath + ".lock";
        var directory = Path.GetDirectoryName(lockPath);
        if (!string.IsNullOrWhiteSpace(directory)) Directory.CreateDirectory(directory);

        FileStream stream;
        try
        {
            stream = new FileStream(
                lockPath,
                FileMode.OpenOrCreate,
                FileAccess.ReadWrite,
                FileShare.None,
                bufferSize: 1,
                FileOptions.WriteThrough);

            var lease = Encoding.UTF8.GetBytes(
                $"{Environment.ProcessId}|{Environment.MachineName}|{DateTime.UtcNow:O}");
            stream.SetLength(0);
            stream.Write(lease);
            stream.Flush(flushToDisk: true);
        }
        catch (IOException ex)
        {
            throw new StateFileLockedException(statePath, ex);
        }

        return new StateFileLock(stream);
    }

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;
        _stream.Dispose();
    }
}

/// <summary>Raised when another JACXI process already owns the local state file.</summary>
public sealed class StateFileLockedException : IOException
{
    public StateFileLockedException(string statePath, Exception inner)
        : base("JACXI Shipping is already running and using this data file. Close the other window and try again.", inner)
    {
        StatePath = statePath;
    }

    public string StatePath { get; }
}
