import * as THREE from 'three';
import { particleFragmentShader, particleVertexShader } from '@/engine/shaders/particle';
import type { SampledSurface } from '@/engine/vessel/VesselSampler';

export interface ParticleUniforms {
  [uniform: string]: THREE.IUniform;
  uTime: { value: number };
  uDissolve: { value: number };
  uFormation: { value: number };
  uFormationB: { value: number };
  uFormationC: { value: number };
  uColorMode: { value: number };
  uOrbit: { value: number };
  uSize: { value: number };
  uPixelRatio: { value: number };
  uVelocity: { value: number };
  uImpulse: { value: number };
  uImpulsePos: { value: THREE.Vector3 };
  uMouse: { value: THREE.Vector3 };
  uMouseStrength: { value: number };
}

const fract = (value: number) => value - Math.floor(value);

export class ParticleSystem {
  readonly points: THREE.Points;
  readonly uniforms: ParticleUniforms;
  private readonly geometry: THREE.BufferGeometry;

  constructor(
    surface: SampledSurface,
    targets: Float32Array,
    targetsB: Float32Array,
    targetsC: Float32Array,
    options: { pixelRatio: number; size?: number }
  ) {
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(surface.positions, 3));
    this.geometry.setAttribute('aNormal', new THREE.BufferAttribute(surface.normals, 3));
    this.geometry.setAttribute('aColor', new THREE.BufferAttribute(surface.colors, 3));
    this.geometry.setAttribute('aTarget', new THREE.BufferAttribute(targets, 3));
    this.geometry.setAttribute('aTargetB', new THREE.BufferAttribute(targetsB, 3));
    this.geometry.setAttribute('aTargetC', new THREE.BufferAttribute(targetsC, 3));
    this.geometry.setAttribute('aPriority', new THREE.BufferAttribute(surface.priorities, 1));

    // Normalised origin height drives the dissolve/reconstruction order.
    const heights = new Float32Array(surface.count);
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < surface.count; i++) {
      const y = surface.positions[i * 3 + 1];
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const range = Math.max(0.001, maxY - minY);
    for (let i = 0; i < surface.count; i++) {
      heights[i] = (surface.positions[i * 3 + 1] - minY) / range;
    }
    this.geometry.setAttribute('aHeight', new THREE.BufferAttribute(heights, 1));

    const seeds = new Float32Array(surface.count);
    const sizes = new Float32Array(surface.count);
    for (let i = 0; i < surface.count; i++) {
      const seed = fract(Math.sin(i * 12.9898) * 43758.5453);
      seeds[i] = seed;
      sizes[i] = 0.55 + seed * 0.9;
    }
    this.geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2000);

    this.uniforms = {
      uTime: { value: 0 },
      uDissolve: { value: 0 },
      uFormation: { value: 0 },
      uFormationB: { value: 0 },
      uFormationC: { value: 0 },
      uColorMode: { value: 0 },
      uOrbit: { value: 0 },
      uSize: { value: options.size ?? 1.7 },
      uPixelRatio: { value: options.pixelRatio },
      uVelocity: { value: 0 },
      uImpulse: { value: 0 },
      uImpulsePos: { value: new THREE.Vector3(99999, 99999, 99999) },
      uMouse: { value: new THREE.Vector3(99999, 99999, 99999) },
      uMouseStrength: { value: 0 },
    };

    const material = new THREE.ShaderMaterial({
      vertexShader: particleVertexShader,
      fragmentShader: particleFragmentShader,
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });

    this.points = new THREE.Points(this.geometry, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 2;
  }

  update(delta: number) {
    this.uniforms.uTime.value += delta;
  }

  setPointer(position: THREE.Vector3 | null, strength: number) {
    if (position) this.uniforms.uMouse.value.copy(position);
    this.uniforms.uMouseStrength.value = strength;
  }

  setPixelRatio(value: number) {
    this.uniforms.uPixelRatio.value = value;
  }

  dispose() {
    this.geometry.dispose();
    (this.points.material as THREE.ShaderMaterial).dispose();
  }
}
