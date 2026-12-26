import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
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
  /** 0 cargo colours, 1 brand gold, 2 route gradient. */
  colorMode: number;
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
  onMetrics?: (metrics: CinematicHeroMetrics) => void;
}

export interface CinematicHeroMetrics {
  fps: number;
  modelLoadMs: number;
  contextLost: boolean;
  resolutionScale: number;
}

export interface CinematicEngineHandle {
  state: CinematicState;
  getMetrics: () => CinematicHeroMetrics;
  setPointer: (clientX: number, clientY: number, active: boolean) => void;
  triggerImpulse: (clientX: number, clientY: number) => void;
  orbitBy: (deltaX: number, deltaY: number) => void;
  exportFrame: () => string | null;
  setActive: (active: boolean) => void;
  dispose: () => void;
}

// Filmic finish: fine grain + theme-aware vignette, applied after tone mapping.
const FilmShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uGrain: { value: 0.045 },
    uVignette: { value: 1.05 },
    uIsLight: { value: 0 },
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
    uniform float uIsLight;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      float grainScale = mix(1.0, 0.35, uIsLight);
      float grain = (rand(vUv * vec2(1920.0, 1080.0) + uTime) - 0.5) * uGrain * grainScale;
      float vignette = smoothstep(0.85, 0.25, length(vUv - 0.5) * uVignette);
      float edgeFloor = mix(0.6, 0.96, uIsLight);
      color.rgb = (color.rgb + grain) * mix(edgeFloor, 1.0, vignette);
      gl_FragColor = color;
    }
  `,
};

function isLightDocumentTheme(): boolean {
  if (typeof document === 'undefined') return false;
  const root = document.documentElement;
  return !root.classList.contains('dark') && root.getAttribute('data-theme') !== 'dark';
}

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

function createWakeTexture(): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (context) {
    const gradient = context.createLinearGradient(0, 0, width, 0);
    gradient.addColorStop(0, 'rgba(255,255,255,0)');
    gradient.addColorStop(0.55, 'rgba(255,255,255,0.5)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');

    context.strokeStyle = gradient;
    context.lineCap = 'round';
    for (const direction of [-1, 1]) {
      context.beginPath();
      context.moveTo(width - 6, height / 2);
      context.quadraticCurveTo(width * 0.5, height / 2 + direction * 30, 8, height / 2 + direction * 110);
      context.lineWidth = 9;
      context.stroke();
    }
    context.fillStyle = 'rgba(255,255,255,0.55)';
    context.beginPath();
    context.ellipse(width - 10, height / 2, 16, 9, 0, 0, Math.PI * 2);
    context.fill();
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

  const initialLightTheme = isLightDocumentTheme();
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !capabilities.isMobile,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(capabilities.devicePixelRatio, 1.75));
  renderer.setSize(canvas.clientWidth || 1, canvas.clientHeight || 1, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = initialLightTheme ? 1.04 : 0.92;
  renderer.shadowMap.enabled = !capabilities.isMobile;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(
    new THREE.Color(backgroundToken).lerp(new THREE.Color(goldToken), 0.08),
    0.0007
  );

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

  // Depth of field with a focus pull tied to the camera. Desktop only: it
  // re-renders the scene for depth, which is too costly on phones.
  let bokehPass: BokehPass | null = null;
  if (!capabilities.isMobile) {
    bokehPass = new BokehPass(scene, camera, { focus: 450, aperture: 0.0003, maxblur: 0.004 });
    composer.addPass(bokehPass);
  }

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(canvas.clientWidth || 1, canvas.clientHeight || 1),
    initialLightTheme
      ? capabilities.isMobile
        ? 0.08
        : 0.12
      : capabilities.isMobile
        ? 0.14
        : 0.20,
    0.5,
    0.9
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
  const filmPass = new ShaderPass(FilmShader);
  filmPass.uniforms.uIsLight.value = initialLightTheme ? 1 : 0;
  composer.addPass(filmPass);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = environment;

  // Golden hour: a low warm key, warm rim and a cool sky-bounce fill.
  const hemi = new THREE.HemisphereLight('#f6c98f', '#0a0f16', 0.5);
  const key = new THREE.DirectionalLight('#ffb066', 2.8);
  key.position.set(300, 82, 140);
  key.castShadow = !capabilities.isMobile;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -180;
  key.shadow.camera.right = 180;
  key.shadow.camera.top = 180;
  key.shadow.camera.bottom = -180;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 900;
  key.shadow.bias = -0.0005;
  const rim = new THREE.DirectionalLight('#ffd9a0', 2.0);
  rim.position.set(-240, 90, -150);
  const fill = new THREE.DirectionalLight('#5f7fb3', 0.5);
  fill.position.set(-120, 60, 220);
  scene.add(hemi, key, rim, fill);

  const modelLoadStart = performance.now();
  let modelLoadMs = 0;
  const vessel = await loadVessel(
    capabilities.isMobile ? '/models/jacxi-vessel.glb' : '/models/jacxi-vessel-hq.glb',
    { onProgress: options.onLoadProgress }
  );
  modelLoadMs = Math.round(performance.now() - modelLoadStart);
  scene.add(vessel.group);

  vessel.group.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = !capabilities.isMobile;
    mesh.receiveShadow = !capabilities.isMobile;
  });

  for (const material of vessel.materials) {
    material.emissive = new THREE.Color(goldToken);
    material.emissiveIntensity = 0;
    material.envMapIntensity = 1.35;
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
      opacity: 0.26,
      roughness: 0.4,
      metalness: 0.6,
      color: goldToken,
      depthWrite: false,
    })
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = vessel.box.min.y + 0.6;
  sea.receiveShadow = !capabilities.isMobile;
  scene.add(sea);

  // Warm horizon glow behind the vessel.
  const glowTexture = createRadialTexture('rgba(255,176,103,0.55)', 'rgba(255,176,103,0)');
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.22,
    })
  );
  glow.scale.set(1200, 760, 1);
  glow.position.set(-200, 90, -420);
  scene.add(glow);

  // Follow the design-token theme without rebuilding the scene.
  const applyThemeColors = () => {
    const lightTheme = isLightDocumentTheme();
    const background = readDesignToken('--background', lightTheme ? '#F9FAFB' : '#09090B');
    const gold = readDesignToken('--accent-gold', '#D4AF37');
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.set(background).lerp(new THREE.Color(gold), 0.08);
    }
    (sea.material as THREE.MeshStandardMaterial).color.set(gold);
    filmPass.uniforms.uIsLight.value = lightTheme ? 1 : 0;
    renderer.toneMappingExposure = lightTheme ? 1.04 : 0.92;
    bloomPass.strength = lightTheme
      ? capabilities.isMobile
        ? 0.08
        : 0.12
      : capabilities.isMobile
        ? 0.14
        : 0.20;
  };
  const themeObserver = new MutationObserver(applyThemeColors);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });

  const shadowTexture = createRadialTexture('rgba(0,0,0,0.55)', 'rgba(0,0,0,0)');
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(vessel.size.x * 1.15, vessel.size.z * 2.4),
    new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, opacity: 0.7 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(vessel.center.x, vessel.box.min.y + 0.8, vessel.center.z);
  scene.add(shadow);

  // Foam wake trailing behind the stern (bow is +X).
  const wakeTexture = createWakeTexture();
  const wakeGeometry = new THREE.PlaneGeometry(vessel.size.x * 1.8, vessel.size.z * 3.2).rotateX(-Math.PI / 2);
  const wake = new THREE.Mesh(
    wakeGeometry,
    new THREE.MeshBasicMaterial({
      map: wakeTexture,
      color: goldToken,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  wake.position.set(vessel.center.x - vessel.size.x * 0.35, vessel.box.min.y + 1.1, vessel.center.z);
  scene.add(wake);

  // Soft volumetric shaft above the vessel.
  const shaftTexture = createRadialTexture('rgba(255,255,255,0.7)', 'rgba(255,255,255,0)');
  const shaftGeometry = new THREE.CylinderGeometry(14, 190, 620, 32, 1, true);
  const shaft = new THREE.Mesh(
    shaftGeometry,
    new THREE.MeshBasicMaterial({
      map: shaftTexture,
      color: goldToken,
      transparent: true,
      opacity: 0.07,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );
  shaft.position.set(vessel.center.x, vessel.center.y + 180, vessel.center.z);
  scene.add(shaft);

  // Dust motes for parallax depth during the fly-through.
  const dustCount = capabilities.isMobile ? 260 : 620;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const radius = 220 + ((i * 37) % 400);
    const theta = i * 2.399963;
    const y = ((i * 53) % 300) - 90;
    dustPositions[i * 3] = Math.cos(theta) * radius + vessel.center.x;
    dustPositions[i * 3 + 1] = y + vessel.center.y;
    dustPositions[i * 3 + 2] = Math.sin(theta) * radius * 0.7;
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMaterial = new THREE.PointsMaterial({
    color: goldToken,
    size: 2.2,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dust = new THREE.Points(dustGeometry, dustMaterial);
  scene.add(dust);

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
    colorMode: 0,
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
    const shimmer = Math.sin(Math.min(1, state.dissolve / 0.4) * Math.PI) * 0.35;
    for (const material of vessel.materials) {
      material.opacity = solid;
      material.depthWrite = solid > 0.6;
      material.emissiveIntensity = shimmer;
    }
    vessel.group.visible = solid > 0.01;
    particles.uniforms.uDissolve.value = state.dissolve;
    particles.uniforms.uFormation.value = state.formation;
    particles.uniforms.uColorMode.value = state.colorMode;
    particles.uniforms.uOrbit.value = state.orbit;
    particles.uniforms.uVelocity.value = state.velocity;
    particles.uniforms.uImpulse.value = state.impulse;
    particles.uniforms.uImpulsePos.value.copy(impulseOrigin);
  };

  // Adaptive resolution keeps the frame rate up on weaker GPUs.
  let resolutionScale = capabilities.devicePixelRatio;
  let fpsElapsed = 0;
  let fpsFrames = 0;
  let averageFps = 60;
  let contextLost = false;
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
      averageFps = fps;
      fpsElapsed = 0;
      fpsFrames = 0;
      options.onMetrics?.({
        fps: Math.round(fps),
        modelLoadMs,
        contextLost,
        resolutionScale,
      });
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

    if (bokehPass) {
      const distance = camera.position.distanceTo(vessel.center);
      const focus = (bokehPass.uniforms as unknown as Record<string, THREE.IUniform>).focus;
      if (focus) focus.value = distance;
      // Depth of field only earns its cost while the vessel is transforming.
      bokehPass.enabled = state.progress > 0.12 && state.progress < 0.95;
    }
    particles.update(delta);
    dust.rotation.y += delta * 0.012;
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
    contextLost = true;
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
    getMetrics: () => ({
      fps: Math.round(averageFps),
      modelLoadMs,
      contextLost,
      resolutionScale,
    }),
    orbitBy: (deltaX, deltaY) => {
      if (state.progress < 0.15) cameraController.orbitBy(deltaX, deltaY);
    },
    exportFrame: () => {
      composer.render();
      try {
        return canvas.toDataURL('image/png');
      } catch {
        return null;
      }
    },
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
      themeObserver.disconnect();
      particles.dispose();
      sea.geometry.dispose();
      (sea.material as THREE.Material).dispose();
      seaTexture.dispose();
      shadow.geometry.dispose();
      (shadow.material as THREE.Material).dispose();
      shadowTexture.dispose();
      glowTexture.dispose();
      (glow.material as THREE.SpriteMaterial).dispose();
      wakeGeometry.dispose();
      (wake.material as THREE.Material).dispose();
      wakeTexture.dispose();
      shaftGeometry.dispose();
      (shaft.material as THREE.Material).dispose();
      shaftTexture.dispose();
      dustGeometry.dispose();
      dustMaterial.dispose();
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
