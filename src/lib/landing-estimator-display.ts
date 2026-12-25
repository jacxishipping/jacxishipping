export interface LandingEstimatorDisplay {
  originTransport: string | null;
  oceanAndExport: string | null;
  transit: string | null;
  status: string | null;
}

export function getLandingEstimatorDisplay(
  isCustomDestination: boolean,
): LandingEstimatorDisplay {
  if (!isCustomDestination) {
    return {
      originTransport: null,
      oceanAndExport: null,
      transit: null,
      status: null,
    };
  }

  return {
    originTransport: 'Dispatch verification',
    oceanAndExport: 'Dispatch verification',
    transit: 'On review',
    status: 'This province is priced directly by dispatch. No route subtotal was invented.',
  };
}

export function getSelectedEstimatorDestinationId(
  customDestinationProvince: string | null,
  matchedDestinationId: string,
): string | null {
  return customDestinationProvince === null ? matchedDestinationId : null;
}

export function getQuotePrefillProvince(
  customDestinationProvince: string | null,
  matchedDestinationProvince: string,
): string {
  return customDestinationProvince ?? matchedDestinationProvince;
}
