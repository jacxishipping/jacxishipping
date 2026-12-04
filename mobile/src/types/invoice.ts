export type InvoiceStatus =
  | 'PAID'
  | 'PENDING'
  | 'SENT'
  | 'PARTIALLY_PAID'
  | 'OVERDUE'
  | 'CANCELLED'
  | 'VOID'
  | 'REFUNDED'
  | 'DRAFT';

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName?: string;
  customerEmail?: string;
  shipmentId?: string;
  trackingNumber?: string;
  status: InvoiceStatus;
  lineItems: InvoiceLineItem[];
  subtotal: number;
  tax: number;
  total: number;
  amountPaid: number;
  amountDue: number;
  currency: string;
  issueDate: string;
  dueDate: string;
  paidDate?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceFilters {
  status?: InvoiceStatus;
  // Mobile legacy name; mapped to backend `userId` on the way out.
  customerId?: string;
  userId?: string;
  shipmentId?: string;
  containerId?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface InvoiceListResponse {
  invoices: Invoice[];
  pagination: {
    total: number;
    totalAll: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}

export interface Payment {
  id: string;
  invoiceId: string;
  amount: number;
  currency: string;
  method: string;
  reference?: string;
  status: 'SUCCESS' | 'PENDING' | 'FAILED';
  paidAt: string;
  notes?: string;
}
