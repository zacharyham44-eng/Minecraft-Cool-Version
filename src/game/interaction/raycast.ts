import * as THREE from "three";
import { BlockId } from "../blocks";

export type RaycastHit = {
  block: BlockId;
  position: THREE.Vector3;
  normal: THREE.Vector3;
  previous: THREE.Vector3;
};

function intbound(origin: number, direction: number): number {
  if (direction > 0) {
    return (1 - (origin - Math.floor(origin))) / direction;
  }
  if (direction < 0) {
    return (origin - Math.floor(origin)) / -direction;
  }
  return Number.POSITIVE_INFINITY;
}

export function voxelRaycast(
  origin: THREE.Vector3,
  direction: THREE.Vector3,
  maxDistance: number,
  getBlockAt: (x: number, y: number, z: number) => BlockId,
): RaycastHit | null {
  const dir = direction.clone().normalize();
  const stepX = Math.sign(dir.x);
  const stepY = Math.sign(dir.y);
  const stepZ = Math.sign(dir.z);
  const tDeltaX = stepX === 0 ? Number.POSITIVE_INFINITY : Math.abs(1 / dir.x);
  const tDeltaY = stepY === 0 ? Number.POSITIVE_INFINITY : Math.abs(1 / dir.y);
  const tDeltaZ = stepZ === 0 ? Number.POSITIVE_INFINITY : Math.abs(1 / dir.z);

  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);
  let tMaxX = intbound(origin.x, dir.x);
  let tMaxY = intbound(origin.y, dir.y);
  let tMaxZ = intbound(origin.z, dir.z);
  let traveled = 0;
  const previous = new THREE.Vector3(x, y, z);
  const normal = new THREE.Vector3();

  while (traveled <= maxDistance) {
    const block = getBlockAt(x, y, z);
    if (block !== BlockId.Air && block !== BlockId.Water) {
      return {
        block,
        position: new THREE.Vector3(x, y, z),
        previous: previous.clone(),
        normal: normal.clone(),
      };
    }

    previous.set(x, y, z);
    if (tMaxX < tMaxY && tMaxX < tMaxZ) {
      x += stepX;
      traveled = tMaxX;
      tMaxX += tDeltaX;
      normal.set(-stepX, 0, 0);
    } else if (tMaxY < tMaxZ) {
      y += stepY;
      traveled = tMaxY;
      tMaxY += tDeltaY;
      normal.set(0, -stepY, 0);
    } else {
      z += stepZ;
      traveled = tMaxZ;
      tMaxZ += tDeltaZ;
      normal.set(0, 0, -stepZ);
    }
  }

  return null;
}
