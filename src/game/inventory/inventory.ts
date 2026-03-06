import { BLOCK_DEFS, BlockId, HOTBAR_SIZE, INVENTORY_SIZE } from "../blocks";

export type InventorySlot = {
  itemId: BlockId | null;
  count: number;
};

export type InventoryState = {
  slots: InventorySlot[];
  selectedHotbar: number;
};

export function createEmptyInventory(): InventoryState {
  return {
    slots: Array.from({ length: INVENTORY_SIZE }, () => ({ itemId: null, count: 0 })),
    selectedHotbar: 0,
  };
}

export function createStarterInventory(): InventoryState {
  const inventory = createEmptyInventory();
  addItem(inventory, BlockId.Log, 8);
  addItem(inventory, BlockId.Planks, 16);
  addItem(inventory, BlockId.Dirt, 32);
  addItem(inventory, BlockId.Cobblestone, 24);
  addItem(inventory, BlockId.Stick, 8);
  addItem(inventory, BlockId.CraftingTable, 1);
  addItem(inventory, BlockId.Apple, 4);
  return inventory;
}

export function cloneInventory(inventory: InventoryState): InventoryState {
  return {
    selectedHotbar: inventory.selectedHotbar,
    slots: inventory.slots.map((slot) => ({ ...slot })),
  };
}

export function addItem(inventory: InventoryState, itemId: BlockId, count: number): number {
  const stackSize = BLOCK_DEFS[itemId].stackSize || 64;
  let remaining = count;

  for (const slot of inventory.slots) {
    if (slot.itemId === itemId && slot.count < stackSize) {
      const accepted = Math.min(stackSize - slot.count, remaining);
      slot.count += accepted;
      remaining -= accepted;
      if (remaining === 0) {
        return 0;
      }
    }
  }

  for (const slot of inventory.slots) {
    if (slot.itemId === null || slot.count === 0) {
      const accepted = Math.min(stackSize, remaining);
      slot.itemId = itemId;
      slot.count = accepted;
      remaining -= accepted;
      if (remaining === 0) {
        return 0;
      }
    }
  }

  return remaining;
}

export function removeItem(inventory: InventoryState, itemId: BlockId, count: number): boolean {
  if (countItem(inventory, itemId) < count) {
    return false;
  }

  let remaining = count;
  for (const slot of inventory.slots) {
    if (slot.itemId !== itemId) {
      continue;
    }
    const consumed = Math.min(slot.count, remaining);
    slot.count -= consumed;
    remaining -= consumed;
    if (slot.count === 0) {
      slot.itemId = null;
    }
    if (remaining === 0) {
      return true;
    }
  }

  return true;
}

export function countItem(inventory: InventoryState, itemId: BlockId): number {
  return inventory.slots.reduce((sum, slot) => sum + (slot.itemId === itemId ? slot.count : 0), 0);
}

export function consumeSelectedItem(inventory: InventoryState): BlockId | null {
  const slot = inventory.slots[inventory.selectedHotbar];
  if (!slot || slot.itemId === null) {
    return null;
  }
  const itemId = slot.itemId;
  slot.count -= 1;
  if (slot.count <= 0) {
    slot.itemId = null;
    slot.count = 0;
  }
  return itemId;
}

export function getSelectedSlot(inventory: InventoryState): InventorySlot {
  return inventory.slots[inventory.selectedHotbar];
}

export function moveHotbarSelection(inventory: InventoryState, delta: number): void {
  inventory.selectedHotbar = (inventory.selectedHotbar + delta + HOTBAR_SIZE) % HOTBAR_SIZE;
}

export function setHotbarSelection(inventory: InventoryState, index: number): void {
  inventory.selectedHotbar = Math.max(0, Math.min(HOTBAR_SIZE - 1, index));
}

export function swapSlots(inventory: InventoryState, from: number, to: number): void {
  const next = { ...inventory.slots[from] };
  inventory.slots[from] = { ...inventory.slots[to] };
  inventory.slots[to] = next;
}

export function splitStack(inventory: InventoryState, index: number): number | null {
  const slot = inventory.slots[index];
  if (!slot.itemId || slot.count <= 1) {
    return null;
  }
  const half = Math.floor(slot.count / 2);
  slot.count -= half;
  return half;
}

export function insertIntoSlot(inventory: InventoryState, index: number, itemId: BlockId, count: number): number {
  const slot = inventory.slots[index];
  const stackSize = BLOCK_DEFS[itemId].stackSize || 64;
  if (slot.itemId !== null && slot.itemId !== itemId) {
    return count;
  }
  const accepted = Math.min(stackSize - slot.count, count);
  slot.itemId = itemId;
  slot.count += accepted;
  if (slot.count === 0) {
    slot.itemId = null;
  }
  return count - accepted;
}

export function compactInventory(inventory: InventoryState): void {
  for (const slot of inventory.slots) {
    if (slot.count <= 0) {
      slot.itemId = null;
      slot.count = 0;
    }
  }
}
