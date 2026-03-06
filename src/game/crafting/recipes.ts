import { BlockId } from "../blocks";
import { addItem, countItem, removeItem, type InventoryState } from "../inventory/inventory";

export type Recipe = {
  id: string;
  size: 2 | 3;
  type: "shaped" | "shapeless";
  pattern?: (BlockId | null)[][];
  ingredients?: BlockId[];
  output: { itemId: BlockId; count: number };
};

export type CraftGrid = (BlockId | null)[];

function shaped(id: string, size: 2 | 3, pattern: (BlockId | null)[][], output: { itemId: BlockId; count: number }): Recipe {
  return { id, size, type: "shaped", pattern, output };
}

function shapeless(id: string, size: 2 | 3, ingredients: BlockId[], output: { itemId: BlockId; count: number }): Recipe {
  return { id, size, type: "shapeless", ingredients, output };
}

export const RECIPES: Recipe[] = [
  shapeless("planks_from_log", 2, [BlockId.Log], { itemId: BlockId.Planks, count: 4 }),
  shaped("sticks", 2, [[BlockId.Planks], [BlockId.Planks]], { itemId: BlockId.Stick, count: 4 }),
  shaped(
    "crafting_table",
    2,
    [
      [BlockId.Planks, BlockId.Planks],
      [BlockId.Planks, BlockId.Planks],
    ],
    { itemId: BlockId.CraftingTable, count: 1 },
  ),
  shaped(
    "chest",
    3,
    [
      [BlockId.Planks, BlockId.Planks, BlockId.Planks],
      [BlockId.Planks, null, BlockId.Planks],
      [BlockId.Planks, BlockId.Planks, BlockId.Planks],
    ],
    { itemId: BlockId.Chest, count: 1 },
  ),
  shaped(
    "door",
    3,
    [
      [BlockId.Planks, BlockId.Planks],
      [BlockId.Planks, BlockId.Planks],
      [BlockId.Planks, BlockId.Planks],
    ],
    { itemId: BlockId.Door, count: 3 },
  ),
  shaped(
    "furnace",
    3,
    [
      [BlockId.Cobblestone, BlockId.Cobblestone, BlockId.Cobblestone],
      [BlockId.Cobblestone, null, BlockId.Cobblestone],
      [BlockId.Cobblestone, BlockId.Cobblestone, BlockId.Cobblestone],
    ],
    { itemId: BlockId.Furnace, count: 1 },
  ),
  shaped(
    "bed",
    3,
    [
      [BlockId.Wool, BlockId.Wool, BlockId.Wool],
      [BlockId.Planks, BlockId.Planks, BlockId.Planks],
    ],
    { itemId: BlockId.Bed, count: 1 },
  ),
  shaped("torch", 2, [[BlockId.Coal], [BlockId.Stick]], { itemId: BlockId.Torch, count: 4 }),
  shaped(
    "wood_pickaxe",
    3,
    [
      [BlockId.Planks, BlockId.Planks, BlockId.Planks],
      [null, BlockId.Stick, null],
      [null, BlockId.Stick, null],
    ],
    { itemId: BlockId.WoodenPickaxe, count: 1 },
  ),
  shaped(
    "wood_axe",
    3,
    [
      [BlockId.Planks, BlockId.Planks],
      [BlockId.Planks, BlockId.Stick],
      [null, BlockId.Stick],
    ],
    { itemId: BlockId.WoodenAxe, count: 1 },
  ),
  shaped(
    "wood_shovel",
    3,
    [[BlockId.Planks], [BlockId.Stick], [BlockId.Stick]],
    { itemId: BlockId.WoodenShovel, count: 1 },
  ),
  shaped(
    "wood_sword",
    3,
    [[BlockId.Planks], [BlockId.Planks], [BlockId.Stick]],
    { itemId: BlockId.WoodenSword, count: 1 },
  ),
  shaped(
    "wood_hoe",
    3,
    [
      [BlockId.Planks, BlockId.Planks],
      [null, BlockId.Stick],
      [null, BlockId.Stick],
    ],
    { itemId: BlockId.WoodenHoe, count: 1 },
  ),
  shaped(
    "stone_pickaxe",
    3,
    [
      [BlockId.Cobblestone, BlockId.Cobblestone, BlockId.Cobblestone],
      [null, BlockId.Stick, null],
      [null, BlockId.Stick, null],
    ],
    { itemId: BlockId.StonePickaxe, count: 1 },
  ),
  shaped(
    "stone_axe",
    3,
    [
      [BlockId.Cobblestone, BlockId.Cobblestone],
      [BlockId.Cobblestone, BlockId.Stick],
      [null, BlockId.Stick],
    ],
    { itemId: BlockId.StoneAxe, count: 1 },
  ),
  shaped(
    "stone_shovel",
    3,
    [[BlockId.Cobblestone], [BlockId.Stick], [BlockId.Stick]],
    { itemId: BlockId.StoneShovel, count: 1 },
  ),
  shaped(
    "stone_sword",
    3,
    [[BlockId.Cobblestone], [BlockId.Cobblestone], [BlockId.Stick]],
    { itemId: BlockId.StoneSword, count: 1 },
  ),
  shaped(
    "stone_hoe",
    3,
    [
      [BlockId.Cobblestone, BlockId.Cobblestone],
      [null, BlockId.Stick],
      [null, BlockId.Stick],
    ],
    { itemId: BlockId.StoneHoe, count: 1 },
  ),
];

