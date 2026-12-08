'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  AlertCircle,
  Bot,
  Check,
  Code2,
  Copy,
  Cpu,
  Database,
  Eye,
  EyeOff,
  ExternalLink,
  KeyRound,
  Layers,
  Lock,
  Play,
  PlugZap,
  RefreshCcw,
  RotateCw,
  Search as SearchIcon,
  Server,
  ShieldCheck,
  Sparkles,
  Terminal,
  Unlock,
  Zap,
} from 'lucide-react';
import {
  PageHeader,
  Button,
  BareSelect,
  DashboardPageSkeleton,
  FormField,
  StatsCard,
  StatusBadge,
  toast,
} from '@/components/design-system';
import { DataTable } from '@/components/ui/DataTable';
import {
  DashboardGrid,
  DashboardPanel,
  DashboardSurface,
} from '@/components/dashboard/DashboardSurface';
import { hasPermission } from '@/lib/rbac';

type McpParameter = {
  name: string;
  type: string;
  required: boolean;
  description: string;
  defaultValue?: string;
};

type McpTool = {
  name: string;
  category: 'Search' | 'Tracking' | 'Operations' | 'Analytics' | 'Quotes';
  description: string;
  parameters: McpParameter[];
  sampleArgs: Record<string, unknown>;
};

type McpResource = {
  uri: string;
  name: string;
  mimeType: string;
  description: string;
};

type McpPrompt = {
  name: string;
  description: string;
  arguments: string[];
};

type McpLog = {
  id: string;
  feature: string;
  entityType: string | null;
  entityId: string | null;
  provider: string;
  model: string | null;
  prompt: string;
  response: string | null;
  status: string;
  createdAt: string;
};

type McpAdminPayload = {
  serverInfo: {
    name: string;
    version: string;
    protocolVersion: string;
    transports: string[];
  };
  settings: {
    enabled: boolean;
    apiKey: string;
    authMode: 'required' | 'optional';
    dataSource: 'database' | 'snapshot';
    googleOAuthEnabled: boolean;
    googleClientId: string;
    googleClientSecret: string;
    allowedGoogleDomains: string;
    requireExistingUser: boolean;
    oauthAccessToken?: string;
  };
  stats: {
    totalShipments: number;
    totalContainers: number;
    activeOceanContainers: number;
    yardOnHandShipments: number;
    shipmentsByStatus: Record<string, number>;
    containersByStatus: Record<string, number>;
    dataSource: string;
  };
  tools: McpTool[];
  resources: McpResource[];
  prompts: McpPrompt[];
  logs: McpLog[];
  endpoints: {
    production: {
      baseUrl: string;
      mcpStreamableHttp: string;
      openApiSpec: string;
      chatGptPluginManifest: string;
      simpleGeminiGateway: string;
      schemasEndpoint: string;
      searchVin: string;
      searchContainer: string;
      track: string;
    };
    current: {
      baseUrl: string;
      mcpStreamableHttp: string;
      openApiSpec: string;
      chatGptPluginManifest: string;
      simpleGeminiGateway: string;
    };
  };
};

type ActiveTab = 'playground' | 'connect' | 'security' | 'catalog';
type AgentPlatform = 'chatgpt' | 'gemini' | 'grok' | 'claude';

