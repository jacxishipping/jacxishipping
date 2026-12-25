import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  LANDING_CORRIDORS,
  LANDING_DESTINATIONS,
  LANDING_STATS,
  getInventedLandingCopyTerms,
  getInventedLandingStatIssues,
  getLandingDestinationByProvince,
  isLandingDataLive,
} from './landing-data.ts';

describe('landing page static data', () => {
  it('uses a static corridor source that is not live', () => {
    assert.ok(LANDING_CORRIDORS.length > 0);
    assert.ok(LANDING_CORRIDORS.every((corridor) => corridor.source === 'static'));
    assert.equal(isLandingDataLive('static'), false);
  });

  it('returns a corridor recommendation for known provinces', () => {
    assert.equal(getLandingDestinationByProvince('Herat')?.primaryCorridor, 'mersin');
    assert.equal(getLandingDestinationByProvince('Kandahar')?.primaryCorridor, 'uae');
    assert.equal(getLandingDestinationByProvince('  hErAt  ')?.primaryCorridor, 'mersin');
  });

  it('returns no recommendation for unknown provinces', () => {
    assert.equal(getLandingDestinationByProvince('Unknown Province'), null);
  });

  it('does not invent vehicle volume in landing stats', () => {
    assert.ok(LANDING_STATS.every((stat) => !/12K/i.test(stat.value)));
    assert.ok(LANDING_STATS.every((stat) => !/vehicles shipped/i.test(stat.label)));
  });

  it('keeps destination recommendations internally consistent', () => {
    const expectedProvinces = [
      'Badakhshan',
      'Badghis',
      'Baghlan',
      'Balkh',
      'Bamyan',
      'Daykundi',
      'Farah',
      'Faryab',
      'Ghazni',
      'Ghor',
      'Helmand',
      'Herat',
      'Jawzjan',
      'Kabul',
      'Kandahar',
      'Kapisa',
      'Khost',
      'Kunar',
      'Kunduz',
      'Laghman',
      'Logar',
      'Nangarhar',
      'Nimruz',
      'Nuristan',
      'Paktia',
      'Paktika',
      'Panjshir',
      'Parwan',
      'Samangan',
      'Sar-e Pol',
      'Takhar',
      'Uruzgan',
      'Wardak',
      'Zabul',
    ];

    assert.equal(LANDING_DESTINATIONS.length, 34);
    assert.deepEqual(
      LANDING_DESTINATIONS.map((destination) => destination.province),
      expectedProvinces,
    );
    assert.equal(new Set(expectedProvinces).size, 34);

    for (const destination of LANDING_DESTINATIONS) {
      const corridor = LANDING_CORRIDORS.find(
        (candidate) => candidate.id === destination.primaryCorridor,
      );
      assert.ok(corridor, `${destination.province} has a known corridor`);
      assert.equal(destination.transitRange, corridor.transitRange);
      assert.ok(destination.cities.length > 0);
      assert.ok(destination.cities.every((city) => city.trim().length > 0));
    }
  });

  it('normalizes province lookup without locale-sensitive methods', () => {
    const original = String.prototype.toLocaleLowerCase;
    String.prototype.toLocaleLowerCase = () => {
      throw new Error('locale-sensitive normalization is not allowed');
    };

    try {
      assert.equal(getLandingDestinationByProvince('KANDAHAR')?.primaryCorridor, 'uae');
    } finally {
      String.prototype.toLocaleLowerCase = original;
    }
  });

  it('allows known static landing copy', () => {
    const copy = [
      ...LANDING_CORRIDORS.flatMap((corridor) => [
        corridor.name,
        corridor.transitRange,
        corridor.originPorts,
        corridor.bestFor,
        corridor.notes,
      ]),
      ...LANDING_DESTINATIONS.flatMap((destination) => [
        destination.province,
        ...destination.cities,
        destination.transitRange,
      ]),
      ...LANDING_STATS.flatMap((stat) => [stat.value, stat.label]),
    ].join(' ');

    assert.deepEqual(getInventedLandingCopyTerms(copy), []);
  });

  it('detects invented live-only landing copy', () => {
    const inventedTerms = [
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
    ];

    assert.deepEqual(
      getInventedLandingCopyTerms(inventedTerms.join(' | ')),
      inventedTerms,
    );
  });

  it('allows only the canonical landing stats', () => {
    assert.deepEqual(getInventedLandingStatIssues(LANDING_STATS), []);
  });

  it('rejects invented landing stats without relying on count syntax', () => {
    assert.deepEqual(
      getInventedLandingStatIssues([
        { value: '99K+', label: 'Vehicles shipped', href: '/#route' },
        { value: '99', label: 'Vehicles delivered', href: '/#route' },
        { value: '99', label: 'Cars shipped', href: '/#route' },
      ]),
      [
        'Unsafe landing stat: "99K+" Vehicles shipped',
        'Unsafe landing stat: "99" Vehicles delivered',
        'Unsafe landing stat: "99" Cars shipped',
      ],
    );
  });
});
