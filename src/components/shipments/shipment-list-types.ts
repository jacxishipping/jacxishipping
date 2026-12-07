export function formatShipmentVehicle(shipment: {
	vehicleYear?: number | null;
	vehicleMake?: string | null;
	vehicleModel?: string | null;
	vehicleType?: string | null;
}) {
	const name = [shipment.vehicleYear, shipment.vehicleMake, shipment.vehicleModel].filter(Boolean).join(' ');
	return name || shipment.vehicleType || 'Shipment';
}

export function formatShipmentWorkflow(shipment: {
	transit?: { referenceNumber?: string | null } | null;
	container?: { containerNumber?: string | null } | null;
	dispatch?: { referenceNumber?: string | null } | null;
}) {
	if (shipment.transit?.referenceNumber) return `Transit ${shipment.transit.referenceNumber}`;
	if (shipment.container?.containerNumber) return `Container ${shipment.container.containerNumber}`;
	if (shipment.dispatch?.referenceNumber) return `Dispatch ${shipment.dispatch.referenceNumber}`;
	return 'Warehouse';
}

export function shipmentBalance(price?: number | null, paid?: number | null) {
	if (price == null) return null;
	const total = Math.max(0, price);
	const paidAmount = Math.max(0, paid || 0);
	const remaining = Math.max(0, total - paidAmount);
	return {
		total,
		paid: paidAmount,
		remaining,
		paidOff: total > 0 && remaining <= 0,
	};
}

export interface Shipment {
	id: string;
	trackingNumber?: string;
	vehicleType: string;
	vehicleMake: string | null;
	vehicleModel: string | null;
	vehicleYear?: number | null;
	vehicleVIN?: string | null;
	purchasePrice?: number | null;
	purchasePricePaid?: number | null;
	origin?: string;
	destination?: string;
	status: string;
	progress?: number;
	estimatedDelivery?: string | null;
	createdAt: string;
	paymentStatus?: string;
	dispatchId?: string | null;
	containerId?: string | null;
	transitId?: string | null;
	dispatch?: {
		id: string;
		referenceNumber: string;
		status?: string;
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
	} | null;
	transit?: {
		id: string;
		referenceNumber: string;
		status?: string;
		origin?: string | null;
		destination?: string | null;
		events?: Array<{
			id: string;
			origin: string;
			destination: string;
			status: string;
			location?: string | null;
			description?: string | null;
			eventDate?: string | Date;
		}>;
	} | null;
	yardReceived?: boolean;
	yardReceivedAt?: string | null;
	lotNumber?: string | null;
	hasKey?: boolean;
	hasTitle?: boolean;
	user?: {
		name: string | null;
		email: string;
	};
}

export interface ShipmentTableRow {
	id: string;
	vehicle: string;
	vin: string;
	purchasePrice: number | null;
	purchasePricePaid: number | null;
	status: string;
	yardReceived: boolean;
	paymentStatus: string;
	container: string;
	transitEvent?: {
		status: string;
		location?: string | null;
		origin?: string | null;
		destination?: string | null;
	} | null;
	createdAt: string;
	customer: string;
}