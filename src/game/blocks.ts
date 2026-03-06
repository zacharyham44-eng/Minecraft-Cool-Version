import * as THREE from "three";

export const CHUNK_SIZE = 16;
export const WORLD_HEIGHT = 64;
export const SEA_LEVEL = 22;
export const PLAYER_REACH = 6;
export const INVENTORY_SIZE = 36;
export const HOTBAR_SIZE = 9;
export const DEFAULT_RENDER_DISTANCE = 4;

export const enum BlockId {
  Air = 0,
  Grass = 1,
  Dirt = 2,
  Stone = 3,
  Cobblestone = 4,
  Sand = 5,
  Water = 6,
  Log = 7,
  Leaves = 8,
  Planks = 9,
  CraftingTable = 10,
  Apple = 11,
  CoalOre = 12,
  IronOre = 13,
  Coal = 14,
  Stick = 15,
  Furnace = 16,
  Chest = 17,
  Torch = 18,
  WoodenPickaxe = 19,
  WoodenAxe = 20,
  WoodenShovel = 21,
  WoodenSword = 22,
  WoodenHoe = 23,
  StonePickaxe = 24,
  StoneAxe = 25,
  StoneShovel = 26,
  StoneSword = 27,
  StoneHoe = 28,
  Porkchop = 29,
  Beef = 30,
  Feather = 31,
  Chicken = 32,
  Lava = 33,
  Snow = 34,
  IronIngot = 35,
  Glass = 36,
  CookedPorkchop = 37,
  CookedBeef = 38,
  CookedChicken = 39,
  BossTrophy = 40,
  Door = 41,
  Wool = 42,
  Bed = 43,
}

export type FaceKey = "top" | "bottom" | "side";

export type BlockDefinition = {
  id: BlockId;
  name: string;
  solid: boolean;
  transparent: boolean;
  placeable: boolean;
  stackSize: number;
  drops: BlockId;
  color: string;
  textures: Record<FaceKey, string>;
  icon?: string;
  attackDamage?: number;
  hardness?: number;
  preferredTool?: "pickaxe" | "axe" | "shovel" | "sword" | "hoe" | "none";
  toolType?: "pickaxe" | "axe" | "shovel" | "sword" | "hoe";
  toolMultiplier?: number;
  fuelTime?: number;
  foodValue?: number;
};

function def(entry: Omit<BlockDefinition, "icon"> & { icon?: string }): BlockDefinition {
  return entry;
}

