export type LandingDataSource = 'static' | 'api' | 'database';

export interface LandingCorridor {
  id: 'mersin' | 'uae';
  name: string;
  transitRange: string;
  originPorts: string;
  bestFor: string;
  notes: string;
  source: LandingDataSource;
}

export interface LandingDestination {
  province: string;
  primaryCorridor: LandingCorridor['id'];
  cities: readonly string[];
  transitRange: string;
}

export interface LandingStat {
  value: string;
  label: string;
  href: string;
}

export const LANDING_CORRIDORS: readonly LandingCorridor[] = [
  {
    id: 'mersin',
    name: 'Mersin corridor',
    transitRange: '35–45 days',
    originPorts: 'Mersin, Turkey → Islam Qala / Herat',
    bestFor: 'Herat, Kabul and the northern provinces',
    notes: 'Mediterranean sailing, then controlled overland transit. A practical option when departure schedules line up.',
    source: 'static',
  },
  {
    id: 'uae',
    name: 'UAE corridor',
    transitRange: '30–40 days',
    originPorts: 'Jebel Ali, UAE → Islam Qala / Herat',
    bestFor: 'Kabul, Kandahar and the southern provinces',
    notes: 'Gulf transshipment with consolidation options. Often a practical option for southern and eastern delivery.',
    source: 'static',
  },
] as const;

const destination = (
  province: string,
  primaryCorridor: LandingCorridor['id'],
  cities: readonly string[],
  transitRange: string,
): LandingDestination => ({ province, primaryCorridor, cities, transitRange });

export const LANDING_DESTINATIONS: readonly LandingDestination[] = [
  destination('Badakhshan', 'mersin', ['Fayzabad'], '35–45 days'),
  destination('Badghis', 'mersin', ['Qala-i-Naw'], '35–45 days'),
  destination('Baghlan', 'mersin', ['Pul-i-Khumri'], '35–45 days'),
  destination('Balkh', 'mersin', ['Mazar-i-Sharif'], '35–45 days'),
  destination('Bamyan', 'mersin', ['Bamyan'], '35–45 days'),
  destination('Daykundi', 'uae', ['Nili'], '30–40 days'),
  destination('Farah', 'uae', ['Farah'], '30–40 days'),
  destination('Faryab', 'mersin', ['Maymana'], '35–45 days'),
  destination('Ghazni', 'uae', ['Ghazni'], '30–40 days'),
  destination('Ghor', 'mersin', ['Chaghcharan'], '35–45 days'),
  destination('Helmand', 'uae', ['Lashkar Gah'], '30–40 days'),
  destination('Herat', 'mersin', ['Herat'], '35–45 days'),
  destination('Jawzjan', 'mersin', ['Sheberghan'], '35–45 days'),
  destination('Kabul', 'uae', ['Kabul'], '30–40 days'),
  destination('Kandahar', 'uae', ['Kandahar'], '30–40 days'),
  destination('Kapisa', 'mersin', ['Mahmud-i-Raqi'], '35–45 days'),
  destination('Khost', 'uae', ['Khost'], '30–40 days'),
  destination('Kunar', 'uae', ['Asadabad'], '30–40 days'),
  destination('Kunduz', 'mersin', ['Kunduz'], '35–45 days'),
  destination('Laghman', 'uae', ['Mehtar Lam'], '30–40 days'),
  destination('Logar', 'uae', ['Puli Alam'], '30–40 days'),
  destination('Nangarhar', 'uae', ['Jalalabad'], '30–40 days'),
  destination('Nimruz', 'uae', ['Zaranj'], '30–40 days'),
  destination('Nuristan', 'uae', ['Parun'], '30–40 days'),
  destination('Paktia', 'uae', ['Gardez'], '30–40 days'),
  destination('Paktika', 'uae', ['Sharana'], '30–40 days'),
  destination('Panjshir', 'mersin', ['Bazarak'], '35–45 days'),
  destination('Parwan', 'mersin', ['Charikar'], '35–45 days'),
  destination('Samangan', 'mersin', ['Aybak'], '35–45 days'),
  destination('Sar-e Pol', 'mersin', ['Sar-e Pol'], '35–45 days'),
  destination('Takhar', 'mersin', ['Taloqan'], '35–45 days'),
  destination('Uruzgan', 'uae', ['Tarinkot'], '30–40 days'),
  destination('Wardak', 'uae', ['Maidan Shahr'], '30–40 days'),
  destination('Zabul', 'uae', ['Qalat'], '30–40 days'),
] as const;

export const LANDING_STATS: readonly LandingStat[] = [
  { value: '34', label: 'Afghan provinces listed', href: '/#route' },
  { value: '2', label: 'Shipping corridors', href: '/#route' },
  { value: '30–45', label: 'Days typical transit range', href: '/#process' },
  { value: 'USA + Canada', label: 'Origin coverage', href: '/#route' },
] as const;

const APPROVED_LANDING_STATS = [
  { value: '34', label: 'Afghan provinces listed', href: '/#route' },
  { value: '2', label: 'Shipping corridors', href: '/#route' },
  { value: '30–45', label: 'Days typical transit range', href: '/#process' },
  { value: 'USA + Canada', label: 'Origin coverage', href: '/#route' },
] as const satisfies readonly LandingStat[];

const INVENTED_LIVE_ONLY_LANDING_COPY = [
  'live',
  'today',
  'updated',
  'lane volume',
  'shipments this month',
  'in transit',
  'loading',
  'customs',
  'pickup',
  'at sea',
  'quoted',
  'open',
] as const;

export function isLandingDataLive(source: LandingDataSource): boolean {
  return source !== 'static';
}

export function getLandingDestinationByProvince(province: string): LandingDestination | null {
  const normalizedProvince = province.trim().toLowerCase();
  if (!normalizedProvince) return null;

  return LANDING_DESTINATIONS.find(
    (destinationItem) => destinationItem.province.toLowerCase() === normalizedProvince,
  ) ?? null;
}

export function getInventedLandingCopyTerms(copy: string): string[] {
  return INVENTED_LIVE_ONLY_LANDING_COPY.filter((term) => {
    const escapedTerm = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escapedTerm}\\b`, 'i').test(copy);
  });
}

export function getInventedLandingStatIssues(stats: readonly LandingStat[]): string[] {
  return stats
    .filter(
      (stat) =>
        !APPROVED_LANDING_STATS.some(
          (approved) =>
            approved.value === stat.value &&
            approved.label === stat.label &&
            approved.href === stat.href,
        ),
    )
    .map((stat) => `Unsafe landing stat: "${stat.value}" ${stat.label}`);
}
