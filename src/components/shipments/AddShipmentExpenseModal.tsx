'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { DollarSign, Plus, Trash2, Paperclip, X, TrendingUp, TrendingDown } from 'lucide-react';
import { Button, FormField, IconButton, Modal, Select, toast } from '@/components/design-system';

interface ShipmentOption {
	id: string;
	vehicleMake: string | null;
	vehicleModel: string | null;
	vehicleVIN?: string | null;
	user?: { name: string | null; email: string };
}

interface AddShipmentExpenseModalProps {
	open: boolean;
	onClose: () => void;
	/** Pre-selected shipment. Omit when providing `shipments` for the picker. */
	shipmentId?: string;
	/** When provided, shows a shipment selector dropdown. */
	shipments?: ShipmentOption[];
	onSuccess: () => void;
	modalTitle?: string;
	/** Context type: determines which company ledger to debit */
	contextType?: 'TRANSIT' | 'CONTAINER' | 'DISPATCH';
	/** Context ID: the dispatch, transit, or container ID for additional routing context */
	contextId?: string;
}

// Expense types matching the LedgerEntry metadata logic
const expenseTypes = [
	{ value: 'SHIPPING_FEE', label: 'Shipping Fee' },
	{ value: 'FUEL', label: 'Fuel' },
	{ value: 'PORT_CHARGES', label: 'Port Charges' },
	{ value: 'TOWING', label: 'Towing' },
	{ value: 'CUSTOMS', label: 'Customs' },
	{ value: 'STORAGE_FEE', label: 'Storage Fee' },
	{ value: 'HANDLING_FEE', label: 'Handling Fee' },
	{ value: 'INSURANCE', label: 'Insurance' },
	{ value: 'OTHER', label: 'Other' },
];

