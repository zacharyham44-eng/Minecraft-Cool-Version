import { BlockId, CHUNK_SIZE, SEA_LEVEL, WORLD_HEIGHT } from "../../blocks";
type Biome = "ocean" | "desert" | "plains" | "forest" | "snow";


export type ChunkGenerationResult = {
  key: string;
  chunkX: number;
  chunkZ: number;
  voxels: Uint8Array;
};

function fract(value: number): number {
  return value - Math.floor(value);
}

function hash2(seed: number, x: number, y: number): number {
  return fract(Math.sin(x * 127.1 + y * 311.7 + seed * 17.17) * 43758.5453123);
}

function hash3(seed: number, x: number, y: number, z: number): number {
  return fract(Math.sin(x * 157.1 + y * 311.7 + z * 911.3 + seed * 13.13) * 43758.5453123);
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function valueNoise2(seed: number, x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;

  const n00 = hash2(seed, xi, yi);
  const n10 = hash2(seed, xi + 1, yi);
  const n01 = hash2(seed, xi, yi + 1);
  const n11 = hash2(seed, xi + 1, yi + 1);

  const u = smoothstep(xf);
  const v = smoothstep(yf);

  return lerp(lerp(n00, n10, u), lerp(n01, n11, u), v);
}

function valueNoise3(seed: number, x: number, y: number, z: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const xf = x - xi;
  const yf = y - yi;
  const zf = z - zi;
  const u = smoothstep(xf);
  const v = smoothstep(yf);
  const w = smoothstep(zf);

  const samples: number[] = [];
  for (let dz = 0; dz <= 1; dz += 1) {
    for (let dy = 0; dy <= 1; dy += 1) {
      for (let dx = 0; dx <= 1; dx += 1) {
        samples.push(hash3(seed, xi + dx, yi + dy, zi + dz));
      }
    }
  }

  const x00 = lerp(samples[0], samples[1], u);
  const x10 = lerp(samples[2], samples[3], u);
  const x01 = lerp(samples[4], samples[5], u);
  const x11 = lerp(samples[6], samples[7], u);
  const y0 = lerp(x00, x10, v);
  const y1 = lerp(x01, x11, v);
  return lerp(y0, y1, w);
}

function fbm2(seed: number, x: number, y: number, octaves: number, lacunarity: number, gain: number): number {
  let amplitude = 1;
  let frequency = 1;
  let total = 0;
  let weight = 0;
  for (let i = 0; i < octaves; i += 1) {
    total += valueNoise2(seed + i * 41, x * frequency, y * frequency) * amplitude;
    weight += amplitude;
    amplitude *= gain;
    frequency *= lacunarity;
  }
  return total / weight;
}

function fbm3(seed: number, x: number, y: number, z: number, octaves: number, lacunarity: number, gain: number): number {
  let amplitude = 1;
  let frequency = 1;
  let total = 0;
  let weight = 0;
  for (let i = 0; i < octaves; i += 1) {
    total += valueNoise3(seed + i * 53, x * frequency, y * frequency, z * frequency) * amplitude;
    weight += amplitude;
    amplitude *= gain;
    frequency *= lacunarity;
  }
  return total / weight;
}

export function getChunkKey(chunkX: number, chunkZ: number): string {
  return `${chunkX},${chunkZ}`;
}

export function voxelIndex(x: number, y: number, z: number): number {
  return y * CHUNK_SIZE * CHUNK_SIZE + z * CHUNK_SIZE + x;
}

function sampleBiome(seed: number, worldX: number, worldZ: number, temperature: number, moisture: number, continental: number): Biome {
  const largeScale = fbm2(seed + 6300, worldX * 0.004, worldZ * 0.004, 3, 2.0, 0.5);
  if (continental < 0.34 || (continental < 0.4 && moisture > 0.56)) {
    return "ocean";
  }
  if (temperature < 0.3 || largeScale > 0.76) {
    return "snow";
  }
  if (moisture < 0.28 && temperature > 0.45) {
    return "desert";
  }
  if (moisture > 0.62) {
    return "forest";
  }
  return "plains";
}

function pickSurfaceBlock(height: number, biome: Biome): BlockId {
  if (height <= SEA_LEVEL + 1) {
    return BlockId.Sand;
  }

  switch (biome) {
    case "ocean":
      return BlockId.Sand;
    case "desert":
      return BlockId.Sand;
    case "snow":
      return BlockId.Snow;
    default:
      return BlockId.Grass;
  }
}

function maybePlaceVillageHouse(
  voxels: Uint8Array,
  localX: number,
  baseY: number,
  localZ: number,
  seed: number,
  worldX: number,
  worldZ: number,
  biome: Biome,
): void {
  if (biome !== "plains" || baseY <= SEA_LEVEL + 1 || baseY >= WORLD_HEIGHT - 7) {
    return;
  }
  if (localX < 3 || localX > CHUNK_SIZE - 4 || localZ < 3 || localZ > CHUNK_SIZE - 4) {
    return;
  }
  if (hash2(seed + 9000, Math.floor(worldX / 8), Math.floor(worldZ / 8)) < 0.985) {
    return;
  }

  for (let ox = -2; ox <= 2; ox += 1) {
    for (let oz = -2; oz <= 2; oz += 1) {
      voxels[voxelIndex(localX + ox, baseY, localZ + oz)] = BlockId.Cobblestone;
    }
  }

  for (let y = 1; y <= 3; y += 1) {
    for (let ox = -2; ox <= 2; ox += 1) {
      for (let oz = -2; oz <= 2; oz += 1) {
        const edge = Math.abs(ox) === 2 || Math.abs(oz) === 2;
        const index = voxelIndex(localX + ox, baseY + y, localZ + oz);
        if (edge) {
          voxels[index] = Math.abs(ox) === 2 && Math.abs(oz) === 2 ? BlockId.Log : BlockId.Planks;
        } else {
          voxels[index] = BlockId.Air;
        }
      }
    }
  }

  for (let ox = -2; ox <= 2; ox += 1) {
    for (let oz = -2; oz <= 2; oz += 1) {
      voxels[voxelIndex(localX + ox, baseY + 4, localZ + oz)] = BlockId.Planks;
    }
  }

  voxels[voxelIndex(localX, baseY + 1, localZ + 2)] = BlockId.Door;
  voxels[voxelIndex(localX, baseY + 2, localZ + 2)] = BlockId.Air;
  voxels[voxelIndex(localX + 1, baseY + 1, localZ)] = BlockId.Chest;
  voxels[voxelIndex(localX - 1, baseY + 1, localZ)] = BlockId.Bed;
}

function pickStoneVariant(seed: number, worldX: number, y: number, worldZ: number): BlockId {
  if (y < 28) {
    const coalNoise = fbm3(seed + 4100, worldX * 0.09, y * 0.12, worldZ * 0.09, 2, 2.1, 0.55);
    if (coalNoise > 0.72) {
      return BlockId.CoalOre;
    }
  }

  if (y < 18) {
    const ironNoise = fbm3(seed + 5200, worldX * 0.11, y * 0.14, worldZ * 0.11, 2, 2.0, 0.55);
    if (ironNoise > 0.76) {
      return BlockId.IronOre;
    }
  }

  return BlockId.Stone;
}

function maybePlaceTree(
  voxels: Uint8Array,
  localX: number,
  baseY: number,
  localZ: number,
  seed: number,
  worldX: number,
  worldZ: number,
  biome: Biome,
): void {
  const threshold = biome === "forest" ? 0.56 : 0.73;
  const treeChance = fbm2(seed + 99, worldX * 0.18, worldZ * 0.18, 2, 2.3, 0.55);
  if (treeChance < threshold || baseY < SEA_LEVEL + 2 || baseY > WORLD_HEIGHT - 9) {
    return;
  }

  // Keep the initial spawn area open so the player doesn't start inside a tree canopy.
  if (Math.abs(worldX) <= 5 && Math.abs(worldZ) <= 5) {
    return;
  }

  const height = 4 + Math.floor(hash2(seed + 4, worldX, worldZ) * 3);
  for (let y = 1; y <= height; y += 1) {
    const ty = baseY + y;
    if (ty >= WORLD_HEIGHT) {
      break;
    }
    voxels[voxelIndex(localX, ty, localZ)] = BlockId.Log;
  }

  for (let ox = -2; ox <= 2; ox += 1) {
    for (let oz = -2; oz <= 2; oz += 1) {
      for (let oy = height - 1; oy <= height + 1; oy += 1) {
        const tx = localX + ox;
        const ty = baseY + oy;
        const tz = localZ + oz;
        if (tx < 0 || tz < 0 || tx >= CHUNK_SIZE || tz >= CHUNK_SIZE || ty < 0 || ty >= WORLD_HEIGHT) {
          continue;
        }
        const distance = Math.abs(ox) + Math.abs(oz) + Math.abs(oy - height);
        if (distance <= 3 && voxels[voxelIndex(tx, ty, tz)] === BlockId.Air) {
          voxels[voxelIndex(tx, ty, tz)] = BlockId.Leaves;
        }
      }
    }
  }
}

export function generateChunk(chunkX: number, chunkZ: number, seed: number): ChunkGenerationResult {
  const voxels = new Uint8Array(CHUNK_SIZE * WORLD_HEIGHT * CHUNK_SIZE);

  for (let localZ = 0; localZ < CHUNK_SIZE; localZ += 1) {
    for (let localX = 0; localX < CHUNK_SIZE; localX += 1) {
      const worldX = chunkX * CHUNK_SIZE + localX;
      const worldZ = chunkZ * CHUNK_SIZE + localZ;
      const continental = fbm2(seed, worldX * 0.008, worldZ * 0.008, 4, 2.0, 0.5);
      const hills = fbm2(seed + 1000, worldX * 0.025, worldZ * 0.025, 3, 2.0, 0.55);
      const moisture = fbm2(seed + 2000, worldX * 0.02, worldZ * 0.02, 3, 2.1, 0.55);
      const temperature = fbm2(seed + 2600, worldX * 0.016, worldZ * 0.016, 3, 2.0, 0.55);
      const biome = sampleBiome(seed, worldX, worldZ, temperature, moisture, continental);
      const riverNoise = Math.abs(fbm2(seed + 3400, worldX * 0.01, worldZ * 0.01, 2, 2.0, 0.5) - 0.5);
      const riverDepth = riverNoise < 0.035 ? Math.round((0.035 - riverNoise) * 180) : 0;
      const lakeNoise = fbm2(seed + 6800, worldX * 0.013, worldZ * 0.013, 2, 2.0, 0.5);
      const lakeDepth = lakeNoise > 0.76 && biome !== "ocean" ? Math.round((lakeNoise - 0.76) * 22) : 0;
      const biomeOffset = biome === "ocean" ? -12 : biome === "desert" ? -1 : biome === "forest" ? 2 : biome === "snow" ? 5 : 0;
      const baseHeight = Math.floor(16 + continental * 20 + hills * 12 + biomeOffset - riverDepth - lakeDepth);
      const height = Math.max(5, Math.min(WORLD_HEIGHT - 8, baseHeight));
      const surface = pickSurfaceBlock(height, biome);
      const shouldFlood = biome === "ocean" || height < SEA_LEVEL || riverDepth > 0 || lakeDepth > 0;

      for (let y = 0; y < WORLD_HEIGHT; y += 1) {
        const index = voxelIndex(localX, y, localZ);
        if (y > height) {
          voxels[index] = shouldFlood && y <= SEA_LEVEL ? BlockId.Water : BlockId.Air;
          continue;
        }

        const cave = fbm3(seed + 3000, worldX * 0.05, y * 0.07, worldZ * 0.05, 3, 2.1, 0.55);
        if (y > 10 && y < height - 8 && cave > 0.82) {
          voxels[index] = BlockId.Air;
          continue;
        }

        const lavaPocket = fbm3(seed + 7800, worldX * 0.085, y * 0.11, worldZ * 0.085, 2, 2.0, 0.55);
        if (y < 10 && cave > 0.76 && lavaPocket > 0.72) {
          voxels[index] = BlockId.Lava;
          continue;
        }

        if (y === height) {
          voxels[index] = surface;
        } else if (y > height - 4) {
          voxels[index] = surface === BlockId.Sand || surface === BlockId.Snow ? surface : BlockId.Dirt;
        } else {
          voxels[index] = pickStoneVariant(seed, worldX, y, worldZ);
        }
      }

      if (surface === BlockId.Grass && (biome === "plains" || biome === "forest")) {
        maybePlaceTree(voxels, localX, height, localZ, seed, worldX, worldZ, biome);
      }
      maybePlaceVillageHouse(voxels, localX, height, localZ, seed, worldX, worldZ, biome);
    }
  }

  return {
    key: getChunkKey(chunkX, chunkZ),
    chunkX,
    chunkZ,
    voxels,
  };
}