export default function McpDashboardPage() {
  const router = useRouter();
  const { data: session, status } = useSession();

  const [data, setData] = useState<McpAdminPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('playground');
  const [selectedPlatform, setSelectedPlatform] = useState<AgentPlatform>('chatgpt');

  // Playground state
  const [selectedToolName, setSelectedToolName] = useState<string>('search_vin');
  const [toolArgs, setToolArgs] = useState<Record<string, unknown>>({
    vin: 'JTEBU5JR4A5011946',
    includeTracking: true,
  });
  const [executingTool, setExecutingTool] = useState(false);
  const [toolOutput, setToolOutput] = useState<{
    toolName: string;
    durationMs: number;
    summary: string;
    result: unknown;
  } | null>(null);

  // Security & Google OAuth state
  const [showApiKey, setShowApiKey] = useState(false);
  const [rotatingKey, setRotatingKey] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [googleClientIdInput, setGoogleClientIdInput] = useState('');
  const [googleClientSecretInput, setGoogleClientSecretInput] = useState('');
  const [allowedDomainsInput, setAllowedDomainsInput] = useState('*');

  const canAccessMcp =
    session?.user?.role === 'admin' ||
    hasPermission(session?.user?.role, 'shipments:read_all');

  const fetchMcpDashboard = useCallback(async (silent = false) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      if (!silent) setLoading(true);
      setLoadError(null);
      const res = await fetch('/api/mcp/admin', { cache: 'no-store', signal: controller.signal });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to load MCP server state');
      }
      setData(json);
      if (json.settings) {
        setGoogleClientIdInput(json.settings.googleClientId || '');
        setGoogleClientSecretInput(json.settings.googleClientSecret || '');
        setAllowedDomainsInput(json.settings.allowedGoogleDomains || '*');
      }
    } catch (err) {
      const message =
        err instanceof Error && err.name === 'AbortError'
          ? 'The MCP server took too long to respond. Check that it is running, then try again.'
          : (err instanceof Error && err.message) || 'Failed to load MCP dashboard';
      setLoadError(message);
      if (silent) toast.error(message);
    } finally {
      clearTimeout(timeout);
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (status === 'loading') return;
    if (!session || !canAccessMcp) {
      router.replace('/dashboard');
      return;
    }
    const timer = setTimeout(() => {
      void fetchMcpDashboard();
    }, 0);
    return () => clearTimeout(timer);
  }, [canAccessMcp, fetchMcpDashboard, router, session, status]);

  const handleSelectTool = (tool: McpTool) => {
    setSelectedToolName(tool.name);
    setToolArgs({ ...tool.sampleArgs });
  };

  const handleExecuteTool = async () => {
    try {
      setExecutingTool(true);
      const res = await fetch('/api/mcp/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'execute_tool',
          toolName: selectedToolName,
          args: toolArgs,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Tool execution failed');
      }
      setToolOutput({
        toolName: json.toolName,
        durationMs: json.durationMs,
        summary: json.summary,
        result: json.result,
      });
      if (json.logs && data) {
        setData({ ...data, logs: json.logs });
      }
      toast.success(`Executed ${selectedToolName} in ${json.durationMs}ms`);
    } catch (err) {
      toast.error((err instanceof Error && err.message) || 'Failed to execute MCP tool');
    } finally {
      setExecutingTool(false);
    }
  };

  const handleRotateKey = async () => {
    try {
      setRotatingKey(true);
      const res = await fetch('/api/mcp/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'rotate_key' }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to rotate API key');
      }
      if (data) {
        setData({
          ...data,
          settings: { ...data.settings, ...json.settings },
        });
      }
      setShowApiKey(true);
      toast.success('Generated new MCP API key');
    } catch (err) {
      toast.error((err instanceof Error && err.message) || 'Failed to rotate API key');
    } finally {
      setRotatingKey(false);
    }
  };

  const handleUpdateSettings = async (updates: {
    enabled?: boolean;
    authMode?: 'required' | 'optional';
    googleOAuthEnabled?: boolean;
    googleClientId?: string;
    googleClientSecret?: string;
    allowedGoogleDomains?: string;
    requireExistingUser?: boolean;
  }) => {
    try {
      setSavingSettings(true);
      const res = await fetch('/api/mcp/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_settings',
          ...updates,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to update settings');
      }
      if (data) {
        setData({
          ...data,
          settings: { ...data.settings, ...json.settings },
        });
      }
      toast.success('MCP Gateway settings updated');
    } catch (err) {
      toast.error((err instanceof Error && err.message) || 'Failed to update settings');
    } finally {
      setSavingSettings(false);
    }
  };

  const copyToClipboard = async (text: string, id: string, label = 'Copied to clipboard') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast.success(label);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast.error('Failed to copy');
    }
  };

  if (status === 'loading' || loading) {
    return (
      <DashboardPageSkeleton
        title="MCP Server & AI Gateway"
        description="Loading your MCP server, gateway settings, and tool catalog."
      />
    );
  }

  if (!data) {
    if (!loadError) return <DashboardPageSkeleton />;
    return (
      <DashboardSurface>
        <PageHeader
          showBreadcrumbs
          title="MCP Server & AI Gateway"
          description="Manage your Model Context Protocol (MCP) server, API authentication keys, interactive tool playground, and 1-click integrations."
        />
        <DashboardPanel>
          <div className="flex flex-col items-center gap-4 py-12 text-center">
            <AlertCircle className="h-10 w-10 text-[var(--error)]" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                MCP dashboard unavailable
              </h2>
              <p className="mt-1 max-w-md text-sm text-[var(--text-secondary)]">{loadError}</p>
            </div>
            <Button
              variant="outline"
              icon={<RefreshCcw className="h-4 w-4" />}
              onClick={() => void fetchMcpDashboard()}
            >
              Try again
            </Button>
          </div>
        </DashboardPanel>
      </DashboardSurface>
    );
  }

  const selectedTool =
    data.tools.find((t) => t.name === selectedToolName) || data.tools[0];
  const apiKey = data.settings.apiKey;
  const maskedKey =
    apiKey.length > 14
      ? `${apiKey.slice(0, 10)}••••••••••••••••••••${apiKey.slice(-6)}`
      : '••••••••••••••••';
  const prodUrl = data.endpoints.production.baseUrl;

  return (
    <DashboardSurface>
      <PageHeader
        showBreadcrumbs
        title="MCP Server & AI Gateway"
        description="Manage your Model Context Protocol (MCP) server, API authentication keys, interactive tool playground, and 1-click integrations for ChatGPT, Google Gemini, xAI Grok, and Claude."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              status={data.settings.enabled ? 'success' : 'warning'}
              label={data.settings.enabled ? 'ACTIVE' : 'PAUSED'}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                handleUpdateSettings({ enabled: !data.settings.enabled })
              }
              disabled={savingSettings}
            >
              {data.settings.enabled ? 'Pause Gateway' : 'Enable Gateway'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={<RefreshCcw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />}
              onClick={() => {
                setRefreshing(true);
                void fetchMcpDashboard(true);
              }}
            >
              Refresh
            </Button>
          </div>
        }
      />

      {/* Top KPI Cards */}
      <DashboardGrid className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          title="MCP Server Status"
          value={data.settings.enabled ? 'Online' : 'Paused'}
          subtitle={`Protocol ${data.serverInfo.protocolVersion} • ${data.settings.dataSource.toUpperCase()}`}
          icon={<Server className="h-5 w-5" />}
          variant={data.settings.enabled ? 'success' : 'warning'}
        />
        <StatsCard
          title="Registered Capabilities"
          value={`${data.tools.length} Tools`}
          subtitle={`${data.resources.length} Resources • ${data.prompts.length} Prompts`}
          icon={<Cpu className="h-5 w-5" />}
          variant="default"
        />
        <StatsCard
          title="Indexed Logistics Data"
          value={`${data.stats.totalShipments.toLocaleString()} VINs`}
          subtitle={`${data.stats.totalContainers.toLocaleString()} Containers • ${data.stats.activeOceanContainers} Active`}
          icon={<Database className="h-5 w-5" />}
          variant="info"
        />
        <StatsCard
          title="Authentication Mode"
          value={data.settings.authMode === 'required' ? 'Protected' : 'Public Read'}
          subtitle="Bearer Key, X-API-Key & LoginCode"
          icon={<ShieldCheck className="h-5 w-5" />}
          variant={data.settings.authMode === 'required' ? 'success' : 'warning'}
        />
      </DashboardGrid>

      {/* Main Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] pb-3">
        {[
          {
            id: 'playground',
            label: 'Interactive Tool Playground',
            icon: <Play className="h-4 w-4" />,
          },
          {
            id: 'connect',
            label: 'Connect AI Agents (ChatGPT, Gemini, Grok)',
            icon: <PlugZap className="h-4 w-4" />,
          },
          {
            id: 'security',
            label: 'API Keys & Authentication',
            icon: <KeyRound className="h-4 w-4" />,
          },
          {
            id: 'catalog',
            label: `Tools Catalog & Activity Logs (${data.logs.length})`,
            icon: <Layers className="h-4 w-4" />,
          },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <Button
              key={tab.id}
              type="button"
              variant={active ? 'primary' : 'outline'}
              size="sm"
              icon={tab.icon}
              aria-pressed={active}
              onClick={() => setActiveTab(tab.id as ActiveTab)}
            >
              {tab.label}
            </Button>
          );
        })}
      </div>

      {/* =================================================================== */}
      {/* TAB 1: INTERACTIVE TOOL PLAYGROUND                                  */}
      {/* =================================================================== */}
      {activeTab === 'playground' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Tool Selector */}
          <div className="lg:col-span-4 space-y-4">
            <DashboardPanel
              title="Available MCP Tools (10)"
              description="Select any tool to test live queries against your logistics data."
            >
              <div className="space-y-2">
                {data.tools.map((tool) => {
                  const isSelected = tool.name === selectedToolName;
                  return (
                    <Button
                      key={tool.name}
                      type="button"
                      variant="ghost"
                      aria-pressed={isSelected}
                      onClick={() => handleSelectTool(tool)}
                      className={`!h-auto w-full !justify-start !rounded-xl !p-3 !text-left !font-normal ${
                        isSelected
                          ? '!border-[var(--accent-gold)] !bg-[rgba(var(--accent-gold-rgb),0.08)]'
                          : '!border-[var(--border)] !bg-[var(--background)] hover:!border-[var(--accent-gold)]/40'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                          {tool.name}()
                        </span>
                        <span className="rounded-md bg-[var(--panel)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] border border-[var(--border)]">
                          {tool.category}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-secondary)] line-clamp-2">
                        {tool.description}
                      </p>
                    </Button>
                  );
                })}
              </div>
            </DashboardPanel>
          </div>

          {/* Right Column: Parameter Inputs & Execution Result */}
          <div className="lg:col-span-8 space-y-6">
            <DashboardPanel
              title={`Execute Tool: ${selectedTool.name}`}
              description={selectedTool.description}
              actions={
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setToolArgs({ ...selectedTool.sampleArgs })}
                >
                  Load Sample Args
                </Button>
              }
            >
              <div className="space-y-4">
                {selectedTool.parameters.length === 0 ? (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 text-xs text-[var(--text-secondary)]">
                    This tool takes no input arguments. Click <strong>Run MCP Tool</strong> below to execute.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {selectedTool.parameters.map((param) => (
                      <div key={param.name} className="space-y-1.5">
                        <label
                          htmlFor={`tool-param-${param.name}`}
                          className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]"
                        >
                          <span className="font-mono">
                            {param.name}
                            {param.required && (
                              <span className="ml-1 text-[var(--error)]">*</span>
                            )}
                          </span>
                          <span className="text-[10px] uppercase text-[var(--text-secondary)]">
                            {param.type}
                          </span>
                        </label>
                        {param.type === 'boolean' ? (
                          <BareSelect
                            id={`tool-param-${param.name}`}
                            aria-label={param.name}
                            value={String(toolArgs[param.name] ?? true)}
                            onChange={(e) =>
                              setToolArgs({
                                ...toolArgs,
                                [param.name]: e.target.value === 'true',
                              })
                            }
                            size="medium"
                            options={[
                              { value: 'true', label: 'true' },
                              { value: 'false', label: 'false' },
                            ]}
                          />
                        ) : (
                          <FormField
                            id={`tool-param-${param.name}`}
                            aria-label={param.name}
                            type={param.type === 'number' ? 'number' : 'text'}
                            value={String(toolArgs[param.name] ?? '')}
                            placeholder={param.description}
                            onChange={(e) =>
                              setToolArgs({
                                ...toolArgs,
                                [param.name]:
                                  param.type === 'number'
                                    ? Number(e.target.value)
                                    : e.target.value,
                              })
                            }
                            size="medium"
                          />
                        )}
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          {param.description}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
                  <div className="text-xs text-[var(--text-secondary)] font-mono">
                    POST /api/mcp/admin → {selectedTool.name}
                  </div>
                  <Button
                    variant="primary"
                    icon={<Zap className="h-4 w-4" />}
                    onClick={handleExecuteTool}
                    disabled={executingTool}
                  >
                    {executingTool ? 'Running Tool...' : 'Run MCP Tool'}
                  </Button>
                </div>
              </div>
            </DashboardPanel>

            {/* Output Panel */}
            {toolOutput && (
              <DashboardPanel
                title={`Execution Output: ${toolOutput.toolName}`}
                description={toolOutput.summary}
                actions={
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-[rgba(var(--success-rgb),0.12)] px-2.5 py-1 text-xs font-semibold text-[var(--success)]">
                      {toolOutput.durationMs} ms
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      icon={
                        copiedId === 'tool-output' ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )
                      }
                      onClick={() =>
                        copyToClipboard(
                          JSON.stringify(toolOutput.result, null, 2),
                          'tool-output',
                          'Copied JSON response'
                        )
                      }
                    >
                      Copy JSON
                    </Button>
                  </div>
                }
              >
                <pre className="max-h-[420px] overflow-auto rounded-xl border border-[var(--border)] bg-[#141619] p-4 font-mono text-xs text-emerald-300 leading-relaxed">
                  {JSON.stringify(toolOutput.result, null, 2)}
                </pre>
              </DashboardPanel>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: CONNECT AI AGENTS (CHATGPT, GEMINI, GROK, CLAUDE)            */}
      {/* =================================================================== */}
      {activeTab === 'connect' && (
        <div className="space-y-6">
          {/* Platform Selector Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                id: 'chatgpt',
                title: 'ChatGPT Plugin & Actions',
                subtitle: 'OpenAPI 3.1 + ai-plugin.json',
                badge: 'OpenAI',
              },
              {
                id: 'gemini',
                title: 'Simple Google Gemini',
                subtitle: '/api/gemini Function Calling',
                badge: 'Google AI',
              },
              {
                id: 'grok',
                title: 'xAI Grok 2 / Grok 3',
                subtitle: 'OpenAI-compatible tool schema',
                badge: 'xAI',
              },
              {
                id: 'claude',
                title: 'Claude / Cursor / Antigravity',
                subtitle: 'Streamable HTTP & Stdio MCP',
                badge: 'Native MCP',
              },
            ].map((item) => {
              const active = selectedPlatform === item.id;
              return (
                <Button
                  key={item.id}
                  type="button"
                  variant="ghost"
                  aria-pressed={active}
                  onClick={() => setSelectedPlatform(item.id as AgentPlatform)}
                  className={`!flex !h-auto !flex-col !items-stretch !justify-between !rounded-2xl !border !p-4 !text-left !font-normal ${
                    active
                      ? '!border-[var(--accent-gold)] !bg-[rgba(var(--accent-gold-rgb),0.08)]'
                      : '!border-[var(--border)] !bg-[var(--panel)] hover:!border-[var(--accent-gold)]/40'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="rounded-md bg-[var(--background)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-gold-text)] border border-[var(--border)]">
                      {item.badge}
                    </span>
                    <Sparkles className="h-4 w-4 text-[var(--accent-gold-text)]" />
                  </div>
                  <div className="mt-3 w-full">
                    <div className="font-semibold text-sm text-[var(--text-primary)]">
                      {item.title}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                      {item.subtitle}
                    </div>
                  </div>
                </Button>
              );
            })}
          </div>

          {/* 1. CHATGPT CONFIGURATION */}
          {selectedPlatform === 'chatgpt' && (
            <DashboardPanel
              title="Connect with ChatGPT (Custom GPT Action & Plugin Manifest)"
              description="Create a Custom GPT or register as a ChatGPT Plugin using your production domain https://jacxishipping.com."
              actions={
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    icon={<ExternalLink className="h-3.5 w-3.5" />}
                    onClick={() => window.open('/openapi.json', '_blank')}
                  >
                    Preview openapi.json
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={<ExternalLink className="h-3.5 w-3.5" />}
                    onClick={() =>
                      window.open('/.well-known/ai-plugin.json', '_blank')
                    }
                  >
                    Preview ai-plugin.json
                  </Button>
                </div>
              }
            >
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Method A: Custom GPT Actions (Recommended)
                  </h2>
                  <ol className="list-decimal list-inside space-y-2.5 text-sm text-[var(--text-primary)]">
                    <li>
                      Open <strong>ChatGPT</strong> → <strong>Explore GPTs</strong> →{' '}
                      <strong>Create a GPT</strong>.
                    </li>
                    <li>
                      Go to <strong>Configure</strong> → scroll down to{' '}
                      <strong>Actions</strong> → click <strong>Create new action</strong>.
                    </li>
                    <li>
                      Click <strong>Import from URL</strong> and paste your OpenAPI URL:
                    </li>
                  </ol>
                  <div className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--background)] px-3.5 py-2.5">
                    <code className="text-xs font-mono text-[var(--text-primary)] truncate">
                      {prodUrl}/openapi.json
                    </code>
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Copy className="h-3.5 w-3.5" />}
                      onClick={() =>
                        copyToClipboard(
                          `${prodUrl}/openapi.json`,
                          'chatgpt-openapi',
                          'Copied OpenAPI URL'
                        )
                      }
                    >
                      Copy
                    </Button>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    4. Under <strong>Authentication</strong>, select{' '}
                    <strong>API Key</strong> → Auth Type: <strong>Bearer</strong>, and
                    paste your <code>MCP_API_KEY</code>.
                  </p>
                </div>

                <div className="space-y-4">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Method B: Official Plugin Manifest (/.well-known/ai-plugin.json)
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)]">
                    Plugin stores and frameworks (ChatGPT Plugins, LibreChat, Dify,
                    LangChain, Flowise) automatically discover your plugin from:
                  </p>
                  <div className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--background)] px-3.5 py-2.5">
                    <code className="text-xs font-mono text-[var(--text-primary)] truncate">
                      {prodUrl}/.well-known/ai-plugin.json
                    </code>
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Copy className="h-3.5 w-3.5" />}
                      onClick={() =>
                        copyToClipboard(
                          `${prodUrl}/.well-known/ai-plugin.json`,
                          'chatgpt-plugin',
                          'Copied Plugin Manifest URL'
                        )
                      }
                    >
                      Copy
                    </Button>
                  </div>
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        Bearer Token (MCP_API_KEY)
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={<Copy className="h-3.5 w-3.5" />}
                        onClick={() =>
                          copyToClipboard(apiKey, 'chatgpt-key', 'Copied API Key')
                        }
                      >
                        Copy Key
                      </Button>
                    </div>
                    <code className="block text-xs font-mono text-[var(--text-secondary)] break-all">
                      {showApiKey ? apiKey : maskedKey}
                    </code>
                  </div>
                </div>
              </div>
            </DashboardPanel>
          )}

          {/* 2. SIMPLE GEMINI CONFIGURATION */}
          {selectedPlatform === 'gemini' && (
            <DashboardPanel
              title="Connect with Simple Google Gemini (/api/gemini)"
              description="Plug-and-play Function Calling gateway for Google Gemini API, Google AI Studio, and Gemini Live."
              actions={
                <Button
                  variant="outline"
                  size="sm"
                  icon={<Copy className="h-3.5 w-3.5" />}
                  onClick={() =>
                    copyToClipboard(
                      `import google.generativeai as genai\nimport requests\n\ngenai.configure(api_key="YOUR_GEMINI_API_KEY")\nAPI_URL = "${prodUrl}/api/gemini"\nHEADERS = {"Authorization": "Bearer ${apiKey}"}\n\ndef search_vin(vin: str, includeTracking: bool = True):\n    """Search for a vehicle shipment in Jacxi Shipping by VIN or lot number."""\n    return requests.post(API_URL, headers=HEADERS, json={"name": "search_vin", "args": {"vin": vin, "includeTracking": includeTracking}}).json()\n\ndef search_container(containerNumber: str, includeShipments: bool = True):\n    """Search for an ocean container by container number or booking ID."""\n    return requests.post(API_URL, headers=HEADERS, json={"name": "search_container", "args": {"containerNumber": containerNumber, "includeShipments": includeShipments}}).json()\n\nmodel = genai.GenerativeModel("gemini-1.5-pro", tools=[search_vin, search_container])\nchat = model.start_chat(enable_automatic_function_calling=True)\nprint(chat.send_message("Where is container CAAU5189072?").text)`,
                      'gemini-python',
                      'Copied Gemini Python code'
                    )
                  }
                >
                  Copy Python Code
                </Button>
              }
            >
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--background)] px-4 py-3">
                  <div>
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      Simple Gemini Endpoint URL
                    </div>
                    <code className="text-xs font-mono text-[var(--text-secondary)]">
                      {prodUrl}/api/gemini
                    </code>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={<Copy className="h-3.5 w-3.5" />}
                    onClick={() =>
                      copyToClipboard(
                        `${prodUrl}/api/gemini`,
                        'gemini-url',
                        'Copied Gemini Endpoint URL'
                      )
                    }
                  >
                    Copy URL
                  </Button>
                </div>

                <pre className="overflow-auto rounded-xl border border-[var(--border)] bg-[#141619] p-4 font-mono text-xs text-emerald-300 leading-relaxed">
{`import google.generativeai as genai
import requests

genai.configure(api_key="YOUR_GEMINI_API_KEY")

API_URL = "${prodUrl}/api/gemini"
HEADERS = {"Authorization": "Bearer ${showApiKey ? apiKey : maskedKey}"}

def search_vin(vin: str, includeTracking: bool = True):
    """Search for a vehicle shipment in Jacxi Shipping by VIN or lot number."""
    return requests.post(API_URL, headers=HEADERS, json={
        "name": "search_vin",
        "args": {"vin": vin, "includeTracking": includeTracking}
    }).json()

def search_container(containerNumber: str, includeShipments: bool = True):
    """Search for an ocean freight container by container number or booking ID."""
    return requests.post(API_URL, headers=HEADERS, json={
        "name": "search_container",
        "args": {"containerNumber": containerNumber, "includeShipments": includeShipments}
    }).json()

model = genai.GenerativeModel("gemini-1.5-pro", tools=[search_vin, search_container])
chat = model.start_chat(enable_automatic_function_calling=True)
response = chat.send_message("Where is container CAAU5189072 and what cars are inside?")
print(response.text)`}
                </pre>
              </div>
            </DashboardPanel>
          )}

          {/* 3. GROK CONFIGURATION */}
          {selectedPlatform === 'grok' && (
            <DashboardPanel
              title="Connect with xAI Grok (Grok 2 / Grok 3 API)"
              description="Use OpenAI-compatible tool definitions with xAI's API."
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--background)] px-4 py-3">
                  <div>
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      Grok Tool Schemas Endpoint
                    </div>
                    <code className="text-xs font-mono text-[var(--text-secondary)]">
                      {prodUrl}/api/ai/schemas?format=grok
                    </code>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={<Copy className="h-3.5 w-3.5" />}
                    onClick={() =>
                      copyToClipboard(
                        `${prodUrl}/api/ai/schemas?format=grok`,
                        'grok-url',
                        'Copied Grok Schemas URL'
                      )
                    }
                  >
                    Copy URL
                  </Button>
                </div>

                <pre className="overflow-auto rounded-xl border border-[var(--border)] bg-[#141619] p-4 font-mono text-xs text-emerald-300 leading-relaxed">
{`import os, requests, json
from openai import OpenAI

client = OpenAI(api_key=os.environ["XAI_API_KEY"], base_url="https://api.x.ai/v1")
tools = requests.get("${prodUrl}/api/ai/schemas?format=grok").json()["tools"]

response = client.chat.completions.create(
    model="grok-beta",
    messages=[{"role": "user", "content": "Search VIN JTEBU5JR4A5011946 on Jacxi Shipping"}],
    tools=tools,
    tool_choice="auto"
)`}
                </pre>
              </div>
            </DashboardPanel>
          )}

          {/* 4. CLAUDE / CURSOR / ANTIGRAVITY NATIVE MCP */}
          {selectedPlatform === 'claude' && (
            <DashboardPanel
              title="Native MCP Configuration with Google OAuth 2.0 (Antigravity, Claude, Cursor)"
              description="Connect via Remote Streamable HTTP on Vercel using Google OAuth 2.0 discovery or your signed Google OAuth token."
              actions={
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    icon={<Copy className="h-3.5 w-3.5" />}
                    onClick={() =>
                      copyToClipboard(
                        JSON.stringify(
                          {
                            mcpServers: {
                              jacxishipping: {
                                url: `${prodUrl}/api/mcp`,
                                auth: {
                                  type: 'oauth',
                                  provider: 'google',
                                  authorizationUrl: `${prodUrl}/api/oauth/authorize`,
                                  tokenUrl: `${prodUrl}/api/oauth/token`,
                                  scopes: ['openid', 'email', 'profile', 'mcp:tools'],
                                },
                              },
                            },
                          },
                          null,
                          2
                        ),
                        'mcp-oauth-json',
                        'Copied Google OAuth mcp_config.json'
                      )
                    }
                  >
                    Copy Google OAuth Config
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={<Copy className="h-3.5 w-3.5" />}
                    onClick={() =>
                      copyToClipboard(
                        JSON.stringify(
                          {
                            mcpServers: {
                              jacxishipping: {
                                url: `${prodUrl}/api/mcp`,
                                headers: {
                                  Authorization: `Bearer ${data.settings.oauthAccessToken || apiKey}`,
                                },
                              },
                            },
                          },
                          null,
                          2
                        ),
                        'mcp-token-json',
                        'Copied Google OAuth Token Config'
                      )
                    }
                  >
                    Copy Google OAuth Bearer Config
                  </Button>
                </div>
              }
            >
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Option A: Google OAuth 2.0 Flow (mcp_config.json)
                  </div>
                  <pre className="overflow-auto rounded-xl border border-[var(--border)] bg-[#141619] p-4 font-mono text-xs text-emerald-300 leading-relaxed">
{`{
  "mcpServers": {
    "jacxishipping": {
      "url": "${prodUrl}/api/mcp",
      "auth": {
        "type": "oauth",
        "provider": "google",
        "authorizationUrl": "${prodUrl}/api/oauth/authorize",
        "tokenUrl": "${prodUrl}/api/oauth/token",
        "scopes": ["openid", "email", "profile", "mcp:tools"]
      }
    }
  }
}`}
                  </pre>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Option B: Signed Google OAuth Bearer Token (mcp_config.json)
                  </div>
                  <pre className="overflow-auto rounded-xl border border-[var(--border)] bg-[#141619] p-4 font-mono text-xs text-emerald-300 leading-relaxed">
{`{
  "mcpServers": {
    "jacxishipping": {
      "url": "${prodUrl}/api/mcp",
      "headers": {
        "Authorization": "Bearer ${
          showApiKey
            ? data.settings.oauthAccessToken || apiKey
            : 'jx_oauth.eyJ1c2VyIjp7InByb3ZpZGVyIjoiZ29vZ2xlIn19••••••'
        }"
      }
    }
  }
}`}
                  </pre>
                </div>
              </div>
            </DashboardPanel>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: API KEYS & GOOGLE OAUTH 2.0 SECURITY                         */}
      {/* =================================================================== */}
      {activeTab === 'security' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-6">
            <DashboardPanel
              title="Google OAuth 2.0 & MCP OAuth 2.1 Provider"
              description="Allow MCP clients (Antigravity, Claude, Cursor, ChatGPT, Gemini) to authenticate via Google Sign-In (/api/oauth/authorize) or Google OAuth Bearer tokens."
              actions={
                <div className="flex items-center gap-2">
                  <StatusBadge
                    status={data.settings.googleOAuthEnabled ? 'success' : 'warning'}
                    label={data.settings.googleOAuthEnabled ? 'GOOGLE OAUTH ENABLED' : 'DISABLED'}
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    icon={<ExternalLink className="h-3.5 w-3.5" />}
                    onClick={() => window.open('/api/oauth/authorize?client_id=jacxi-mcp-test', '_blank')}
                  >
                    Test Google Login Screen
                  </Button>
                </div>
              }
            >
              <div className="space-y-4">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                        Google Cloud Console — Authorized Redirect URI
                      </div>
                      <code className="font-mono text-xs font-semibold text-[var(--text-primary)] break-all">
                        {prodUrl}/api/oauth/callback/google
                      </code>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      icon={<Copy className="h-3.5 w-3.5" />}
                      onClick={() =>
                        copyToClipboard(
                          `${prodUrl}/api/oauth/callback/google`,
                          'google-cb',
                          'Copied Google Redirect URI'
                        )
                      }
                    >
                      Copy Redirect URI
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label
                      htmlFor="google-client-id"
                      className="block text-xs font-semibold text-[var(--text-primary)]"
                    >
                      Google Client ID (GOOGLE_CLIENT_ID)
                    </label>
                    <FormField
                      id="google-client-id"
                      type="text"
                      value={googleClientIdInput}
                      onChange={(e) => setGoogleClientIdInput(e.target.value)}
                      placeholder="xxxx.apps.googleusercontent.com"
                      className="!bg-[var(--background)] font-mono"
                      size="small"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="google-client-secret"
                      className="block text-xs font-semibold text-[var(--text-primary)]"
                    >
                      Google Client Secret (GOOGLE_CLIENT_SECRET)
                    </label>
                    <FormField
                      id="google-client-secret"
                      type="password"
                      value={googleClientSecretInput}
                      onChange={(e) => setGoogleClientSecretInput(e.target.value)}
                      placeholder="GOCSPX-••••••••••••••••"
                      className="!bg-[var(--background)] font-mono"
                      size="small"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                  <div className="space-y-1">
                    <label
                      htmlFor="allowed-google-domains"
                      className="block text-xs font-semibold text-[var(--text-primary)]"
                    >
                      Allowed Google Domains / Emails
                    </label>
                    <FormField
                      id="allowed-google-domains"
                      type="text"
                      value={allowedDomainsInput}
                      onChange={(e) => setAllowedDomainsInput(e.target.value)}
                      placeholder="* or jacxishipping.com, gmail.com"
                      className="!bg-[var(--background)] font-mono"
                      size="small"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={savingSettings}
                      onClick={() =>
                        handleUpdateSettings({
                          googleOAuthEnabled: true,
                          googleClientId: googleClientIdInput,
                          googleClientSecret: googleClientSecretInput,
                          allowedGoogleDomains: allowedDomainsInput,
                        })
                      }
                    >
                      {savingSettings ? 'Saving...' : 'Save Google OAuth Config'}
                    </Button>
                  </div>
                </div>
              </div>
            </DashboardPanel>

            <DashboardPanel
              title="Master MCP API Key (Fallback & Server-to-Server)"
              description="Used alongside Google OAuth for automated scripts, webhooks, and server-to-server requests."
            >
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--background)] p-4">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                      Active Secret Key
                    </div>
                    <div className="font-mono text-sm font-semibold text-[var(--text-primary)] break-all">
                      {showApiKey ? apiKey : maskedKey}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      icon={
                        showApiKey ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )
                      }
                      onClick={() => setShowApiKey(!showApiKey)}
                    >
                      {showApiKey ? 'Hide' : 'Reveal'}
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      icon={<Copy className="h-4 w-4" />}
                      onClick={() =>
                        copyToClipboard(apiKey, 'sec-key', 'API Key copied to clipboard')
                      }
                    >
                      Copy Key
                    </Button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[var(--border)]">
                  <div>
                    <div className="text-sm font-medium text-[var(--text-primary)]">
                      Rotate Master API Key
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      Generates a new cryptographically secure 256-bit key and immediately invalidates the previous key.
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={
                      <RotateCw
                        className={`h-4 w-4 ${rotatingKey ? 'animate-spin' : ''}`}
                      />
                    }
                    onClick={handleRotateKey}
                    disabled={rotatingKey}
                  >
                    {rotatingKey ? 'Rotating...' : 'Generate New Key'}
                  </Button>
                </div>
              </div>
            </DashboardPanel>

            <DashboardPanel
              title="Access Control Policy"
              description="Choose whether external AI agents must present a valid API key or customer login code."
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Button
                  type="button"
                  variant="ghost"
                  aria-pressed={data.settings.authMode === 'required'}
                  onClick={() => handleUpdateSettings({ authMode: 'required' })}
                  className={`!flex !h-auto !flex-col !items-stretch !rounded-xl !border !p-4 !text-left !font-normal ${
                    data.settings.authMode === 'required'
                      ? '!border-[var(--accent-gold)] !bg-[rgba(var(--accent-gold-rgb),0.08)]'
                      : '!border-[var(--border)] !bg-[var(--background)]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <Lock className="h-5 w-5 text-[var(--accent-gold-text)]" />
                    {data.settings.authMode === 'required' && (
                      <StatusBadge status="success" label="ACTIVE" />
                    )}
                  </div>
                  <div className="mt-3 font-semibold text-sm text-[var(--text-primary)]">
                    Strict Authentication (Recommended)
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    All MCP and AI endpoints require a valid Bearer token, X-API-Key header, or customer login code.
                  </p>
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  aria-pressed={data.settings.authMode === 'optional'}
                  onClick={() => handleUpdateSettings({ authMode: 'optional' })}
                  className={`!flex !h-auto !flex-col !items-stretch !rounded-xl !border !p-4 !text-left !font-normal ${
                    data.settings.authMode === 'optional'
                      ? '!border-[var(--accent-gold)] !bg-[rgba(var(--accent-gold-rgb),0.08)]'
                      : '!border-[var(--border)] !bg-[var(--background)]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <Unlock className="h-5 w-5 text-[var(--warning)]" />
                    {data.settings.authMode === 'optional' && (
                      // Round 3 C-4: a warning-coloured pill must not say
                      // ACTIVE — this state means public (unauthenticated)
                      // read access is on, which is the caution.
                      <StatusBadge status="warning" label="PUBLIC" />
                    )}
                  </div>
                  <div className="mt-3 font-semibold text-sm text-[var(--text-primary)]">
                    Public Read Mode
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Allows public chatbots to query VIN and container tracking without requiring an API key header.
                  </p>
                </Button>
              </div>
            </DashboardPanel>
          </div>

          <div className="lg:col-span-5">
            <DashboardPanel
              title="Google OAuth & Supported Auth Methods"
              description="MCP clients & AI agents can authenticate using Google OAuth 2.0 or any of these methods:"
            >
              <div className="space-y-3 text-xs">
                <div className="rounded-xl border border-[var(--accent-gold)]/40 bg-[rgba(var(--accent-gold-rgb),0.06)] p-3 space-y-1.5">
                  <div className="font-semibold text-[var(--text-primary)]">
                    1. Google OAuth 2.0 / MCP OAuth 2.1 Discovery (Recommended)
                  </div>
                  <div className="text-[var(--text-secondary)]">
                    Auth URL: <code className="font-mono">{prodUrl}/api/oauth/authorize</code>
                  </div>
                  <div className="text-[var(--text-secondary)]">
                    Token URL: <code className="font-mono">{prodUrl}/api/oauth/token</code>
                  </div>
                  <div className="text-[var(--text-secondary)]">
                    Discovery: <code className="font-mono">{prodUrl}/.well-known/oauth-authorization-server</code>
                  </div>
                </div>

                {data.settings.oauthAccessToken && (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-semibold text-[var(--text-primary)]">
                        2. Your Active Google OAuth Bearer Token
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        icon={<Copy className="h-3 w-3" />}
                        onClick={() =>
                          copyToClipboard(
                            data.settings.oauthAccessToken || '',
                            'oauth-token-copy',
                            'Copied Google OAuth Access Token'
                          )
                        }
                      >
                        Copy OAuth Token
                      </Button>
                    </div>
                    <code className="block font-mono text-[var(--text-secondary)] truncate">
                      Authorization: Bearer {data.settings.oauthAccessToken.slice(0, 32)}••••••
                    </code>
                  </div>
                )}

                <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 space-y-1">
                  <div className="font-semibold text-[var(--text-primary)]">
                    3. Direct Google Access / ID Token (ya29.* / JWT)
                  </div>
                  <p className="text-[var(--text-secondary)]">
                    Pass any Google OAuth 2.0 access token (<code className="font-mono">ya29.*</code>) or OpenID token in <code className="font-mono">Authorization: Bearer</code>; verified live via Google OAuth2 API.
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 space-y-1">
                  <div className="font-semibold text-[var(--text-primary)]">
                    4. Master API Key & Customer 8-Character Login Code
                  </div>
                  <code className="block font-mono text-[var(--text-secondary)]">
                    Authorization: Bearer {maskedKey}
                  </code>
                </div>
              </div>
            </DashboardPanel>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 4: TOOLS CATALOG & ACTIVITY LOGS                                */}
      {/* =================================================================== */}
      {activeTab === 'catalog' && (
        <div className="space-y-6">
          <DashboardPanel
            title="Recent MCP & AI Agent Activity Logs"
            description="Real-time audit trail of tool invocations across ChatGPT, Gemini, Grok, and the Playground."
          >
            {data.logs.length === 0 ? (
              <div className="py-8 text-center text-sm text-[var(--text-secondary)]">
                No MCP activity recorded yet. Run a tool in the Playground tab to see live logs.
              </div>
            ) : (
              <DataTable
                data={data.logs}
                keyField="id"
                showToolbar={false}
                showFooter={false}
                zebraStripes={false}
                enableColumnVisibility={false}
                forceTableView
                columns={[
                  { key: 'createdAt', header: 'Timestamp', render: (_, log) => <span className="whitespace-nowrap text-xs text-[var(--text-secondary)]">{new Date(log.createdAt).toLocaleString()}</span> },
                  { key: 'model', header: 'Tool / Feature', render: (_, log) => <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">{log.model || log.feature}</span> },
                  { key: 'provider', header: 'Source', render: (_, log) => <span className="text-xs text-[var(--text-secondary)]">{log.provider}</span> },
                  { key: 'prompt', header: 'Query / Input', className: 'max-w-xs', render: (_, log) => <span className="block max-w-xs truncate font-mono text-xs text-[var(--text-primary)]">{log.prompt}</span> },
                  { key: 'response', header: 'Result Summary', render: (_, log) => <span className="text-xs text-[var(--text-secondary)]">{log.response}</span> },
                  {
                    key: 'status',
                    header: 'Status',
                    // Round 3 C-1: badges inside tables are sm.
                    render: (_, log) => <StatusBadge size="sm" status={log.status === 'SUCCESS' ? 'success' : 'error'} label={log.status} />,
                  },
                ]}
              />
            )}
          </DashboardPanel>

          {/* Resources & Prompts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <DashboardPanel
              title="MCP Resources (3)"
              description="Read-only data streams exposed via the Model Context Protocol."
            >
              <div className="space-y-3">
                {data.resources.map((res) => (
                  <div
                    key={res.uri}
                    className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm text-[var(--text-primary)]">
                        {res.name}
                      </span>
                      <code className="text-xs font-mono text-[var(--accent-gold-text)]">
                        {res.uri}
                      </code>
                    </div>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {res.description}
                    </p>
                  </div>
                ))}
              </div>
            </DashboardPanel>

            <DashboardPanel
              title="MCP Prompt Templates (2)"
              description="Reusable prompt workflows for AI assistants."
            >
              <div className="space-y-3">
                {data.prompts.map((p) => (
                  <div
                    key={p.name}
                    className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-semibold text-[var(--text-primary)]">
                        /{p.name}
                      </span>
                      <span className="text-xs text-[var(--text-secondary)]">
                        Args: {p.arguments.join(', ')}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {p.description}
                    </p>
                  </div>
                ))}
              </div>
            </DashboardPanel>
          </div>
        </div>
      )}
    </DashboardSurface>
  );
}

