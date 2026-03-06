import type { InventorySlot, InventoryState } from "../inventory/inventory";

export type SerializedFurnaceState = {
  input: InventorySlot;
  fuel: InventorySlot;
  output: InventorySlot;
  burnTime: number;
  burnDuration: number;
  cookTime: number;
};

export type SerializedPlayer = {
  position: [number, number, number];
  yaw: number;
  pitch: number;
  health: number;
  hunger: number;
  mode: "survival";
};

export type SerializedWorld = {
  seed: number;
  modifiedChunks: Record<string, number[]>;
  player: SerializedPlayer;
  inventory: InventoryState;
  settings: {
    renderDistance: number;
    mouseSensitivity: number;
  };
  furnaceStates: Record<string, SerializedFurnaceState>;
  bossDefeated: boolean;
  bossSpawned: boolean;
};

const DB_NAME = "voxel-sandbox-db-v3";
const STORE_NAME = "worlds";
const WORLD_KEY = "default-world-v3";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadWorld(): Promise<SerializedWorld | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(WORLD_KEY);
    request.onsuccess = () => resolve((request.result as SerializedWorld | undefined) ?? null);
    request.onerror = () => reject(request.error);
  });
}

export async function saveWorld(payload: SerializedWorld): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const request = store.put(payload, WORLD_KEY);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}
