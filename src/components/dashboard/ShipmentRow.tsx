"use client";

import Link from 'next/link';
import { Eye, MessageSquare, PanelRightOpen, Pencil, QrCode, Trash2 } from 'lucide-react';
import { Button, IconButton, StatusBadge } from '@/components/design-system';
import { cn } from '@/lib/utils';
import { ShipmentProgressLine } from '@/components/shipments/ShipmentWorkflowStrip';
import { formatShipmentVehicle, formatShipmentWorkflow, shipmentBalance } from '@/components/shipments/shipment-list-types';

/** Payload ShipmentRow hands to `onOpenQR` to render the yard QR sticker. */
export interface ShipmentQrPayload {
	id: string;
	vehicle: string;
	vin: string;
	customer: string;
	status: string;
}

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
	onOpenQR?: (shipment: ShipmentQrPayload) => void;
	onNotify?: (id: string) => void;
	onDelete?: (id: string) => void;
	selectable?: boolean;
	selected?: boolean;
	onToggleSelect?: (id: string) => void;
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
	return (
		<div className={cn('min-w-0', className)}>
			<dt className="text-xs text-[var(--text-secondary)]">{label}</dt>
			<dd className="m-0 mt-0.5 min-w-0 text-sm text-[var(--text-primary)]">{children}</dd>
		</div>
	);
}

const iconButtonClass =
	'inline-flex h-8 w-8 min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[rgba(var(--text-primary-rgb),0.06)] hover:text-[var(--text-primary)] sm:min-h-0 sm:min-w-0';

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
	onDelete,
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
				'flex flex-col gap-4 rounded-xl border border-[var(--border)] bg-[var(--panel)] p-4',
				selected && 'border-[var(--accent-gold)] bg-[rgba(var(--accent-gold-rgb),0.05)]',
			)}
		>
			<div className="flex flex-col gap-4 lg:flex-row lg:items-center">
			<div className="flex min-w-0 flex-1 items-start gap-3">
				{selectable && (
					<label className="mt-1 flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center">
						<input
							type="checkbox"
							checked={selected}
							onChange={() => onToggleSelect?.(id)}
							aria-label={selected ? 'Deselect shipment for batch action' : 'Select shipment for batch action'}
							className="h-4 w-4 shrink-0 cursor-pointer accent-[var(--accent-gold)]"
						/>
					</label>
				)}
				<div className="min-w-0">
					{onQuickPeek ? (
						<Button
							type="button"
							variant="ghost"
							size="sm"
							onClick={() => onQuickPeek(id)}
							className="!h-auto !min-h-6 !min-w-0 !justify-start !gap-0 !p-0 !text-left !text-base !font-semibold leading-snug !text-[var(--text-primary)] hover:!bg-transparent hover:!text-[var(--accent-gold-text)]"
						>
							{vehicleInfo}
						</Button>
					) : (
						<Link href={shipmentHref} className="text-base font-semibold leading-snug text-[var(--text-primary)] no-underline">
							{vehicleInfo}
						</Link>
					)}
					<p className="mt-1 font-mono text-xs text-[var(--text-secondary)]">{vehicleVIN || 'No VIN'}</p>
					<div className="mt-2 flex flex-wrap items-center gap-1.5">
						<StatusBadge status={status} size="sm" />
						{yardReceived && (
							<span className="inline-flex rounded-full border border-[rgba(var(--success-rgb),0.28)] bg-[rgba(var(--success-rgb),0.12)] px-2 py-0.5 text-[0.625rem] font-semibold text-[var(--success-dark)]">
								Yard received
							</span>
						)}
						{paymentStatus && <StatusBadge status={paymentStatus} size="sm" />}
					</div>
				</div>
			</div>

			<dl className="grid min-w-0 grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4 lg:w-[34rem] lg:shrink-0">
				<Field label="Workflow">
					<p className="truncate font-medium">{workflow}</p>
				</Field>
				<Field label="Created">
					<p className="truncate">{new Date(createdAt).toLocaleDateString()}</p>
				</Field>
				{customer && (
					<Field label="Customer">
						<p className="truncate">{customer}</p>
					</Field>
				)}
				<Field label="Balance">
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
			</dl>

			<div className="flex shrink-0 flex-wrap items-center justify-end gap-1 border-t border-[var(--border)] pt-3 lg:border-l lg:border-t-0 lg:pl-3 lg:pt-0">
				{onQuickPeek && (
					<IconButton icon={<PanelRightOpen className="h-4 w-4" />} ariaLabel="Quick peek shipment" title="Quick peek shipment" variant="ghost" size="sm" onClick={() => onQuickPeek(id)} />
				)}
				<Link href={shipmentHref} className={iconButtonClass} aria-label="View shipment details" title="View shipment details">
					<Eye className="h-4 w-4" />
				</Link>
				{onOpenQR && (
					<IconButton
						icon={<QrCode className="h-4 w-4" />}
						ariaLabel="Print Yard QR Sticker"
						title="Print Yard QR Sticker"
						variant="ghost"
						size="sm"
						onClick={() =>
							onOpenQR({
								id,
								vehicle: vehicleInfo,
								vin: vehicleVIN || '-',
								customer: user?.name || user?.email || '-',
								status,
							})
						}
					/>
				)}
				{onNotify && (
					<IconButton icon={<MessageSquare className="h-4 w-4" />} ariaLabel="Notify customer" title="Notify customer" variant="ghost" size="sm" onClick={() => onNotify(id)} />
				)}
				<Link href={editHref} className={iconButtonClass} aria-label="Edit shipment" title="Edit shipment">
					<Pencil className="h-4 w-4" />
				</Link>
				{onDelete && (
					<IconButton icon={<Trash2 className="h-4 w-4" />} ariaLabel="Delete shipment" title="Delete shipment" variant="ghost" size="sm" color="error" onClick={() => onDelete(id)} />
				)}
			</div>
			</div>
			{(dispatch?.id || container?.id || transit?.id || status === 'DELIVERED') && (
				<ShipmentProgressLine
					shipmentStatus={status}
					dispatchId={dispatch?.id}
					containerId={container?.id}
					transitId={transit?.id}
					className="border-t border-[var(--border)] pt-3"
				/>
			)}
		</article>
	);
}
