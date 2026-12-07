"use client";

import Link from 'next/link';
import { Eye, MessageSquare, PanelRightOpen, Pencil, QrCode } from 'lucide-react';
import { StatusBadge } from '@/components/design-system';
import { cn } from '@/lib/utils';
import { formatShipmentVehicle, formatShipmentWorkflow, shipmentBalance } from '@/components/shipments/shipment-list-types';

interface ShipmentRowProps {
	id: string;
	vehicleType: string;
	vehicleMake: string | null;
	vehicleModel: string | null;
	vehicleYear?: number | null;
	vehicleVIN?: string | null;
	status: string;
	createdAt: string;
	paymentStatus?: string;
	dispatchId?: string | null;
	containerId?: string | null;
	dispatch?: {
		id: string;
		referenceNumber: string;
		status?: string | null;
		origin?: string | null;
		destination?: string | null;
	} | null;
	container?: {
		id: string;
		containerNumber: string;
		trackingNumber?: string | null;
		status?: string;
		currentLocation?: string | null;
		progress?: number;
		estimatedArrival?: string | null;
		vesselName?: string | null;
		shippingLine?: string | null;
	} | null;
	transit?: {
		id: string;
		referenceNumber: string;
		status?: string | null;
		destination?: string | null;
	} | null;
	yardReceived?: boolean;
	yardReceivedAt?: string | null;
	purchasePrice?: number | null;
	purchasePricePaid?: number | null;
	user?: {
		name: string | null;
		email: string;
	};
	showCustomer?: boolean;
	isAdmin?: boolean;
	onStatusUpdated?: () => void;
	delay?: number;
	onQuickPeek?: (id: string) => void;
	onOpenQR?: (shipment: any) => void;
	onNotify?: (id: string) => void;
	selectable?: boolean;
	selected?: boolean;
	onToggleSelect?: (id: string) => void;
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
	return (
		<div className={cn('min-w-0', className)}>
			<p className="text-[0.65rem] uppercase tracking-[0.14em] text-[var(--text-secondary)]">{label}</p>
			<div className="mt-0.5 min-w-0 text-sm text-[var(--text-primary)]">{children}</div>
		</div>
	);
}

const iconButtonClass =
	'inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[rgba(var(--text-primary-rgb),0.06)] hover:text-[var(--text-primary)]';

export default function ShipmentRow({
	id,
	vehicleType,
	vehicleMake,
	vehicleModel,
	vehicleYear,
	vehicleVIN,
	status,
	createdAt,
	paymentStatus,
	dispatch,
	container,
	transit,
	yardReceived = false,
	purchasePrice,
	purchasePricePaid,
	user,
	showCustomer = false,
	onQuickPeek,
	onOpenQR,
	onNotify,
	selectable = false,
	selected = false,
	onToggleSelect,
}: ShipmentRowProps) {
	const vehicleInfo = formatShipmentVehicle({ vehicleYear, vehicleMake, vehicleModel, vehicleType });
	const workflow = formatShipmentWorkflow({ transit, container, dispatch });
	const balance = shipmentBalance(purchasePrice, purchasePricePaid);
	const money = (value: number) =>
		`$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
	const customer = showCustomer ? user?.name || user?.email || '—' : null;
	const shipmentHref = `/dashboard/shipments/${id}`;
	const editHref = `/dashboard/shipments/${id}/edit`;

	return (
		<article
			className={cn(
				'grid grid-cols-2 items-center gap-x-4 gap-y-3 rounded-xl border border-[var(--border)] bg-[var(--panel)] p-3 sm:grid-cols-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(9rem,1fr)_auto_minmax(0,1fr)_minmax(0,0.9fr)_minmax(6.5rem,0.7fr)_auto]',
				selected && 'border-[var(--accent-gold)] bg-[rgba(var(--accent-gold-rgb),0.05)]',
			)}
		>
			<Field label="Vehicle" className="col-span-2 sm:col-span-1">
				<div className="flex items-center gap-2">
					{selectable && (
						<input
							type="checkbox"
							checked={selected}
							onChange={() => onToggleSelect?.(id)}
							aria-label={selected ? 'Deselect shipment for batch action' : 'Select shipment for batch action'}
							className="h-4 w-4 shrink-0 cursor-pointer accent-[var(--accent-gold)]"
						/>
					)}
					{onQuickPeek ? (
						<button
							type="button"
							onClick={() => onQuickPeek(id)}
							className="truncate text-left font-semibold text-[var(--text-primary)] hover:text-[var(--accent-gold-text)]"
						>
							{vehicleInfo}
						</button>
					) : (
						<Link href={shipmentHref} className="truncate font-semibold text-[var(--text-primary)] no-underline">
							{vehicleInfo}
						</Link>
					)}
				</div>
			</Field>

			<Field label="VIN">
				<p className="truncate font-mono text-xs">{vehicleVIN || '—'}</p>
			</Field>

			<Field label="Status">
				<div className="flex flex-wrap items-center gap-1.5">
					<StatusBadge status={status} size="sm" />
					{yardReceived && (
						<span className="inline-flex rounded-full border border-[rgba(34,197,94,0.28)] bg-[rgba(34,197,94,0.12)] px-2 py-0.5 text-[0.68rem] font-semibold text-[rgb(21,128,61)]">
							Yard received
						</span>
					)}
					{paymentStatus && <StatusBadge status={paymentStatus} size="sm" />}
				</div>
			</Field>

			<Field label="Workflow">
				<p className="truncate font-medium">{workflow}</p>
				<p className="truncate text-xs text-[var(--text-secondary)]">{new Date(createdAt).toLocaleDateString()}</p>
			</Field>

			<Field label="Customer">
				<p className="truncate">{customer || '—'}</p>
			</Field>

			<Field label="Balance" className="text-right">
				{balance ? (
					<>
						<p className="font-semibold tabular-nums">{money(balance.remaining)}</p>
						<p className="text-xs text-[var(--text-secondary)]">
							{balance.paidOff ? 'Paid off' : balance.paid > 0 ? `of ${money(balance.total)}` : 'Unpaid'}
						</p>
					</>
				) : (
					<p className="text-[var(--text-secondary)]">—</p>
				)}
			</Field>

			<div className="col-span-2 flex items-center justify-end gap-1 sm:col-span-1 lg:col-span-1">
				{onQuickPeek && (
					<button type="button" className={iconButtonClass} aria-label="Quick peek shipment" title="Quick peek shipment" onClick={() => onQuickPeek(id)}>
						<PanelRightOpen className="h-4 w-4" />
					</button>
				)}
				<Link href={shipmentHref} className={iconButtonClass} aria-label="View shipment details" title="View shipment details">
					<Eye className="h-4 w-4" />
				</Link>
				{onOpenQR && (
					<button
						type="button"
						className={iconButtonClass}
						aria-label="Print Yard QR Sticker"
						title="Print Yard QR Sticker"
						onClick={() =>
							onOpenQR({
								id,
								vehicle: vehicleInfo,
								vin: vehicleVIN || '-',
								customer: user?.name || user?.email || '-',
								status,
							})
						}
					>
						<QrCode className="h-4 w-4" />
					</button>
				)}
				{onNotify && (
					<button type="button" className={iconButtonClass} aria-label="Notify customer" title="Notify customer" onClick={() => onNotify(id)}>
						<MessageSquare className="h-4 w-4" />
					</button>
				)}
				<Link href={editHref} className={iconButtonClass} aria-label="Edit shipment" title="Edit shipment">
					<Pencil className="h-4 w-4" />
				</Link>
			</div>
		</article>
	);
}
