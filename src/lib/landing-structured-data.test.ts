import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildLandingStructuredData } from './landing-structured-data';

describe('landing structured data', () => {
  it('includes organization, service, breadcrumb, and FAQ nodes', () => {
    const data = buildLandingStructuredData();
    assert.deepEqual(
      data['@graph'].map((node: { '@type': string }) => node['@type']),
      ['Organization', 'Service', 'BreadcrumbList', 'FAQPage'],
    );
  });

  it('does not include unsupported aggregate rating or price claims', () => {
    const serialized = JSON.stringify(buildLandingStructuredData());
    assert.doesNotMatch(serialized, /aggregateRating|priceRange|offers/);
  });
});
