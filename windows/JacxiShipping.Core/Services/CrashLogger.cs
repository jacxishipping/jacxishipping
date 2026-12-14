using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;

namespace JacxiShipping.WindowsApp.Services;

/// <summary>
/// Best-effort crash log writer. It never throws: diagnostics must not turn a
/// recoverable failure into a second failure. Logs contain exception text only,
/// never credentials or form input.
/// </summary>
public sealed class CrashLogger
{
    private const int RetentionDays = 30;
    private readonly string _directory;

    public CrashLogger(string? directory = null)
    {
        _directory = directory ?? Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "JacxiShipping",
            "logs");
    }

    public string? TryLog(string source, Exception exception)
    {
        ArgumentNullException.ThrowIfNull(exception);

        try
        {
            Directory.CreateDirectory(_directory);
            PruneOldLogs();

            var path = Path.Combine(_directory, $"crash-{DateTime.UtcNow:yyyyMMdd}.log");
            var version = Assembly.GetEntryAssembly()?.GetName().Version?.ToString()
                ?? typeof(CrashLogger).Assembly.GetName().Version?.ToString()
                ?? "unknown";

            var entry = new StringBuilder()
                .AppendLine($"=== {DateTime.UtcNow:O} | pid {Environment.ProcessId} | v{version} | {source} ===")
                .AppendLine($"{RuntimeInformation.FrameworkDescription} | {RuntimeInformation.OSDescription}")
                .AppendLine(exception.ToString())
                .AppendLine()
                .ToString();

            using var stream = new FileStream(path, FileMode.Append, FileAccess.Write, FileShare.Read);
            using var writer = new StreamWriter(stream, new UTF8Encoding(encoderShouldEmitUTF8Identifier: false));
            writer.Write(entry);
            writer.Flush();
            return path;
        }
        catch
        {
            return null;
        }
    }

    private void PruneOldLogs()
    {
        var cutoff = DateTime.UtcNow.AddDays(-RetentionDays);
        foreach (var file in Directory.EnumerateFiles(_directory, "crash-*.log"))
        {
            try
            {
                if (File.GetLastWriteTimeUtc(file) < cutoff) File.Delete(file);
            }
            catch
            {
                // Retention is best-effort.
            }
        }
    }
}
