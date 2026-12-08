import { UserInvoiceStatus } from '@prisma/client';

export const TERMINAL_INVOICE_STATUSES: UserInvoiceStatus[] = [
  'CANCELLED',
  'VOID',
  'REFUNDED',
];

export const OPEN_INVOICE_STATUSES: UserInvoiceStatus[] = [
  'PENDING',
  'SENT',
  'PARTIALLY_PAID',
  'OVERDUE',
];

/**
 * Allowed status transitions for a UserInvoice.
 *
 * A transition not listed here is rejected by the API layer, replacing the
 * previous "any status can move to any status" behaviour.
 */
export function reconcileInvoicePaymentFields(
  status: UserInvoiceStatus,
  total: number,
  amountPaid: number,
): { amountPaid: number; amountRemaining: number; status: UserInvoiceStatus } {
  const safeTotal = Math.round(Math.max(0, Number.isFinite(total) ? total : 0) * 100) / 100;
  const safePaid = Math.round(Math.max(0, Number.isFinite(amountPaid) ? amountPaid : 0) * 100) / 100;

  if (status === 'PAID') {
    return { amountPaid: safeTotal, amountRemaining: 0, status };
  }

  if (status === 'REFUNDED' || status === 'VOID' || status === 'CANCELLED') {
    return {
      amountPaid: status === 'REFUNDED' ? 0 : safePaid,
      amountRemaining: 0,
      status,
    };
  }

  const clampedPaid = Math.min(safePaid, safeTotal);
  const amountRemaining = Math.round(Math.max(0, safeTotal - clampedPaid) * 100) / 100;
  return {
    amountPaid: clampedPaid,
    amountRemaining,
    status: amountRemaining <= 0.005 && safeTotal > 0 ? 'PAID' : status,
  };
}

export const INVOICE_STATUS_TRANSITIONS: Record<
  UserInvoiceStatus,
  UserInvoiceStatus[]
> = {
  DRAFT: ['PENDING', 'SENT', 'VOID', 'CANCELLED'],
  PENDING: ['SENT', 'PAID', 'PARTIALLY_PAID', 'VOID', 'CANCELLED', 'OVERDUE'],
  SENT: ['PAID', 'PARTIALLY_PAID', 'VOID', 'OVERDUE', 'REFUNDED'],
  PAID: ['REFUNDED', 'VOID'],
  PARTIALLY_PAID: ['PAID', 'REFUNDED', 'VOID', 'OVERDUE'],
  OVERDUE: ['PAID', 'PARTIALLY_PAID', 'VOID', 'REFUNDED'],
  CANCELLED: [], // terminal
  VOID: [], // terminal
  REFUNDED: ['VOID'], // terminal-ish; can be voided after refund
};

/**
 * Returns `true` if `from` → `to` is a legal transition.
 * `from === to` is always allowed (no-op).
 */
export function canTransitionInvoiceStatus(
  from: UserInvoiceStatus,
  to: UserInvoiceStatus,
): boolean {
  if (from === to) return true;
  const allowed = INVOICE_STATUS_TRANSITIONS[from];
  return allowed ? allowed.includes(to) : false;
}

/**
 * Human-readable reason for an invalid transition, useful for API error messages.
 */
export function invoiceTransitionError(
  from: UserInvoiceStatus,
  to: UserInvoiceStatus,
): string | null {
  if (canTransitionInvoiceStatus(from, to)) return null;
  const allowed = INVOICE_STATUS_TRANSITIONS[from] ?? [];
  return `Invalid invoice status transition: ${from} → ${to}. Allowed from ${from}: ${allowed.length ? allowed.join(', ') : '(none — terminal status)'}.`;
}
