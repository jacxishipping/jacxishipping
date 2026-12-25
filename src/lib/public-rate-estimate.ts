export type PublicRateEstimateStatus = 'loading' | 'available' | 'unavailable';

export interface PublicRateEstimateInput {
  fetchOriginState: string | null;
  selectedOriginState: string | null;
  fetchStatus: PublicRateEstimateStatus;
  averageBaseRate: number | null;
  destinationPrice: number;
  vehicleMultiplier: number;
}

export interface PublicRateEstimateState {
  status: PublicRateEstimateStatus;
  basePrice: number | null;
}

export function derivePublicRateEstimateState(
  input: PublicRateEstimateInput,
): PublicRateEstimateState {
  if (input.selectedOriginState === null) {
    return { status: 'unavailable', basePrice: null };
  }

  if (
    input.fetchOriginState !== input.selectedOriginState
  ) {
    return { status: 'loading', basePrice: null };
  }

  if (input.fetchStatus === 'loading') {
    return { status: 'loading', basePrice: null };
  }

  if (
    input.fetchStatus !== 'available'
    || input.averageBaseRate === null
    || input.averageBaseRate <= 0
  ) {
    return { status: 'unavailable', basePrice: null };
  }

  if (input.destinationPrice < 0 || input.vehicleMultiplier <= 0) {
    return { status: 'unavailable', basePrice: null };
  }

  return {
    status: 'available',
    basePrice: Math.round(
      (input.averageBaseRate + input.destinationPrice) * input.vehicleMultiplier,
    ),
  };
}
