export const particleVertexShader = /* glsl */ `
uniform float uTime;
uniform float uDissolve;
uniform float uFormation;
uniform float uFormationB;
uniform float uFormationC;
uniform float uColorMode;
uniform float uOrbit;
uniform float uSize;
uniform float uPixelRatio;
uniform float uVelocity;
uniform float uImpulse;
uniform vec3 uImpulsePos;
uniform vec3 uMouse;
uniform float uMouseStrength;

attribute vec3 aTarget;
attribute vec3 aTargetB;
attribute vec3 aTargetC;
attribute vec3 aColor;
attribute vec3 aNormal;
attribute float aHeight;
attribute float aPriority;
attribute float aSeed;
attribute float aSize;

varying vec3 vColor;
varying float vAlpha;

mat3 rotateY(float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
}

void main() {
  float phase = aSeed * 6.2831853;
  vec3 origin = position;

  // Each particle crosses over at its own threshold. Height-biased order means
  // the bridge dissolves first and, on the way back, the hull reconstructs
  // first and the bridge last.
  float order = aSeed * 0.12 + (1.0 - aHeight) * 0.14 + aPriority * 0.14;
  float localDissolve = smoothstep(order, order + 0.6, uDissolve);

  // Act 3: orbital drift, each particle on its own radius and phase.
  float orbitAngle = uOrbit * (0.5 + aSeed * 1.1);
  vec3 orbital = rotateY(orbitAngle) * origin;
  orbital *= 1.0 + uOrbit * (0.18 + aSeed * 0.22);
  orbital.y += sin(uTime * 0.3 + phase) * 3.0 * uOrbit;

  vec3 drift = vec3(
    sin(uTime * 0.32 + phase) * 4.5,
    cos(uTime * 0.27 + phase * 1.7) * 3.0,
    sin(uTime * 0.23 + phase * 0.6) * 4.5
  );

  vec3 cloud = mix(origin, orbital + drift, localDissolve);
  vec3 formation = mix(aTarget, aTargetB, uFormationB);
  formation = mix(formation, aTargetC, uFormationC);
  vec3 pos = mix(cloud, formation, uFormation);
  // Fast scrolling gives the cloud a directional trail.
  pos.y -= uVelocity * (6.0 + aSeed * 10.0) * localDissolve;

  // Curl-like turbulence, strongest during the transitions.
  float transition = uDissolve * (1.0 - abs(uFormation - 0.5) * 2.0);
  vec3 turbulence = vec3(
    sin(pos.y * 0.055 + uTime * 0.8 + phase),
    cos(pos.z * 0.06 + uTime * 0.7 + phase * 1.3),
    sin(pos.x * 0.05 + uTime * 0.6 + phase * 0.8)
  );
  pos += turbulence * (1.2 + 5.5 * transition) * uDissolve;

  // Soft 3D repulsion around the cursor.
  vec3 toMouse = pos - uMouse;
  float distanceToMouse = length(toMouse);
  float influence = smoothstep(95.0, 0.0, distanceToMouse) * uMouseStrength;
  pos += normalize(toMouse + vec3(0.0001)) * influence * 15.0;

  // One-shot click impulse, stronger and wider than the hover field.
  vec3 toImpulse = pos - uImpulsePos;
  float impulseDistance = length(toImpulse);
  pos += normalize(toImpulse + vec3(0.0001)) * smoothstep(170.0, 0.0, impulseDistance) * uImpulse * 26.0;

  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  float perspective = 330.0 / max(1.0, -mvPosition.z);
  gl_PointSize = clamp(uSize * aSize * uPixelRatio * perspective, 0.6, 7.0 * uPixelRatio);

  vec3 viewNormal = normalize(normalMatrix * aNormal);
  float facing = 0.55 + 0.45 * abs(dot(viewNormal, normalize(-mvPosition.xyz)));

  // Colour modes: 0 cargo (original materials), 1 JACXI gold, 2 route gradient.
  vec3 baseColor = aColor;
  if (uColorMode > 0.5 && uColorMode < 1.5) {
    baseColor = mix(aColor * 0.25, vec3(0.83, 0.69, 0.21), 0.75);
  } else if (uColorMode >= 1.5) {
    baseColor = mix(vec3(0.08, 0.14, 0.23), vec3(0.83, 0.69, 0.21), aHeight);
  }

  vColor = baseColor * facing;
  vAlpha = smoothstep(0.0, 0.12, localDissolve) * (0.45 + 0.55 * aSize);
}
`;

export const particleFragmentShader = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5) discard;

  float soft = smoothstep(0.5, 0.08, d);
  vec3 highlight = vec3(0.14) * pow(max(0.0, 1.0 - d * 2.0), 4.0);

  gl_FragColor = vec4(vColor + highlight, soft * vAlpha);
  #include <colorspace_fragment>
}
`;
