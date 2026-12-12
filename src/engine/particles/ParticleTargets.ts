import * as THREE from 'three';

/**
 * Deterministic formation targets for Act 4. Three interleaved structures -
 * a flowing ribbon, an orbital shell and a logistics grid - read as one
 * coherent "global network" while every particle has a stable destination.
 */
export function buildNetworkTargets(count: number, radius: number, center: THREE.Vector3): Float32Array {
  const targets = new Float32Array(count * 3);
  const golden = Math.PI * (3 - Math.sqrt(5));
  const columns = Math.max(1, Math.ceil(Math.sqrt(count)));

  for (let i = 0; i < count; i++) {
    const t = i / Math.max(1, count - 1);
    let x: number;
    let y: number;
    let z: number;

    if (i % 3 === 0) {
      // Ribbon wave.
      const angle = t * Math.PI * 10;
      const r = radius * (0.7 + 0.3 * Math.sin(t * Math.PI * 3));
      x = Math.cos(angle) * r;
      y = (t - 0.5) * radius * 0.8 + Math.sin(angle * 2) * radius * 0.08;
      z = Math.sin(angle) * r * 0.45;
    } else if (i % 3 === 1) {
      // Orbital shell.
      const yUnit = 1 - t * 2;
      const ring = Math.sqrt(Math.max(0, 1 - yUnit * yUnit));
      const theta = golden * i;
      x = Math.cos(theta) * ring * radius;
      y = yUnit * radius * 0.45;
      z = Math.sin(theta) * ring * radius * 0.75;
    } else {
      // Logistics grid with a gentle wave.
      const gx = (i % columns) / columns - 0.5;
      const gz = Math.floor(i / columns) / columns - 0.5;
      x = gx * radius * 2.1;
      y = Math.sin(gx * 6 + gz * 4) * radius * 0.12;
      z = gz * radius * 1.5;
    }

    targets[i * 3] = x + center.x;
    targets[i * 3 + 1] = y + center.y;
    targets[i * 3 + 2] = z + center.z;
  }

  return targets;
}

/**
 * Second Act 4 formation: a streamlined particle wave. Deterministic from the
 * particle index so scrubbing back and forth always lands in the same place.
 */
export function buildWaveTargets(count: number, radius: number, center: THREE.Vector3): Float32Array {
  const targets = new Float32Array(count * 3);
  const columns = Math.max(1, Math.ceil(Math.sqrt(count)));

  for (let i = 0; i < count; i++) {
    const u = (i % columns) / columns - 0.5;
    const v = Math.floor(i / columns) / columns - 0.5;
    const x = u * radius * 2.4;
    const z = v * radius * 1.8;
    const y =
      Math.sin(u * Math.PI * 3 + v * 2.5) * radius * 0.28 +
      Math.cos(v * Math.PI * 2) * radius * 0.08;

    targets[i * 3] = x + center.x;
    targets[i * 3 + 1] = y + center.y;
    targets[i * 3 + 2] = z + center.z;
  }

  return targets;
}
