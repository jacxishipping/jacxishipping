import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface LoadedVessel {
  group: THREE.Group;
  meshes: THREE.Mesh[];
  materials: THREE.MeshStandardMaterial[];
  box: THREE.Box3;
  center: THREE.Vector3;
  size: THREE.Vector3;
  radius: number;
}

export interface VesselLoadOptions {
  onProgress?: (ratio: number) => void;
}

/**
 * Loads the JACXI RoRo carrier GLB (metres, bow +X, Y up) and collects the
 * meshes/materials the particle sampler and the material fade need.
 */
export function loadVessel(url: string, options: VesselLoadOptions = {}): Promise<LoadedVessel> {
  const loader = new GLTFLoader();

  return new Promise<LoadedVessel>((resolve, reject) => {
    loader.load(
      url,
      (gltf) => {
        const group = gltf.scene;
        group.updateWorldMatrix(true, true);

        const meshes: THREE.Mesh[] = [];
        const materials = new Set<THREE.MeshStandardMaterial>();

        group.traverse((object) => {
          const mesh = object as THREE.Mesh;
          if (!mesh.isMesh) return;
          // Remember which top-level node (hull, bridge, vehicles, ...) this
          // mesh belongs to so the sampler can stagger the dissolve.
          let node: THREE.Object3D = mesh;
          while (node.parent && node.parent !== group) node = node.parent;
          mesh.userData.groupName = node.name || 'vessel';
          meshes.push(mesh);
          const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const material of list) {
            if ((material as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
              materials.add(material as THREE.MeshStandardMaterial);
            }
          }
        });

        const box = new THREE.Box3().setFromObject(group);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());

        resolve({
          group,
          meshes,
          materials: [...materials],
          box,
          center,
          size,
          radius: size.length() / 2,
        });
      },
      (event) => {
        if (options.onProgress && event.total > 0) {
          options.onProgress(Math.min(1, event.loaded / event.total));
        }
      },
      (error) => reject(error instanceof Error ? error : new Error(String(error)))
    );
  });
}
