using JacxiShipping.WindowsApp.Services;

namespace JacxiShipping.WindowsApp.Tests;

public class StartupProfilerTests
{
    private static string TempDirectory()
        => Path.Combine(Path.GetTempPath(), $"jacxi-startup-{Guid.NewGuid():N}");

    private static void Cleanup(string directory)
    {
        try
        {
            if (Directory.Exists(directory)) Directory.Delete(directory, recursive: true);
        }
        catch (IOException)
        {
            // Best-effort temp cleanup only.
        }
    }

    [Fact]
    public void Disabled_RecordsNothingAndWritesNoFile()
    {
        var directory = TempDirectory();
        try
        {
            var profiler = new StartupProfiler(enabled: false, directory: directory);
            profiler.Mark("launch");

            Assert.False(profiler.IsEnabled);
            Assert.Null(profiler.Flush());
            Assert.False(Directory.Exists(directory));
        }
        finally
        {
            Cleanup(directory);
        }
    }

    [Fact]
    public void Enabled_AppendsMarksAndTotalToStartupLog()
    {
        var directory = TempDirectory();
        try
        {
            var profiler = new StartupProfiler(enabled: true, directory: directory);
            profiler.Mark("launch");
            profiler.Mark("window");

            var path = profiler.Flush();

            Assert.True(profiler.IsEnabled);
            Assert.Equal(Path.Combine(directory, "startup.log"), path);
            var line = Assert.Single(File.ReadAllLines(path!));
            Assert.Contains("launch=", line, StringComparison.Ordinal);
            Assert.Contains("window=", line, StringComparison.Ordinal);
            Assert.Contains($"pid {Environment.ProcessId}", line, StringComparison.Ordinal);
            Assert.Contains("| total=", line, StringComparison.Ordinal);
            Assert.EndsWith("ms", line, StringComparison.Ordinal);
        }
        finally
        {
            Cleanup(directory);
        }
    }

    [Fact]
    public void Enabled_AppendsOneLinePerLaunch()
    {
        var directory = TempDirectory();
        try
        {
            new StartupProfiler(enabled: true, directory: directory).Flush();
            new StartupProfiler(enabled: true, directory: directory).Flush();

            var lines = File.ReadAllLines(Path.Combine(directory, "startup.log"));
            Assert.Equal(2, lines.Length);
        }
        finally
        {
            Cleanup(directory);
        }
    }

    [Fact]
    public void Flush_WhenLogDirectoryCannotBeCreated_ReturnsNullInsteadOfThrowing()
    {
        var blockedPath = Path.Combine(Path.GetTempPath(), $"jacxi-startup-blocked-{Guid.NewGuid():N}");
        File.WriteAllText(blockedPath, "not a directory");
        try
        {
            var profiler = new StartupProfiler(enabled: true, directory: blockedPath);
            profiler.Mark("launch");

            Assert.Null(profiler.Flush());
        }
        finally
        {
            File.Delete(blockedPath);
        }
    }
}