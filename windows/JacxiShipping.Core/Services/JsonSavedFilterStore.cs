using System.Text.Json;
using JacxiShipping.WindowsApp.Models;
using JacxiShipping.WindowsApp.Services;

namespace JacxiShipping.WindowsApp.Services;

/// <summary>
/// JSON-backed saved-filter store under %LOCALAPPDATA%, matching the app's
/// unpackaged deployment model. Failures are swallowed: presets are a convenience,
/// never a reason to interrupt the user.
/// </summary>
public sealed class JsonSavedFilterStore : ISavedFilterStore
{
    private readonly object _gate = new();
    private readonly string _filePath;

    public JsonSavedFilterStore(string? filePath = null)
    {
        _filePath = filePath ?? Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "JacxiShipping", "saved-filters.json");
    }

    public IReadOnlyList<SavedFilter> Load()
    {
        lock (_gate)
        {
            try
            {
                if (!File.Exists(_filePath)) return Array.Empty<SavedFilter>();
                return JsonSerializer.Deserialize<List<SavedFilter>>(File.ReadAllText(_filePath)) ?? new List<SavedFilter>();
            }
            catch
            {
                return Array.Empty<SavedFilter>();
            }
        }
    }

    public void Save(IEnumerable<SavedFilter> filters)
    {
        lock (_gate)
        {
            try
            {
                var dir = Path.GetDirectoryName(_filePath)!;
                Directory.CreateDirectory(dir);
                var temp = _filePath + ".tmp";
                File.WriteAllText(temp, JsonSerializer.Serialize(filters.ToList(), new JsonSerializerOptions { WriteIndented = true }));
                File.Copy(temp, _filePath, overwrite: true);
                File.Delete(temp);
            }
            catch
            {
                // Best effort; the in-memory list remains authoritative for the session.
            }
        }
    }
}