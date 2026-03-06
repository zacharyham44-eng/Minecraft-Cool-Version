import * as THREE from "three";
import { BlockId, CHUNK_SIZE, WORLD_HEIGHT } from "../blocks";
import { voxelIndex } from "./generation/terrain";

export class Chunk {
  readonly chunkX: number;
  readonly chunkZ: number;
  readonly key: string;
  voxels: Uint8Array;
  solidMesh: THREE.Mesh | null = null;
  waterMesh: THREE.Mesh | null = null;
  dirty = true;
  modified = false;

  constructor(chunkX: number, chunkZ: number, key: string, voxels?: Uint8Array) {
    this.chunkX = chunkX;
    this.chunkZ = chunkZ;
    this.key = key;
    this.voxels = voxels ?? new Uint8Array(CHUNK_SIZE * WORLD_HEIGHT * CHUNK_SIZE);
  }

  get(localX: number, y: number, localZ: number): BlockId {
    if (localX < 0 || localZ < 0 || y < 0 || localX >= CHUNK_SIZE || localZ >= CHUNK_SIZE || y >= WORLD_HEIGHT) {
      return BlockId.Air;
    }
    return this.voxels[voxelIndex(localX, y, localZ)] as BlockId;
  }

  set(localX: number, y: number, localZ: number, blockId: BlockId, modified = true): void {
    if (localX < 0 || localZ < 0 || y < 0 || localX >= CHUNK_SIZE || localZ >= CHUNK_SIZE || y >= WORLD_HEIGHT) {
      return;
    }
    this.voxels[voxelIndex(localX, y, localZ)] = blockId;
    this.dirty = true;
    this.modified = this.modified || modified;
  }

  cloneVoxelArray(): Uint8Array {
    return new Uint8Array(this.voxels);
  }

  dispose(): void {
    this.solidMesh?.geometry.dispose();
    if (Array.isArray(this.solidMesh?.material)) {
      this.solidMesh?.material.forEach((material: THREE.Material) => material.dispose());
    } else {
      this.solidMesh?.material.dispose();
    }
    this.waterMesh?.geometry.dispose();
    if (Array.isArray(this.waterMesh?.material)) {
      this.waterMesh?.material.forEach((material: THREE.Material) => material.dispose());
    } else {
      this.waterMesh?.material.dispose();
    }
  }
}
