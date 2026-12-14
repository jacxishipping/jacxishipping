'use client';

import React, { useState, useEffect, useCallback, useId, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import {
  Sparkles,
  X,
  Send,
  Bot,
  RotateCcw,
  ChevronRight,
  Car,
  Package,
  FileText,
  DollarSign,
  Truck,
  Loader2,
  Maximize2,
  Minimize2,
  Copy,
  Check,
  Building2,
  KeyRound,
  MessageSquare,
  ShieldAlert,
  BarChart3,
  Ship,
  AlertTriangle,
  Square,
  type LucideIcon,
} from 'lucide-react';
import { Button, FormField, IconButton, toast } from '@/components/design-system';
import { useDialogFocus } from '@/components/design-system/useDialogFocus';
import type { ActionCard } from '@/lib/ai/admin-copilot';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  toolExecuted?: string;
  actionCards?: ActionCard[];
  timestamp: string;
}

function createChatMessage(
  role: ChatMessage['role'],
  content: string,
  details: Partial<Pick<ChatMessage, 'id' | 'toolExecuted' | 'actionCards'>> = {},
): ChatMessage {
  return {
    ...details,
    id: details.id ?? `${role}-${crypto.randomUUID()}`,
    role,
    content,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
}

type Category = {
  id: string;
  label: string;
  icon: LucideIcon;
};

const CATEGORIES: Category[] = [
  { id: 'all', label: 'All Actions', icon: Sparkles },
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'shipments', label: 'Shipments', icon: Car },
  { id: 'containers', label: 'Containers', icon: Ship },
  { id: 'dispatches', label: 'Dispatches', icon: Truck },
  { id: 'carriers', label: 'Carriers', icon: Building2 },
  { id: 'whatsapp', label: 'WhatsApp', icon: MessageSquare },
  { id: 'damage', label: 'Damage', icon: AlertTriangle },
];

type Prompt = {
  label: string;
  icon: LucideIcon;
};

const PROMPTS_BY_CATEGORY: Record<string, Prompt[]> = {
  all: [
    { label: 'System Overview', icon: BarChart3 },
    { label: 'Active Containers', icon: Ship },
    { label: 'Search VIN', icon: Car },
    { label: 'List Carriers', icon: Building2 },
    { label: 'Draft WhatsApp', icon: MessageSquare },
    { label: 'Unpaid Invoices', icon: FileText },
  ],
  overview: [
    { label: 'Real-Time Operations Overview', icon: BarChart3 },
    { label: 'Outstanding Customer Balances', icon: DollarSign },
    { label: 'Total Vehicles In-Transit', icon: Truck },
  ],
  shipments: [
    { label: 'Search on-hand vehicles', icon: Car },
    { label: 'Look up VIN status', icon: Car },
    { label: 'Find vehicles at yard', icon: Car },
  ],
  containers: [
    { label: 'List active ocean containers', icon: Ship },
    { label: 'Waiting for loading containers', icon: Package },
    { label: 'Vessel schedules & ETA', icon: Ship },
  ],
  dispatches: [
    { label: 'Active towing dispatches', icon: Truck },
    { label: 'Overland transit runs', icon: Truck },
    { label: 'Pending vehicle pickups', icon: Truck },
  ],
  carriers: [
    { label: 'List all active carrier partners', icon: Building2 },
    { label: 'Find towing companies', icon: Truck },
    { label: 'Ocean shipping line partners', icon: Ship },
  ],
  whatsapp: [
    { label: 'Draft WhatsApp arrival notification', icon: MessageSquare },
    { label: 'Compose customs release message', icon: MessageSquare },
    { label: 'Send ocean sailing update', icon: Ship },
  ],
  damage: [
    { label: 'Show vehicles with damage cost', icon: AlertTriangle },
    { label: 'Inspect damage photos', icon: AlertTriangle },
    { label: 'Yard intake condition reports', icon: AlertTriangle },
  ],
};

