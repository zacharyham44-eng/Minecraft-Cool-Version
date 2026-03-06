/// <reference lib="webworker" />
import { generateChunk } from "../game/world/generation/terrain";

type ChunkRequest = {
  chunkX: number;
  chunkZ: number;
  seed: number;
};

self.onmessage = (event: MessageEvent<ChunkRequest>) => {
  const { chunkX, chunkZ, seed } = event.data;
  const result = generateChunk(chunkX, chunkZ, seed);
  (self as DedicatedWorkerGlobalScope).postMessage(
    {
      ...result,
      voxels: result.voxels.buffer,
    },
    [result.voxels.buffer],
  );
};

export {};
