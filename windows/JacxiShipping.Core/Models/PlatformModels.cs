namespace JacxiShipping.WindowsApp.Models;

public class McpToolItem
{
    public string Name { get; set; } = string.Empty;
    public string Category { get; set; } = "Search";
    public string Description { get; set; } = string.Empty;
    public string SampleArgsJson { get; set; } = "{}";
}

public class McpResourceItem
{
    public string Uri { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string MimeType { get; set; } = "application/json";
    public string Description { get; set; } = string.Empty;
}

public class McpServerConfig
{
    public string ServerName { get; set; } = "jacxishipping-mcp";
    public string Version { get; set; } = "1.0.0";
    public string ProtocolVersion { get; set; } = "2025-03-26";
    public string EndpointUrl { get; set; } = "https://jacxishipping.com/api/mcp";
    public bool Enabled { get; set; } = true;
    public string AuthMode { get; set; } = "required";
    public string DataSource { get; set; } = "database";
    public string ApiKey { get; set; } = "jx_mcp_live_99482a7f31d0c8";
}

public class CallAgentConfigModel
{
    public string PreferredBaseUrl { get; set; } = "https://jacxishipping.com";
    public string WebhookUrl { get; set; } = "https://jacxishipping.com/api/voice/webhook";
    public string WebsocketUrl { get; set; } = "wss://jacxishipping.com/api/voice/stream";
    public string GeminiVoiceModel { get; set; } = "gemini-2.5-flash";
    public string GeminiLiveModel { get; set; } = "gemini-3.1-flash-live-preview";
    public string TwilioPhoneNumber { get; set; } = "+1 (973) 555-0194";
    public string TwilioAccountSid { get; set; } = "ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx";
    public bool GeminiStandardConfigured { get; set; } = true;
    public bool GeminiLiveConfigured { get; set; } = true;
    public bool TwilioConfigured { get; set; } = true;
    public bool VoiceWebhookTokenConfigured { get; set; } = true;
}

public class CloudSyncPayload
{
    public bool Success { get; set; }
    public string Message { get; set; } = string.Empty;
    public List<Shipment> Shipments { get; set; } = new();
    public List<ContainerRecord> Containers { get; set; } = new();
    public List<UserInvoiceRecord> Invoices { get; set; } = new();
    public List<AdminUser> Users { get; set; } = new();
    public List<DispatchRecord> Dispatches { get; set; } = new();
    public List<TransitRecord> Transits { get; set; } = new();
    public List<GatePassRequest> GatePasses { get; set; } = new();
    public bool ShipmentsComplete { get; set; }
    public bool ContainersComplete { get; set; }
    public bool InvoicesComplete { get; set; }
    public bool UsersComplete { get; set; }
    public bool DispatchesComplete { get; set; }
    public bool TransitsComplete { get; set; }
    public bool GatePassesComplete { get; set; }
    public int FailedRequests { get; set; }
    /// <summary>True when the cloud rejected the bearer token while pulling.</summary>
    public bool Unauthorized { get; set; }
}

/// <summary>
/// A durable, queued write that mirrors an operation the web backend supports.
/// Operations are stored in the encrypted local state so offline edits survive restart.
/// </summary>
public class CloudOperation
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string Method { get; set; } = "POST";
    public string Path { get; set; } = string.Empty;
    public string BodyJson { get; set; } = "{}";
    public string Description { get; set; } = string.Empty;
    public string EntityKey { get; set; } = string.Empty;
    public string CreatedAt { get; set; } = DateTime.UtcNow.ToString("o");
    public int Attempts { get; set; }
    public string? LastError { get; set; }
    public int LastStatusCode { get; set; }
    public string? RejectedAt { get; set; }
    /// <summary>Set when a later local edit overwrote an earlier queued value (PATCH coalescing).</summary>
    public bool ConflictDetected { get; set; }
    public string? ConflictDetail { get; set; }
    /// <summary>The first queued body, kept when coalescing replaces it, so nothing is silently lost.</summary>
    public string? FirstBodyJson { get; set; }
    public int CoalescedEdits { get; set; }
}

public class CloudOperationResult
{
    public bool Success { get; set; }
    public int StatusCode { get; set; }
    public string Message { get; set; } = string.Empty;
    public bool Unauthorized { get; set; }
    public bool Retryable { get; set; }
}

public class CloudSyncStatus
{
    public bool IsConnected { get; set; }
    public bool IsSyncing { get; set; }
    public int PendingOperations { get; set; }
    public int RejectedOperations { get; set; }
    public string LastSyncAt { get; set; } = string.Empty;
    public string? LastError { get; set; }
    public string Message { get; set; } = "Local mode";
}