const defs: Record<BlockId, BlockDefinition> = {
  [BlockId.Air]: def({
    id: BlockId.Air,
    name: "Air",
    solid: false,
    transparent: true,
    placeable: false,
    stackSize: 0,
    drops: BlockId.Air,
    color: "#000000",
    textures: { top: "air", bottom: "air", side: "air" },
  }),
  [BlockId.Grass]: def({
    id: BlockId.Grass,
    name: "Grass Block",
    solid: true,
    transparent: false,
    placeable: true,
    stackSize: 64,
    drops: BlockId.Dirt,
    color: "#77bb55",
    textures: { top: "grass_top", bottom: "dirt", side: "grass_side" },
    icon: "grass_side",
    hardness: 0.6,
    preferredTool: "shovel",
  }),
  [BlockId.Dirt]: def({
    id: BlockId.Dirt,
    name: "Dirt",
    solid: true,
    transparent: false,
    placeable: true,
    stackSize: 64,
    drops: BlockId.Dirt,
    color: "#7d5431",
    textures: { top: "dirt", bottom: "dirt", side: "dirt" },
    hardness: 0.5,
    preferredTool: "shovel",
  }),
  [BlockId.Stone]: def({
    id: BlockId.Stone,
    name: "Stone",
    solid: true,
    transparent: false,
    placeable: true,
    stackSize: 64,
    drops: BlockId.Cobblestone,
    color: "#8d8d8d",
    textures: { top: "stone", bottom: "stone", side: "stone" },
    hardness: 1.5,
    preferredTool: "pickaxe",
  }),
  [BlockId.Cobblestone]: def({
    id: BlockId.Cobblestone,
    name: "Cobblestone",
    solid: true,
    transparent: false,
    placeable: true,
    stackSize: 64,
    drops: BlockId.Cobblestone,
    color: "#7d7d7d",
    textures: { top: "cobblestone", bottom: "cobblestone", side: "cobblestone" },
    hardness: 2,
    preferredTool: "pickaxe",
  }),
  [BlockId.Sand]: def({
    id: BlockId.Sand,
    name: "Sand",
    solid: true,
    transparent: false,
    placeable: true,
    stackSize: 64,
    drops: BlockId.Sand,
    color: "#d5c67a",
    textures: { top: "sand", bottom: "sand", side: "sand" },
    hardness: 0.5,
    preferredTool: "shovel",
  }),
  [BlockId.Water]: def({
    id: BlockId.Water,
    name: "Water",
    solid: false,
    transparent: true,
    placeable: true,
    stackSize: 64,
    drops: BlockId.Water,
    color: "#4d8fd7",
    textures: { top: "water", bottom: "water", side: "water" },
  }),
  [BlockId.Log]: def({
    id: BlockId.Log,
    name: "Oak Log",
    solid: true,
    transparent: false,
    placeable: true,
    stackSize: 64,
    drops: BlockId.Log,
    color: "#7b542d",
    textures: { top: "log_top", bottom: "log_top", side: "log_side" },
    icon: "log_side",
    hardness: 2,
    preferredTool: "axe",
  }),
  [BlockId.Leaves]: def({
    id: BlockId.Leaves,
    name: "Oak Leaves",
    solid: true,
    transparent: false,
    placeable: true,
    stackSize: 64,
    drops: BlockId.Apple,
    color: "#4f8d41",
    textures: { top: "leaves", bottom: "leaves", side: "leaves" },
    hardness: 0.2,
    preferredTool: "hoe",
  }),
  [BlockId.Planks]: def({
    id: BlockId.Planks,
    name: "Oak Planks",
    solid: true,
    transparent: false,
    placeable: true,
    stackSize: 64,
    drops: BlockId.Planks,
    color: "#b7854c",
    textures: { top: "planks", bottom: "planks", side: "planks" },
    hardness: 2,
    preferredTool: "axe",
  }),
  [BlockId.CraftingTable]: def({
    id: BlockId.CraftingTable,
    name: "Crafting Table",
    solid: true,
    transparent: false,
    placeable: true,
    stackSize: 64,
    drops: BlockId.CraftingTable,
    color: "#9d6b33",
    textures: { top: "craft_top", bottom: "planks", side: "craft_side" },
    icon: "craft_side",
    hardness: 2.5,
    preferredTool: "axe",
  }),
  [BlockId.Apple]: def({
    id: BlockId.Apple,
    name: "Apple",
    solid: false,
    transparent: true,
    placeable: false,
    stackSize: 16,
    drops: BlockId.Apple,
    color: "#d53b3b",
    textures: { top: "apple", bottom: "apple", side: "apple" },
    foodValue: 5,
  }),
  [BlockId.CoalOre]: def({
    id: BlockId.CoalOre,
    name: "Coal Ore",
    solid: true,
    transparent: false,
    placeable: true,
    stackSize: 64,
    drops: BlockId.Coal,
    color: "#6b6b6b",
    textures: { top: "coal_ore", bottom: "coal_ore", side: "coal_ore" },
    hardness: 3,
    preferredTool: "pickaxe",
  }),
  [BlockId.IronOre]: def({
    id: BlockId.IronOre,
    name: "Iron Ore",
    solid: true,
    transparent: false,
    placeable: true,
    stackSize: 64,
    drops: BlockId.IronOre,
    color: "#b6927a",
    textures: { top: "iron_ore", bottom: "iron_ore", side: "iron_ore" },
    hardness: 3,
    preferredTool: "pickaxe",
  }),
  [BlockId.Coal]: def({
    id: BlockId.Coal,
    name: "Coal",
    solid: false,
    transparent: true,
    placeable: false,
    stackSize: 64,
    drops: BlockId.Coal,
    color: "#2e3135",
    textures: { top: "coal", bottom: "coal", side: "coal" },
    fuelTime: 8,
  }),
  [BlockId.Stick]: def({
    id: BlockId.Stick,
    name: "Stick",
    solid: false,
    transparent: true,
    placeable: false,
    stackSize: 64,
    drops: BlockId.Stick,
    color: "#8f6336",
    textures: { top: "stick", bottom: "stick", side: "stick" },
    fuelTime: 1.5,
  }),
  [BlockId.Furnace]: def({
    id: BlockId.Furnace,
    name: "Furnace",
    solid: true,
    transparent: false,
    placeable: true,
    stackSize: 64,
    drops: BlockId.Furnace,
    color: "#747474",
    textures: { top: "furnace_top", bottom: "furnace_top", side: "furnace_front" },
    icon: "furnace_front",
    hardness: 3.5,
    preferredTool: "pickaxe",
  }),
  [BlockId.Chest]: def({
    id: BlockId.Chest,
    name: "Chest",
    solid: true,
    transparent: false,
    placeable: true,
    stackSize: 64,
    drops: BlockId.Chest,
    color: "#b27634",
    textures: { top: "chest_top", bottom: "chest_top", side: "chest_front" },
    icon: "chest_front",
    hardness: 2.5,
    preferredTool: "axe",
  }),
  [BlockId.Torch]: def({
    id: BlockId.Torch,
    name: "Torch",
    solid: false,
    transparent: true,
    placeable: false,
    stackSize: 64,
    drops: BlockId.Torch,
    color: "#f5d77b",
    textures: { top: "torch", bottom: "torch", side: "torch" },
  }),
  [BlockId.WoodenPickaxe]: def({
    id: BlockId.WoodenPickaxe,
    name: "Wooden Pickaxe",
    solid: false,
    transparent: true,
    placeable: false,
    stackSize: 1,
    drops: BlockId.WoodenPickaxe,
    color: "#b7854c",
    textures: { top: "wood_pickaxe", bottom: "wood_pickaxe", side: "wood_pickaxe" },
    attackDamage: 2,
    toolType: "pickaxe",
    toolMultiplier: 2,
  }),
  [BlockId.WoodenAxe]: def({
    id: BlockId.WoodenAxe,
    name: "Wooden Axe",
    solid: false,
    transparent: true,
    placeable: false,
    stackSize: 1,
    drops: BlockId.WoodenAxe,
    color: "#b7854c",
    textures: { top: "wood_axe", bottom: "wood_axe", side: "wood_axe" },
    attackDamage: 4,
    toolType: "axe",
    toolMultiplier: 2,
  }),
  [BlockId.WoodenShovel]: def({
    id: BlockId.WoodenShovel,
    name: "Wooden Shovel",
    solid: false,
    transparent: true,
    placeable: false,
    stackSize: 1,
    drops: BlockId.WoodenShovel,
    color: "#b7854c",
    textures: { top: "wood_shovel", bottom: "wood_shovel", side: "wood_shovel" },
    attackDamage: 1,
    toolType: "shovel",
    toolMultiplier: 2,
  }),
  [BlockId.WoodenSword]: def({
    id: BlockId.WoodenSword,
    name: "Wooden Sword",
    solid: false,
    transparent: true,
    placeable: false,
    stackSize: 1,
    drops: BlockId.WoodenSword,
    color: "#b7854c",
    textures: { top: "wood_sword", bottom: "wood_sword", side: "wood_sword" },
    attackDamage: 5,
    toolType: "sword",
    toolMultiplier: 1.5,
  }),
  [BlockId.WoodenHoe]: def({
    id: BlockId.WoodenHoe,
    name: "Wooden Hoe",
    solid: false,
    transparent: true,
    placeable: false,
    stackSize: 1,
    drops: BlockId.WoodenHoe,
    color: "#b7854c",
    textures: { top: "wood_hoe", bottom: "wood_hoe", side: "wood_hoe" },
    attackDamage: 1,
    toolType: "hoe",
    toolMultiplier: 2,
  }),
  [BlockId.StonePickaxe]: def({
    id: BlockId.StonePickaxe,
    name: "Stone Pickaxe",
    solid: false,
    transparent: true,
    placeable: false,
    stackSize: 1,
    drops: BlockId.StonePickaxe,
    color: "#7d7d7d",
    textures: { top: "stone_pickaxe", bottom: "stone_pickaxe", side: "stone_pickaxe" },
    attackDamage: 3,
    toolType: "pickaxe",
    toolMultiplier: 4,
  }),
  [BlockId.StoneAxe]: def({
    id: BlockId.StoneAxe,
    name: "Stone Axe",
    solid: false,
    transparent: true,
    placeable: false,
    stackSize: 1,
    drops: BlockId.StoneAxe,
    color: "#7d7d7d",
    textures: { top: "stone_axe", bottom: "stone_axe", side: "stone_axe" },
    attackDamage: 6,
    toolType: "axe",
    toolMultiplier: 4,
  }),
  [BlockId.StoneShovel]: def({
    id: BlockId.StoneShovel,
    name: "Stone Shovel",
    solid: false,
    transparent: true,
    placeable: false,
    stackSize: 1,
    drops: BlockId.StoneShovel,
    color: "#7d7d7d",
    textures: { top: "stone_shovel", bottom: "stone_shovel", side: "stone_shovel" },
    attackDamage: 2,
    toolType: "shovel",
    toolMultiplier: 4,
  }),
  [BlockId.StoneSword]: def({
    id: BlockId.StoneSword,
    name: "Stone Sword",
    solid: false,
    transparent: true,
    placeable: false,
    stackSize: 1,
    drops: BlockId.StoneSword,
    color: "#7d7d7d",
    textures: { top: "stone_sword", bottom: "stone_sword", side: "stone_sword" },
    attackDamage: 7,
    toolType: "sword",
    toolMultiplier: 1.5,
  }),
  [BlockId.StoneHoe]: def({
    id: BlockId.StoneHoe,
    name: "Stone Hoe",
    solid: false,
    transparent: true,
    placeable: false,
    stackSize: 1,
    drops: BlockId.StoneHoe,
    color: "#7d7d7d",
    textures: { top: "stone_hoe", bottom: "stone_hoe", side: "stone_hoe" },
    attackDamage: 1,
    toolType: "hoe",
    toolMultiplier: 4,
  }),
  [BlockId.Porkchop]: def({
    id: BlockId.Porkchop,
    name: "Porkchop",
    solid: false,
    transparent: true,
    placeable: false,
    stackSize: 64,
    drops: BlockId.Porkchop,
    color: "#e19184",
    textures: { top: "porkchop", bottom: "porkchop", side: "porkchop" },
    foodValue: 3,
  }),
  [BlockId.Beef]: def({
    id: BlockId.Beef,
    name: "Beef",
    solid: false,
    transparent: true,
    placeable: false,
    stackSize: 64,
    drops: BlockId.Beef,
    color: "#985144",
    textures: { top: "beef", bottom: "beef", side: "beef" },
    foodValue: 3,
  }),
  [BlockId.Feather]: def({
    id: BlockId.Feather,
    name: "Feather",
    solid: false,
    transparent: true,
    placeable: false,
    stackSize: 64,
    drops: BlockId.Feather,
    color: "#f4f4f4",
    textures: { top: "feather", bottom: "feather", side: "feather" },
  }),
  [BlockId.Chicken]: def({
    id: BlockId.Chicken,
    name: "Chicken",
    solid: false,
    transparent: true,
    placeable: false,
    stackSize: 64,
    drops: BlockId.Chicken,
    color: "#d8bca8",
    textures: { top: "chicken", bottom: "chicken", side: "chicken" },
    foodValue: 2,
  }),
  [BlockId.Lava]: def({
    id: BlockId.Lava,
    name: "Lava",
    solid: false,
    transparent: true,
    placeable: true,
    stackSize: 64,
    drops: BlockId.Lava,
    color: "#ff7a1f",
    textures: { top: "lava", bottom: "lava", side: "lava" },
  }),
  [BlockId.Snow]: def({
    id: BlockId.Snow,
    name: "Snow",
    solid: true,
    transparent: false,
    placeable: true,
    stackSize: 64,
    drops: BlockId.Snow,
    color: "#ffffff",
    textures: { top: "snow", bottom: "snow", side: "snow" },
    hardness: 0.2,
    preferredTool: "shovel",
  }),
  [BlockId.IronIngot]: def({
    id: BlockId.IronIngot,
    name: "Iron Ingot",
    solid: false,
    transparent: true,
    placeable: false,
    stackSize: 64,
    drops: BlockId.IronIngot,
    color: "#d8cec0",
    textures: { top: "iron_ingot", bottom: "iron_ingot", side: "iron_ingot" },
  }),
  [BlockId.Glass]: def({
    id: BlockId.Glass,
    name: "Glass",
    solid: true,
    transparent: true,
    placeable: true,
    stackSize: 64,
    drops: BlockId.Glass,
    color: "#d8eef5",
    textures: { top: "glass", bottom: "glass", side: "glass" },
    hardness: 0.3,
    preferredTool: "none",
  }),
  [BlockId.CookedPorkchop]: def({
    id: BlockId.CookedPorkchop,
    name: "Cooked Porkchop",
    solid: false,
    transparent: true,
    placeable: false,
    stackSize: 64,
    drops: BlockId.CookedPorkchop,
    color: "#b35c42",
    textures: { top: "cooked_porkchop", bottom: "cooked_porkchop", side: "cooked_porkchop" },
    foodValue: 8,
  }),
  [BlockId.CookedBeef]: def({
    id: BlockId.CookedBeef,
    name: "Steak",
    solid: false,
    transparent: true,
    placeable: false,
    stackSize: 64,
    drops: BlockId.CookedBeef,
    color: "#7d3c28",
    textures: { top: "cooked_beef", bottom: "cooked_beef", side: "cooked_beef" },
    foodValue: 8,
  }),
  [BlockId.CookedChicken]: def({
    id: BlockId.CookedChicken,
    name: "Cooked Chicken",
    solid: false,
    transparent: true,
    placeable: false,
    stackSize: 64,
    drops: BlockId.CookedChicken,
    color: "#bb8b55",
    textures: { top: "cooked_chicken", bottom: "cooked_chicken", side: "cooked_chicken" },
    foodValue: 6,
  }),
  [BlockId.BossTrophy]: def({
    id: BlockId.BossTrophy,
    name: "Nether Crown",
    solid: false,
    transparent: true,
    placeable: false,
    stackSize: 1,
    drops: BlockId.BossTrophy,
    color: "#f7b63d",
    textures: { top: "boss_trophy", bottom: "boss_trophy", side: "boss_trophy" },
  }),
  [BlockId.Door]: def({
    id: BlockId.Door,
    name: "Oak Door",
    solid: true,
    transparent: false,
    placeable: true,
    stackSize: 64,
    drops: BlockId.Door,
    color: "#9e6a35",
    textures: { top: "door", bottom: "door", side: "door" },
    hardness: 1.5,
    preferredTool: "axe",
  }),
  [BlockId.Wool]: def({
    id: BlockId.Wool,
    name: "White Wool",
    solid: true,
    transparent: false,
    placeable: true,
    stackSize: 64,
    drops: BlockId.Wool,
    color: "#f4f4f0",
    textures: { top: "wool", bottom: "wool", side: "wool" },
    hardness: 0.8,
    preferredTool: "none",
  }),
  [BlockId.Bed]: def({
    id: BlockId.Bed,
    name: "Red Bed",
    solid: true,
    transparent: false,
    placeable: true,
    stackSize: 1,
    drops: BlockId.Bed,
    color: "#b94840",
    textures: { top: "bed", bottom: "bed", side: "bed" },
    hardness: 0.8,
    preferredTool: "axe",
  }),
};

