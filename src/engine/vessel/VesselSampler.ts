import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';

export interface SampledSurface {
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  /** Dissolve order per particle: lower breaks away first. */
  priorities: Float32Array;
  count: number;
}

// Bridge and cars break away before the hull, so the ship keeps its mass
// while the detail dissolves.
const GROUP_PRIORITY: Record<string, number> = {
  bridge: 0.05,
  superstructure: 0.15,
  vehicles: 0.35,
  hull: 0.75,
  'name plates': 0.9,
};

function triangleCount(geometry: THREE.BufferGeometry): number {
  const position = geometry.getAttribute('position');
  const index = geometry.getIndex();
  return Math.floor((index ? index.count : position.count) / 3);
}

function surfaceArea(geometry: THREE.BufferGeometry): number {
  const position = geometry.getAttribute('position');
  const index = geometry.getIndex();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  let area = 0;

  for (let triangle = 0; triangle < triangleCount(geometry); triangle++) {
    const ia = index ? index.getX(triangle * 3) : triangle * 3;
    const ib = index ? index.getX(triangle * 3 + 1) : triangle * 3 + 1;
    const ic = index ? index.getX(triangle * 3 + 2) : triangle * 3 + 2;
    a.fromBufferAttribute(position, ia);
    b.fromBufferAttribute(position, ib);
    c.fromBufferAttribute(position, ic);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    area += ab.cross(ac).length() / 2;
  }

  return area;
}

/**
 * Reads the flat colour a material actually renders. The vessel textures are
 * single-colour PNGs, so the average texel is exact and avoids per-particle UV
 * texture lookups.
 */
function resolveMaterialColor(material: THREE.MeshStandardMaterial): THREE.Color {
  const map = material.map;
  if (map?.image && typeof document !== 'undefined') {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (context) {
        context.drawImage(map.image as CanvasImageSource, 0, 0, 1, 1);
        const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
        return new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
      }
    } catch {
      // Tainted or unsupported image: fall back to the material colour.
    }
  }
  return material.color.clone();
}

/**
 * Area-weighted surface sampling of the real vessel geometry. Each mesh gets a
 * particle share proportional to its surface area, so small details (railings,
 * cars) keep their presence instead of being drowned by the hull.
 */
export function sampleVessel(meshes: THREE.Mesh[], budget: number): SampledSurface {
  const preparations = meshes
    .map((mesh) => {
      const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
      const material = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
      return {
        geometry,
        material,
        area: surfaceArea(geometry),
        priority: GROUP_PRIORITY[mesh.userData.groupName as string] ?? 0.5,
        sampler: new MeshSurfaceSampler(new THREE.Mesh(geometry, material)).build(),
      };
    })
    .filter((entry) => entry.area > 0);

  const totalArea = preparations.reduce((sum, entry) => sum + entry.area, 0);
  if (totalArea <= 0) {
    return {
      positions: new Float32Array(0),
      normals: new Float32Array(0),
      colors: new Float32Array(0),
      priorities: new Float32Array(0),
      count: 0,
    };
  }

  // Largest-remainder allocation keeps the total exactly at the budget.
  const raw = preparations.map((entry) => (entry.area / totalArea) * budget);
  const counts = raw.map((value) => Math.floor(value));
  let allocated = counts.reduce((sum, value) => sum + value, 0);
  const remainders = raw
    .map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((left, right) => right.remainder - left.remainder);
  for (let i = 0; allocated < budget && remainders.length > 0; i++, allocated++) {
    counts[remainders[i % remainders.length].index]++;
  }

  const count = counts.reduce((sum, value) => sum + value, 0);
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const priorities = new Float32Array(count);

  const position = new THREE.Vector3();
  const normal = new THREE.Vector3();
  let cursor = 0;

  preparations.forEach((entry, meshIndex) => {
    const color = resolveMaterialColor(entry.material);
    for (let i = 0; i < counts[meshIndex]; i++) {
      entry.sampler.sample(position, normal);
      positions[cursor * 3] = position.x;
      positions[cursor * 3 + 1] = position.y;
      positions[cursor * 3 + 2] = position.z;
      normals[cursor * 3] = normal.x;
      normals[cursor * 3 + 1] = normal.y;
      normals[cursor * 3 + 2] = normal.z;

      // Slight per-particle value variation keeps the cloud from looking flat.
      const variation = 0.9 + ((Math.sin(cursor * 12.9898) * 43758.5453) % 1 + 1) % 1 * 0.2;
      colors[cursor * 3] = color.r * variation;
      colors[cursor * 3 + 1] = color.g * variation;
      colors[cursor * 3 + 2] = color.b * variation;
      priorities[cursor] = entry.priority;
      cursor++;
    }
    entry.geometry.dispose();
  });

  return { positions, normals, colors, priorities, count };
}
