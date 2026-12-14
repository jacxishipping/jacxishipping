namespace JacxiShipping.WindowsApp.Services;

public static class RbacService
{
    private static readonly Dictionary<string, HashSet<string>> RolePermissions = new(StringComparer.OrdinalIgnoreCase)
    {
        ["admin"] = new(StringComparer.OrdinalIgnoreCase)
        {
            "dashboard:view", "analytics:view", "users:manage", "customers:view", "customers:manage",
            "shipments:view", "shipments:read_all", "shipments:manage", "containers:view", "containers:read_all",
            "containers:manage", "finance:view", "finance:manage", "invoices:view", "invoices:manage",
            "documents:view", "documents:manage", "transits:manage", "dispatches:manage", "workflow:move",
            "expenses:post", "tracking:view", "ai:view"
        },
        ["manager"] = new(StringComparer.OrdinalIgnoreCase)
        {
            "dashboard:view", "analytics:view", "customers:view", "customers:manage",
            "shipments:view", "shipments:read_all", "shipments:manage", "containers:view", "containers:read_all",
            "containers:manage", "finance:view", "invoices:view", "invoices:manage",
            "documents:view", "documents:manage", "transits:manage", "dispatches:manage", "workflow:move",
            "expenses:post", "tracking:view", "ai:view"
        },
        ["finance"] = new(StringComparer.OrdinalIgnoreCase)
        {
            "dashboard:view", "analytics:view", "customers:view", "shipments:view", "shipments:read_all",
            "containers:view", "containers:read_all", "finance:view", "finance:manage", "invoices:view",
            "invoices:manage", "expenses:post", "tracking:view"
        },
        ["operations"] = new(StringComparer.OrdinalIgnoreCase)
        {
            "dashboard:view", "customers:view", "shipments:view", "shipments:read_all", "shipments:manage",
            "containers:view", "containers:read_all", "containers:manage", "documents:view", "documents:manage",
            "invoices:view", "transits:manage", "dispatches:manage", "workflow:move", "tracking:view"
        },
        ["customer_service"] = new(StringComparer.OrdinalIgnoreCase)
        {
            "dashboard:view", "customers:view", "customers:manage", "shipments:view", "shipments:read_all",
            "shipments:manage", "invoices:view", "tracking:view"
        },
        ["user"] = new(StringComparer.OrdinalIgnoreCase)
        {
            "dashboard:view", "shipments:view", "invoices:view", "tracking:view", "documents:view", "finance:view"
        }
    };

    private static readonly Dictionary<string, string> TabPermissions = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Dashboard"] = "dashboard:view",
        ["Shipments"] = "shipments:view",
        ["OperationsBoard"] = "shipments:view",
        ["Containers"] = "containers:view",
        ["Dispatches"] = "dispatches:manage",
        ["Transits"] = "transits:manage",
        ["GatePasses"] = "dispatches:manage",
        ["Inspections"] = "documents:manage",
        ["Tracking"] = "tracking:view",
        ["TrackingDiagnostics"] = "tracking:view",
        ["Finance"] = "finance:view",
        ["Banking"] = "finance:manage",
        ["Invoices"] = "invoices:view",
        ["OfficeExpenses"] = "finance:manage",
        ["CompanyLedgers"] = "finance:manage",
        ["PriceComparison"] = "finance:view",
        ["Customers"] = "customers:view",
        ["PartnerPortals"] = "customers:manage",
        ["Calculator"] = "shipments:view",
        ["Documents"] = "documents:view",
        ["Communications"] = "customers:manage",
        ["AiCopilot"] = "ai:view",
        ["McpServer"] = "ai:view",
        ["CallAgent"] = "ai:view",
        ["Profile"] = "dashboard:view",
        ["Analytics"] = "analytics:view",
        ["Settings"] = "users:manage"
    };

    public static bool HasPermission(string? role, string permission)
    {
        var key = (role ?? "user").Trim().ToLowerInvariant();
        if (!RolePermissions.TryGetValue(key, out var perms))
            perms = RolePermissions["user"];
        return perms.Contains(permission);
    }

    public static bool CanAccessTab(string? role, string tab)
    {
        if (string.IsNullOrWhiteSpace(tab)) return false;
        if (!TabPermissions.TryGetValue(tab.Trim(), out var permission)) return false;
        return HasPermission(role, permission);
    }
}
