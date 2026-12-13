import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { CameraController } from '@/engine/camera/CameraController';
import { ParticleSystem } from '@/engine/particles/ParticleSystem';
import { buildNetworkTargets, buildWaveTargets } from '@/engine/particles/ParticleTargets';
import type { DeviceCapabilities } from '@/engine/performance/DeviceCapabilities';
import { loadVessel } from '@/engine/vessel/VesselLoader';
import { sampleVessel } from '@/engine/vessel/VesselSampler';

export interface CinematicState {
  /** Master scroll progress, 0..1. */
  progress: number;
  /** Solid vessel -> particle cloud, 0..1. */
  dissolve: number;
  /** Particle cloud -> network formation, 0..1. */
  formation: number;
  /** Network formation -> wave formation, 0..1. */
  formationB: number;
  /** Orbital expansion inside the cloud, 0..1. */
  orbit: number;
  /** Normalised scroll velocity, damped by the render loop. */
  velocity: number;
  /** One-shot click impulse, decays in the render loop. */
  impulse: number;
}

export interface CinematicEngineOptions {
  capabilities: DeviceCapabilities;
  onLoadProgress?: (ratio: number) => void;
  onContextLost?: () => void;
}

export interface CinematicEngineHandle {
  state: CinematicState;
  setPointer: (clientX: number, clientY: number, active: boolean) => void;
  triggerImpulse: (clientX: number, clientY: number) => void;
  setActive: (active: boolean) => void;
  dispose: () => void;
}

