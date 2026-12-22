import {
  normalizeStaticShippingRateConfig,
  type AuctionRateEntry,
} from '@/lib/shipping-rate-calculator';
import { extractStateCode } from '@/lib/shipment-price-list-lifecycle';

type ContainerPriceListShipment = {
  id: string;
  vehicleYear?: number | null;
  vehicleMake?: string | null;
  vehicleModel?: string | null;
  vehicleVIN?: string | null;
  auctionName?: string | null;
  purchaseLocation?: string | null;
};

type ContainerPriceListSummaryInput = {
  companyId: string | null;
  companyName: string | null;
  priceListName?: string | null;
  config: unknown;
  shipments: ContainerPriceListShipment[];
};

export type ContainerPriceListMatch = {
  shipmentId: string;
  vehicleLabel: string;
  stateCode: string | null;
  laneLabel: string;
  referencePrice: number;
  matchType: 'lane' | 'state';
};

export type ContainerPriceListSummary = {
  companyId: string | null;
  companyName: string | null;
  priceListName: string | null;
  stateRateCount: number;
  laneRateCount: number;
  totalShipmentCount: number;
  matchedShipmentCount: number;
  unmatchedShipmentCount: number;
  referenceTotal: number;
  shipments: ContainerPriceListMatch[];
};

function normalizeText(value?: string | null) {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function vehicleLabel(shipment: ContainerPriceListShipment) {
  const label = [shipment.vehicleYear, shipment.vehicleMake, shipment.vehicleModel].filter(Boolean).join(' ').trim();
  return shipment.vehicleVIN && label
    ? `${label} (${shipment.vehicleVIN})`
    : shipment.vehicleVIN || label || shipment.id;
}

function laneMatchesShipment(rate: AuctionRateEntry, shipment: ContainerPriceListShipment) {
  const branch = normalizeText(shipment.auctionName);
  const city = normalizeText(shipment.purchaseLocation);
  const rateBranch = normalizeText(rate.branch);
  const rateCity = normalizeText(rate.city);

  if (!branch && !city) return false;

  return (
    (branch && (branch === rateBranch || branch.includes(rateBranch) || rateBranch.includes(branch))) ||
    (city && (city === rateCity || city.includes(rateCity) || rateCity.includes(city)))
  );
}

export function buildContainerPriceListSummary(
  input: ContainerPriceListSummaryInput,
): ContainerPriceListSummary {
  const config = normalizeStaticShippingRateConfig(input.config);
  const shipments: ContainerPriceListMatch[] = [];

  for (const shipment of input.shipments) {
    const stateCode =
      extractStateCode(shipment.purchaseLocation) ||
      extractStateCode(shipment.auctionName);

    const stateLanes = stateCode
      ? config.auctionRates.filter((rate) => rate.stateCode === stateCode)
      : [];
    const laneMatches = stateLanes
      .filter((rate) => laneMatchesShipment(rate, shipment))
      .sort((left, right) => left.total - right.total);

    if (laneMatches.length > 0) {
      const lane = laneMatches[0];
      shipments.push({
        shipmentId: shipment.id,
        vehicleLabel: vehicleLabel(shipment),
        stateCode,
        laneLabel: [lane.branch, lane.city, lane.loadingPoint].filter(Boolean).join(' / ') || lane.stateCode,
        referencePrice: lane.total,
        matchType: 'lane',
      });
      continue;
    }

    const stateRate = stateCode ? config.stateRates[stateCode] : null;
    if (stateCode && stateRate) {
      shipments.push({
        shipmentId: shipment.id,
        vehicleLabel: vehicleLabel(shipment),
        stateCode,
        laneLabel: `${stateCode} state rate`,
        referencePrice: stateRate,
        matchType: 'state',
      });
    }
  }

  const referenceTotal = shipments.reduce((sum, shipment) => sum + shipment.referencePrice, 0);

  return {
    companyId: input.companyId,
    companyName: input.companyName,
    priceListName: input.priceListName || null,
    stateRateCount: Object.keys(config.stateRates).length,
    laneRateCount: config.auctionRates.length,
    totalShipmentCount: input.shipments.length,
    matchedShipmentCount: shipments.length,
    unmatchedShipmentCount: input.shipments.length - shipments.length,
    referenceTotal,
    shipments,
  };
}
