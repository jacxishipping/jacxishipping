using System.Text.Json;

namespace JacxiShipping.WindowsApp.Services;

/// <summary>
/// Small, crash-safe store for per-user UI preferences (window bounds and theme).
/// The app ships unpackaged, so this uses a JSON file under %LOCALAPPDATA% instead
/// of the packaged ApplicationData APIs.
/// </summary>
internal static class UiPreferences
{
    private sealed class PreferencesModel
    {
        public bool DarkMode { get; set; }
        public bool HasSeenOnboarding { get; set; }
        public string? Language { get; set; }
        public int WindowWidth { get; set; } = 1380;
        public int WindowHeight { get; set; } = 860;
        public int? WindowX { get; set; }
        public int? WindowY { get; set; }
    }

    private static readonly object Gate = new();
    private static PreferencesModel _model = Load();

    private static string FilePath => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "JacxiShipping", "ui-preferences.json");

    public static bool DarkMode
    {
        get => _model.DarkMode;
        set
        {
            lock (Gate)
            {
                if (_model.DarkMode == value) return;
                _model.DarkMode = value;
                SaveLocked();
            }
        }
    }

    public static bool HasSeenOnboarding
    {
        get => _model.HasSeenOnboarding;
        set
        {
            lock (Gate)
            {
                if (_model.HasSeenOnboarding == value) return;
                _model.HasSeenOnboarding = value;
                SaveLocked();
            }
        }
    }

    public static string? Language
    {
        get => _model.Language;
        set
        {
            lock (Gate)
            {
                if (string.Equals(_model.Language, value, StringComparison.OrdinalIgnoreCase)) return;
                _model.Language = value;
                SaveLocked();
            }
        }
    }

    public static (int Width, int Height) WindowSize =>
        (_model.WindowWidth is >= 640 and <= 10000 ? _model.WindowWidth : 1380,
         _model.WindowHeight is >= 480 and <= 10000 ? _model.WindowHeight : 860);

    public static (int X, int Y)? WindowPosition =>
        _model.WindowX.HasValue && _model.WindowY.HasValue
            ? (_model.WindowX.Value, _model.WindowY.Value)
            : null;

    public static void SaveWindowBounds(int x, int y, int width, int height)
    {
        if (width < 640 || height < 480) return;
        lock (Gate)
        {
            _model.WindowX = x;
            _model.WindowY = y;
            _model.WindowWidth = width;
            _model.WindowHeight = height;
            SaveLocked();
        }
    }

    private static PreferencesModel Load()
    {
        try
        {
            if (File.Exists(FilePath))
                return JsonSerializer.Deserialize<PreferencesModel>(File.ReadAllText(FilePath)) ?? new PreferencesModel();
        }
        catch
        {
            // Corrupt or unreadable preferences must never block startup.
        }
        return new PreferencesModel();
    }

    private static void SaveLocked()
    {
        try
        {
            var dir = Path.GetDirectoryName(FilePath)!;
            Directory.CreateDirectory(dir);
            var temp = FilePath + ".tmp";
            File.WriteAllText(temp, JsonSerializer.Serialize(_model, new JsonSerializerOptions { WriteIndented = true }));
            File.Copy(temp, FilePath, overwrite: true);
            File.Delete(temp);
        }
        catch
        {
            // Preferences are best-effort; never surface IO errors to the user.
        }
    }
}