// Filmic finish: fine grain + vignette, applied after tone mapping.
const FilmShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uGrain: { value: 0.045 },
    uVignette: { value: 1.05 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uGrain;
    uniform float uVignette;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      float grain = (rand(vUv * vec2(1920.0, 1080.0) + uTime) - 0.5) * uGrain;
      float vignette = smoothstep(0.85, 0.25, length(vUv - 0.5) * uVignette);
      color.rgb = (color.rgb + grain) * mix(0.6, 1.0, vignette);
      gl_FragColor = color;
    }
  `,
};

/** Reads a design-system token so the 3D stage follows the app theme. */
function readDesignToken(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

function createRadialTexture(inner: string, outer: string, rings = false): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (context) {
    const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, inner);
    gradient.addColorStop(1, outer);
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
    if (rings) {
      context.strokeStyle = inner;
      context.globalAlpha = 0.16;
      context.lineWidth = 1;
      for (let radius = 60; radius < size / 2; radius += 34) {
        context.beginPath();
        context.arc(size / 2, size / 2, radius, 0, Math.PI * 2);
        context.stroke();
      }
      context.globalAlpha = 1;
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Owns the entire WebGL experience. React only calls the small handle API;
 * GSAP mutates the plain `state` object and the render loop reads it, so there
 * are no React re-renders per frame.
 */
export async function createCinematicEngine(
  canvas: HTMLCanvasElement,
  options: CinematicEngineOptions
): Promise<CinematicEngineHandle> {
  const { capabilities } = options;
  const backgroundToken = readDesignToken('--background', '#09090B');
  const goldToken = readDesignToken('--accent-gold', '#D4AF37');

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !capabilities.isMobile,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(capabilities.devicePixelRatio);
  renderer.setSize(canvas.clientWidth || 1, canvas.clientHeight || 1, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(new THREE.Color(backgroundToken), 0.0011);

  const camera = new THREE.PerspectiveCamera(
    38,
    (canvas.clientWidth || 1) / (canvas.clientHeight || 1),
    1,
    5000
  );
  camera.position.set(330, 130, 285);
  camera.lookAt(0, 14, 0);

  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(canvas.clientWidth || 1, canvas.clientHeight || 1);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(canvas.clientWidth || 1, canvas.clientHeight || 1),
    capabilities.isMobile ? 0.4 : 0.55,
    0.6,
    0.82
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
  const filmPass = new ShaderPass(FilmShader);
  composer.addPass(filmPass);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = environment;

  const hemi = new THREE.HemisphereLight('#c9d8ef', '#0a0f16', 0.55);
  const key = new THREE.DirectionalLight('#fff4e0', 2.4);
  key.position.set(220, 320, 180);
  const rim = new THREE.DirectionalLight('#d4af37', 1.7);
  rim.position.set(-260, 130, -180);
  const fill = new THREE.DirectionalLight('#8fb8ff', 0.6);
  fill.position.set(-120, 60, 220);
  scene.add(hemi, key, rim, fill);

  const vessel = await loadVessel('/models/jacxi-vessel.glb', {
    onProgress: options.onLoadProgress,
  });
  scene.add(vessel.group);

  for (const material of vessel.materials) {
    material.envMapIntensity = 1.1;
    material.transparent = true;
    material.opacity = 1;
    material.needsUpdate = true;
  }

  // Ocean-inspired floor and a soft contact shadow under the hull.
  const seaTexture = createRadialTexture(goldToken, 'rgba(0,0,0,0)', true);
  const sea = new THREE.Mesh(
    new THREE.CircleGeometry(1400, 96),
    new THREE.MeshStandardMaterial({
      map: seaTexture,
      transparent: true,
      opacity: 0.3,
      roughness: 0.4,
      metalness: 0.6,
      color: goldToken,
      depthWrite: false,
    })
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = vessel.box.min.y + 0.6;
  scene.add(sea);

  const shadowTexture = createRadialTexture('rgba(0,0,0,0.55)', 'rgba(0,0,0,0)');
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(vessel.size.x * 1.15, vessel.size.z * 2.4),
    new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, opacity: 0.7 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(vessel.center.x, vessel.box.min.y + 0.8, vessel.center.z);
  scene.add(shadow);

  const surface = sampleVessel(vessel.meshes, capabilities.particleBudget);
  const targetRadius = Math.max(vessel.size.x * 0.62, 120);
  const targets = buildNetworkTargets(surface.count, targetRadius, vessel.center);
  const targetsB = buildWaveTargets(surface.count, targetRadius, vessel.center);
  const particles = new ParticleSystem(surface, targets, targetsB, {
    pixelRatio: renderer.getPixelRatio(),
  });
  scene.add(particles.points);

  const cameraController = new CameraController();
  const state: CinematicState = {
    progress: 0,
    dissolve: 0,
    formation: 0,
    formationB: 0,
    orbit: 0,
    velocity: 0,
    impulse: 0,
  };

  const pointerTarget = new THREE.Vector2();
  const pointer = new THREE.Vector2();
  let pointerActive = false;

  const mouseWorld = new THREE.Vector3();
  const impulseOrigin = new THREE.Vector3(99999, 99999, 99999);
  const ndc = new THREE.Vector3();
  const rayDirection = new THREE.Vector3();

  let active = true;
  let disposed = false;
  let frame = 0;
  let last = performance.now();

  const applyState = () => {
    const solid = THREE.MathUtils.clamp(1 - state.dissolve * 1.45, 0, 1);
    for (const material of vessel.materials) {
      material.opacity = solid;
      material.depthWrite = solid > 0.6;
    }
    vessel.group.visible = solid > 0.01;
    particles.uniforms.uDissolve.value = state.dissolve;
    particles.uniforms.uFormation.value = state.formation;
    particles.uniforms.uFormationB.value = state.formationB;
    particles.uniforms.uOrbit.value = state.orbit;
    particles.uniforms.uVelocity.value = state.velocity;
    particles.uniforms.uImpulse.value = state.impulse;
    particles.uniforms.uImpulsePos.value.copy(impulseOrigin);
  };

  // Adaptive resolution keeps the frame rate up on weaker GPUs.
  let resolutionScale = capabilities.devicePixelRatio;
  let fpsElapsed = 0;
  let fpsFrames = 0;
  const applyResolution = () => {
    renderer.setPixelRatio(resolutionScale);
    composer.setPixelRatio(resolutionScale);
    particles.setPixelRatio(resolutionScale);
    resize();
  };

  const render = (now: number) => {
    if (disposed) return;
    frame = requestAnimationFrame(render);
    const delta = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!active || document.hidden) return;

    fpsElapsed += delta;
    fpsFrames += 1;
    if (fpsElapsed > 2) {
      const fps = fpsFrames / fpsElapsed;
      fpsElapsed = 0;
      fpsFrames = 0;
      if (fps < 45 && resolutionScale > 1) {
        resolutionScale = Math.max(1, resolutionScale - 0.25);
        applyResolution();
      } else if (fps > 57 && resolutionScale < capabilities.devicePixelRatio) {
        resolutionScale = Math.min(capabilities.devicePixelRatio, resolutionScale + 0.25);
        applyResolution();
      }
    }

    pointer.lerp(pointerTarget, 0.075);
    cameraController.update(state.progress, pointer, camera);
    particles.update(delta);
    state.velocity *= 0.9;
    state.impulse *= 0.93;

    // Project the cursor onto a plane through the vessel centre.
    ndc.set(pointer.x, pointer.y, 0.5).unproject(camera);
    rayDirection.copy(ndc).sub(camera.position).normalize();
    const distance = camera.position.distanceTo(vessel.center);
    mouseWorld.copy(camera.position).addScaledVector(rayDirection, distance);
    particles.setPointer(mouseWorld, pointerActive ? 1 : 0);

    applyState();
    filmPass.uniforms.uTime.value = now / 1000;
    composer.render();
  };

  const resize = () => {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);

  const intersectionObserver = new IntersectionObserver(
    (entries) => {
      active = entries.some((entry) => entry.isIntersecting);
    },
    { threshold: 0 }
  );
  intersectionObserver.observe(canvas);

  const onVisibility = () => {
    if (!document.hidden) last = performance.now();
  };
  document.addEventListener('visibilitychange', onVisibility);

  const onContextLost = (event: Event) => {
    event.preventDefault();
    cancelAnimationFrame(frame);
    options.onContextLost?.();
  };
  canvas.addEventListener('webglcontextlost', onContextLost, false);

  frame = requestAnimationFrame(render);

  if (process.env.NODE_ENV !== 'production') {
    (window as unknown as { __cinematic?: unknown }).__cinematic = {
      scene,
      camera,
      renderer,
      vessel,
      particles,
      state,
      composer,
    };
  }

  return {
    state,
    triggerImpulse: (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      const nx = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = -(((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
      ndc.set(nx, ny, 0.5).unproject(camera);
      rayDirection.copy(ndc).sub(camera.position).normalize();
      impulseOrigin
        .copy(camera.position)
        .addScaledVector(rayDirection, camera.position.distanceTo(vessel.center));
      state.impulse = 1;
    },
    setPointer: (clientX, clientY, isActive) => {
      const rect = canvas.getBoundingClientRect();
      pointerTarget.set(
        ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
        -(((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1)
      );
      pointerActive = isActive;
    },
    setActive: (value: boolean) => {
      active = value;
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      if (process.env.NODE_ENV !== 'production') {
        delete (window as unknown as { __cinematic?: unknown }).__cinematic;
      }
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      particles.dispose();
      sea.geometry.dispose();
      (sea.material as THREE.Material).dispose();
      seaTexture.dispose();
      shadow.geometry.dispose();
      (shadow.material as THREE.Material).dispose();
      shadowTexture.dispose();
      vessel.group.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry.dispose();
          const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          list.forEach((material) => material.dispose());
        }
      });
      environment.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
