namespace JacxiShipping.WindowsApp.Models;

/// <summary>
/// A named snapshot of a view's search text and status filter, persisted per user.
/// </summary>
public class SavedFilter
{
    public string Name { get; set; } = string.Empty;
    public string SearchQuery { get; set; } = string.Empty;
    public string StatusFilter { get; set; } = "All";
}