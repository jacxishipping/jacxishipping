using System.Diagnostics;
using System.Reflection;
using System.Text;

namespace JacxiShipping.WindowsApp.Services;

/// <summary>
/// Opt-in startup timing. Disabled unless JACXI_STARTUP_PROFILE=1 so normal
/// launches pay nothing; when enabled it appends one line per launch to the
/// diagnostics log. Never throws: profiling must not affect startup.
/// </summary>
public sealed class StartupProfiler
{
    private readonly Stopwatch _clock = Stopwatch.StartNew();
    private readonly List<string> _marks = new();
    private readonly string _directory;

    public StartupProfiler(bool? enabled = null, string? directory = null)
    {
        IsEnabled = enabled ?? string.Equals(
            Environment.GetEnvironmentVariable("JACXI_STARTUP_PROFILE"),
            "1",
            StringComparison.Ordinal);
        _directory = directory ?? Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "JacxiShipping",
            "logs");
    }

    public bool IsEnabled { get; }

    /// <summary>Records the elapsed milliseconds since construction for a phase.</summary>
    public void Mark(string phase)
    {
        if (!IsEnabled || string.IsNullOrWhiteSpace(phase)) return;
        _marks.Add($"{phase}={_clock.ElapsedMilliseconds}ms");
    }

    /// <summary>Appends the collected marks to startup.log. Returns the path, or null.</summary>
    public string? Flush()
    {
        if (!IsEnabled) return null;
        try
        {
            Directory.CreateDirectory(_directory);
            var path = Path.Combine(_directory, "startup.log");
            var version = Assembly.GetEntryAssembly()?.GetName().Version?.ToString()
                ?? typeof(StartupProfiler).Assembly.GetName().Version?.ToString()
                ?? "unknown";
            var line = new StringBuilder()
                .Append(DateTime.UtcNow.ToString("O"))
                .Append(" pid ").Append(Environment.ProcessId)
                .Append(" v").Append(version)
                .Append(" | ").Append(string.Join(' ', _marks))
                .Append(" | total=").Append(_clock.ElapsedMilliseconds).Append("ms")
                .ToString();
            File.AppendAllText(path, line + Environment.NewLine, new UTF8Encoding(encoderShouldEmitUTF8Identifier: false));
            return path;
        }
        catch
        {
            return null;
        }
    }
}