function formatMarkdownMessage(content: string) {
  const lines = content.split('\n');
  return lines.map((line, idx) => {
    // Code block markers
    if (line.startsWith('```')) {
      return null;
    }

    // Headers
    if (line.startsWith('### ')) {
      return (
        <h4 key={idx} className="font-bold text-xs text-[var(--accent-gold-text)] mt-2 mb-1">
          {line.replace('### ', '')}
        </h4>
      );
    }
    if (line.startsWith('## ')) {
      return (
        <h3 key={idx} className="font-extrabold text-xs text-[var(--text-primary)] mt-2.5 mb-1">
          {line.replace('## ', '')}
        </h3>
      );
    }

    // Bullet points
    if (line.startsWith('- ') || line.startsWith('• ') || line.startsWith('* ')) {
      const cleanLine = line.replace(/^[-•*]\s+/, '');
      return (
        <div key={idx} className="flex items-start gap-1.5 my-0.5 ml-1">
          <span className="text-[var(--accent-gold-text)] select-none shrink-0">•</span>
          <span>{renderInlineText(cleanLine)}</span>
        </div>
      );
    }

    // Default line
    return (
      <p key={idx} className={line.trim() === '' ? 'h-1.5' : 'my-0.5'}>
        {renderInlineText(line)}
      </p>
    );
  });
}

