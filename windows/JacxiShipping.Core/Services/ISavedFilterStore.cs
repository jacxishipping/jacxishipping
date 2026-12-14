using JacxiShipping.WindowsApp.Models;

namespace JacxiShipping.WindowsApp.Services;

/// <summary>
/// Persists user-defined filter presets. Implementations are best-effort and
/// must never block the UI with storage errors.
/// </summary>
public interface ISavedFilterStore
{
    IReadOnlyList<SavedFilter> Load();
    void Save(IEnumerable<SavedFilter> filters);
}