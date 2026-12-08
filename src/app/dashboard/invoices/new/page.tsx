'use client';

import { useSession } from 'next-auth/react';
import { JXBox } from '@/components/design-system/JxCompat';
import { hasPermission } from '@/lib/rbac';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Button, Breadcrumbs, PageHeader, toast, FormPageSkeleton } from '@/components/design-system';
import { DashboardSurface, DashboardPanel } from '@/components/dashboard/DashboardSurface';

type ShipmentItem = {
	id: string;
	vehicleVIN: string | null;
	vehicleMake: string | null;
	vehicleModel: string | null;
	vehicleYear: number | null;
	price?: number | null;
	purchasePrice?: number | null;
	insuranceValue?: number | null;
	user?: { id: string; name: string | null; email: string } | null;
};

type ContainerDetail = {
	id: string;
	containerNumber: string;
	shipments: ShipmentItem[];
};

type ContainerResponse = {
	container?: ContainerDetail;
};

type CustomerOption = { id: string; label: string };

function shipmentServiceTotal(shipment: ShipmentItem) {
	return (shipment.price ?? 0) + (shipment.insuranceValue ?? 0);
}

function NewInvoicePageContent() {
	const { data: session, status } = useSession();
	const router = useRouter();
	const searchParams = useSearchParams();
	const containerId = searchParams.get('containerId');
	const [container, setContainer] = useState<ContainerDetail | null>(null);
	const [selectedShipmentIds, setSelectedShipmentIds] = useState<string[]>([]);
	const [selectedUserId, setSelectedUserId] = useState<string>('');
	const [customers, setCustomers] = useState<CustomerOption[]>([]);
	const [dueDate, setDueDate] = useState('');
	const [notes, setNotes] = useState('');
	const [loading, setLoading] = useState(true);
	const [isCreating, setIsCreating] = useState(false);

	const isAdmin = hasPermission(session?.user?.role, 'invoices:manage');

	const fetchContainer = useCallback(async () => {
		if (!containerId) return;

		try {
			setLoading(true);
			const response = await fetch(`/api/containers/${containerId}`);
			if (!response.ok) {
				setContainer(null);
				return;
			}
			const data = (await response.json()) as ContainerResponse;
			const containerData = data.container ?? null;
			setContainer(containerData);
			if (containerData?.shipments?.length) {
				setSelectedShipmentIds(containerData.shipments.map((shipment) => shipment.id));
				setSelectedUserId(containerData.shipments[0]?.user?.id ?? '');
			}
		} catch (error) {
			console.error('Error fetching container:', error);
			setContainer(null);
		} finally {
			setLoading(false);
		}
	}, [containerId]);

	// Customer list (admins only) — used when creating a free-form invoice that
	// is not tied to the container's shipments.
	const fetchCustomers = useCallback(async () => {
		try {
			const response = await fetch('/api/users?roleType=customers&pageSize=100', { cache: 'no-store' });
			if (!response.ok) return;
			const data = await response.json();
			const options: CustomerOption[] = (data.users ?? []).map(
				(user: { id: string; name: string | null; email: string }) => ({
					id: user.id,
					label: user.name?.trim() || user.email,
				}),
			);
			setCustomers(options);
			if (options.length > 0) {
				setSelectedUserId((current) => current || options[0].id);
			}
		} catch (error) {
			console.error('Error fetching customers:', error);
		}
	}, []);

	// containerId is optional: without it this page creates a free-form draft
	// invoice for a selected customer (the global "New Invoice" entry points
	// link here with no container). With it, the container's shipments can be
	// selected and invoiced line by line.
	useEffect(() => {
		if (!containerId) {
			setLoading(false);
			return;
		}
		void fetchContainer();
	}, [containerId, fetchContainer]);

	useEffect(() => {
		if (status === 'loading') return;
		if (!session || !isAdmin) {
			router.replace('/dashboard');
			return;
		}
		void fetchCustomers();
	}, [fetchCustomers, isAdmin, router, session, status]);

	const availableShipments = useMemo(() => container?.shipments ?? [], [container]);

	const selectedShipments = useMemo(
		() => availableShipments.filter((shipment) => selectedShipmentIds.includes(shipment.id)),
		[availableShipments, selectedShipmentIds],
	);

	const selectedTotal = useMemo(
		() => selectedShipments.reduce((sum, shipment) => sum + shipmentServiceTotal(shipment), 0),
		[selectedShipments],
	);

	const handleCreateInvoice = async () => {
		const userId = selectedShipments[0]?.user?.id || selectedUserId;
		if (!userId) {
			toast.warning('Select a customer');
			return;
		}

		setIsCreating(true);
		try {
			const lineItems = selectedShipments.flatMap((shipment) => {
				const label =
					[shipment.vehicleYear, shipment.vehicleMake, shipment.vehicleModel]
						.filter(Boolean)
						.join(' ') || 'Vehicle';
				const vinSuffix = shipment.vehicleVIN ? ` (VIN ${shipment.vehicleVIN})` : '';
				const items: Array<{ description: string; type: string; amount: number; shipmentId: string }> = [];

				if ((shipment.price ?? 0) > 0) {
					items.push({
						description: `${label}${vinSuffix} — Shipping Service`,
						type: 'SHIPPING_FEE',
						amount: shipment.price as number,
						shipmentId: shipment.id,
					});
				}
				if ((shipment.insuranceValue ?? 0) > 0) {
					items.push({
						description: `${label}${vinSuffix} — Insurance`,
						type: 'INSURANCE',
						amount: shipment.insuranceValue as number,
						shipmentId: shipment.id,
					});
				}
				return items;
			});

			// If shipments were selected but none carry a billable amount, stop
			// (an all-zero invoice is almost always a mistake). A customer-only
			// draft with no shipments is allowed and starts empty for later edits.
			if (selectedShipments.length > 0 && lineItems.length === 0) {
				toast.warning('Selected shipments have no billable price or insurance to invoice');
				setIsCreating(false);
				return;
			}

			const response = await fetch('/api/invoices', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					userId,
					containerId: containerId || null,
					dueDate: dueDate || null,
					notes: notes || null,
					status: 'DRAFT',
					lineItems,
				}),
			});

			const result = await response.json();

			if (response.ok) {
				toast.success('Draft invoice created');
				router.push(`/dashboard/invoices/${result.invoice.id}`);
			} else {
				toast.error('Failed to create invoice', result.error || 'Please try again');
			}
		} catch (error) {
			console.error('Error creating invoice:', error);
			toast.error('Failed to create invoice');
		} finally {
			setIsCreating(false);
		}
	};

	if (loading) {
		return <FormPageSkeleton />;
	}

	// Only treat a missing container as an error when one was explicitly
	// requested. With no containerId this page creates a free-form draft.
	if (containerId && !container) {
		return (
			<DashboardSurface>
				<JXBox padding="none" border={false} style={{backgroundColor: 'transparent', borderRadius: 0, paddingLeft: '16px', paddingRight: '16px', paddingTop: '8px'}}>
					<Breadcrumbs />
				</JXBox>
				<DashboardPanel>
					<div className="py-12 text-center">
						<p className="text-base text-[var(--text-secondary)] mb-4">Container not found or invalid container ID.</p>
						<Link href="/dashboard/containers">
							<Button variant="outline">Back to Containers</Button>
						</Link>
					</div>
				</DashboardPanel>
			</DashboardSurface>
		);
	}

	return (
		<DashboardSurface>
			<PageHeader
				showBreadcrumbs
				title="Create Draft Invoice"
				description={container ? `Generate a draft invoice for container ${container.containerNumber}` : 'Create a free-form draft invoice for a customer'}
				actions={
					<Link href={containerId ? `/dashboard/containers/${containerId}` : '/dashboard/invoices'}>
						<Button variant="outline" size="sm" className="border-[var(--border)] text-[var(--text-primary)] hover:border-[var(--accent-gold)]">
							<ArrowLeft className="w-4 h-4 mr-2" />
							{containerId ? 'Back to Container' : 'Back to Invoices'}
						</Button>
					</Link>
				}
			/>

			<div className="max-w-4xl space-y-6">
				<DashboardPanel title="Invoice Details" description="Set the due date and any notes">
					<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
						<div>
							<label htmlFor="dueDate" className="block text-sm font-medium text-[var(--text-primary)] mb-2">
								Due Date
							</label>
							<input
								type="date"
								id="dueDate"
								value={dueDate}
								onChange={(e) => setDueDate(e.target.value)}
								className="w-full px-4 py-2.5 bg-[var(--panel)] border border-[var(--border)] rounded-lg text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[rgba(var(--accent-gold-rgb),0.25)] focus:border-[var(--accent-gold)]"
							/>
							<p className="mt-1 text-xs text-[var(--text-secondary)]">Leave blank to use the configured payment terms.</p>
						</div>
						<div>
							<label htmlFor="notes" className="block text-sm font-medium text-[var(--text-primary)] mb-2">
								Notes
							</label>
							<input
								type="text"
								id="notes"
								value={notes}
								onChange={(e) => setNotes(e.target.value)}
								placeholder="Optional note shown on the invoice"
								className="w-full px-4 py-2.5 bg-[var(--panel)] border border-[var(--border)] rounded-lg text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[rgba(var(--accent-gold-rgb),0.25)] focus:border-[var(--accent-gold)]"
							/>
						</div>
					</div>
				</DashboardPanel>

				<DashboardPanel
					title="Select Shipments"
					description={`${selectedShipmentIds.length} of ${availableShipments.length} shipments selected`}
					actions={
						availableShipments.length > 0 && (
							<div className="flex gap-2">
								<button
									type="button"
									onClick={() => setSelectedShipmentIds(availableShipments.map((shipment) => shipment.id))}
									className="text-xs text-[var(--accent-gold-text)] hover:underline font-medium"
								>
									Select All
								</button>
								<span className="text-xs text-[var(--text-secondary)]">|</span>
								<button
									type="button"
									onClick={() => setSelectedShipmentIds([])}
									className="text-xs text-[var(--text-secondary)] hover:underline font-medium"
								>
									Deselect All
								</button>
							</div>
						)
					}
				>
					{availableShipments.length === 0 ? (
						<p className="text-center text-[var(--text-secondary)] py-8">
							{containerId ? 'No shipments in this container' : 'Create a customer draft, then add line items on the invoice page.'}
						</p>
					) : (
						<div className="space-y-3">
							{availableShipments.map((shipment) => {
								const label =
									[shipment.vehicleYear, shipment.vehicleMake, shipment.vehicleModel]
										.filter(Boolean)
										.join(' ') || 'Vehicle';
								const isSelected = selectedShipmentIds.includes(shipment.id);
								return (
									<label
										key={shipment.id}
										className={`flex items-center gap-4 p-4 rounded-xl border cursor-pointer transition-all ${
											isSelected
												? 'bg-[rgba(var(--accent-gold-rgb),0.06)] border-[var(--accent-gold)] shadow-sm'
												: 'bg-[var(--panel)] border-[var(--border)] hover:border-[rgba(var(--accent-gold-rgb),0.5)]'
										}`}
									>
										<input
											type="checkbox"
											checked={isSelected}
											onChange={(e) => {
												if (e.target.checked) {
													setSelectedShipmentIds((prev) => [...prev, shipment.id]);
												} else {
													setSelectedShipmentIds((prev) => prev.filter((id) => id !== shipment.id));
												}
											}}
											className="w-4 h-4 rounded border-[var(--border)] text-[var(--accent-gold-text)] focus:ring-[rgba(var(--accent-gold-rgb),0.3)]"
										/>
										<div className="flex-1 min-w-0">
											<div className="flex items-center gap-4 flex-wrap">
												<span className="text-sm font-semibold text-[var(--text-primary)]">{label}</span>
												{shipment.vehicleVIN && (
													<span className="text-xs text-[var(--text-secondary)]">VIN: {shipment.vehicleVIN}</span>
												)}
												{shipment.user?.name && (
													<span className="text-xs text-[var(--text-secondary)]">{shipment.user.name}</span>
												)}
											</div>
										</div>
										<span className="text-sm font-bold text-[var(--accent-gold-text)]">
											${shipmentServiceTotal(shipment).toFixed(2)}
										</span>
									</label>
								);
							})}
						</div>
					)}
				</DashboardPanel>

				{customers.length > 0 && selectedShipments.length === 0 && (
					<DashboardPanel title="Customer" description="Invoice a customer directly (no shipment selected)">
						<select
							value={selectedUserId}
							onChange={(e) => setSelectedUserId(e.target.value)}
							className="w-full px-4 py-2.5 bg-[var(--panel)] border border-[var(--border)] rounded-lg text-[var(--text-primary)]"
						>
							{customers.map((customer) => (
								<option key={customer.id} value={customer.id}>
									{customer.label}
								</option>
							))}
						</select>
					</DashboardPanel>
				)}

				{selectedShipments.length > 0 && (
					<DashboardPanel title="Summary">
						<div className="space-y-3">
							<div className="flex justify-between text-sm">
								<span className="text-[var(--text-secondary)]">Selected Shipments:</span>
								<span className="font-semibold text-[var(--text-primary)]">{selectedShipments.length}</span>
							</div>
							<div className="flex justify-between text-sm">
								<span className="text-[var(--text-secondary)]">Invoice Subtotal:</span>
								<span className="font-semibold text-[var(--text-primary)]">${selectedTotal.toFixed(2)}</span>
							</div>
							<p className="text-xs text-[var(--text-secondary)]">
								Only shipping service and insurance amounts are invoiced here. Container expense allocation
								and purchase price are handled by the container invoice workflow.
							</p>
						</div>
					</DashboardPanel>
				)}

				<div className="flex flex-col sm:flex-row justify-end gap-3 pt-2">
					<Link href={containerId ? `/dashboard/containers/${containerId}` : '/dashboard/invoices'} className="sm:w-auto w-full">
						<Button type="button" variant="outline" disabled={isCreating} className="w-full sm:w-auto border-[var(--border)] text-[var(--text-primary)] hover:border-[var(--accent-gold)]">
							Cancel
						</Button>
					</Link>
					<Button
						onClick={handleCreateInvoice}
						disabled={isCreating || (selectedShipments.length === 0 && !selectedUserId)}
						className="w-full sm:w-auto bg-[var(--accent-gold)] text-white hover:bg-[var(--accent-gold)] shadow-sm font-semibold"
					>
						{isCreating ? 'Creating...' : 'Create Draft Invoice'}
					</Button>
				</div>
			</div>
		</DashboardSurface>
	);
}

// useSearchParams() must sit under a Suspense boundary or static
// prerendering fails (missing-suspense-with-csr-bailout).
export default function NewInvoicePage() {
  return (
    <Suspense fallback={<div aria-busy="true" style={{ minHeight: '50vh' }} />}>
      <NewInvoicePageContent />
    </Suspense>
  );
}
