import * as THREE from "three";
import { BlockId, CHUNK_SIZE, getBlockDef, getTileIndex, isBlockTransparent } from "../../blocks";
import type { Chunk } from "../Chunk";

type Face = {
  normal: [number, number, number];
  corners: [number, number, number][];
  faceKey: "top" | "bottom" | "side";
  shade: number;
};

type AtlasInfo = {
  tileSize: number;
  tilesPerRow: number;
};

type MeshData = {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
  indices: number[];
};

const faces: Face[] = [
  {
    normal: [1, 0, 0],
    corners: [
      [1, 0, 1],
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
    ],
    faceKey: "side",
    shade: 0.82,
  },
  {
    normal: [-1, 0, 0],
    corners: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
    faceKey: "side",
    shade: 0.82,
  },
  {
    normal: [0, 1, 0],
    corners: [
      [0, 1, 0],
      [1, 1, 0],
      [1, 1, 1],
      [0, 1, 1],
    ],
    faceKey: "top",
    shade: 1,
  },
  {
    normal: [0, -1, 0],
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 0, 0],
      [0, 0, 0],
    ],
    faceKey: "bottom",
    shade: 0.65,
  },
  {
    normal: [0, 0, 1],
    corners: [
      [1, 0, 1],
      [0, 0, 1],
      [0, 1, 1],
      [1, 1, 1],
    ],
    faceKey: "side",
    shade: 0.9,
  },
  {
    normal: [0, 0, -1],
    corners: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 1, 0],
      [0, 1, 0],
    ],
    faceKey: "side",
    shade: 0.75,
  },
];

function pushFace(
  mesh: MeshData,
  blockId: BlockId,
  x: number,
  y: number,
  z: number,
  face: Face,
  atlas: AtlasInfo,
): void {
  const baseIndex = mesh.positions.length / 3;
  const tileName = getBlockDef(blockId).textures[face.faceKey];
  const tileIndex = getTileIndex(tileName);
  const tileU = tileIndex % atlas.tilesPerRow;
  const tileV = Math.floor(tileIndex / atlas.tilesPerRow);
  const unit = 1 / atlas.tilesPerRow;
  const u0 = tileU * unit;
  const v0 = 1 - (tileV + 1) * unit;
  const inset = 0.001;
  const uvFace = [
    [u0 + unit - inset, v0 + inset],
    [u0 + inset, v0 + inset],
    [u0 + inset, v0 + unit - inset],
    [u0 + unit - inset, v0 + unit - inset],
  ];

  const color = new THREE.Color(getBlockDef(blockId).color);
  for (let i = 0; i < 4; i += 1) {
    const [cx, cy, cz] = face.corners[i];
    mesh.positions.push(x + cx, y + cy, z + cz);
    mesh.normals.push(...face.normal);
    mesh.uvs.push(uvFace[i][0], uvFace[i][1]);
    mesh.colors.push(color.r * face.shade, color.g * face.shade, color.b * face.shade);
  }

  if (face.normal[0] !== 0) {
    mesh.indices.push(baseIndex, baseIndex + 1, baseIndex + 2, baseIndex, baseIndex + 2, baseIndex + 3);
  } else {
    mesh.indices.push(baseIndex, baseIndex + 2, baseIndex + 1, baseIndex, baseIndex + 3, baseIndex + 2);
  }
}

function toGeometry(mesh: MeshData): THREE.BufferGeometry | null {
  if (mesh.indices.length === 0) {
    return null;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(mesh.positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(mesh.normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(mesh.uvs, 2));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(mesh.colors, 3));
  geometry.setIndex(mesh.indices);
  geometry.computeBoundingSphere();
  return geometry;
}

export function buildChunkGeometry(
  chunk: Chunk,
  worldBlockAt: (worldX: number, y: number, worldZ: number) => BlockId,
  atlas: AtlasInfo,
): { solid: THREE.BufferGeometry | null; water: THREE.BufferGeometry | null } {
  const solidMesh: MeshData = { positions: [], normals: [], uvs: [], colors: [], indices: [] };
  const waterMesh: MeshData = { positions: [], normals: [], uvs: [], colors: [], indices: [] };

  for (let localX = 0; localX < CHUNK_SIZE; localX += 1) {
    for (let y = 0; y < chunk.voxels.length / (CHUNK_SIZE * CHUNK_SIZE); y += 1) {
      for (let localZ = 0; localZ < CHUNK_SIZE; localZ += 1) {
        const blockId = chunk.get(localX, y, localZ);
        if (blockId === BlockId.Air) {
          continue;
        }

        const targetMesh = blockId === BlockId.Water ? waterMesh : solidMesh;
        const worldX = chunk.chunkX * CHUNK_SIZE + localX;
        const worldZ = chunk.chunkZ * CHUNK_SIZE + localZ;
        for (const face of faces) {
          const neighbor = worldBlockAt(worldX + face.normal[0], y + face.normal[1], worldZ + face.normal[2]);
          const visible =
            blockId === BlockId.Water
              ? neighbor !== BlockId.Water
              : neighbor === BlockId.Air || (neighbor !== blockId && (neighbor === BlockId.Water || isBlockTransparent(neighbor)));
          if (!visible) {
            continue;
          }
          pushFace(targetMesh, blockId, worldX, y, worldZ, face, atlas);
        }
      }
    }
  }

  return {
    solid: toGeometry(solidMesh),
    water: toGeometry(waterMesh),
  };
}