export const BLOCK_DEFS = defs;

export function getBlockDef(blockId: BlockId): BlockDefinition {
  return defs[blockId] ?? defs[BlockId.Air];
}

const tileNames = [
  "air",
  "grass_top",
  "grass_side",
  "dirt",
  "stone",
  "cobblestone",
  "sand",
  "water",
  "log_top",
  "log_side",
  "leaves",
  "planks",
  "craft_top",
  "craft_side",
  "apple",
  "coal_ore",
  "iron_ore",
  "coal",
  "stick",
  "furnace_top",
  "furnace_front",
  "chest_top",
  "chest_front",
  "torch",
  "wood_pickaxe",
  "wood_axe",
  "wood_shovel",
  "wood_sword",
  "wood_hoe",
  "stone_pickaxe",
  "stone_axe",
  "stone_shovel",
  "stone_sword",
  "stone_hoe",
  "porkchop",
  "beef",
  "feather",
  "chicken",
  "lava",
  "snow",
  "iron_ingot",
  "glass",
  "cooked_porkchop",
  "cooked_beef",
  "cooked_chicken",
  "boss_trophy",
  "door",
  "wool",
  "bed",
] as const;

type TileName = (typeof tileNames)[number];

const tileIndex = new Map<TileName, number>(tileNames.map((name, index) => [name, index]));
const TILE_SIZE = 16;
const TILES_PER_ROW = 6;
let atlasDataUrl: string | null = null;

function fillNoiseRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  base: string,
  accent: string,
  alpha = 0.2,
): void {
  ctx.fillStyle = base;
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = accent;
  for (let i = 0; i < size * 4; i += 1) {
    const px = x + Math.floor(Math.random() * size);
    const py = y + Math.floor(Math.random() * size);
    ctx.globalAlpha = alpha + Math.random() * alpha;
    ctx.fillRect(px, py, 1, 1);
  }
  ctx.globalAlpha = 1;
}

function drawStick(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(x + 7, y + 2, 2, 12);
  ctx.fillRect(x + 6, y + 4, 4, 2);
}

function drawCoal(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.fillStyle = "#232629";
  ctx.beginPath();
  ctx.arc(x + 8, y + 8, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#444a50";
  ctx.fillRect(x + 6, y + 5, 3, 2);
}

function drawTool(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  headColor: string,
  handleColor: string,
  shape: "pickaxe" | "axe" | "shovel" | "sword" | "hoe",
): void {
  ctx.fillStyle = handleColor;
  ctx.fillRect(x + 7, y + 5, 2, 9);
  switch (shape) {
    case "pickaxe":
      ctx.fillStyle = headColor;
      ctx.fillRect(x + 3, y + 2, 10, 2);
      ctx.fillRect(x + 4, y + 3, 2, 2);
      ctx.fillRect(x + 10, y + 3, 2, 2);
      break;
    case "axe":
      ctx.fillStyle = headColor;
      ctx.fillRect(x + 4, y + 2, 5, 5);
      ctx.fillRect(x + 3, y + 4, 2, 2);
      break;
    case "shovel":
      ctx.fillStyle = headColor;
      ctx.fillRect(x + 6, y + 1, 4, 4);
      break;
    case "sword":
      ctx.fillStyle = headColor;
      ctx.fillRect(x + 6, y + 1, 4, 8);
      ctx.fillRect(x + 4, y + 8, 8, 2);
      break;
    case "hoe":
      ctx.fillStyle = headColor;
      ctx.fillRect(x + 4, y + 2, 5, 2);
      ctx.fillRect(x + 4, y + 4, 2, 2);
      break;
  }
}

function buildAtlasCanvas(): HTMLCanvasElement {
  if (typeof document === "undefined") {
    throw new Error("Texture atlas requires a browser document.");
  }

  const canvas = document.createElement("canvas");
  canvas.width = TILE_SIZE * TILES_PER_ROW;
  canvas.height = TILE_SIZE * Math.ceil(tileNames.length / TILES_PER_ROW);
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Unable to create texture atlas.");
  }

  tileNames.forEach((name, index) => {
    const x = (index % TILES_PER_ROW) * TILE_SIZE;
    const y = Math.floor(index / TILES_PER_ROW) * TILE_SIZE;
    switch (name) {
      case "air":
        ctx.clearRect(x, y, TILE_SIZE, TILE_SIZE);
        break;
      case "grass_top":
        fillNoiseRect(ctx, x, y, TILE_SIZE, "#73c053", "#4d8f36", 0.25);
        break;
      case "grass_side":
        fillNoiseRect(ctx, x, y, TILE_SIZE, "#7a512d", "#6a4524", 0.18);
        ctx.fillStyle = "#73c053";
        ctx.fillRect(x, y, TILE_SIZE, 5);
        ctx.fillStyle = "#5ea945";
        for (let i = 0; i < TILE_SIZE; i += 2) {
          ctx.fillRect(x + i, y + 4, 1, 2);
        }
        break;
      case "dirt":
        fillNoiseRect(ctx, x, y, TILE_SIZE, "#7a512d", "#5f371f", 0.28);
        break;
      case "stone":
        fillNoiseRect(ctx, x, y, TILE_SIZE, "#8f9498", "#6d7073", 0.25);
        break;
      case "cobblestone":
        ctx.fillStyle = "#7a7a7a";
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = "#8d8d8d";
        ctx.fillRect(x + 1, y + 1, 5, 4);
        ctx.fillRect(x + 8, y + 1, 5, 4);
        ctx.fillRect(x + 3, y + 6, 4, 4);
        ctx.fillRect(x + 9, y + 6, 4, 4);
        ctx.fillRect(x + 1, y + 11, 6, 4);
        ctx.fillRect(x + 9, y + 11, 5, 4);
        ctx.fillStyle = "#5f5f5f";
        ctx.fillRect(x + 6, y + 1, 1, 4);
        ctx.fillRect(x + 13, y + 1, 1, 4);
        ctx.fillRect(x + 7, y + 6, 1, 4);
        ctx.fillRect(x + 13, y + 6, 1, 4);
        ctx.fillRect(x + 7, y + 11, 1, 4);
        ctx.fillRect(x, y + 5, TILE_SIZE, 1);
        ctx.fillRect(x, y + 10, TILE_SIZE, 1);
        break;
      case "sand":
        ctx.fillStyle = "#dfd188";
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = "#e9dd9d";
        for (let i = 0; i < 18; i += 1) {
          ctx.fillRect(x + Math.floor(Math.random() * TILE_SIZE), y + Math.floor(Math.random() * TILE_SIZE), 1, 1);
        }
        ctx.fillStyle = "#cdbd70";
        for (let i = 0; i < 14; i += 1) {
          ctx.fillRect(x + Math.floor(Math.random() * TILE_SIZE), y + Math.floor(Math.random() * TILE_SIZE), 1, 1);
        }
        break;
      case "water":
        fillNoiseRect(ctx, x, y, TILE_SIZE, "#4d8fd7", "#7eb5ef", 0.22);
        ctx.strokeStyle = "#2d6cb3";
        ctx.beginPath();
        ctx.moveTo(x, y + 10);
        ctx.lineTo(x + TILE_SIZE, y + 8);
        ctx.stroke();
        break;
      case "log_top":
        ctx.fillStyle = "#7b542d";
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.strokeStyle = "#4f3315";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x + 8, y + 8, 5, 0, Math.PI * 2);
        ctx.stroke();
        break;
      case "log_side":
        fillNoiseRect(ctx, x, y, TILE_SIZE, "#7b542d", "#5f3d1e", 0.15);
        ctx.strokeStyle = "#4f3315";
        ctx.beginPath();
        ctx.moveTo(x + 4, y);
        ctx.lineTo(x + 4, y + TILE_SIZE);
        ctx.moveTo(x + 11, y);
        ctx.lineTo(x + 11, y + TILE_SIZE);
        ctx.stroke();
        break;
      case "leaves":
        fillNoiseRect(ctx, x, y, TILE_SIZE, "#4f8d41", "#72b85c", 0.3);
        break;
      case "planks":
        fillNoiseRect(ctx, x, y, TILE_SIZE, "#b7854c", "#8f6336", 0.16);
        ctx.strokeStyle = "#8f6336";
        for (let row = 0; row < TILE_SIZE; row += 4) {
          ctx.beginPath();
          ctx.moveTo(x, y + row);
          ctx.lineTo(x + TILE_SIZE, y + row);
          ctx.stroke();
        }
        break;
      case "craft_top":
        fillNoiseRect(ctx, x, y, TILE_SIZE, "#b7854c", "#8f6336", 0.16);
        ctx.strokeStyle = "#4f3315";
        ctx.strokeRect(x + 3, y + 3, 10, 10);
        break;
      case "craft_side":
        fillNoiseRect(ctx, x, y, TILE_SIZE, "#9d6b33", "#70491f", 0.18);
        ctx.strokeStyle = "#3f2812";
        ctx.strokeRect(x + 2, y + 2, 12, 12);
        break;
      case "apple":
        ctx.clearRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = "#d53b3b";
        ctx.beginPath();
        ctx.arc(x + 8, y + 9, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#5a8c31";
        ctx.fillRect(x + 8, y + 1, 1, 4);
        ctx.fillRect(x + 9, y + 2, 3, 1);
        break;
      case "coal_ore":
        fillNoiseRect(ctx, x, y, TILE_SIZE, "#8f9498", "#6d7073", 0.18);
        ctx.fillStyle = "#2c2f33";
        for (let i = 0; i < 10; i += 1) {
          ctx.fillRect(x + 2 + Math.floor(Math.random() * 11), y + 2 + Math.floor(Math.random() * 11), 2, 2);
        }
        break;
      case "iron_ore":
        fillNoiseRect(ctx, x, y, TILE_SIZE, "#8f9498", "#6d7073", 0.18);
        ctx.fillStyle = "#c2946d";
        for (let i = 0; i < 10; i += 1) {
          ctx.fillRect(x + 2 + Math.floor(Math.random() * 11), y + 2 + Math.floor(Math.random() * 11), 2, 2);
        }
        break;
      case "coal":
        ctx.clearRect(x, y, TILE_SIZE, TILE_SIZE);
        drawCoal(ctx, x, y);
        break;
      case "stick":
        ctx.clearRect(x, y, TILE_SIZE, TILE_SIZE);
        drawStick(ctx, x, y, "#8f6336");
        break;
      case "furnace_top":
        fillNoiseRect(ctx, x, y, TILE_SIZE, "#7d7d7d", "#636363", 0.18);
        ctx.strokeStyle = "#3f3f3f";
        ctx.strokeRect(x + 2, y + 2, 12, 12);
        break;
      case "furnace_front":
        fillNoiseRect(ctx, x, y, TILE_SIZE, "#7d7d7d", "#636363", 0.18);
        ctx.fillStyle = "#292929";
        ctx.fillRect(x + 4, y + 8, 8, 5);
        ctx.fillStyle = "#505050";
        ctx.fillRect(x + 4, y + 3, 8, 3);
        break;
      case "chest_top":
        fillNoiseRect(ctx, x, y, TILE_SIZE, "#b7854c", "#8f6336", 0.16);
        ctx.strokeStyle = "#6e4720";
        ctx.strokeRect(x + 2, y + 2, 12, 12);
        break;
      case "chest_front":
        fillNoiseRect(ctx, x, y, TILE_SIZE, "#b7854c", "#8f6336", 0.16);
        ctx.fillStyle = "#5a3a1b";
        ctx.fillRect(x + 2, y + 7, 12, 2);
        ctx.fillStyle = "#f1d779";
        ctx.fillRect(x + 7, y + 6, 2, 4);
        break;
      case "torch":
        ctx.clearRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = "#6e4720";
        ctx.fillRect(x + 7, y + 5, 2, 8);
        ctx.fillStyle = "#f7cf56";
        ctx.fillRect(x + 5, y + 1, 6, 5);
        ctx.fillStyle = "#fff2a8";
        ctx.fillRect(x + 6, y + 2, 4, 2);
        break;
      case "wood_pickaxe":
        ctx.clearRect(x, y, TILE_SIZE, TILE_SIZE);
        drawTool(ctx, x, y, "#b7854c", "#7b542d", "pickaxe");
        break;
      case "wood_axe":
        ctx.clearRect(x, y, TILE_SIZE, TILE_SIZE);
        drawTool(ctx, x, y, "#b7854c", "#7b542d", "axe");
        break;
      case "wood_shovel":
        ctx.clearRect(x, y, TILE_SIZE, TILE_SIZE);
        drawTool(ctx, x, y, "#b7854c", "#7b542d", "shovel");
        break;
      case "wood_sword":
        ctx.clearRect(x, y, TILE_SIZE, TILE_SIZE);
        drawTool(ctx, x, y, "#b7854c", "#7b542d", "sword");
        break;
      case "wood_hoe":
        ctx.clearRect(x, y, TILE_SIZE, TILE_SIZE);
        drawTool(ctx, x, y, "#b7854c", "#7b542d", "hoe");
        break;
      case "stone_pickaxe":
        ctx.clearRect(x, y, TILE_SIZE, TILE_SIZE);
        drawTool(ctx, x, y, "#8f9498", "#7b542d", "pickaxe");
        break;
      case "stone_axe":
        ctx.clearRect(x, y, TILE_SIZE, TILE_SIZE);
        drawTool(ctx, x, y, "#8f9498", "#7b542d", "axe");
        break;
      case "stone_shovel":
        ctx.clearRect(x, y, TILE_SIZE, TILE_SIZE);
        drawTool(ctx, x, y, "#8f9498", "#7b542d", "shovel");
        break;
      case "stone_sword":
        ctx.clearRect(x, y, TILE_SIZE, TILE_SIZE);
        drawTool(ctx, x, y, "#8f9498", "#7b542d", "sword");
        break;
      case "stone_hoe":
        ctx.clearRect(x, y, TILE_SIZE, TILE_SIZE);
        drawTool(ctx, x, y, "#8f9498", "#7b542d", "hoe");
        break;
      case "porkchop":
        ctx.clearRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = "#d68478";
        ctx.beginPath();
        ctx.ellipse(x + 8, y + 8, 5, 6, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f7c0b4";
        ctx.beginPath();
        ctx.ellipse(x + 9, y + 8, 3, 4, 0.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      case "beef":
        ctx.clearRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = "#985144";
        ctx.beginPath();
        ctx.ellipse(x + 8, y + 8, 6, 5, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#c98678";
        ctx.beginPath();
        ctx.ellipse(x + 9, y + 8, 3, 2.5, -0.4, 0, Math.PI * 2);
        ctx.fill();
        break;
      case "feather":
        ctx.clearRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = "#f4f4f4";
        ctx.beginPath();
        ctx.ellipse(x + 8, y + 8, 3, 7, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#d7d7d7";
        ctx.fillRect(x + 7, y + 2, 1, 12);
        break;
      case "chicken":
        ctx.clearRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = "#d8bca8";
        ctx.beginPath();
        ctx.ellipse(x + 8, y + 8, 5, 6, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f4e2d4";
        ctx.beginPath();
        ctx.ellipse(x + 9, y + 8, 2.5, 3.2, 0.2, 0, Math.PI * 2);
        ctx.fill();
        break;
      case "lava":
        fillNoiseRect(ctx, x, y, TILE_SIZE, "#ff7a1f", "#ffd34e", 0.22);
        ctx.fillStyle = "#b63111";
        ctx.fillRect(x + 2, y + 4, 11, 2);
        ctx.fillRect(x + 4, y + 10, 8, 2);
        break;
      case "snow":
        fillNoiseRect(ctx, x, y, TILE_SIZE, "#ffffff", "#e6e6e6", 0.08);
        break;
      case "iron_ingot":
        ctx.clearRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = "#c8c1b8";
        ctx.fillRect(x + 3, y + 5, 10, 6);
        ctx.fillStyle = "#ece7df";
        ctx.fillRect(x + 4, y + 5, 8, 2);
        ctx.fillStyle = "#9a938b";
        ctx.fillRect(x + 4, y + 10, 8, 1);
        break;
      case "glass":
        ctx.fillStyle = "#bfe7f0";
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.strokeStyle = "#f1fcff";
        ctx.strokeRect(x + 1.5, y + 1.5, 13, 13);
        ctx.beginPath();
        ctx.moveTo(x + 3, y + 3);
        ctx.lineTo(x + 13, y + 13);
        ctx.moveTo(x + 13, y + 3);
        ctx.lineTo(x + 3, y + 13);
        ctx.stroke();
        break;
      case "cooked_porkchop":
        ctx.clearRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = "#aa5a41";
        ctx.beginPath();
        ctx.ellipse(x + 8, y + 8, 5, 6, 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#d2a07d";
        ctx.beginPath();
        ctx.ellipse(x + 9, y + 8, 3, 4, 0.45, 0, Math.PI * 2);
        ctx.fill();
        break;
      case "cooked_beef":
        ctx.clearRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = "#774028";
        ctx.beginPath();
        ctx.ellipse(x + 8, y + 8, 6, 5, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#d7a072";
        ctx.beginPath();
        ctx.ellipse(x + 9, y + 8, 3, 2.5, -0.4, 0, Math.PI * 2);
        ctx.fill();
        break;
      case "cooked_chicken":
        ctx.clearRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = "#b98545";
        ctx.beginPath();
        ctx.ellipse(x + 8, y + 8, 5, 6, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ebc77f";
        ctx.beginPath();
        ctx.ellipse(x + 9, y + 8, 2.6, 3.3, 0.15, 0, Math.PI * 2);
        ctx.fill();
        break;
      case "boss_trophy":
        ctx.clearRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = "#e4a42d";
        ctx.fillRect(x + 4, y + 3, 8, 3);
        ctx.fillRect(x + 3, y + 6, 10, 2);
        ctx.fillRect(x + 5, y + 8, 6, 3);
        ctx.fillStyle = "#8a5514";
        ctx.fillRect(x + 7, y + 11, 2, 3);
        break;
      case "door":
        fillNoiseRect(ctx, x, y, TILE_SIZE, "#9c6a36", "#7c5125", 0.12);
        ctx.strokeStyle = "#5a3614";
        ctx.strokeRect(x + 2, y + 1, 12, 14);
        ctx.fillStyle = "#c99858";
        ctx.fillRect(x + 4, y + 3, 8, 3);
        ctx.fillRect(x + 4, y + 8, 8, 5);
        ctx.fillStyle = "#f0d183";
        ctx.fillRect(x + 10, y + 9, 1, 1);
        break;
      case "wool":
        fillNoiseRect(ctx, x, y, TILE_SIZE, "#f4f4f0", "#ddddda", 0.08);
        ctx.strokeStyle = "#ecece7";
        ctx.beginPath();
        ctx.moveTo(x + 3, y + 4);
        ctx.lineTo(x + 13, y + 4);
        ctx.moveTo(x + 2, y + 8);
        ctx.lineTo(x + 14, y + 8);
        ctx.moveTo(x + 3, y + 12);
        ctx.lineTo(x + 13, y + 12);
        ctx.stroke();
        break;
      case "bed":
        ctx.clearRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = "#bf4740";
        ctx.fillRect(x + 2, y + 3, 12, 6);
        ctx.fillStyle = "#f3f3f3";
        ctx.fillRect(x + 2, y + 3, 4, 6);
        ctx.fillStyle = "#6f3c17";
        ctx.fillRect(x + 3, y + 10, 1, 4);
        ctx.fillRect(x + 12, y + 10, 1, 4);
        break;
    }
  });

  return canvas;
}

function ensureAtlasDataUrl(): string {
  if (!atlasDataUrl) {
    atlasDataUrl = buildAtlasCanvas().toDataURL("image/png");
  }
  return atlasDataUrl;
}

export function createAtlasTexture(): { texture: THREE.CanvasTexture; tileSize: number; tilesPerRow: number } {
  const texture = new THREE.CanvasTexture(buildAtlasCanvas());
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  return { texture, tileSize: TILE_SIZE, tilesPerRow: TILES_PER_ROW };
}

export function getTileIndex(name: string): number {
  return tileIndex.get(name as TileName) ?? 0;
}

export function getItemIconTile(itemId: BlockId): string {
  return getBlockDef(itemId).icon ?? getBlockDef(itemId).textures.top;
}

export function getAtlasDataUrl(): string {
  return ensureAtlasDataUrl();
}

export function getItemIconPosition(itemId: BlockId | null): { x: number; y: number; width: number; height: number } | null {
  if (itemId === null) {
    return null;
  }

  const tileName = getItemIconTile(itemId);
  const tile = getTileIndex(tileName);
  const rows = Math.ceil(tileNames.length / TILES_PER_ROW);
  return {
    x: (tile % TILES_PER_ROW) * TILE_SIZE,
    y: Math.floor(tile / TILES_PER_ROW) * TILE_SIZE,
    width: TILE_SIZE * TILES_PER_ROW,
    height: TILE_SIZE * rows,
  };
}

export function isBlockSolid(blockId: BlockId): boolean {
  return getBlockDef(blockId).solid;
}

export function isBlockTransparent(blockId: BlockId): boolean {
  return getBlockDef(blockId).transparent;
}

export function isPlaceableBlock(blockId: BlockId): boolean {
  return getBlockDef(blockId).placeable;
}

export function getFuelTime(blockId: BlockId | null): number {
  if (blockId === null) {
    return 0;
  }
  return getBlockDef(blockId).fuelTime ?? 0;
}