function gridToRows(grid: CraftGrid, size: 2 | 3): (BlockId | null)[][] {
  const rows: (BlockId | null)[][] = [];
  for (let y = 0; y < size; y += 1) {
    rows.push(Array.from({ length: size }, (_, x) => grid[y * size + x] ?? null));
  }
  return rows;
}

function trimRows(rows: (BlockId | null)[][]): (BlockId | null)[][] {
  let top = 0;
  let bottom = rows.length - 1;
  let left = 0;
  let right = rows[0]?.length ? rows[0].length - 1 : 0;

  while (top <= bottom && rows[top].every((item) => item === null)) {
    top += 1;
  }
  while (bottom >= top && rows[bottom].every((item) => item === null)) {
    bottom -= 1;
  }

  while (left <= right && rows.every((row, rowIndex) => rowIndex < top || rowIndex > bottom || row[left] === null)) {
    left += 1;
  }
  while (right >= left && rows.every((row, rowIndex) => rowIndex < top || rowIndex > bottom || row[right] === null)) {
    right -= 1;
  }

  if (top > bottom || left > right) {
    return [[]];
  }

  return rows.slice(top, bottom + 1).map((row) => row.slice(left, right + 1));
}

function mirrorRows(rows: (BlockId | null)[][]): (BlockId | null)[][] {
  return rows.map((row) => [...row].reverse());
}

function rowsEqual(a: (BlockId | null)[][], b: (BlockId | null)[][]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let y = 0; y < a.length; y += 1) {
    if (a[y].length !== b[y].length) {
      return false;
    }
    for (let x = 0; x < a[y].length; x += 1) {
      if ((a[y][x] ?? null) !== (b[y][x] ?? null)) {
        return false;
      }
    }
  }
  return true;
}

function ingredientCounts(items: (BlockId | null)[]): Map<BlockId, number> {
  const counts = new Map<BlockId, number>();
  items.forEach((itemId) => {
    if (itemId === null) {
      return;
    }
    counts.set(itemId, (counts.get(itemId) ?? 0) + 1);
  });
  return counts;
}

export function findMatchingRecipe(grid: CraftGrid, size: 2 | 3): Recipe | null {
  const trimmed = trimRows(gridToRows(grid, size));
  const flattened = trimmed.flat().filter((item): item is BlockId => item !== null);

  return (
    RECIPES.find((recipe) => {
      if (recipe.size > size) {
        return false;
      }

      if (recipe.type === "shapeless") {
        const recipeItems = recipe.ingredients ?? [];
        if (flattened.length !== recipeItems.length) {
          return false;
        }

        const recipeCounts = ingredientCounts(recipeItems);
        const gridCounts = ingredientCounts(flattened);
        if (recipeCounts.size !== gridCounts.size) {
          return false;
        }
        return Array.from(recipeCounts.entries()).every(([itemId, count]) => gridCounts.get(itemId) === count);
      }

      const pattern = trimRows(recipe.pattern ?? [[]]);
      return rowsEqual(trimmed, pattern) || rowsEqual(trimmed, mirrorRows(pattern));
    }) ?? null
  );
}

function requiredCounts(recipe: Recipe): Map<BlockId, number> {
  if (recipe.type === "shapeless") {
    return ingredientCounts(recipe.ingredients ?? []);
  }
  return ingredientCounts((recipe.pattern ?? [[]]).flat());
}

export function canPopulateRecipe(recipe: Recipe, inventory: InventoryState): boolean {
  const needed = requiredCounts(recipe);
  return Array.from(needed.entries()).every(([itemId, count]) => countItem(inventory, itemId) >= count);
}

export function populateRecipeGrid(recipe: Recipe, inventory: InventoryState, targetSize: 2 | 3): CraftGrid | null {
  if (!canPopulateRecipe(recipe, inventory)) {
    return null;
  }

  const grid: CraftGrid = Array.from({ length: targetSize * targetSize }, () => null);
  if (recipe.type === "shapeless") {
    (recipe.ingredients ?? []).forEach((itemId, index) => {
      removeItem(inventory, itemId, 1);
      grid[index] = itemId;
    });
    return grid;
  }

  const pattern = recipe.pattern ?? [[]];
  for (let y = 0; y < pattern.length; y += 1) {
    for (let x = 0; x < pattern[y].length; x += 1) {
      const itemId = pattern[y][x];
      if (itemId === null) {
        continue;
      }
      removeItem(inventory, itemId, 1);
      grid[y * targetSize + x] = itemId;
    }
  }
  return grid;
}

export function craftRecipe(recipe: Recipe, inventory: InventoryState): boolean {
  return addItem(inventory, recipe.output.itemId, recipe.output.count) === 0;
}
