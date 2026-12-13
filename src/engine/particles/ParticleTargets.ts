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

/**
 * Brand formation: particles sampled from a rendered wordmark, laid on a
 * plane facing the hero camera. Deterministic for a given text and count.
 */
export function buildTextTargets(
  count: number,
  radius: number,
  center: THREE.Vector3,
  text = 'JACXI'
): Float32Array {
  const targets = new Float32Array(count * 3);
  if (typeof document === 'undefined' || count === 0) return targets;

  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return targets;

  context.fillStyle = '#ffffff';
  context.font = '700 128px Inter, system-ui, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, width / 2, height / 2);

  const image = context.getImageData(0, 0, width, height).data;
  const points: Array<[number, number]> = [];
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      if (image[(y * width + x) * 4 + 3] > 128) points.push([x, y]);
    }
  }
  if (points.length === 0) return targets;

  const worldWidth = radius * 1.35;
  const worldHeight = worldWidth * (height / width);
  const yaw = Math.PI / 3.6;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);

  for (let i = 0; i < count; i++) {
    const [x, y] = points[i % points.length];
    const jitter = (((i * 2654435761) % 1000) / 1000 - 0.5);
    const u = (x / width - 0.5) * worldWidth;
    const v = (0.5 - y / height) * worldHeight;
    targets[i * 3] = center.x + u * cos + jitter * 2;
    targets[i * 3 + 1] = center.y + v + jitter * 1.5;
    targets[i * 3 + 2] = center.z - u * sin + jitter * 2;
  }

  return targets;
}
