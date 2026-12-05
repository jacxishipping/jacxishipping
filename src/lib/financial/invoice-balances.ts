import { roundToCents } from './money';

export function calculateInvoiceExpenseBalance(invoice: {
  total: number;
  amountPaid: number;
  lineItems: Array<{ type: string; amount: number }>;
}): number {
  const purchasePriceTotal = roundToCents(
    invoice.lineItems
      .filter((item) => item.type === 'PURCHASE_PRICE' || item.type === 'VEHICLE_PRICE')
      .reduce((sum, item) => sum + item.amount, 0),
  );
  const expenseTotal = roundToCents(Math.max(0, invoice.total - purchasePriceTotal));
  const unpaidExpenseBalance = roundToCents(Math.max(0, expenseTotal - (invoice.amountPaid ?? 0)));

  return unpaidExpenseBalance;
}
