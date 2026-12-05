export type RecordedPaymentMethod =
  | 'CASH'
  | 'CHECK'
  | 'CREDIT_CARD'
  | 'DEBIT_CARD'
  | 'BANK_TRANSFER'
  | 'WIRE_TRANSFER'
  | 'PAYPAL'
  | 'STRIPE';

export function normalizeRecordedPaymentMethod(value: string): RecordedPaymentMethod {
  const normalized = value.trim().toUpperCase();

  if (normalized === 'WIRE') return 'WIRE_TRANSFER';
  if (normalized === 'CASH') return 'CASH';
  if (normalized === 'CHECK') return 'CHECK';
  if (normalized === 'CREDIT_CARD') return 'CREDIT_CARD';
  if (normalized === 'DEBIT_CARD') return 'DEBIT_CARD';
  if (normalized === 'BANK_TRANSFER') return 'BANK_TRANSFER';
  if (normalized === 'PAYPAL') return 'PAYPAL';
  if (normalized === 'STRIPE') return 'STRIPE';

  return 'BANK_TRANSFER';
}

export function validateRecordedPaymentAmount(amount: number, outstandingDue: number): boolean {
  if (!Number.isFinite(amount) || !Number.isFinite(outstandingDue)) return false;
  return amount > 0 && amount <= Math.max(0, outstandingDue) + 0.005;
}