export default function AddShipmentExpenseModal({
	open,
	onClose,
	shipmentId: shipmentIdProp,
	shipments,
	onSuccess,
	modalTitle,
	contextType: contextTypeProp,
	contextId,
}: AddShipmentExpenseModalProps) {
	const shipmentOptions = shipments ?? [];
	const singleShipmentId = !shipmentIdProp && shipments?.length === 1 ? shipments[0].id : '';
	const isBulkMode = Boolean(shipments && shipments.length > 1 && !shipmentIdProp);
	const shouldShowShipmentSelector = Boolean(shipments && shipments.length > 1 && !shipmentIdProp);

	const [loading, setLoading] = useState(false);
	const [selectedShipmentId, setSelectedShipmentId] = useState(shipmentIdProp || singleShipmentId || '');
	const [selectedContextType, setSelectedContextType] = useState<'CONTAINER' | 'DISPATCH' | 'TRANSIT' | ''>(
		contextTypeProp || ''
	);
	const [useSplitAmounts, setUseSplitAmounts] = useState(false);
	const [uploadingReceipt, setUploadingReceipt] = useState(false);
	const fileInputRef = useRef<HTMLInputElement>(null);

	const [formData, setFormData] = useState({
		expenseType: 'SHIPPING_FEE',
		amount: '',
		companyAmount: '',
		description: '',
		notes: '',
		receiptUrl: '',
		receiptName: '',
		paymentMode: 'DUE' as const,
	});

	const createEmptyItem = useCallback(() => ({
		id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `item-${Date.now()}-${Math.random()}`,
		shipmentId: singleShipmentId || '',
		expenseType: 'SHIPPING_FEE',
		amount: '',
		companyAmount: '',
		description: '',
		notes: '',
		receiptUrl: '',
		receiptName: '',
		paymentMode: 'DUE' as const,
		useSplitAmounts: false,
	}), [singleShipmentId]);

	const [expenseItems, setExpenseItems] = useState([createEmptyItem()]);

	// Sync pre-selected shipmentId when a different row is clicked (adjust during render,
	// so no effect round-trip).
	const resolvedShipmentId = shipmentIdProp || singleShipmentId || '';
	const [syncedShipmentId, setSyncedShipmentId] = useState(resolvedShipmentId);
	if (syncedShipmentId !== resolvedShipmentId) {
		setSyncedShipmentId(resolvedShipmentId);
		setSelectedShipmentId(resolvedShipmentId);
	}

	const [syncedContextType, setSyncedContextType] = useState(contextTypeProp || '');
	if (contextTypeProp && syncedContextType !== contextTypeProp) {
		setSyncedContextType(contextTypeProp);
		setSelectedContextType(contextTypeProp);
	}

	// A fresh bulk row list whenever the bulk session (re)opens.
	const bulkResetKey = open && isBulkMode ? `${open}|${isBulkMode}|${singleShipmentId}` : null;
	const [lastBulkResetKey, setLastBulkResetKey] = useState<string | null>(bulkResetKey);
	if (bulkResetKey !== null && lastBulkResetKey !== bulkResetKey) {
		setLastBulkResetKey(bulkResetKey);
		setExpenseItems([createEmptyItem()]);
	}

	const handleChange = useCallback((field: string, value: string) => {
		setFormData((prev) => ({ ...prev, [field]: value }));
	}, []);

	const handleFileUpload = async (file: File) => {
		if (!file) return;
		setUploadingReceipt(true);
		try {
			const bodyData = new FormData();
			bodyData.append('file', file);
			const response = await fetch('/api/upload', {
				method: 'POST',
				body: bodyData,
			});

			if (!response.ok) {
				const errorData = await response.json().catch(() => ({}));
				throw new Error(errorData.message || 'Failed to upload receipt');
			}

			const result = await response.json();
			setFormData((prev) => ({
				...prev,
				receiptUrl: result.url,
				receiptName: file.name,
			}));
			toast.success('Receipt attached successfully');
		} catch (error) {
			console.error('Receipt upload error:', error);
			toast.error(error instanceof Error ? error.message : 'Receipt upload failed');
		} finally {
			setUploadingReceipt(false);
			if (fileInputRef.current) fileInputRef.current.value = '';
		}
	};

	const handleBulkItemFileUpload = async (index: number, file: File) => {
		if (!file) return;
		try {
			const bodyData = new FormData();
			bodyData.append('file', file);
			const response = await fetch('/api/upload', {
				method: 'POST',
				body: bodyData,
			});

			if (!response.ok) {
				const errorData = await response.json().catch(() => ({}));
				throw new Error(errorData.message || 'Failed to upload receipt');
			}

			const result = await response.json();
			updateItem(index, 'receiptUrl', result.url);
			updateItem(index, 'receiptName', file.name);
			toast.success(`Receipt attached to expense #${index + 1}`);
		} catch (error) {
			console.error('Bulk receipt upload error:', error);
			toast.error(error instanceof Error ? error.message : 'Receipt upload failed');
		}
	};

	// Calculated margin preview for split amounts
	const customerAmountNum = parseFloat(formData.amount) || 0;
	const companyAmountNum = parseFloat(formData.companyAmount) || 0;
	const marginNum = customerAmountNum - companyAmountNum;
	const marginPercentage = customerAmountNum > 0 ? (marginNum / customerAmountNum) * 100 : 0;

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();

		const effectiveContext = contextTypeProp || selectedContextType || undefined;

		if (isBulkMode) {
			const hasEmptyShipment = expenseItems.some((item) => !item.shipmentId);
			if (hasEmptyShipment) {
				toast.error('Please select a shipment for all rows');
				return;
			}

			const hasInvalidAmount = expenseItems.some((item) => !item.amount || parseFloat(item.amount) <= 0);
			if (hasInvalidAmount) {
				toast.error('Please enter a valid amount for all rows');
				return;
			}

			const hasInvalidCompanyAmount = expenseItems.some(
				(item) => item.useSplitAmounts && (!item.companyAmount || parseFloat(item.companyAmount) <= 0)
			);
			if (hasInvalidCompanyAmount) {
				toast.error('Please enter a valid company amount for split rows');
				return;
			}

			const hasMissingDescription = expenseItems.some((item) => !item.description.trim());
			if (hasMissingDescription) {
				toast.error('Please enter a description for all rows');
				return;
			}

			setLoading(true);

			let successCount = 0;
			let failureCount = 0;

			for (const item of expenseItems) {
				try {
					const response = await fetch('/api/ledger/expense', {
						method: 'POST',
						headers: { 'Content-Type': 'application/json' },
						body: JSON.stringify({
							shipmentId: item.shipmentId,
							expenseType: item.expenseType,
							amount: parseFloat(item.amount),
							createCompanyCredit: item.useSplitAmounts,
							...(item.useSplitAmounts ? { companyAmount: parseFloat(item.companyAmount) } : {}),
							description: item.description,
							notes: item.notes || undefined,
							paymentMode: 'DUE',
							...(item.receiptUrl ? { receiptUrl: item.receiptUrl, receiptName: item.receiptName } : {}),
							...(effectiveContext ? { contextType: effectiveContext } : {}),
							...(contextId ? { contextId } : {}),
						}),
					});

					if (response.ok) {
						successCount += 1;
					} else {
						failureCount += 1;
					}
				} catch (error) {
					console.error('Error adding expense row:', error);
					failureCount += 1;
				}
			}

			if (successCount > 0) {
				toast.success(`${successCount} shipment expense${successCount > 1 ? 's' : ''} added successfully`);
				onSuccess();
				handleClose();
			}

			if (failureCount > 0) {
				toast.error(`${failureCount} row${failureCount > 1 ? 's' : ''} failed. Please review and retry.`);
			}

			setLoading(false);
			return;
		}

		const resolvedShipmentId = selectedShipmentId;

		if (!resolvedShipmentId) {
			toast.error('Please select a shipment');
			return;
		}

		if (!formData.amount || parseFloat(formData.amount) <= 0) {
			toast.error('Please enter a valid amount');
			return;
		}

		if (useSplitAmounts && (!formData.companyAmount || parseFloat(formData.companyAmount) <= 0)) {
			toast.error('Please enter a valid company amount');
			return;
		}

		if (!formData.description) {
			toast.error('Please enter a description');
			return;
		}

		setLoading(true);

		try {
			const response = await fetch('/api/ledger/expense', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					shipmentId: resolvedShipmentId,
					expenseType: formData.expenseType,
					amount: parseFloat(formData.amount),
					createCompanyCredit: useSplitAmounts,
					...(useSplitAmounts ? { companyAmount: parseFloat(formData.companyAmount) } : {}),
					description: formData.description,
					notes: formData.notes || undefined,
					paymentMode: 'DUE',
					...(formData.receiptUrl ? { receiptUrl: formData.receiptUrl, receiptName: formData.receiptName } : {}),
					...(effectiveContext ? { contextType: effectiveContext } : {}),
					...(contextId ? { contextId } : {}),
				}),
			});

			if (response.ok) {
				const data = await response.json();
				toast.success(data.message || 'Expense added successfully');
				onSuccess();
				handleClose();
			} else {
				const data = await response.json();
				toast.error(data.error || 'Failed to add expense');
			}
		} catch (error) {
			console.error('Error adding expense:', error);
			toast.error('An error occurred');
		} finally {
			setLoading(false);
		}
	};

	const handleClose = useCallback(() => {
		if (!loading) {
			setFormData({
				expenseType: 'SHIPPING_FEE',
				amount: '',
				companyAmount: '',
				description: '',
				notes: '',
				receiptUrl: '',
				receiptName: '',
				paymentMode: 'DUE',
			});
			setUseSplitAmounts(false);
			setUploadingReceipt(false);
			setExpenseItems([createEmptyItem()]);
			if (!shipmentIdProp) setSelectedShipmentId(singleShipmentId || '');
			onClose();
		}
	}, [loading, createEmptyItem, shipmentIdProp, singleShipmentId, onClose]);

	const updateItem = useCallback((index: number, field: string, value: string | boolean) => {
		setExpenseItems((prev) =>
			prev.map((item, itemIndex) =>
				itemIndex === index ? { ...item, [field]: value } : item
			)
		);
	}, []);

	const addItem = useCallback(() => {
		setExpenseItems((prev) => [...prev, createEmptyItem()]);
	}, [createEmptyItem]);

	const removeItem = useCallback((index: number) => {
		setExpenseItems((prev) => {
			if (prev.length === 1) return prev;
			return prev.filter((_, itemIndex) => itemIndex !== index);
		});
	}, []);

	const formId = 'shipment-expense-form';

	return (
		<Modal
			open={open}
			onClose={handleClose}
			size={isBulkMode ? 'lg' : 'sm'}
			title={
				<div style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
					<DollarSign className="text-2xl text-[var(--accent-gold-text)]" />
					<span>{modalTitle || 'Add Shipment Expense'}</span>
				</div>
			}
			description={
				isBulkMode
					? 'Add multiple shipment expenses in one submission with per-item accounting legs and receipts.'
					: 'Capture a shipment expense, configure carrier cost recovery, and attach document receipts.'
			}
			showCloseButton={!loading}
			disableBackdropClick={loading}
			contentSx={{ maxHeight: '72vh' }}
			actions={
				<>
					<Button variant="outline" onClick={handleClose} disabled={loading}>
						Cancel
					</Button>
					<Button type="submit" form={formId} variant="primary" disabled={loading || uploadingReceipt}>
						{loading ? 'Adding...' : 'Add Expense'}
					</Button>
				</>
			}
		>
			<form id={formId} onSubmit={handleSubmit} style={{display: 'flex', flexDirection: 'column', gap: '20px'}}>
				{isBulkMode ? (
					<>
						<div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
							<div className="text-sm text-[var(--text-secondary)]">
								Add multiple shipment expenses in one submission
							</div>
							<Button type="button" variant="outline" size="sm" icon={<Plus className="w-4 h-4" />} onClick={addItem} disabled={loading}>
								Add Row
							</Button>
						</div>

						{expenseItems.map((item, index) => (
							<div key={item.id || `expense-row-${index}`} style={{border: '1px solid var(--border)', borderRadius: '16px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px'}}>
								<div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
									<div className="text-[0.8rem] font-semibold text-[var(--text-secondary)]">Expense #{index + 1}</div>
									<Button type="button" variant="outline" size="sm" icon={<Trash2 className="w-3 h-3" />} onClick={() => removeItem(index)} disabled={loading || expenseItems.length === 1}>
										Remove
									</Button>
								</div>

								<Select label="Shipment" value={item.shipmentId} onChange={(val) => updateItem(index, 'shipmentId', String(val))} options={[{ value: "", label: `${'Select a shipment...'}` }, ...(shipments?.map((s) => ({ value: s.id, label: `${s.vehicleMake} ${s.vehicleModel}${s.vehicleVIN ? ` - ${s.vehicleVIN}` : ''}${s.user ? ` (${s.user.name || s.user.email})` : ''}` })) ?? [])]} />

								<Select label="Expense Type" value={item.expenseType} onChange={(val) => updateItem(index, 'expenseType', String(val))} options={expenseTypes.map((type) => ({ value: type.value, label: type.label }))} />

								<FormField id={`bulk-desc-${item.id || index}`} name="description" label="Description" value={item.description} onChange={(e) => updateItem(index, 'description', e.target.value)} required size="small" />

								<label className="flex cursor-pointer items-center gap-2 text-sm text-[var(--text-primary)]"><input type="checkbox" checked={item.useSplitAmounts} onChange={(e) => updateItem(index, 'useSplitAmounts', e.target.checked)} className="h-4 w-4 shrink-0 cursor-pointer accent-[var(--accent-gold)] disabled:cursor-not-allowed disabled:opacity-50" />{<span className="text-[0.8125rem] text-[var(--text-secondary)]">Use split amounts (Customer vs. Company Cost)</span>}</label>

								{!item.useSplitAmounts ? (
									<FormField id={`bulk-amount-${item.id || index}`} name="amount" label="Amount (USD)" type="number" value={item.amount} onChange={(e) => updateItem(index, 'amount', e.target.value)} required inputProps={{ min: 0, step: 0.01 }} helperText="Only the customer ledger will be debited" size="small" leftIcon={'$'} />
								) : (
									<>
										<FormField id={`bulk-cust-amount-${item.id || index}`} name="amount" label="Customer Amount (USD)" type="number" value={item.amount} onChange={(e) => updateItem(index, 'amount', e.target.value)} required inputProps={{ min: 0, step: 0.01 }} helperText="Amount debited to the customer ledger" size="small" leftIcon={'$'} />
										<FormField id={`bulk-carrier-cost-${item.id || index}`} name="companyAmount" label="Carrier Cost (USD)" type="number" value={item.companyAmount} onChange={(e) => updateItem(index, 'companyAmount', e.target.value)} required inputProps={{ min: 0, step: 0.01 }} helperText="Amount credited to the company ledger" size="small" leftIcon={'$'} />
									</>
								)}

								{/* Receipt attachment for bulk item */}
								<div style={{display: 'flex', alignItems: 'center', gap: '12px', marginTop: '4px'}}>
									{item.receiptUrl ? (
										<div style={{display: 'flex', alignItems: 'center', gap: '8px', paddingLeft: '12px', paddingRight: '12px', paddingTop: '6px', paddingBottom: '6px', border: '1px solid var(--border)', borderRadius: '12px', backgroundColor: 'rgba(var(--accent-gold-rgb), 0.08)'}}>
											<Paperclip className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
											<span className="text-xs truncate max-w-[200px] text-[var(--text-primary)]">{item.receiptName || 'Attached Receipt'}</span>
											<IconButton
												icon={<X className="w-3 h-3" />}
												ariaLabel="Remove attached receipt"
												variant="ghost"
												size="sm"
												onClick={() => {
													updateItem(index, 'receiptUrl', '');
													updateItem(index, 'receiptName', '');
												}}
												className="!h-6 !w-6 !min-w-0 !p-0.5 text-[var(--text-secondary)] hover:!text-red-400"
											/>
										</div>
									) : (
										<label className="inline-flex items-center gap-1.5 px-3 py-1 border border-dashed border-[var(--border)] rounded text-xs text-[var(--text-secondary)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold-text)] cursor-pointer transition-colors">
											<Paperclip className="w-3.5 h-3.5" />
											<span>Attach Receipt (PDF/Image)</span>
											<input
												type="file"
												accept="image/*,application/pdf"
												className="hidden"
												onChange={(e) => {
													const file = e.target.files?.[0];
													if (file) handleBulkItemFileUpload(index, file);
												}}
											/>
										</label>
									)}
								</div>

								<div className="text-xs text-[var(--text-secondary)]">
									Payment mode: Due (invoice first)
								</div>

								<FormField id={`bulk-notes-${item.id || index}`} name="notes" label="Notes" value={item.notes} onChange={(e) => updateItem(index, 'notes', e.target.value)} multiline rows={2} size="small" />
							</div>
						))}
					</>
				) : (
					<>
						{shouldShowShipmentSelector && (
							<Select label="Shipment" value={selectedShipmentId} onChange={(val) => setSelectedShipmentId(String(val))} options={[{ value: "", label: `${'Select a shipment...'}` }, ...shipmentOptions.map((s) => ({ value: s.id, label: `${s.vehicleMake} ${s.vehicleModel}${s.vehicleVIN ? ` - ${s.vehicleVIN}` : ''}${s.user ? ` (${s.user.name || s.user.email})` : ''}` }))]} />
						)}

						{/* Accounting Leg Selector (when context is not locked by props) */}
						{!contextTypeProp && (
							<Select label="Accounting Leg / Posting Route" value={selectedContextType} onChange={(val) => setSelectedContextType(String(val) as 'CONTAINER' | 'DISPATCH' | 'TRANSIT' | '')} options={[{ value: "", label: `${'Auto-detect from expense type & shipment setup'}` }, { value: "CONTAINER", label: 'Container / Ocean Shipping Line' }, { value: "DISPATCH", label: 'Dispatch / Inland Towing Carrier' }, { value: "TRANSIT", label: 'Transit / Destination Transport Carrier' }]} />
						)}

						<Select label="Expense Type" value={formData.expenseType} onChange={(val) => handleChange('expenseType', String(val))} options={expenseTypes.map((type) => ({ value: type.value, label: type.label }))} />

						<FormField id="shipment-expense-description" name="description" label="Description" value={formData.description} onChange={(e) => handleChange('description', e.target.value)} required placeholder="e.g. Forklift fee, storage demurrage, extra towing" size="small" />

						<label className="flex cursor-pointer items-center gap-2 text-sm text-[var(--text-primary)]"><input type="checkbox" checked={useSplitAmounts} onChange={(e) => setUseSplitAmounts(e.target.checked)} className="h-4 w-4 shrink-0 cursor-pointer accent-[var(--accent-gold)] disabled:cursor-not-allowed disabled:opacity-50" />{<span className="text-sm text-[var(--text-secondary)]">Use split amounts (Track Customer Charge vs. Carrier Cost)</span>}</label>

						{!useSplitAmounts ? (
							<FormField id="shipment-expense-amount" name="amount" label="Amount (USD)" type="number" value={formData.amount} onChange={(e) => handleChange('amount', e.target.value)} required inputProps={{ min: 0, step: 0.01 }} helperText="Customer ledger debited. Company ledger credited at same amount." size="small" leftIcon={'$'} />
						) : (
							<div style={{display: 'flex', flexDirection: 'column', gap: '12px'}}>
								<div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px'}}>
									<FormField id="shipment-expense-amount" name="amount" label="Customer Charge (USD)" type="number" value={formData.amount} onChange={(e) => handleChange('amount', e.target.value)} required inputProps={{ min: 0, step: 0.01 }} helperText="Debited to customer" size="small" leftIcon={'$'} />
									<FormField id="shipment-expense-company-amount" name="companyAmount" label="Carrier Cost (USD)" type="number" value={formData.companyAmount} onChange={(e) => handleChange('companyAmount', e.target.value)} required inputProps={{ min: 0, step: 0.01 }} helperText="Credited to company ledger" size="small" leftIcon={'$'} />
								</div>

								{/* Dynamic Margin Indicator */}
								{customerAmountNum > 0 && companyAmountNum > 0 && (
									<div style={{padding: '10px', borderRadius: '12px', border: '1px solid', borderColor: marginNum >= 0 ? 'rgba(var(--success-rgb), 0.3)' : 'rgba(var(--error-rgb), 0.3)', backgroundColor: marginNum >= 0 ? 'rgba(var(--success-rgb), 0.08)' : 'rgba(var(--error-rgb), 0.08)', display: 'flex', alignItems: 'center', justifyContent: 'space-between'}} className="text-[0.8125rem]">
										<div style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
											{marginNum >= 0 ? (
												<TrendingUp className="w-4 h-4 text-emerald-500" />
											) : (
												<TrendingDown className="w-4 h-4 text-red-500" />
											)}
											<span style={{ color: marginNum >= 0 ? 'var(--success-dark)' : 'var(--error-dark)', fontWeight: 600 }}>
												{marginNum >= 0 ? 'Projected Profit Margin' : 'Projected Negative Margin (Loss)'}
											</span>
										</div>
										<div style={{fontWeight: 700, color: marginNum >= 0 ? 'var(--success-dark)' : 'var(--error-dark)'}}>
											{marginNum >= 0 ? '+' : ''}${marginNum.toFixed(2)} ({marginPercentage.toFixed(1)}%)
										</div>
									</div>
								)}
							</div>
						)}

						{/* Document / Receipt Upload */}
						<div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
							<div className="text-[0.8125rem] font-semibold text-[var(--text-secondary)]">
								Receipt / Invoice Document
							</div>
							<input
								type="file"
								ref={fileInputRef}
								accept="image/*,application/pdf"
								className="hidden"
								onChange={(e) => {
									const file = e.target.files?.[0];
									if (file) void handleFileUpload(file);
								}}
							/>
							{formData.receiptUrl ? (
								<div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px', border: '1px solid rgba(var(--accent-gold-rgb), 0.35)', borderRadius: '12px', backgroundColor: 'rgba(var(--accent-gold-rgb), 0.08)'}}>
									<div style={{display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0}}>
										<Paperclip className="w-4 h-4 text-[var(--accent-gold-text)] shrink-0" />
										<div className="truncate text-[0.8125rem] font-medium text-[var(--text-primary)]">
											{formData.receiptName || 'Receipt Document Attached'}
										</div>
									</div>
									<IconButton
										icon={<X className="w-4 h-4" />}
										ariaLabel="Remove attached receipt"
										variant="ghost"
										size="sm"
										onClick={() => setFormData((prev) => ({ ...prev, receiptUrl: '', receiptName: '' }))}
										title="Remove attached receipt"
										className="!h-7 !w-7 !min-w-0 !rounded !p-1 text-[var(--text-secondary)] hover:!text-red-400"
									/>
								</div>
							) : (
								<Button
									type="button"
									variant="outline"
									size="sm"
									disabled={uploadingReceipt}
									icon={uploadingReceipt ? <span role="status" aria-label="Loading" className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-[var(--border)]" style={{width: 14, height: 14, borderTopColor: 'currentColor'}} /> : <Paperclip className="w-4 h-4" />}
									onClick={() => fileInputRef.current?.click()}
								>
									{uploadingReceipt ? 'Uploading Receipt...' : 'Attach Receipt (PDF or Image)'}
								</Button>
							)}
						</div>

						<div className="text-xs text-[var(--text-secondary)]">
							Payment mode: Due (invoice first)
						</div>

						<FormField id="shipment-expense-notes" name="notes" label="Notes" value={formData.notes} onChange={(e) => handleChange('notes', e.target.value)} multiline rows={2} placeholder="Additional vendor or handling details..." size="small" />
					</>
				)}
			</form>
		</Modal>
	);
}
