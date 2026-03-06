import * as THREE from "three";
import {
  BlockId,
  CHUNK_SIZE,
  DEFAULT_RENDER_DISTANCE,
  WORLD_HEIGHT,
  createAtlasTexture,
  isBlockSolid,
} from "../blocks";
import { Chunk } from "./Chunk";
import { getChunkKey } from "./generation/terrain";
import { buildChunkGeometry } from "./meshing/greedyMesher";

type WorkerResult = {
  key: string;
  chunkX: number;
  chunkZ: number;
  voxels: ArrayBuffer;
};

export class World {
  readonly scene: THREE.Scene;
  readonly seed: number;
  readonly chunks = new Map<string, Chunk>();
  readonly pending = new Set<string>();
  readonly modifiedChunkCache: Record<string, number[]>;
  readonly atlasInfo = createAtlasTexture();
  readonly solidMaterial: THREE.MeshLambertMaterial;
  readonly waterMaterial: THREE.MeshLambertMaterial;
  readonly worker: Worker;
  renderDistance = DEFAULT_RENDER_DISTANCE;

  constructor(scene: THREE.Scene, seed: number, modifiedChunkCache: Record<string, number[]> = {}) {
    this.scene = scene;
    this.seed = seed;
    this.modifiedChunkCache = modifiedChunkCache;
    this.solidMaterial = new THREE.MeshLambertMaterial({
      map: this.atlasInfo.texture,
      vertexColors: true,
      side: THREE.DoubleSide,
    });
    this.waterMaterial = new THREE.MeshLambertMaterial({
      map: this.atlasInfo.texture,
      vertexColors: true,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    });
    this.worker = new Worker(new URL("../../workers/chunkWorker.ts", import.meta.url), { type: "module" });
    this.worker.onmessage = (event: MessageEvent<WorkerResult>) => {
      const { chunkX, chunkZ, key, voxels } = event.data;
      const saved = this.modifiedChunkCache[key];
      const chunk = new Chunk(chunkX, chunkZ, key, new Uint8Array(voxels));
      if (saved) {
        chunk.voxels.set(saved);
        chunk.modified = true;
      }
      this.chunks.set(key, chunk);
      this.pending.delete(key);
      chunk.dirty = true;
    };
  }

  update(playerPosition: THREE.Vector3): void {
    const centerChunkX = Math.floor(playerPosition.x / CHUNK_SIZE);
    const centerChunkZ = Math.floor(playerPosition.z / CHUNK_SIZE);
    for (let dz = -this.renderDistance; dz <= this.renderDistance; dz += 1) {
      for (let dx = -this.renderDistance; dx <= this.renderDistance; dx += 1) {
        const chunkX = centerChunkX + dx;
        const chunkZ = centerChunkZ + dz;
        const key = getChunkKey(chunkX, chunkZ);
        if (!this.chunks.has(key) && !this.pending.has(key)) {
          this.pending.add(key);
          this.worker.postMessage({ chunkX, chunkZ, seed: this.seed });
        }
      }
    }

    for (const [key, chunk] of this.chunks.entries()) {
      const distance = Math.max(Math.abs(chunk.chunkX - centerChunkX), Math.abs(chunk.chunkZ - centerChunkZ));
      if (distance > this.renderDistance + 1) {
        chunk.dispose();
        if (chunk.solidMesh) {
          this.scene.remove(chunk.solidMesh);
        }
        if (chunk.waterMesh) {
          this.scene.remove(chunk.waterMesh);
        }
        this.chunks.delete(key);
      }
    }

    let rebuilt = 0;
    for (const chunk of this.chunks.values()) {
      if (!chunk.dirty) {
        continue;
      }
      this.rebuildChunk(chunk);
      rebuilt += 1;
      if (rebuilt >= 2) {
        break;
      }
    }
  }

  getBlock(worldX: number, y: number, worldZ: number): BlockId {
    if (y < 0 || y >= WORLD_HEIGHT) {
      return BlockId.Air;
    }
    const { chunkX, chunkZ, localX, localZ } = this.getChunkCoords(worldX, worldZ);
    const chunk = this.chunks.get(getChunkKey(chunkX, chunkZ));
    if (!chunk) {
      return y <= 0 ? BlockId.Stone : BlockId.Air;
    }
    return chunk.get(localX, y, localZ);
  }