function renderInlineText(text: string) {
  // Regex to split on bold (**text**) and code (`text`)
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);

  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-bold text-[var(--text-primary)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={i}
          className="rounded border border-[var(--border)] bg-[var(--background)] px-1 py-0.5 font-mono text-[10px] text-[var(--accent-gold-text)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

export function AdminCopilotDrawer() {
  const router = useRouter();
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [activeCategory, setActiveCategory] = useState('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useDialogFocus(panelRef, isOpen, () => setIsOpen(false));

  const initializeMessages = useCallback(() => {
    const welcomeMsg = createChatMessage(
      'assistant',
      'Welcome to the **JACXI Admin Copilot**! I can search and update shipments, check container manifests, query customer ledgers, draft WhatsApp milestone alerts, manage dispatches, and check damage reports across the entire platform.\n\nType a command or pick a quick action below:',
      { id: 'welcome' },
    );
    setMessages((previous) => previous.length > 0 ? previous : [welcomeMsg]);
  }, []);

  // Global listeners (Keyboard shortcut Ctrl+J & CustomEvents)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        initializeMessages();
        setIsOpen((prev) => !prev);
      }
    };

    const handleToggle = () => {
      initializeMessages();
      setIsOpen((prev) => !prev);
    };
    const handleOpen = () => {
      initializeMessages();
      setIsOpen(true);
    };
    const handleClose = () => setIsOpen(false);

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('toggle-admin-copilot', handleToggle);
    window.addEventListener('open-admin-copilot', handleOpen);
    window.addEventListener('close-admin-copilot', handleClose);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('toggle-admin-copilot', handleToggle);
      window.removeEventListener('open-admin-copilot', handleOpen);
      window.removeEventListener('close-admin-copilot', handleClose);
    };
  }, [initializeMessages]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    }
  }, [isOpen]);

  // Scroll to bottom on new messages
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend || input).trim();
    if (!query || isLoading) return;

    const userMessage = createChatMessage('user', query);

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const history = messages
        .filter((m) => m.id !== 'welcome')
        .slice(-6)
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await fetch('/api/admin/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          message: query,
          history,
          context: {
            currentPath: pathname,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to process request');
      }

      const assistantMsg = createChatMessage('assistant', data.reply || 'Task executed.', {
        toolExecuted: data.toolExecuted,
        actionCards: data.actionCards,
      });

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setMessages((prev) => [...prev, createChatMessage('assistant', 'Stopped.')]);
        return;
      }
      console.error('Admin Copilot error:', err);
      const message = err instanceof Error ? err.message : '';
      toast.error(message || 'Error executing admin copilot action');
      const errorMsg = createChatMessage('assistant', message || 'An error occurred while executing the task.');
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      abortRef.current = null;
      setIsLoading(false);
    }
  };

  const handleCardAction = async (card: ActionCard, isPrimary: boolean) => {
    const action = isPrimary ? card.primaryAction : card.secondaryAction;
    if (!action) return;

    if (action.href) {
      if (action.href.startsWith('http')) {
        window.open(action.href, '_blank', 'noopener,noreferrer');
      } else {
        router.push(action.href);
      }
      return;
    }

    if (action.actionId) {
      if (action.actionId === 'copy_text' && card.data?.messageText) {
        await navigator.clipboard.writeText(card.data.messageText);
        toast.success('WhatsApp text copied to clipboard!');
        return;
      }

      if (action.actionId === 'copy_token' && card.metrics?.[0]?.value) {
        await navigator.clipboard.writeText(card.metrics[0].value);
        toast.success('Release token copied to clipboard!');
        return;
      }

      if (action.actionId === 'prompt_status_update') {
        const targetVin = action.payload?.vin || action.payload?.shipmentId;
        setInput(`Update status of ${targetVin} to `);
        inputRef.current?.focus();
        return;
      }

      setIsLoading(true);
      try {
        const res = await fetch('/api/admin/copilot', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            actionId: action.actionId,
            payload: action.payload,
            context: { currentPath: pathname },
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Action failed');

        const assistantMsg = createChatMessage('assistant', data.reply, {
          toolExecuted: data.toolExecuted,
          actionCards: data.actionCards,
        });
        setMessages((prev) => [...prev, assistantMsg]);
      } catch (err) {
        toast.error(err instanceof Error && err.message ? err.message : 'Action failed');
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleCopyMessage = async (msgId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(msgId);
      toast.success('Copied to clipboard');
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast.error('Failed to copy');
    }
  };

  const handleResetChat = () => {
    setMessages([
      createChatMessage('assistant', 'Chat session cleared. How can I assist you with platform operations?', { id: 'welcome' }),
    ]);
  };

  const currentPrompts = PROMPTS_BY_CATEGORY[activeCategory] || PROMPTS_BY_CATEGORY.all;

  return (
    <>
      {/* Drawer Overlay Backdrop */}
      {isOpen && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-modal bg-black/50 backdrop-blur-xs transition-opacity duration-300"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Slide-Over Drawer Container */}
      <div
        ref={panelRef}
        id="admin-copilot-dialog"
        role="dialog"
        aria-modal={isOpen ? true : undefined}
        aria-labelledby={titleId}
        aria-hidden={!isOpen}
        inert={!isOpen}
        tabIndex={-1}
        className={`fixed inset-y-0 right-0 z-modal flex flex-col bg-[var(--background)] border-l border-[var(--border)] shadow-2xl transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        } ${isExpanded ? 'w-full md:w-[720px]' : 'w-full sm:w-[480px]'}`}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--panel)] px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-foreground)] shadow-sm">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id={titleId} className="text-sm font-bold text-[var(--text-primary)]">Admin Copilot</h2>
                <span className="flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--success-light)] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[var(--success-dark)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--success)] animate-pulse" />
                  Live Platform
                </span>
              </div>
              <p className="truncate text-[11px] text-[var(--text-secondary)]">Direct Operations &amp; Task Orchestrator</p>
            </div>
          </div>

          <div className="flex items-center gap-1 text-[var(--text-secondary)]">
            <IconButton
              icon={<RotateCcw className="h-4 w-4" />}
              ariaLabel="Reset chat"
              variant="ghost"
              size="sm"
              onClick={handleResetChat}
              title="Reset Chat"
              className="!h-auto !w-auto !min-w-0 !rounded-lg !p-1.5 !text-[var(--text-secondary)] hover:!bg-[var(--background)] hover:!text-[var(--text-primary)]"
            />
            <IconButton
              icon={isExpanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              ariaLabel={isExpanded ? 'Collapse Copilot width' : 'Expand Copilot width'}
              variant="ghost"
              size="sm"
              onClick={() => setIsExpanded(!isExpanded)}
              title={isExpanded ? 'Collapse' : 'Expand width'}
              className="!hidden md:!inline-flex !h-auto !w-auto !min-w-0 !rounded-lg !p-1.5 !text-[var(--text-secondary)] hover:!bg-[var(--background)] hover:!text-[var(--text-primary)]"
            />
            <IconButton
              icon={<X className="h-5 w-5" />}
              ariaLabel="Close Copilot"
              variant="ghost"
              size="sm"
              onClick={() => setIsOpen(false)}
              title="Close Copilot (Esc)"
              className="!h-auto !w-auto !min-w-0 !rounded-lg !p-1.5 !text-[var(--text-secondary)] hover:!bg-[var(--background)] hover:!text-[var(--text-primary)]"
            />
          </div>
        </div>

        {/* Category Selector Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-[var(--border)] bg-[var(--panel)]/60 px-3 py-1.5 text-xs no-scrollbar">
          {CATEGORIES.map((cat) => {
            const CategoryIcon = cat.icon;
            return (
              <Button
                key={cat.id}
                variant={activeCategory === cat.id ? 'primary' : 'ghost'}
                aria-pressed={activeCategory === cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className={`!h-auto !min-w-0 !gap-1.5 !rounded-lg !px-2.5 !py-1 !text-[11px] !font-semibold max-md:!h-11 max-md:!px-3 ${
                  activeCategory === cat.id
                    ? 'shadow-xs !font-bold'
                    : '!text-[var(--text-secondary)] hover:!text-[var(--text-primary)] hover:!bg-[var(--background)]'
                }`}
              >
                <CategoryIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                {cat.label}
              </Button>
            );
          })}
        </div>

        {/* Quick Suggestion Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[var(--border)] bg-[var(--background)] px-4 py-2 text-xs no-scrollbar">
          {currentPrompts.map((prompt) => {
            const PromptIcon = prompt.icon;
            return (
              <Button
                key={prompt.label}
                variant="ghost"
                onClick={() => handleSendMessage(prompt.label)}
                className="!h-auto !min-w-0 !gap-1.5 !rounded-full !border !border-[var(--border)] !bg-[var(--panel)] !px-2.5 !py-1 !text-[11px] !font-medium !text-[var(--text-secondary)] hover:!border-[var(--accent-gold)]/60 hover:!text-[var(--text-primary)] shadow-xs max-md:!h-11 max-md:!px-3"
              >
                <PromptIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                {prompt.label}
              </Button>
            );
          })}
        </div>

        {/* Message Stream */}
        <div
          role="log"
          aria-live="polite"
          aria-relevant="additions"
          aria-label="Copilot conversation"
          className="flex-1 overflow-y-auto p-4 space-y-4"
        >
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div className="flex items-center gap-1.5 mb-1 px-1 text-[10px] font-semibold text-[var(--text-secondary)]">
                {m.role === 'user' ? (
                  <>
                    <span>You</span>
                    <span>·</span>
                    <span>{m.timestamp}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3 w-3 text-[var(--accent-gold-text)]" />
                    <span>JACXI Copilot</span>
                    {m.toolExecuted && (
                      <span className="rounded border border-[rgba(var(--accent-gold-rgb),0.25)] bg-[rgba(var(--accent-gold-rgb),0.12)] px-1 py-0.2 text-[10px] font-mono text-[var(--accent-gold-text)]">
                        {m.toolExecuted}
                      </span>
                    )}
                    <span>·</span>
                    <span>{m.timestamp}</span>
                    <IconButton
                      icon={copiedId === m.id ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                      ariaLabel="Copy response"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleCopyMessage(m.id, m.content)}
                      title="Copy response"
                      className="!ml-1 !h-auto !w-auto !min-w-0 !p-0 !text-[var(--text-secondary)] hover:!text-[var(--text-primary)] max-md:!h-8 max-md:!w-8"
                    />
                  </>
                )}
              </div>

              {/* Message Bubble */}
              <div
                className={`rounded-2xl px-4 py-3 text-xs leading-relaxed max-w-[94%] shadow-sm ${
                  m.role === 'user'
                    ? 'bg-[var(--accent-gold)] text-[var(--accent-gold-foreground)] font-medium'
                    : 'bg-[var(--panel)] text-[var(--text-primary)] border border-[var(--border)]'
                }`}
              >
                <div>{m.role === 'user' ? m.content : formatMarkdownMessage(m.content)}</div>

                {/* Render Action Cards */}
                {m.actionCards && m.actionCards.length > 0 && (
                  <div className="mt-3 space-y-2.5 border-t border-[var(--border)]/70 pt-2.5">
                    {m.actionCards.map((card, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 text-[11px] space-y-2 shadow-xs transition-all hover:border-[var(--accent-gold)]/50"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {card.type === 'SHIPMENT' && <Car className="h-4 w-4 text-[var(--accent-gold-text)] shrink-0" />}
                            {card.type === 'CONTAINER' && <Package className="h-4 w-4 text-[var(--accent-gold-text)] shrink-0" />}
                            {card.type === 'DISPATCH' && <Truck className="h-4 w-4 text-[var(--accent-gold-text)] shrink-0" />}
                            {card.type === 'TRANSIT' && <Truck className="h-4 w-4 text-[var(--accent-gold-text)] shrink-0" />}
                            {card.type === 'LEDGER' && <DollarSign className="h-4 w-4 text-[var(--accent-gold-text)] shrink-0" />}
                            {card.type === 'INVOICE' && <FileText className="h-4 w-4 text-[var(--accent-gold-text)] shrink-0" />}
                            {card.type === 'CARRIER' && <Building2 className="h-4 w-4 text-indigo-400 shrink-0" />}
                            {card.type === 'DAMAGE' && <ShieldAlert className="h-4 w-4 text-[var(--error)] shrink-0" />}
                            {card.type === 'WHATSAPP' && <MessageSquare className="h-4 w-4 text-[var(--accent-gold-text)] shrink-0" />}
                            {card.type === 'TOKEN' && <KeyRound className="h-4 w-4 text-[var(--accent-gold-text)] shrink-0" />}

                            <div>
                              <p className="font-bold text-[var(--text-primary)] text-xs">{card.title}</p>
                              {card.subtitle && (
                                <p className="text-[10px] text-[var(--text-secondary)]">{card.subtitle}</p>
                              )}
                            </div>
                          </div>

                          {card.badge && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                card.badge.tone === 'success'
                                  ? 'bg-[var(--success-light)] text-[var(--success-dark)] border border-[var(--border)]'
                                  : card.badge.tone === 'warning'
                                  ? 'bg-[var(--warning-light)] text-[var(--warning-dark)] border border-[var(--border)]'
                                  : card.badge.tone === 'danger'
                                  ? 'bg-[var(--error-light)] text-[var(--error-dark)] border border-[var(--border)]'
                                  : 'bg-[var(--info-light)] text-[var(--info-dark)] border border-[var(--border)]'
                              }`}
                            >
                              {card.badge.label}
                            </span>
                          )}
                        </div>

                        {card.metrics && card.metrics.length > 0 && (
                          <div className="grid grid-cols-2 gap-1.5 pt-1 text-[10px]">
                            {card.metrics.map((met, mIdx) => (
                              <div key={mIdx} className="rounded bg-[var(--panel)] px-2 py-1 border border-[var(--border)]/40">
                                <span className="text-[var(--text-secondary)] block text-[10px]">{met.label}</span>
                                <span className="font-semibold text-[var(--text-primary)]">{met.value}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center gap-2 pt-1 border-t border-[var(--border)]/50">
                          {card.primaryAction && (
                            <Button
                              variant="primary"
                              onClick={() => handleCardAction(card, true)}
                              className="!h-auto !min-w-0 !gap-1 !rounded-lg !px-2.5 !py-1 !text-[10px] !font-bold shadow-xs max-md:!h-10 max-md:!px-3"
                            >
                              <span>{card.primaryAction.label}</span>
                              <ChevronRight className="h-3 w-3" />
                            </Button>
                          )}
                          {card.secondaryAction && (
                            <Button
                              variant="secondary"
                              onClick={() => handleCardAction(card, false)}
                              className="!h-auto !min-w-0 !gap-1 !rounded-lg !px-2.5 !py-1 !text-[10px] !font-semibold !text-[var(--text-secondary)] hover:!text-[var(--text-primary)] max-md:!h-10 max-md:!px-3"
                            >
                              <span>{card.secondaryAction.label}</span>
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="flex items-start gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-[var(--accent-gold)] text-[var(--accent-gold-foreground)]">
                <Loader2 className="h-4 w-4 animate-spin" />
              </div>
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--panel)] px-4 py-2.5 text-xs text-[var(--text-secondary)] flex items-center gap-2">
                <span>Executing operations task...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <div className="border-t border-[var(--border)] bg-[var(--panel)] p-3.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-center gap-2"
          >
            <FormField
              ref={inputRef}
              type="text"
              aria-label="Message Admin Copilot"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything or execute tasks (e.g. search VIN, draft WhatsApp, active containers, carriers...)"
              className="flex-1 !rounded-xl !bg-[var(--background)] !px-3.5 !py-2.5 !text-xs placeholder:!text-[var(--text-secondary)]/70"
            />
            {isLoading ? (
              <IconButton
                icon={<Square className="h-3.5 w-3.5" />}
                ariaLabel="Stop generating"
                onClick={() => abortRef.current?.abort()}
                className="!h-11 !w-11 !min-w-0 !rounded-xl !border-[var(--border)] !bg-[var(--panel)] !p-0 !text-[var(--text-primary)] hover:!bg-[var(--background)] shrink-0"
              />
            ) : (
              <IconButton
                icon={<Send className="h-4 w-4" />}
                ariaLabel="Send message"
                type="submit"
                disabled={!input.trim()}
                className="!h-11 !w-11 !min-w-0 !rounded-xl !border-transparent !bg-[var(--accent-gold)] !p-0 !text-[var(--accent-gold-foreground)] hover:!opacity-90 disabled:!opacity-40 shrink-0"
              />
            )}
          </form>
          <div className="mt-1.5 flex items-center justify-between text-[10px] text-[var(--text-secondary)] px-1">
            <span>Powered by JACXI AI Operations Engine</span>
            <span>Shortcut: <strong>Ctrl + J</strong></span>
          </div>
        </div>
      </div>
    </>
  );
}
export default AdminCopilotDrawer;
