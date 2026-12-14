using System.Globalization;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using JacxiShipping.WindowsApp.Models;

namespace JacxiShipping.WindowsApp.Services;

public class CloudAuthResult
{
    public bool Success { get; set; }
    public string Message { get; set; } = string.Empty;
    public string? Token { get; set; }
    public AdminUser? User { get; set; }
}

public class CloudSyncSummary
{
    public bool Success { get; set; }
    public string Message { get; set; } = string.Empty;
    public int ShipmentsPulled { get; set; }
    public int ContainersPulled { get; set; }
    public int InvoicesPulled { get; set; }
}

/// <summary>Outcome of revalidating a persisted bearer token against the cloud.</summary>
public enum CloudSessionState
{
    Valid,
    Unauthorized,
    Unreachable
}

public interface IJacxiCloudClient
{
    Task<CloudAuthResult> SignInAsync(string serverUrl, string email, string password);
    Task<CloudAuthResult> SignInWithCodeAsync(string serverUrl, string loginCode);
    Task<string> TestConnectionAndSyncAsync(string serverUrl, string bearerToken);
    Task<CloudSessionState> CheckSessionAsync(string serverUrl, string bearerToken);
    Task<CloudSyncSummary> PullLiveOperationsAsync(string serverUrl, string bearerToken);
    Task<CloudSyncPayload> PullLiveOperationsFullAsync(string serverUrl, string bearerToken);
    Task<CloudOperationResult> SendCloudOperationAsync(string serverUrl, string bearerToken, CloudOperation operation);
    Task<bool> PushShipmentStatusAsync(string serverUrl, string bearerToken, string shipmentId, ShipmentSimpleStatus status);
    Task<bool> DispatchCommunicationAsync(string serverUrl, string bearerToken, CommunicationDispatchRecord dispatch);
    Task<string?> AskGeminiCopilotAsync(string serverUrl, string bearerToken, string prompt);
    Task<AdminUser?> FetchProfileAsync(string serverUrl, string bearerToken);
    Task<(bool Success, string Message)> UpdateProfileAsync(string serverUrl, string bearerToken, AdminUser profile);
    Task<(bool Success, string Message)> UpdatePasswordAsync(string serverUrl, string bearerToken, string currentPassword, string newPassword);
    Task<McpServerConfig?> FetchMcpConfigAsync(string serverUrl, string bearerToken);
    Task<CallAgentConfigModel?> FetchCallAgentConfigAsync(string serverUrl, string bearerToken);
    Task ListenNotificationStreamAsync(string serverUrl, string bearerToken, Action<AdminNotificationItem> onNotification, CancellationToken ct);
}

