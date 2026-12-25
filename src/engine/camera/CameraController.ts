import * as THREE from 'three';

interface CameraKeyframe {
  at: number;
  position: [number, number, number];
  lookAt: [number, number, number];
  fov: number;
}

// Cinematic path: establish, dolly in for the dissolution, fly through the
// particle universe, pull back for the reformation and settle on the final
// three-quarter hero framing.
const KEYFRAMES: CameraKeyframe[] = [
  { at: 0.0, position: [238, 94, 205], lookAt: [-38, 16, 0], fov: 38 },
  { at: 0.15, position: [184, 60, 151], lookAt: [-22, 17, 0], fov: 36 },
  { at: 0.35, position: [126, 45, 109], lookAt: [0, 19, 0], fov: 40 },
  { at: 0.55, position: [68, 25, 85], lookAt: [0, 21, 0], fov: 46 },
  { at: 0.8, position: [148, 56, 121], lookAt: [18, 19, 0], fov: 40 },
  { at: 1.0, position: [179, 50, 138], lookAt: [32, 16, 0], fov: 34 },
];

const smoothstep = (t: number) => t * t * (3 - 2 * t);

export class CameraController {
  private readonly position = new THREE.Vector3(330, 130, 285);
  private readonly look = new THREE.Vector3(0, 14, 0);
  private readonly parallax = new THREE.Vector2();
  private readonly desired = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private readonly offset = new THREE.Vector3();
  private readonly spherical = new THREE.Spherical();
  private fov = 38;
  private yaw = 0;
  private pitch = 0;
  private targetYaw = 0;
  private targetPitch = 0;

  /** Drag-to-orbit offsets, damped and only used before the story starts. */
  orbitBy(deltaX: number, deltaY: number) {
    this.targetYaw = THREE.MathUtils.clamp(this.targetYaw + deltaX * 0.004, -0.8, 0.8);
    this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + deltaY * 0.003, -0.3, 0.3);
  }

  update(progress: number, pointer: THREE.Vector2, camera: THREE.PerspectiveCamera) {
    const p = THREE.MathUtils.clamp(progress, 0, 1);

    let from = KEYFRAMES[0];
    let to = KEYFRAMES[KEYFRAMES.length - 1];
    for (let i = 0; i < KEYFRAMES.length - 1; i++) {
      if (p >= KEYFRAMES[i].at && p <= KEYFRAMES[i + 1].at) {
        from = KEYFRAMES[i];
        to = KEYFRAMES[i + 1];
        break;
      }
    }

    const span = Math.max(0.0001, to.at - from.at);
    const t = smoothstep(THREE.MathUtils.clamp((p - from.at) / span, 0, 1));

    this.position.set(
      from.position[0] + (to.position[0] - from.position[0]) * t,
      from.position[1] + (to.position[1] - from.position[1]) * t,
      from.position[2] + (to.position[2] - from.position[2]) * t
    );
    this.look.set(
      from.lookAt[0] + (to.lookAt[0] - from.lookAt[0]) * t,
      from.lookAt[1] + (to.lookAt[1] - from.lookAt[1]) * t,
      from.lookAt[2] + (to.lookAt[2] - from.lookAt[2]) * t
    );
    this.fov = from.fov + (to.fov - from.fov) * t;

    // Damped parallax keeps the camera from snapping to the cursor.
    this.parallax.lerp(pointer, 0.05);
    this.desired.copy(this.position).add(
      new THREE.Vector3(this.parallax.x * 20, this.parallax.y * 11, 0)
    );
    this.target.copy(this.look).add(
      new THREE.Vector3(this.parallax.x * 6, this.parallax.y * 4, 0)
    );

    this.yaw += (this.targetYaw - this.yaw) * 0.08;
    this.pitch += (this.targetPitch - this.pitch) * 0.08;
    if (Math.abs(this.yaw) > 0.0001 || Math.abs(this.pitch) > 0.0001) {
      this.offset.copy(this.desired).sub(this.target);
      this.spherical.setFromVector3(this.offset);
      this.spherical.theta += this.yaw;
      this.spherical.phi = THREE.MathUtils.clamp(this.spherical.phi + this.pitch, 0.25, Math.PI - 0.25);
      this.offset.setFromSpherical(this.spherical);
      this.desired.copy(this.target).add(this.offset);
    }

    camera.position.copy(this.desired);
    camera.lookAt(this.target);
    if (Math.abs(camera.fov - this.fov) > 0.01) {
      camera.fov = this.fov;
      camera.updateProjectionMatrix();
    }
  }
}
