'use client';

import React from 'react';
import { JXBox } from '@/components/design-system/JxCompat';
import { DollarSign, TrendingUp, TrendingDown, Layers, Receipt, ShieldCheck, AlertTriangle } from 'lucide-react';
import { formatMoney as formatCurrency } from '@/lib/format';

export interface ContainerProfitabilityProps {
  oceanFreightCost?: number;
  drayageCost?: number;
  terminalHandlingCost?: number;
  customsCost?: number;
  otherExpenses?: number;
  itemRevenues?: Array<{
    id: string;
    description: string;
    amount: number;
    vin?: string | null;
  }>;
}

export function ContainerProfitabilityCard({
  oceanFreightCost = 0,
  drayageCost = 0,
  terminalHandlingCost = 0,
  customsCost = 0,
  otherExpenses = 0,
  itemRevenues = [],
}: ContainerProfitabilityProps) {
  // Total Revenue
  const totalRevenue = itemRevenues.reduce((sum, item) => sum + (item.amount || 0), 0);

  // Total Expenses
  const totalExpenses =
    oceanFreightCost + drayageCost + terminalHandlingCost + customsCost + otherExpenses;

  // Net Profit & Margin
  const netProfit = totalRevenue - totalExpenses;
  const marginPercent = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

  const isProfitable = netProfit > 0;
  const isHealthyMargin = marginPercent >= 20;

  return (
    <JXBox
      surface="elevated"
      padding="none"
      className="p-5 !rounded-xl !border-[var(--border)] !bg-[var(--panel)]"
      style={{ fontFamily: 'inherit' }}
    >
      {/* Header */}
      <div className="flex justify-between items-center mb-5">
        <div className="flex items-center gap-2">
          <DollarSign size={18} style={{ color: 'var(--accent-gold-text)' }} />
          <span className="font-bold text-[1rem] text-[var(--text-primary)]">
            Container Unit Economics &amp; Profitability
          </span>
        </div>
        <div
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[0.75rem] font-bold"
          style={{
            backgroundColor: isHealthyMargin
              ? 'rgba(var(--success-rgb), 0.12)'
              : isProfitable
              ? 'rgba(var(--warning-rgb), 0.12)'
              : 'rgba(var(--error-rgb), 0.12)',
            color: isHealthyMargin ? 'var(--success-dark)' : isProfitable ? 'var(--warning-dark)' : 'var(--error-dark)',
            border: `1px solid ${
              isHealthyMargin
                ? 'rgba(var(--success-rgb), 0.3)'
                : isProfitable
                ? 'rgba(var(--warning-rgb), 0.3)'
                : 'rgba(var(--error-rgb), 0.3)'
            }`,
          }}
        >
          {isHealthyMargin ? (
            <>
              <ShieldCheck size={14} /> High Margin ({marginPercent.toFixed(1)}%)
            </>
          ) : isProfitable ? (
            <>
              <TrendingUp size={14} /> Moderate Margin ({marginPercent.toFixed(1)}%)
            </>
          ) : (
            <>
              <AlertTriangle size={14} /> Negative Spread ({marginPercent.toFixed(1)}%)
            </>
          )}
        </div>
      </div>

      {/* KPI Headline Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
        <JXBox surface="subtle" padding="none" className="p-3.5 !rounded-lg !bg-[var(--background)] !border-[var(--border)] shadow-none">
          <div className="flex items-center gap-1.5 mb-1">
            <Receipt size={15} style={{ color: 'var(--text-secondary)' }} />
            <span className="text-[0.75rem] font-semibold text-[var(--text-secondary)]">
              Total Cargo Revenue
            </span>
          </div>
          <div className="text-[1.25rem] font-extrabold text-[var(--success)]">
            {formatCurrency(totalRevenue)}
          </div>
          <span className="block text-[0.6875rem] text-[var(--text-secondary)] mt-0.5">
            {itemRevenues.length > 0 ? `${itemRevenues.length} freight invoices` : 'Estimated manifest total'}
          </span>
        </JXBox>

        <JXBox surface="subtle" padding="none" className="p-3.5 !rounded-lg !bg-[var(--background)] !border-[var(--border)] shadow-none">
          <div className="flex items-center gap-1.5 mb-1">
            <Layers size={15} style={{ color: 'var(--text-secondary)' }} />
            <span className="text-[0.75rem] font-semibold text-[var(--text-secondary)]">
              Total Container Costs
            </span>
          </div>
          <div className="text-[1.25rem] font-extrabold text-[var(--error)]">
            {formatCurrency(totalExpenses)}
          </div>
          <span className="block text-[0.6875rem] text-[var(--text-secondary)] mt-0.5">
            Ocean + Drayage + Port fees
          </span>
        </JXBox>

        <JXBox
          surface="subtle"
          padding="none"
          className="p-3.5 !rounded-lg shadow-none"
          style={{
            backgroundColor: isProfitable ? 'rgba(var(--success-rgb), 0.04)' : 'rgba(var(--error-rgb), 0.04)',
            border: `1px solid ${isProfitable ? 'rgba(var(--success-rgb), 0.2)' : 'rgba(var(--error-rgb), 0.2)'}`,
          }}
        >
          <div className="flex items-center gap-1.5 mb-1">
            {isProfitable ? (
              <TrendingUp size={15} style={{ color: 'var(--success)' }} />
            ) : (
              <TrendingDown size={15} style={{ color: 'var(--error)' }} />
            )}
            <span className="text-[0.75rem] font-semibold text-[var(--text-secondary)]">
              Net Operating Margin
            </span>
          </div>
          <div
            className={[
              'text-[1.25rem] font-extrabold',
              isProfitable ? 'text-[var(--success)]' : 'text-[var(--error)]',
            ].join(' ')}
          >
            {formatCurrency(netProfit)}
          </div>
          <span
            className={[
              'block text-[0.6875rem] font-bold mt-0.5',
              isProfitable ? 'text-[var(--success)]' : 'text-[var(--error)]',
            ].join(' ')}
          >
            {marginPercent.toFixed(1)}% gross margin
          </span>
        </JXBox>
      </div>

      {/* Cost Breakdown Accordion / Grid */}
      <JXBox surface="subtle" padding="none" className="p-3 !rounded-lg !bg-[var(--background)] !border-[var(--border)] shadow-none">
        <span className="block text-[0.75rem] font-bold uppercase text-[var(--text-secondary)] mb-2">
          Direct Cost Breakdown
        </span>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <span className="block text-[0.75rem] text-[var(--text-secondary)]">Ocean Freight</span>
            <div className="text-[0.875rem] font-bold">{formatCurrency(oceanFreightCost)}</div>
          </div>
          <div>
            <span className="block text-[0.75rem] text-[var(--text-secondary)]">Drayage / Hauling</span>
            <div className="text-[0.875rem] font-bold">{formatCurrency(drayageCost)}</div>
          </div>
          <div>
            <span className="block text-[0.75rem] text-[var(--text-secondary)]">Terminal Handling</span>
            <div className="text-[0.875rem] font-bold">{formatCurrency(terminalHandlingCost)}</div>
          </div>
          <div>
            <span className="block text-[0.75rem] text-[var(--text-secondary)]">Customs &amp; Port Fees</span>
            <div className="text-[0.875rem] font-bold">{formatCurrency(customsCost)}</div>
          </div>
        </div>
      </JXBox>
    </JXBox>
  );
}