  setBlock(worldX: number, y: number, worldZ: number, blockId: BlockId, modified = true): boolean {
    if (y < 0 || y >= WORLD_HEIGHT) {
      return false;
    }
    const { chunkX, chunkZ, localX, localZ } = this.getChunkCoords(worldX, worldZ);
    const chunk = this.chunks.get(getChunkKey(chunkX, chunkZ));
    if (!chunk) {
      return false;
    }
    chunk.set(localX, y, localZ, blockId, modified);
    this.modifiedChunkCache[chunk.key] = Array.from(chunk.voxels);
    if (localX === 0) {
      this.markChunkDirty(chunkX - 1, chunkZ);
    }
    if (localX === CHUNK_SIZE - 1) {
      this.markChunkDirty(chunkX + 1, chunkZ);
    }
    if (localZ === 0) {
      this.markChunkDirty(chunkX, chunkZ - 1);
    }
    if (localZ === CHUNK_SIZE - 1) {
      this.markChunkDirty(chunkX, chunkZ + 1);
    }
    return true;
  }

  isSolidAt(worldX: number, y: number, worldZ: number): boolean {
    return isBlockSolid(this.getBlock(worldX, y, worldZ));
  }

  findSpawnHeight(worldX: number, worldZ: number): number {
    for (let y = WORLD_HEIGHT - 1; y >= 0; y -= 1) {
      const block = this.getBlock(worldX, y, worldZ);
      if (block !== BlockId.Air && block !== BlockId.Water && block !== BlockId.Lava) {
        return y + 2;
      }
    }
    return 40;
  }

  serializeModifiedChunks(): Record<string, number[]> {
    for (const chunk of this.chunks.values()) {
      if (chunk.modified) {
        this.modifiedChunkCache[chunk.key] = Array.from(chunk.voxels);
      }
    }
    return { ...this.modifiedChunkCache };
  }

  dispose(): void {
    this.worker.terminate();
    this.solidMaterial.dispose();
    this.waterMaterial.dispose();
    this.atlasInfo.texture.dispose();
    for (const chunk of this.chunks.values()) {
      if (chunk.solidMesh) {
        this.scene.remove(chunk.solidMesh);
      }
      if (chunk.waterMesh) {
        this.scene.remove(chunk.waterMesh);
      }
      chunk.dispose();
    }
  }

  private rebuildChunk(chunk: Chunk): void {
    chunk.dirty = false;
    const geometry = buildChunkGeometry(chunk, (worldX, y, worldZ) => this.getBlock(worldX, y, worldZ), this.atlasInfo);
    if (chunk.solidMesh) {
      this.scene.remove(chunk.solidMesh);
      chunk.solidMesh.geometry.dispose();
    }
    if (chunk.waterMesh) {
      this.scene.remove(chunk.waterMesh);
      chunk.waterMesh.geometry.dispose();
    }
    chunk.solidMesh = geometry.solid ? new THREE.Mesh(geometry.solid, this.solidMaterial) : null;
    chunk.waterMesh = geometry.water ? new THREE.Mesh(geometry.water, this.waterMaterial) : null;
    if (chunk.solidMesh) {
      this.scene.add(chunk.solidMesh);
      chunk.solidMesh.receiveShadow = true;
    }
    if (chunk.waterMesh) {
      this.scene.add(chunk.waterMesh);
    }
  }

  private markChunkDirty(chunkX: number, chunkZ: number): void {
    const chunk = this.chunks.get(getChunkKey(chunkX, chunkZ));
    if (chunk) {
      chunk.dirty = true;
    }
  }

  private getChunkCoords(worldX: number, worldZ: number): { chunkX: number; chunkZ: number; localX: number; localZ: number } {
    const chunkX = Math.floor(worldX / CHUNK_SIZE);
    const chunkZ = Math.floor(worldZ / CHUNK_SIZE);
    const localX = ((worldX % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const localZ = ((worldZ % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    return { chunkX, chunkZ, localX, localZ };
  }
}
