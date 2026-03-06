import { BlockId, getFuelTime } from "../blocks";

export type SmeltRecipe = {
  input: BlockId;
  output: BlockId;
  cookTime: number;
};

const RECIPES: SmeltRecipe[] = [
  { input: BlockId.IronOre, output: BlockId.IronIngot, cookTime: 8 },
  { input: BlockId.Sand, output: BlockId.Glass, cookTime: 8 },
  { input: BlockId.Porkchop, output: BlockId.CookedPorkchop, cookTime: 8 },
  { input: BlockId.Beef, output: BlockId.CookedBeef, cookTime: 8 },
  { input: BlockId.Chicken, output: BlockId.CookedChicken, cookTime: 8 },
];

export function getSmeltRecipe(input: BlockId | null): SmeltRecipe | null {
  if (input === null) {
    return null;
  }
  return RECIPES.find((recipe) => recipe.input === input) ?? null;
}

export function canUseAsFuel(itemId: BlockId | null): boolean {
  return getFuelTime(itemId) > 0;
}
