/**
 * Route-engine regression tests.
 * Run with: npx tsx --test src/lib/maritime/sea-routes.test.ts
 */
import { describe, it } from 'node:test';
import assert from 'node:assert';
import { buildMaritimeRoute, positionAlongRoute } from './sea-routes';

const waypointNames = (origin: string, destination: string, progress = 50) =>
  buildMaritimeRoute(origin, destination, progress).waypoints.map((waypoint) => waypoint.name.toLowerCase());

describe('buildMaritimeRoute corridor selection', () => {
  it('routes the US East Coast to the Gulf via Suez, not the Cape', () => {
    const route = buildMaritimeRoute('Newark', 'Jebel Ali', 50);
    const names = route.waypoints.map((waypoint) => waypoint.name.toLowerCase());

    assert.ok(names.some((name) => name.includes('suez')), 'expected a Suez waypoint');
    assert.ok(names.some((name) => name.includes('gibraltar')), 'expected Gibraltar');
    assert.ok(!names.some((name) => name.includes('cape of good hope')), 'must not round the Cape');
    assert.strictEqual(route.usesCapeRoute, false);
    assert.ok(route.totalDistanceNM < 9500, `Suez distance should beat the old Cape detour (got ${route.totalDistanceNM})`);
  });

  it('routes the US Gulf to the Gulf via Suez', () => {
    const names = waypointNames('Houston', 'Jebel Ali');
    assert.ok(names.some((name) => name.includes('florida')));
    assert.ok(names.some((name) => name.includes('suez')));
    assert.ok(!names.some((name) => name.includes('cape of good hope')));
  });

  it('routes Newark to Mersin through Gibraltar and the Mediterranean only', () => {
    const names = waypointNames('Newark', 'Mersin');
    assert.ok(names.some((name) => name.includes('gibraltar')));
    assert.ok(names.some((name) => name.includes('iskenderun')));
    assert.ok(!names.some((name) => name.includes('suez')));
    assert.ok(!names.some((name) => name.includes('red sea')));
    assert.ok(!names.some((name) => name.includes('cape of good hope')));
  });

  it('routes Newark to Istanbul without Suez or the Red Sea', () => {
    const route = buildMaritimeRoute('Newark', 'Istanbul', 50);
    const names = route.waypoints.map((waypoint) => waypoint.name.toLowerCase());

    assert.ok(names.some((name) => name.includes('gibraltar')));
    assert.ok(names.some((name) => name.includes('aegean')));
    assert.ok(!names.some((name) => name.includes('suez')));
    assert.ok(!names.some((name) => name.includes('red sea')));
    assert.ok(route.waypoints[route.waypoints.length - 1]?.name.toLowerCase().includes('istanbul'));
  });

  it('routes Los Angeles to the Gulf across the Pacific, not the US East Coast', () => {
    const names = waypointNames('Los Angeles', 'Jebel Ali');
    assert.ok(!names.some((name) => name.includes('us east coast')));
    assert.ok(names.some((name) => name.includes('pacific')));
    assert.ok(names.some((name) => name.includes('malacca')));
    assert.ok(names.some((name) => name.includes('hormuz')));
  });

  it('only uses the Cape of Good Hope for southern/eastern Africa', () => {
    assert.strictEqual(buildMaritimeRoute('Newark', 'Durban', 50).usesCapeRoute, true);
    assert.strictEqual(buildMaritimeRoute('Newark', 'Cape Town', 50).usesCapeRoute, true);
    assert.strictEqual(buildMaritimeRoute('Newark', 'Jebel Ali', 50).usesCapeRoute, false);
    assert.strictEqual(buildMaritimeRoute('Newark', 'Mersin', 50).usesCapeRoute, false);
  });

  it('does not pass Gibraltar on the reverse UAE to Turkey lane', () => {
    const names = waypointNames('Jebel Ali', 'Istanbul');
    assert.ok(!names.some((name) => name.includes('gibraltar')));
    assert.ok(names.some((name) => name.includes('suez')));
  });
});

describe('buildMaritimeRoute geometry', () => {
  it('anchors the vessel at the origin at 0% and the destination at 100%', () => {
    const start = buildMaritimeRoute('Newark', 'Jebel Ali', 0);
    const end = buildMaritimeRoute('Newark', 'Jebel Ali', 100);

    assert.ok(Math.abs(start.vesselCurrentPos.lat - start.originCoords.lat) < 1e-6);
    assert.ok(Math.abs(start.vesselCurrentPos.lng - start.originCoords.lng) < 1e-6);
    assert.ok(Math.abs(end.vesselCurrentPos.lat - end.destCoords.lat) < 1e-6);
    assert.ok(Math.abs(end.vesselCurrentPos.lng - end.destCoords.lng) < 1e-6);
    assert.strictEqual(end.isAtDestination, true);
    assert.strictEqual(start.progressPct, 0);
    assert.strictEqual(end.progressPct, 100);
  });

  it('produces finite coordinates within Leaflet latitude/longitude bounds', () => {
    const route = buildMaritimeRoute('Jebel Ali', 'Mersin', 42);
    assert.ok(route.denseRouteCoordinates.length > 10);

    for (const [lat, lng] of route.denseRouteCoordinates) {
      assert.ok(Number.isFinite(lat) && Number.isFinite(lng));
      assert.ok(lat >= -90 && lat <= 90, `latitude out of range: ${lat}`);
      assert.ok(lng >= -180 && lng <= 180, `longitude out of range: ${lng}`);
    }
  });

  it('keeps distance accounting consistent', () => {
    const route = buildMaritimeRoute('Rotterdam', 'Shanghai', 37);
    assert.ok(route.totalDistanceNM > 0);
    assert.ok(route.distanceCoveredNM >= 0);
    assert.ok(route.distanceRemainingNM >= 0);
    assert.ok(route.distanceCoveredNM + route.distanceRemainingNM <= route.totalDistanceNM + 1);
  });
});
describe('positionAlongRoute', () => {
  const line: Array<[number, number]> = [[0, 0], [10, 10], [20, 20]];

  it('anchors at the first and last coordinate', () => {
    assert.deepStrictEqual(positionAlongRoute(line, 0), [0, 0]);
    assert.deepStrictEqual(positionAlongRoute(line, 100), [20, 20]);
  });

  it('is deterministic and interpolates between vertices', () => {
    const first = positionAlongRoute(line, 50);
    const second = positionAlongRoute(line, 50);
    assert.deepStrictEqual(first, second);
    assert.ok(Math.abs(first[0] - 10) < 1e-6);
    assert.ok(Math.abs(first[1] - 10) < 1e-6);
  });

  it('clamps out-of-range progress and falls back on empty input', () => {
    assert.deepStrictEqual(positionAlongRoute(line, -25), [0, 0]);
    assert.deepStrictEqual(positionAlongRoute(line, 250), [20, 20]);
    assert.deepStrictEqual(positionAlongRoute([], 50, [7, 8]), [7, 8]);
  });
});