public class JacxiCloudClient : IJacxiCloudClient
{
    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(15) };

    public async Task<CloudAuthResult> SignInAsync(string serverUrl, string email, string password)
    {
        try
        {
            var baseUrl = NormalizeUrl(serverUrl);
            var payload = JsonSerializer.Serialize(new { email, password });
            using var content = new StringContent(payload, Encoding.UTF8, "application/json");
            using var resp = await Http.PostAsync($"{baseUrl}/api/auth/signin", content);
            var body = await resp.Content.ReadAsStringAsync();

            if (!resp.IsSuccessStatusCode)
                return new CloudAuthResult { Success = false, Message = $"Server returned {(int)resp.StatusCode}: {body}" };

            using var doc = JsonDocument.Parse(body);
            var token = GetStr(doc.RootElement, "token");
            AdminUser? adminUser = null;
            if (doc.RootElement.TryGetProperty("user", out var usrEl))
            {
                adminUser = ParseAdminUser(usrEl, email);
            }

            return new CloudAuthResult
            {
                Success = !string.IsNullOrWhiteSpace(token),
                Token = token,
                User = adminUser,
                Message = $"Connected to {baseUrl}."
            };
        }
        catch (Exception ex)
        {
            return new CloudAuthResult { Success = false, Message = $"Connection failed: {ex.Message}" };
        }
    }

    public async Task<CloudAuthResult> SignInWithCodeAsync(string serverUrl, string loginCode)
    {
        try
        {
            var baseUrl = NormalizeUrl(serverUrl);
            var payload = JsonSerializer.Serialize(new { loginCode });
            using var content = new StringContent(payload, Encoding.UTF8, "application/json");
            using var resp = await Http.PostAsync($"{baseUrl}/api/mobile-auth/signin-code", content);
            var body = await resp.Content.ReadAsStringAsync();

            if (!resp.IsSuccessStatusCode)
                return new CloudAuthResult { Success = false, Message = $"Code login failed ({(int)resp.StatusCode})." };

            using var doc = JsonDocument.Parse(body);
            var token = GetStr(doc.RootElement, "token");
            AdminUser? adminUser = doc.RootElement.TryGetProperty("user", out var u) ? ParseAdminUser(u, "") : null;
            return new CloudAuthResult { Success = !string.IsNullOrWhiteSpace(token), Token = token, User = adminUser, Message = $"Authenticated with Login Code on {baseUrl}." };
        }
        catch (Exception ex)
        {
            return new CloudAuthResult { Success = false, Message = $"Connection failed: {ex.Message}" };
        }
    }

    public async Task<string> TestConnectionAndSyncAsync(string serverUrl, string bearerToken)
    {
        try
        {
            var baseUrl = NormalizeUrl(serverUrl);
            using var req = CreateAuthorizedRequest(HttpMethod.Get, $"{baseUrl}/api/mobile-auth/me", bearerToken);
            using var resp = await Http.SendAsync(req);
            return resp.IsSuccessStatusCode
                ? $"Verified live cloud session at {DateTime.Now:HH:mm:ss}."
                : $"Sync check failed: HTTP {(int)resp.StatusCode}";
        }
        catch (Exception ex)
        {
            return $"Cloud unreachable: {ex.Message}";
        }
    }

    /// <summary>
    /// Revalidates a persisted token. The cloud currently issues long-lived bearer
    /// tokens without a refresh endpoint, so the honest options are "still valid",
    /// "sign in again" or "cannot tell while offline".
    /// </summary>
    public async Task<CloudSessionState> CheckSessionAsync(string serverUrl, string bearerToken)
    {
        if (string.IsNullOrWhiteSpace(bearerToken)) return CloudSessionState.Unauthorized;
        try
        {
            var baseUrl = NormalizeUrl(serverUrl);
            using var req = CreateAuthorizedRequest(HttpMethod.Get, $"{baseUrl}/api/mobile-auth/me", bearerToken);
            using var resp = await Http.SendAsync(req);
            if (resp.IsSuccessStatusCode) return CloudSessionState.Valid;
            if (resp.StatusCode is System.Net.HttpStatusCode.Unauthorized or System.Net.HttpStatusCode.Forbidden)
                return CloudSessionState.Unauthorized;
            return CloudSessionState.Unreachable;
        }
        catch
        {
            return CloudSessionState.Unreachable;
        }
    }

    public async Task<CloudSyncSummary> PullLiveOperationsAsync(string serverUrl, string bearerToken)
    {
        var full = await PullLiveOperationsFullAsync(serverUrl, bearerToken);
        return new CloudSyncSummary
        {
            Success = full.Success,
            Message = full.Message,
            ShipmentsPulled = full.Shipments.Count,
            ContainersPulled = full.Containers.Count,
            InvoicesPulled = full.Invoices.Count
        };
    }

    public async Task<CloudSyncPayload> PullLiveOperationsFullAsync(string serverUrl, string bearerToken)
    {
        var result = new CloudSyncPayload();
        try
        {
            var baseUrl = NormalizeUrl(serverUrl);

            await PullShipmentPagesAsync(baseUrl, bearerToken, result);
            await PullContainerPagesAsync(baseUrl, bearerToken, result);
            await PullInvoicePagesAsync(baseUrl, bearerToken, result);
            await PullUserPagesAsync(baseUrl, bearerToken, result);
            await PullDispatchPagesAsync(baseUrl, bearerToken, result);
            await PullTransitsAsync(baseUrl, bearerToken, result);
            await PullGatePassesAsync(baseUrl, bearerToken, result);

            result.Success = result.FailedRequests == 0;
            var summary = $"Synced with {baseUrl}: {result.Shipments.Count} shipments, {result.Containers.Count} containers, {result.Invoices.Count} invoices, {result.Users.Count} users, {result.Dispatches.Count} dispatches, {result.Transits.Count} transits, {result.GatePasses.Count} gate passes.";
            result.Message = result.Success
                ? summary
                : $"{summary} {result.FailedRequests} cloud request(s) failed; partial data was kept.";
            return result;
        }
        catch (Exception ex)
        {
            result.Success = false;
            result.Message = $"Cloud sync error: {ex.Message}";
            return result;
        }
    }

    private const int MaxSyncPages = 100;

    private static void RecordFailedRequest(CloudSyncPayload result, HttpResponseMessage response)
    {
        result.FailedRequests++;
        if (response.StatusCode is System.Net.HttpStatusCode.Unauthorized or System.Net.HttpStatusCode.Forbidden)
            result.Unauthorized = true;
    }

    private async Task PullShipmentPagesAsync(string baseUrl, string bearerToken, CloudSyncPayload result)
    {
        const int limit = 100;
        for (var page = 1; page <= MaxSyncPages; page++)
        {
            using var req = CreateAuthorizedRequest(HttpMethod.Get, $"{baseUrl}/api/shipments?page={page}&limit={limit}", bearerToken);
            using var resp = await Http.SendAsync(req);
            if (!resp.IsSuccessStatusCode) { RecordFailedRequest(result, resp); return; }

            using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
            var added = AddJsonArray(doc.RootElement, "shipments", result.Shipments, ParseShipment);
            var totalPages = GetNestedInt(doc.RootElement, "pagination", "totalPages", page);
            if (page >= totalPages)
            {
                result.ShipmentsComplete = true;
                return;
            }
            if (added == 0) return;
        }
    }

    private async Task PullContainerPagesAsync(string baseUrl, string bearerToken, CloudSyncPayload result)
    {
        const int limit = 100;
        for (var page = 1; page <= MaxSyncPages; page++)
        {
            using var req = CreateAuthorizedRequest(HttpMethod.Get, $"{baseUrl}/api/containers?page={page}&limit={limit}", bearerToken);
            using var resp = await Http.SendAsync(req);
            if (!resp.IsSuccessStatusCode) { RecordFailedRequest(result, resp); return; }

            using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
            var added = AddJsonArray(doc.RootElement, "containers", result.Containers, ParseContainer);
            var totalPages = GetNestedInt(doc.RootElement, "pagination", "totalPages", page);
            if (page >= totalPages)
            {
                result.ContainersComplete = true;
                return;
            }
            if (added == 0) return;
        }
    }

    private async Task PullInvoicePagesAsync(string baseUrl, string bearerToken, CloudSyncPayload result)
    {
        const int limit = 1000;
        for (var page = 0; page < MaxSyncPages; page++)
        {
            var offset = page * limit;
            using var req = CreateAuthorizedRequest(HttpMethod.Get, $"{baseUrl}/api/invoices?offset={offset}&limit={limit}", bearerToken);
            using var resp = await Http.SendAsync(req);
            if (!resp.IsSuccessStatusCode) { RecordFailedRequest(result, resp); return; }

            using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
            var added = AddJsonArray(doc.RootElement, "invoices", result.Invoices, ParseInvoice);
            var hasMore = doc.RootElement.TryGetProperty("pagination", out var pagination) &&
                          pagination.TryGetProperty("hasMore", out var more) && more.ValueKind == JsonValueKind.True;
            if (!hasMore)
            {
                result.InvoicesComplete = true;
                return;
            }
            if (added == 0) return;
        }
    }

    private async Task PullUserPagesAsync(string baseUrl, string bearerToken, CloudSyncPayload result)
    {
        const int pageSize = 100;
        for (var page = 1; page <= MaxSyncPages; page++)
        {
            using var req = CreateAuthorizedRequest(HttpMethod.Get, $"{baseUrl}/api/users?roleType=all&page={page}&pageSize={pageSize}", bearerToken);
            using var resp = await Http.SendAsync(req);
            if (!resp.IsSuccessStatusCode) { RecordFailedRequest(result, resp); return; }

            using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
            var added = AddJsonArray(doc.RootElement, "users", result.Users, ParseUser);
            var total = GetInt(doc.RootElement, "total", result.Users.Count);
            if (page * pageSize >= total)
            {
                result.UsersComplete = true;
                return;
            }
            if (added == 0) return;
        }
    }

    private async Task PullDispatchPagesAsync(string baseUrl, string bearerToken, CloudSyncPayload result)
    {
        const int limit = 100;
        for (var page = 1; page <= MaxSyncPages; page++)
        {
            using var req = CreateAuthorizedRequest(HttpMethod.Get, $"{baseUrl}/api/dispatches?page={page}&limit={limit}", bearerToken);
            using var resp = await Http.SendAsync(req);
            if (!resp.IsSuccessStatusCode) { RecordFailedRequest(result, resp); return; }

            using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
            var added = AddJsonArray(doc.RootElement, "dispatches", result.Dispatches, ParseDispatch);
            var totalPages = GetNestedInt(doc.RootElement, "pagination", "totalPages", page);
            if (page >= totalPages)
            {
                result.DispatchesComplete = true;
                return;
            }
            if (added == 0) return;
        }
    }

    private async Task PullTransitsAsync(string baseUrl, string bearerToken, CloudSyncPayload result)
    {
        using var req = CreateAuthorizedRequest(HttpMethod.Get, $"{baseUrl}/api/transits", bearerToken);
        using var resp = await Http.SendAsync(req);
        if (!resp.IsSuccessStatusCode) { RecordFailedRequest(result, resp); return; }

        using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
        if (!doc.RootElement.TryGetProperty("transits", out var arr) || arr.ValueKind != JsonValueKind.Array)
        {
            result.FailedRequests++;
            return;
        }
        foreach (var el in arr.EnumerateArray()) result.Transits.Add(ParseTransit(el));
        result.TransitsComplete = true;
    }

    private async Task PullGatePassesAsync(string baseUrl, string bearerToken, CloudSyncPayload result)
    {
        using var req = CreateAuthorizedRequest(HttpMethod.Get, $"{baseUrl}/api/company-getpasses?state=all", bearerToken);
        using var resp = await Http.SendAsync(req);
        if (!resp.IsSuccessStatusCode) { RecordFailedRequest(result, resp); return; }

        using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
        if (!doc.RootElement.TryGetProperty("shipments", out var arr) || arr.ValueKind != JsonValueKind.Array)
        {
            result.FailedRequests++;
            return;
        }
        foreach (var el in arr.EnumerateArray()) result.GatePasses.Add(ParseGatePass(el));
        result.GatePassesComplete = true;
    }

    public async Task<CloudOperationResult> SendCloudOperationAsync(string serverUrl, string bearerToken, CloudOperation operation)
    {
        try
        {
            var baseUrl = NormalizeUrl(serverUrl);
            using var req = CreateAuthorizedRequest(new HttpMethod(operation.Method), $"{baseUrl}{operation.Path}", bearerToken);
            if (!string.Equals(operation.Method, "GET", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(operation.Method, "DELETE", StringComparison.OrdinalIgnoreCase) &&
                !string.IsNullOrWhiteSpace(operation.BodyJson))
            {
                req.Content = new StringContent(operation.BodyJson, Encoding.UTF8, "application/json");
            }

            using var resp = await Http.SendAsync(req);
            var status = (int)resp.StatusCode;
            var body = await resp.Content.ReadAsStringAsync();
            if (resp.IsSuccessStatusCode)
            {
                return new CloudOperationResult { Success = true, StatusCode = status, Message = operation.Description };
            }

            var detail = string.IsNullOrWhiteSpace(body) ? resp.ReasonPhrase ?? string.Empty : body.Trim();
            if (detail.Length > 300) detail = detail[..300];
            return new CloudOperationResult
            {
                Success = false,
                StatusCode = status,
                Unauthorized = status == 401,
                Retryable = status == 408 || status == 429 || status >= 500,
                Message = $"HTTP {status}: {detail}"
            };
        }
        catch (Exception ex)
        {
            return new CloudOperationResult
            {
                Success = false,
                Retryable = true,
                Message = $"Cloud request failed: {ex.Message}"
            };
        }
    }

    public async Task<bool> PushShipmentStatusAsync(string serverUrl, string bearerToken, string shipmentId, ShipmentSimpleStatus status)
    {
        try
        {
            var baseUrl = NormalizeUrl(serverUrl);
            var payload = JsonSerializer.Serialize(new { status = status.ToString() });
            using var req = CreateAuthorizedRequest(HttpMethod.Patch, $"{baseUrl}/api/shipments/{shipmentId}", bearerToken);
            req.Content = new StringContent(payload, Encoding.UTF8, "application/json");
            using var resp = await Http.SendAsync(req);
            return resp.IsSuccessStatusCode;
        }
        catch
        {
            return false;
        }
    }

    public async Task<bool> DispatchCommunicationAsync(string serverUrl, string bearerToken, CommunicationDispatchRecord dispatch)
    {
        try
        {
            var baseUrl = NormalizeUrl(serverUrl);
            var payload = JsonSerializer.Serialize(new
            {
                channel = dispatch.Channel.ToLowerInvariant(),
                to = dispatch.Recipient,
                subject = dispatch.Subject,
                message = dispatch.Body
            });
            using var req = CreateAuthorizedRequest(HttpMethod.Post, $"{baseUrl}/api/communications/dispatch", bearerToken);
            req.Content = new StringContent(payload, Encoding.UTF8, "application/json");
            using var resp = await Http.SendAsync(req);
            return resp.IsSuccessStatusCode;
        }
        catch
        {
            return false;
        }
    }

    public async Task<string?> AskGeminiCopilotAsync(string serverUrl, string bearerToken, string prompt)
    {
        try
        {
            var baseUrl = NormalizeUrl(serverUrl);
            var payload = JsonSerializer.Serialize(new { prompt });
            using var req = CreateAuthorizedRequest(HttpMethod.Post, $"{baseUrl}/api/gemini", bearerToken);
            req.Content = new StringContent(payload, Encoding.UTF8, "application/json");
            using var resp = await Http.SendAsync(req);
            if (!resp.IsSuccessStatusCode) return null;
            var json = await resp.Content.ReadAsStringAsync();
            using var doc = JsonDocument.Parse(json);
            return GetStr(doc.RootElement, "response") ?? GetStr(doc.RootElement, "text");
        }
        catch
        {
            return null;
        }
    }

    public async Task<AdminUser?> FetchProfileAsync(string serverUrl, string bearerToken)
    {
        try
        {
            var baseUrl = NormalizeUrl(serverUrl);
            using var req = CreateAuthorizedRequest(HttpMethod.Get, $"{baseUrl}/api/profile", bearerToken);
            using var resp = await Http.SendAsync(req);
            if (!resp.IsSuccessStatusCode) return null;
            using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
            if (!doc.RootElement.TryGetProperty("user", out var u)) return null;
            return ParseAdminUser(u, "");
        }
        catch
        {
            return null;
        }
    }

    public async Task<(bool Success, string Message)> UpdateProfileAsync(string serverUrl, string bearerToken, AdminUser profile)
    {
        try
        {
            var baseUrl = NormalizeUrl(serverUrl);
            var payload = JsonSerializer.Serialize(new
            {
                name = profile.Name,
                phone = profile.Phone,
                address = profile.Address,
                city = profile.City,
                country = profile.Country
            });
            using var req = CreateAuthorizedRequest(HttpMethod.Put, $"{baseUrl}/api/profile", bearerToken);
            req.Content = new StringContent(payload, Encoding.UTF8, "application/json");
            using var resp = await Http.SendAsync(req);
            return resp.IsSuccessStatusCode
                ? (true, $"Synced profile update to {baseUrl}.")
                : (false, $"Cloud profile update failed: HTTP {(int)resp.StatusCode}");
        }
        catch (Exception ex)
        {
            return (false, $"Cloud profile update error: {ex.Message}");
        }
    }

    public async Task<(bool Success, string Message)> UpdatePasswordAsync(string serverUrl, string bearerToken, string currentPassword, string newPassword)
    {
        try
        {
            var baseUrl = NormalizeUrl(serverUrl);
            var payload = JsonSerializer.Serialize(new { currentPassword, newPassword });
            using var req = CreateAuthorizedRequest(HttpMethod.Put, $"{baseUrl}/api/profile/password", bearerToken);
            req.Content = new StringContent(payload, Encoding.UTF8, "application/json");
            using var resp = await Http.SendAsync(req);
            return resp.IsSuccessStatusCode
                ? (true, "Password updated on JACXI Cloud.")
                : (false, $"Password update returned HTTP {(int)resp.StatusCode}");
        }
        catch (Exception ex)
        {
            return (false, $"Password update failed: {ex.Message}");
        }
    }

    public async Task<McpServerConfig?> FetchMcpConfigAsync(string serverUrl, string bearerToken)
    {
        try
        {
            var baseUrl = NormalizeUrl(serverUrl);
            using var req = CreateAuthorizedRequest(HttpMethod.Get, $"{baseUrl}/api/mcp/admin", bearerToken);
            using var resp = await Http.SendAsync(req);
            if (!resp.IsSuccessStatusCode) return null;
            using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
            var cfg = new McpServerConfig { EndpointUrl = $"{baseUrl}/api/mcp" };
            if (doc.RootElement.TryGetProperty("serverInfo", out var info))
            {
                cfg.ServerName = GetStr(info, "name") ?? cfg.ServerName;
                cfg.Version = GetStr(info, "version") ?? cfg.Version;
                cfg.ProtocolVersion = GetStr(info, "protocolVersion") ?? cfg.ProtocolVersion;
            }
            if (doc.RootElement.TryGetProperty("settings", out var s))
            {
                cfg.Enabled = !s.TryGetProperty("enabled", out var en) || en.GetBoolean();
                cfg.ApiKey = GetStr(s, "apiKey") ?? cfg.ApiKey;
                cfg.AuthMode = GetStr(s, "authMode") ?? cfg.AuthMode;
                cfg.DataSource = GetStr(s, "dataSource") ?? cfg.DataSource;
            }
            return cfg;
        }
        catch
        {
            return null;
        }
    }

    public async Task<CallAgentConfigModel?> FetchCallAgentConfigAsync(string serverUrl, string bearerToken)
    {
        try
        {
            var baseUrl = NormalizeUrl(serverUrl);
            using var req = CreateAuthorizedRequest(HttpMethod.Get, $"{baseUrl}/api/settings/call-agent", bearerToken);
            using var resp = await Http.SendAsync(req);
            if (!resp.IsSuccessStatusCode) return null;
            using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
            var model = new CallAgentConfigModel { PreferredBaseUrl = baseUrl };
            if (doc.RootElement.TryGetProperty("urls", out var urls))
            {
                model.WebhookUrl = GetStr(urls, "webhookUrl") ?? model.WebhookUrl;
                model.WebsocketUrl = GetStr(urls, "websocketUrl") ?? model.WebsocketUrl;
            }
            if (doc.RootElement.TryGetProperty("status", out var status))
            {
                model.GeminiStandardConfigured = status.TryGetProperty("geminiStandardConfigured", out var gs) && gs.GetBoolean();
                model.GeminiLiveConfigured = status.TryGetProperty("geminiLiveConfigured", out var gl) && gl.GetBoolean();
                model.TwilioConfigured = status.TryGetProperty("twilioConfigured", out var tw) && tw.GetBoolean();
                model.VoiceWebhookTokenConfigured = status.TryGetProperty("voiceWebhookTokenConfigured", out var vw) && vw.GetBoolean();
                model.GeminiVoiceModel = GetStr(status, "geminiVoiceModel") ?? model.GeminiVoiceModel;
                model.GeminiLiveModel = GetStr(status, "geminiLiveModel") ?? model.GeminiLiveModel;
            }
            return model;
        }
        catch
        {
            return null;
        }
    }

    public async Task ListenNotificationStreamAsync(string serverUrl, string bearerToken, Action<AdminNotificationItem> onNotification, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(bearerToken)) return;

        var baseUrl = NormalizeUrl(serverUrl);
        using var streamClient = new HttpClient { Timeout = Timeout.InfiniteTimeSpan };
        using var req = CreateAuthorizedRequest(HttpMethod.Get, $"{baseUrl}/api/notifications/stream", bearerToken);
        req.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("text/event-stream"));

        using var resp = await streamClient.SendAsync(req, HttpCompletionOption.ResponseHeadersRead, ct);
        if (!resp.IsSuccessStatusCode) return;

        await using var stream = await resp.Content.ReadAsStreamAsync(ct);
        using var reader = new StreamReader(stream);

        var seenIds = new HashSet<string>(StringComparer.Ordinal);
        var baselineReady = false;

        async Task<bool> RefreshFromApiAsync(bool emitNew)
        {
            var items = await FetchNotificationsAsync(baseUrl, bearerToken, ct);
            if (items == null) return false;
            foreach (var item in items.OrderBy(n => n.CreatedAt))
            {
                var isNew = seenIds.Add(item.Id);
                if (isNew && emitNew && !item.IsRead) onNotification(item.ToNotificationItem());
            }
            return true;
        }

        baselineReady = await RefreshFromApiAsync(emitNew: false);

        string? currentEvent = null;
        while (!ct.IsCancellationRequested)
        {
            var line = await reader.ReadLineAsync(ct);
            if (line == null) break;

            if (line.StartsWith("event:", StringComparison.OrdinalIgnoreCase))
            {
                currentEvent = line["event:".Length..].Trim();
            }
            else if (line.StartsWith("data:", StringComparison.OrdinalIgnoreCase) &&
                     string.Equals(currentEvent, "notification", StringComparison.OrdinalIgnoreCase))
            {
                var json = line["data:".Length..].Trim();
                try
                {
                    using var doc = JsonDocument.Parse(json);

                    // The live cloud stream sends a lightweight refresh event; the notification
                    // body itself is fetched from the notifications API so nothing is invented.
                    if (!doc.RootElement.TryGetProperty("title", out _))
                    {
                        if (!baselineReady) baselineReady = await RefreshFromApiAsync(emitNew: false);
                        else await RefreshFromApiAsync(emitNew: true);
                        continue;
                    }

                    // Legacy SSE frames that carry the notification text inline.
                    var title = GetStr(doc.RootElement, "title") ?? "Live Cloud Event";
                    var desc = GetStr(doc.RootElement, "message") ?? GetStr(doc.RootElement, "description") ?? json;
                    onNotification(new AdminNotificationItem
                    {
                        Title = title,
                        Description = desc,
                        Type = (GetStr(doc.RootElement, "type") ?? "INFO").ToUpperInvariant(),
                        Timestamp = DateTime.Now.ToString("HH:mm")
                    });
                }
                catch
                {
                    // Ignore malformed SSE payload frames
                }
            }
        }
    }

    private sealed record CloudNotification(string Id, string Title, string Description, string Type, bool IsRead, DateTime CreatedAt)
    {
        public AdminNotificationItem ToNotificationItem() => new()
        {
            Id = Id,
            Title = Title,
            Description = Description,
            Type = Type,
            IsRead = IsRead,
            Timestamp = CreatedAt == default ? DateTime.Now.ToString("HH:mm") : CreatedAt.ToLocalTime().ToString("HH:mm")
        };
    }

    private static async Task<List<CloudNotification>?> FetchNotificationsAsync(string baseUrl, string bearerToken, CancellationToken ct)
    {
        try
        {
            using var req = CreateAuthorizedRequest(HttpMethod.Get, $"{baseUrl}/api/notifications?page=1&pageSize=100", bearerToken);
            using var resp = await Http.SendAsync(req, ct);
            if (!resp.IsSuccessStatusCode) return null;

            using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync(ct));
            if (!doc.RootElement.TryGetProperty("data", out var data) || data.ValueKind != JsonValueKind.Array) return null;

            var items = new List<CloudNotification>();
            foreach (var el in data.EnumerateArray())
            {
                var id = GetStr(el, "id");
                if (string.IsNullOrWhiteSpace(id)) continue;
                items.Add(new CloudNotification(
                    id,
                    GetStr(el, "title") ?? "Cloud notification",
                    GetStr(el, "description") ?? string.Empty,
                    (GetStr(el, "type") ?? "INFO").ToUpperInvariant(),
                    el.TryGetProperty("read", out var read) && read.ValueKind == JsonValueKind.True,
                    DateTime.TryParse(GetStr(el, "createdAt"), CultureInfo.InvariantCulture, DateTimeStyles.AdjustToUniversal, out var created) ? created : default));
            }
            return items;
        }
        catch
        {
            return null;
        }
    }

    private static HttpRequestMessage CreateAuthorizedRequest(HttpMethod method, string url, string bearerToken)
    {
        var req = new HttpRequestMessage(method, url);
        if (!string.IsNullOrWhiteSpace(bearerToken))
        {
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", bearerToken);
        }
        return req;
    }

    private static AdminUser ParseAdminUser(JsonElement el, string fallbackEmail) => new()
    {
        Id = GetStr(el, "id") ?? $"adm-{Guid.NewGuid().ToString("N")[..6]}",
        Name = GetStr(el, "name") ?? fallbackEmail,
        Email = GetStr(el, "email") ?? fallbackEmail,
        Role = (GetStr(el, "role") ?? "admin").ToLowerInvariant(),
        Phone = GetStr(el, "phone") ?? string.Empty,
        Address = GetStr(el, "address") ?? string.Empty,
        City = GetStr(el, "city") ?? string.Empty,
        Country = GetStr(el, "country") ?? string.Empty,
        LoginCode = GetStr(el, "loginCode") ?? string.Empty
    };

    private static Shipment ParseShipment(JsonElement el)
    {
        var statusRaw = GetStr(el, "status") ?? "ON_HAND";
        var simpleStatus = Enum.TryParse<ShipmentSimpleStatus>(statusRaw, true, out var ss)
            ? ss
            : ShipmentSimpleStatus.ON_HAND;

        var mappedStatus = simpleStatus switch
        {
            ShipmentSimpleStatus.ON_HAND => ShipmentStatus.VehicleReceived,
            ShipmentSimpleStatus.DISPATCHING => ShipmentStatus.Booked,
            ShipmentSimpleStatus.IN_TRANSIT => ShipmentStatus.InTransit,
            ShipmentSimpleStatus.RELEASED => ShipmentStatus.CustomsCleared,
            ShipmentSimpleStatus.IN_TRANSIT_TO_DESTINATION => ShipmentStatus.InTransit,
            ShipmentSimpleStatus.DELIVERED => ShipmentStatus.Delivered,
            _ => ShipmentStatus.Booked
        };

        var vin = GetStr(el, "vehicleVIN") ?? string.Empty;
        var containerNumber = string.Empty;
        var vesselName = string.Empty;
        var voyageNumber = string.Empty;
        var originPort = string.Empty;
        var destinationPort = string.Empty;
        var estimatedArrival = string.Empty;

        if (el.TryGetProperty("container", out var cEl) && cEl.ValueKind == JsonValueKind.Object)
        {
            containerNumber = GetStr(cEl, "containerNumber") ?? string.Empty;
            vesselName = GetStr(cEl, "vesselName") ?? string.Empty;
            voyageNumber = GetStr(cEl, "voyageNumber") ?? string.Empty;
            originPort = GetStr(cEl, "loadingPort") ?? string.Empty;
            destinationPort = GetStr(cEl, "destinationPort") ?? string.Empty;
            estimatedArrival = FormatDate(cEl, "estimatedArrival");
        }

        var customerName = string.Empty;
        var customerEmail = string.Empty;
        var customerPhone = string.Empty;
        if (el.TryGetProperty("user", out var uEl) && uEl.ValueKind == JsonValueKind.Object)
        {
            customerName = GetStr(uEl, "name") ?? string.Empty;
            customerEmail = GetStr(uEl, "email") ?? string.Empty;
            customerPhone = GetStr(uEl, "phone") ?? string.Empty;
        }

        var id = GetStr(el, "id") ?? Guid.NewGuid().ToString("N")[..12];
        var cloudTracking = GetStr(el, "trackingNumber");
        var trackingNumber = !string.IsNullOrWhiteSpace(cloudTracking)
            ? cloudTracking
            : !string.IsNullOrWhiteSpace(vin)
                ? vin
                : $"JX-{id[..Math.Min(8, id.Length)].ToUpperInvariant()}";

        var paymentRaw = GetStr(el, "paymentStatus") ?? "PENDING";
        var paymentStatus = Enum.TryParse<PaymentStatus>(paymentRaw, true, out var parsedPayment)
            ? parsedPayment
            : PaymentStatus.PENDING;

        return new Shipment
        {
            Id = id,
            TrackingNumber = trackingNumber,
            UserId = GetStr(el, "userId") ?? string.Empty,
            ContainerId = GetStr(el, "containerId"),
            ContainerNumber = containerNumber,
            SimpleStatus = simpleStatus,
            Status = mappedStatus,
            ServiceType = string.Equals(GetStr(el, "serviceType"), "PURCHASE_AND_SHIPPING", StringComparison.OrdinalIgnoreCase)
                ? ServiceType.PURCHASE_AND_SHIPPING
                : ServiceType.SHIPPING_ONLY,
            CustomerName = customerName,
            CustomerEmail = customerEmail,
            CustomerPhone = customerPhone,
            VesselName = vesselName,
            VoyageNumber = voyageNumber,
            OriginPort = originPort,
            DestinationPort = destinationPort,
            BookingDate = FormatDate(el, "createdAt"),
            EstimatedDelivery = estimatedArrival,
            PaymentStatus = paymentStatus,
            OceanFreightCost = GetDec(el, "price"),
            InlandTowingCost = 0m,
            DocumentationFee = 0m,
            CompanyShippingFare = GetDec(el, "companyShippingFare"),
            PurchasePrice = GetNullableDec(el, "purchasePrice"),
            DamageCost = GetDec(el, "damageCost"),
            DamageCredit = GetDec(el, "damageCredit"),
            ReleaseToken = GetStr(el, "releaseToken"),
            CompanyGatePassRequested = el.TryGetProperty("companyGatePassRequested", out var gp) && gp.ValueKind == JsonValueKind.True,
            CompanyGatePassRequestedAt = GetStr(el, "companyGatePassRequestedAt"),
            CompanyGatePassCompletedAt = GetStr(el, "companyGetpassCompletedAt"),
            Notes = GetStr(el, "internalNotes") ?? string.Empty,
            Vehicle = new VehicleInspection
            {
                Vin = vin,
                Year = GetInt(el, "vehicleYear"),
                Make = GetStr(el, "vehicleMake") ?? string.Empty,
                Model = GetStr(el, "vehicleModel") ?? string.Empty,
                LotNumber = GetStr(el, "lotNumber") ?? string.Empty,
                AuctionYard = GetStr(el, "auctionName") ?? string.Empty,
                TitleStatus = GetStr(el, "titleStatus") ?? string.Empty,
                HasKeys = !el.TryGetProperty("hasKey", out var hk) || hk.ValueKind != JsonValueKind.False
            }
        };
    }

    private static ContainerRecord ParseContainer(JsonElement el)
    {
        var stRaw = GetStr(el, "status") ?? "CREATED";
        var st = Enum.TryParse<ContainerLifecycleStatus>(stRaw, true, out var parsed)
            ? parsed
            : ContainerLifecycleStatus.CREATED;

        return new ContainerRecord
        {
            Id = GetStr(el, "id") ?? Guid.NewGuid().ToString("N")[..8],
            ContainerNumber = GetStr(el, "containerNumber") ?? string.Empty,
            TrackingNumber = GetStr(el, "trackingNumber") ?? string.Empty,
            CompanyId = GetStr(el, "companyId"),
            VesselName = GetStr(el, "vesselName") ?? string.Empty,
            VoyageNumber = GetStr(el, "voyageNumber") ?? string.Empty,
            ShippingLine = GetStr(el, "shippingLine") ?? string.Empty,
            BookingNumber = GetStr(el, "bookingNumber") ?? string.Empty,
            LoadingPort = GetStr(el, "loadingPort") ?? string.Empty,
            DestinationPort = GetStr(el, "destinationPort") ?? string.Empty,
            CurrentLocation = GetStr(el, "currentLocation") ?? string.Empty,
            Status = st,
            Progress = GetInt(el, "progress"),
            MaxCapacity = GetInt(el, "maxCapacity"),
            CurrentCount = GetInt(el, "currentCount"),
            LoadingDate = FormatDate(el, "loadingDate"),
            DepartureDate = FormatDate(el, "departureDate"),
            EstimatedArrival = FormatDate(el, "estimatedArrival"),
            ExpensesTotal = 0m,
            Notes = GetStr(el, "notes") ?? string.Empty
        };
    }

    private static UserInvoiceRecord ParseInvoice(JsonElement el)
    {
        var stRaw = GetStr(el, "status") ?? "PENDING";
        var st = Enum.TryParse<UserInvoiceStatus>(stRaw, true, out var parsed)
            ? parsed
            : UserInvoiceStatus.PENDING;

        var custName = string.Empty;
        var custEmail = string.Empty;
        if (el.TryGetProperty("user", out var uEl) && uEl.ValueKind == JsonValueKind.Object)
        {
            custName = GetStr(uEl, "name") ?? string.Empty;
            custEmail = GetStr(uEl, "email") ?? string.Empty;
        }

        var id = GetStr(el, "id") ?? Guid.NewGuid().ToString("N")[..8];
        var invoice = new UserInvoiceRecord
        {
            Id = id,
            InvoiceNumber = GetStr(el, "invoiceNumber") ?? $"INV-{id[..Math.Min(8, id.Length)].ToUpperInvariant()}",
            UserId = GetStr(el, "userId") ?? string.Empty,
            CustomerName = custName,
            CustomerEmail = custEmail,
            ShipmentId = GetStr(el, "shipmentId"),
            Status = st,
            IssueDate = FormatDate(el, "issueDate"),
            DueDate = FormatDate(el, "dueDate"),
            PaidDate = FormatDate(el, "paidDate"),
            Subtotal = GetDec(el, "subtotal"),
            Tax = GetDec(el, "tax"),
            Discount = GetDec(el, "discount"),
            AmountPaid = GetDec(el, "amountPaid", GetDec(el, "paidAmount")),
            Currency = GetStr(el, "currency") ?? "USD",
            PaymentMethod = GetStr(el, "paymentMethod"),
            Notes = GetStr(el, "notes") ?? string.Empty
        };

        if (el.TryGetProperty("container", out var cEl) && cEl.ValueKind == JsonValueKind.Object)
            invoice.ContainerNumber = GetStr(cEl, "containerNumber");

        if (el.TryGetProperty("lineItems", out var items) && items.ValueKind == JsonValueKind.Array)
        {
            foreach (var item in items.EnumerateArray())
            {
                invoice.LineItems.Add(new InvoiceLineItemRecord
                {
                    Description = GetStr(item, "description") ?? string.Empty,
                    Type = GetStr(item, "type") ?? "OTHER_FEE",
                    Quantity = GetDec(item, "quantity", 1m),
                    UnitPrice = GetDec(item, "unitPrice")
                });
            }
        }

        return invoice;
    }

    private static AdminUser ParseUser(JsonElement el)
    {
        var created = FormatDate(el, "createdAt");
        return new AdminUser
        {
            Id = GetStr(el, "id") ?? $"usr-{Guid.NewGuid().ToString("N")[..6]}",
            Name = GetStr(el, "name") ?? string.Empty,
            Email = GetStr(el, "email") ?? string.Empty,
            Role = (GetStr(el, "role") ?? "user").ToLowerInvariant(),
            Balance = GetDec(el, "accountBalance"),
            CreatedAt = string.IsNullOrWhiteSpace(created) ? DateTime.UtcNow.ToString("yyyy-MM-dd") : created
        };
    }

    private static DispatchRecord ParseDispatch(JsonElement el)
    {
        var statusRaw = GetStr(el, "status") ?? "PENDING";
        var status = Enum.TryParse<DispatchStatus>(statusRaw, true, out var parsed) ? parsed : DispatchStatus.PENDING;
        var companyName = string.Empty;
        if (el.TryGetProperty("company", out var company) && company.ValueKind == JsonValueKind.Object)
            companyName = GetStr(company, "name") ?? string.Empty;

        return new DispatchRecord
        {
            Id = GetStr(el, "id") ?? $"dsp-{Guid.NewGuid().ToString("N")[..6]}",
            ReferenceNumber = GetStr(el, "referenceNumber") ?? string.Empty,
            CompanyId = GetStr(el, "companyId") ?? string.Empty,
            CompanyName = companyName,
            Origin = GetStr(el, "origin") ?? string.Empty,
            Destination = GetStr(el, "destination") ?? string.Empty,
            Status = status,
            DispatchDate = FormatDate(el, "dispatchDate"),
            EstimatedArrival = FormatDate(el, "estimatedArrival"),
            Cost = GetDec(el, "cost"),
            VehicleCount = GetNestedInt(el, "_count", "shipments", 0),
            Notes = GetStr(el, "notes") ?? string.Empty
        };
    }

    private static TransitRecord ParseTransit(JsonElement el)
    {
        var statusRaw = GetStr(el, "status") ?? "PENDING";
        var status = Enum.TryParse<TransitStatus>(statusRaw, true, out var parsed) ? parsed : TransitStatus.PENDING;

        var companyName = string.Empty;
        if (el.TryGetProperty("company", out var company) && company.ValueKind == JsonValueKind.Object)
            companyName = GetStr(company, "name") ?? string.Empty;
        if (string.IsNullOrWhiteSpace(companyName) &&
            el.TryGetProperty("currentCompany", out var currentCompany) && currentCompany.ValueKind == JsonValueKind.Object)
            companyName = GetStr(currentCompany, "name") ?? string.Empty;

        return new TransitRecord
        {
            Id = GetStr(el, "id") ?? $"trn-{Guid.NewGuid().ToString("N")[..6]}",
            ReferenceNumber = GetStr(el, "referenceNumber") ?? string.Empty,
            CompanyId = GetStr(el, "companyId") ?? string.Empty,
            CompanyName = companyName,
            Origin = GetStr(el, "origin") ?? string.Empty,
            Destination = GetStr(el, "destination") ?? string.Empty,
            Status = status,
            DispatchDate = FormatDate(el, "dispatchDate"),
            EstimatedDelivery = FormatDate(el, "estimatedDelivery"),
            ActualDelivery = FormatDate(el, "actualDelivery"),
            DeliveryReceiverName = GetStr(el, "deliveryReceiverName"),
            ProofUrl = GetStr(el, "deliveryProofUrl"),
            Cost = GetDec(el, "cost"),
            VehicleCount = GetNestedInt(el, "_count", "shipments", 0),
            Notes = GetStr(el, "notes") ?? string.Empty
        };
    }

    private static GatePassRequest ParseGatePass(JsonElement el)
    {
        var shipmentId = GetStr(el, "id") ?? Guid.NewGuid().ToString("N")[..12];
        var started = FormatDateTime(el, "companyGetpassStartedAt");
        var completed = FormatDateTime(el, "companyGetpassCompletedAt");
        var seconds = GetInt(el, "companyGetpassDurationSeconds");
        var year = GetInt(el, "vehicleYear");
        var make = GetStr(el, "vehicleMake") ?? string.Empty;
        var model = GetStr(el, "vehicleModel") ?? string.Empty;
        var vehicleType = GetStr(el, "vehicleType") ?? string.Empty;
        var label = string.Join(" ", new[] { year > 0 ? year.ToString() : string.Empty, make, model }
            .Where(p => !string.IsNullOrWhiteSpace(p))).Trim();
        if (string.IsNullOrWhiteSpace(label)) label = vehicleType;

        var containerNumber = string.Empty;
        if (el.TryGetProperty("container", out var container) && container.ValueKind == JsonValueKind.Object)
            containerNumber = GetStr(container, "containerNumber") ?? string.Empty;

        return new GatePassRequest
        {
            Id = $"gp-{shipmentId}",
            ShipmentId = shipmentId,
            TrackingNumber = GetStr(el, "trackingNumber") ?? string.Empty,
            VehicleLabel = label,
            Vin = GetStr(el, "vehicleVIN") ?? string.Empty,
            ContainerNumber = containerNumber,
            RequestedAt = started,
            CompletedAt = string.IsNullOrWhiteSpace(completed) ? null : completed,
            DurationMinutes = seconds > 0 ? seconds / 60 : 0,
            Status = !string.IsNullOrWhiteSpace(completed) ? "COMPLETED" : !string.IsNullOrWhiteSpace(started) ? "IN_PROGRESS" : "REQUESTED"
        };
    }

    private static string? GetStr(JsonElement el, string prop)
        => el.TryGetProperty(prop, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;

    private static int GetInt(JsonElement el, string prop, int fallback = 0)
        => el.TryGetProperty(prop, out var v) && v.ValueKind == JsonValueKind.Number && v.TryGetInt32(out var i) ? i : fallback;

    private static decimal GetDec(JsonElement el, string prop, decimal fallback = 0m)
        => el.TryGetProperty(prop, out var v) && v.ValueKind == JsonValueKind.Number && v.TryGetDecimal(out var d) ? d : fallback;

    private static decimal? GetNullableDec(JsonElement el, string prop)
        => el.TryGetProperty(prop, out var v) && v.ValueKind == JsonValueKind.Number && v.TryGetDecimal(out var d) ? d : null;

    private static int AddJsonArray<T>(JsonElement root, string prop, List<T> target, Func<JsonElement, T> parse)
    {
        if (!root.TryGetProperty(prop, out var arr) || arr.ValueKind != JsonValueKind.Array) return 0;
        var added = 0;
        foreach (var el in arr.EnumerateArray())
        {
            target.Add(parse(el));
            added++;
        }
        return added;
    }

    private static int GetNestedInt(JsonElement el, string obj, string prop, int fallback)
        => el.TryGetProperty(obj, out var nested) && nested.ValueKind == JsonValueKind.Object
            ? GetInt(nested, prop, fallback)
            : fallback;

    private static string FormatDateTime(JsonElement el, string prop)
    {
        var raw = GetStr(el, prop);
        return DateTime.TryParse(raw, CultureInfo.InvariantCulture, DateTimeStyles.AdjustToUniversal, out var parsed)
            ? parsed.ToString("yyyy-MM-dd HH:mm")
            : string.Empty;
    }

    private static string FormatDate(JsonElement el, string prop)
    {
        var raw = GetStr(el, prop);
        return DateTime.TryParse(raw, CultureInfo.InvariantCulture, DateTimeStyles.AdjustToUniversal, out var parsed)
            ? parsed.ToString("yyyy-MM-dd")
            : string.Empty;
    }

    private static string NormalizeUrl(string url)
    {
        var trimmed = (url ?? "https://jacxishipping.com").Trim().TrimEnd('/');
        if (!trimmed.StartsWith("http://", StringComparison.OrdinalIgnoreCase) &&
            !trimmed.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
        {
            trimmed = "https://" + trimmed;
        }
        return trimmed;
    }
}
