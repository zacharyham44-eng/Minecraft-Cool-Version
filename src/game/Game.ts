import * as THREE from "three";
import {
  BLOCK_DEFS,
  BlockId,
  DEFAULT_RENDER_DISTANCE,
  PLAYER_REACH,
  WORLD_HEIGHT,
  createAtlasTexture,
  getFuelTime,
  getBlockDef,
  getItemIconTile,
  getTileIndex,
  isPlaceableBlock,
} from "./blocks";
import { canUseAsFuel, getSmeltRecipe } from "./furnace/smelting";
import { craftRecipe, findMatchingRecipe } from "./crafting/recipes";
import {
  addItem,
  cloneInventory,
  compactInventory,
  consumeSelectedItem,
  createStarterInventory,
  getSelectedSlot,
  moveHotbarSelection,
  setHotbarSelection,
  type InventorySlot,
  type InventoryState,
} from "./inventory/inventory";
import { PlayerController, type PlayerInputState } from "./player/PlayerController";
import {
  loadWorld,
  saveWorld,
  type SerializedFurnaceState,
  type SerializedWorld,
} from "./save/storage";
import { MultiplayerClient, type RemotePlayerState } from "./network/MultiplayerClient";
import { voxelRaycast, type RaycastHit } from "./interaction/raycast";
import { World } from "./world/World";
import { GameUi, type UiState } from "../ui/ui";

type Settings = {
  renderDistance: number;
  mouseSensitivity: number;
};

type MultiplayerSettings = {
  serverUrl: string;
  roomId: string;
  playerName: string;
};

type DroppedItem = {
  itemId: BlockId;
  count: number;
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  age: number;
};

type Mob = {
  kind: "pig" | "cow" | "chicken" | "sheep" | "boss";
  group: THREE.Group;
  velocity: THREE.Vector3;
  direction: THREE.Vector3;
  wanderTimer: number;
  health: number;
  hurtTimer: number;
  hitRadius: number;
  materials: THREE.MeshLambertMaterial[];
  name: string;
  drops: { itemId: BlockId; min: number; max: number }[];
  attackDamage: number;
  speed: number;
  followRange: number;
  isBoss: boolean;
  attackCooldown: number;
};

type FurnaceSlotName = "input" | "fuel" | "output";
type FurnaceState = SerializedFurnaceState;
type RemoteBlockUpdate = { x: number; y: number; z: number; blockId: BlockId };

function createBreakStageTextures(): THREE.CanvasTexture[] {
  if (typeof document === "undefined") {
    return [];
  }

  const stageLines = [
    [[2, 3, 13, 12]],
    [
      [2, 3, 13, 12],
      [12, 2, 4, 13],
    ],
    [
      [2, 3, 13, 12],
      [12, 2, 4, 13],
      [8, 1, 8, 15],
    ],
    [
      [2, 3, 13, 12],
      [12, 2, 4, 13],
      [8, 1, 8, 15],
      [1, 8, 15, 8],
    ],
    [
      [2, 3, 13, 12],
      [12, 2, 4, 13],
      [8, 1, 8, 15],
      [1, 8, 15, 8],
      [4, 4, 6, 8],
      [10, 9, 13, 13],
    ],
    [
      [2, 3, 13, 12],
      [12, 2, 4, 13],
      [8, 1, 8, 15],
      [1, 8, 15, 8],
      [4, 4, 6, 8],
      [10, 9, 13, 13],
      [6, 8, 3, 12],
      [9, 5, 12, 2],
    ],
    [
      [2, 3, 13, 12],
      [12, 2, 4, 13],
      [8, 1, 8, 15],
      [1, 8, 15, 8],
      [4, 4, 6, 8],
      [10, 9, 13, 13],
      [6, 8, 3, 12],
      [9, 5, 12, 2],
      [2, 11, 6, 14],
      [10, 11, 14, 6],
    ],
    [
      [2, 3, 13, 12],
      [12, 2, 4, 13],
      [8, 1, 8, 15],
      [1, 8, 15, 8],
      [4, 4, 6, 8],
      [10, 9, 13, 13],
      [6, 8, 3, 12],
      [9, 5, 12, 2],
      [2, 11, 6, 14],
      [10, 11, 14, 6],
      [5, 2, 4, 5],
      [11, 12, 9, 15],
    ],
    [
      [2, 3, 13, 12],
      [12, 2, 4, 13],
      [8, 1, 8, 15],
      [1, 8, 15, 8],
      [4, 4, 6, 8],
      [10, 9, 13, 13],
      [6, 8, 3, 12],
      [9, 5, 12, 2],
      [2, 11, 6, 14],
      [10, 11, 14, 6],
      [5, 2, 4, 5],
      [11, 12, 9, 15],
      [7, 7, 11, 4],
      [5, 10, 8, 13],
    ],
    [
      [1, 2, 14, 13],
      [13, 1, 3, 14],
      [8, 0, 8, 15],
      [0, 8, 15, 8],
      [4, 4, 6, 8],
      [10, 9, 13, 13],
      [6, 8, 3, 12],
      [9, 5, 12, 2],
      [2, 11, 6, 14],
      [10, 11, 14, 6],
      [5, 2, 4, 5],
      [11, 12, 9, 15],
      [7, 7, 11, 4],
      [5, 10, 8, 13],
      [2, 5, 5, 7],
      [11, 4, 14, 8],
    ],
  ] as const;

  return stageLines.map((lines, index) => {
    const canvas = document.createElement("canvas");
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Unable to create break texture.");
    }

    ctx.clearRect(0, 0, 16, 16);
    ctx.strokeStyle = `rgba(255,255,255,${0.12 + index * 0.06})`;
    ctx.lineWidth = 1.4;
    ctx.lineCap = "square";
    lines.forEach(([x1, y1, x2, y2]) => {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    });

    const texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  });
}

export class Game {
  private readonly root: HTMLElement;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
  private readonly renderer = new THREE.WebGLRenderer({ antialias: false });
  private readonly clock = new THREE.Clock();
  private readonly ambientLight = new THREE.AmbientLight(0xffffff, 0.65);
  private readonly sunLight = new THREE.DirectionalLight(0xffffff, 0.9);
  private readonly highlight = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.01, 1.01, 1.01)),
    new THREE.LineBasicMaterial({ color: 0xffffff }),
  );
  private readonly breakStageTextures = createBreakStageTextures();
  private readonly breakOverlayMaterial = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  private readonly breakOverlay = new THREE.Mesh(new THREE.BoxGeometry(1.025, 1.025, 1.025), this.breakOverlayMaterial);
  private readonly heldItemAtlas = createAtlasTexture();
  private readonly heldItemSpriteMaterial = new THREE.SpriteMaterial({
    map: this.heldItemAtlas.texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  private readonly heldItemSprite = new THREE.Sprite(this.heldItemSpriteMaterial);
  private readonly pickupGeometry = new THREE.BoxGeometry(0.35, 0.35, 0.35);
  private readonly player = new PlayerController(this.camera);
  private readonly keyState = new Set<string>();
  private readonly pointerInput = { x: 0, y: 0 };
  private readonly spawnPoint = new THREE.Vector3(0, 42, 0);
  private readonly pickupMaterials = new Map<BlockId, THREE.MeshLambertMaterial>();
  private readonly pigBodyGeometry = new THREE.BoxGeometry(0.9, 0.65, 1.35);
  private readonly pigHeadGeometry = new THREE.BoxGeometry(0.6, 0.55, 0.55);
  private readonly pigLegGeometry = new THREE.BoxGeometry(0.18, 0.5, 0.18);
  private readonly pigBodyMaterial = new THREE.MeshLambertMaterial({ color: "#e7a5b8" });
  private readonly pigNoseMaterial = new THREE.MeshLambertMaterial({ color: "#f2bfcb" });
  private readonly pigLegMaterial = new THREE.MeshLambertMaterial({ color: "#9b6b58" });
  private readonly cowBodyMaterial = new THREE.MeshLambertMaterial({ color: "#6f4b32" });
  private readonly cowPatchMaterial = new THREE.MeshLambertMaterial({ color: "#f7f1e8" });
  private readonly chickenBodyMaterial = new THREE.MeshLambertMaterial({ color: "#faf7ef" });
  private readonly chickenBeakMaterial = new THREE.MeshLambertMaterial({ color: "#f0b13c" });
  private readonly chickenLegMaterial = new THREE.MeshLambertMaterial({ color: "#d6a245" });
  private readonly sheepBodyMaterial = new THREE.MeshLambertMaterial({ color: "#f4f4f0" });
  private readonly bossBodyMaterial = new THREE.MeshLambertMaterial({ color: "#3a2d38", emissive: new THREE.Color("#1a0d12") });
  private readonly bossCoreMaterial = new THREE.MeshLambertMaterial({ color: "#ff7a1f", emissive: new THREE.Color("#662200") });
  private readonly multiplayer = new MultiplayerClient({
    onOpen: () => {
      this.multiplayerConnected = true;
      this.multiplayerStatus = `Connected to room ${this.multiplayerSettings.roomId}`;
      this.refreshUi();
    },
    onClose: () => {
      this.multiplayerConnected = false;
      this.multiplayerPlayerId = null;
      this.multiplayerStatus = "Disconnected";
      this.clearRemotePlayers();
      this.refreshUi();
    },
    onRoomState: (payload) => this.handleMultiplayerRoomState(payload),
    onPlayerJoined: (player) => this.handleRemotePlayerJoined(player),
    onPlayerLeft: (playerId) => this.removeRemotePlayer(playerId),
    onPlayerState: (playerId, state) => this.updateRemotePlayerState(playerId, state.position, state.yaw),
    onBlockUpdate: (update) => {
      this.pendingRemoteBlocks.push({
        x: update.x,
        y: update.y,
        z: update.z,
        blockId: update.blockId as BlockId,
      });
    },
    onPlayerHit: ({ damage }) => {
      this.player.hurt(damage);
      this.refreshUi();
    },
  });

  private world: World | null = null;
  private ui: GameUi;
  private inventory: InventoryState = createStarterInventory();
  private carried: InventorySlot | null = null;
  private craftGrid: (BlockId | null)[] = Array.from({ length: 9 }, () => null);
  private craftGridSize: 2 | 3 = 2;
  private currentRecipe = findMatchingRecipe(this.craftGrid, 2);
  private targetHit: RaycastHit | null = null;
  private targetedMob: Mob | null = null;
  private targetedRemotePlayerId: string | null = null;
  private paused = true;
  private inventoryOpen = false;
  private settingsOpen = false;
  private craftingMode: "player" | "table" | "furnace" | null = null;
  private openedFurnaceKey: string | null = null;
  private furnaceStates: Record<string, FurnaceState> = {};
  private lastInteraction = 0;
  private lastSave = 0;
  private lastSurvival = 0;
  private lastMobSpawn = 0;
  private lastMultiplayerSend = 0;
  private bossSpawned = false;
  private bossDefeated = false;
  private attackCooldown = 0;
  private miningActive = false;
  private miningTargetKey: string | null = null;
  private miningElapsed = 0;
  private lastBreakStage = -1;
  private droppedItems: DroppedItem[] = [];
  private mobs: Mob[] = [];
  private remotePlayers = new Map<string, THREE.Group>();
  private pendingRemoteBlocks: RemoteBlockUpdate[] = [];
  private settings: Settings = {
    renderDistance: DEFAULT_RENDER_DISTANCE,
    mouseSensitivity: 0.0022,
  };
  private multiplayerSettings: MultiplayerSettings = {
    serverUrl: "ws://localhost:8080",
    roomId: "world1",
    playerName: `Player-${Math.floor(100 + Math.random() * 900)}`,
  };
  private multiplayerConnected = false;
  private multiplayerStatus = "Offline";
  private multiplayerPlayerId: string | null = null;
  private multiplayerIsHost = false;
  private boundAnimate = () => this.animate();

  constructor(root: HTMLElement) {
    this.root = root;
    this.scene.background = new THREE.Color("#7ec8ff");
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.root.appendChild(this.renderer.domElement);

    this.sunLight.position.set(50, 90, 20);
    this.scene.add(this.ambientLight, this.sunLight);

    this.highlight.visible = false;
    this.scene.add(this.highlight);
    this.breakOverlay.visible = false;
    this.scene.add(this.breakOverlay);
    this.heldItemSprite.scale.set(0.4, 0.4, 0.4);
    this.heldItemSprite.position.set(0.62, -0.5, -1);
    this.heldItemSprite.visible = false;
    this.camera.add(this.heldItemSprite);
    this.scene.add(this.camera);

    this.ui = new GameUi(this.root, this.getUiState(), {
      onResume: () => this.resume(),
      onSlotClick: (index, rightClick) => this.handleInventorySlotClick(index, rightClick),
      onCraftSlotClick: (index, rightClick) => this.handleCraftSlotClick(index, rightClick),
      onCraftResultClick: () => this.handleCraftResult(),
      onFurnaceSlotClick: (slot, rightClick) => this.handleFurnaceSlotClick(slot, rightClick),
      onFurnaceOutputClick: () => this.handleFurnaceOutputClick(),
      onHotbarSelect: (index) => {
        setHotbarSelection(this.inventory, index);
        this.updateHeldItem();
        this.refreshUi();
      },
      onCloseInventory: () => this.closeInventory(),
      onApplySettings: (settings) => this.applySettings(settings),
      onMultiplayerHost: (payload) => this.hostMultiplayer(payload),
      onMultiplayerJoin: (payload) => this.joinMultiplayer(payload),
      onMultiplayerDisconnect: () => this.disconnectMultiplayer(),
      onSaveNow: () => void this.persistWorld(),
      onEatSelected: () => this.consumeSelectedFood(),
    });

    this.attachEvents();
  }

  async start(): Promise<void> {
    const saved = await loadWorld().catch(() => null);
    if (saved) {
      this.hydrateFromSave(saved);
    } else {
      this.createWorld(Math.floor(Math.random() * 1_000_000));
    }
    this.player.mouseSensitivity = this.settings.mouseSensitivity;
    this.updateHeldItem();
    this.animate();
  }

  private createWorld(seed: number): void {
    this.world?.dispose();
    this.clearDroppedItems();
    this.clearMobs();
    this.clearRemotePlayers();
    this.furnaceStates = {};
    this.openedFurnaceKey = null;
    this.bossSpawned = false;
    this.bossDefeated = false;
    this.world = new World(this.scene, seed, {});
    this.world.renderDistance = this.settings.renderDistance;
    this.movePlayerToSafeSpawn(0, 0);
  }

  private hydrateFromSave(saved: SerializedWorld): void {
    this.inventory = cloneInventory(saved.inventory);
    this.settings = {
      renderDistance: saved.settings.renderDistance,
      mouseSensitivity: saved.settings.mouseSensitivity,
    };
    this.player.state.yaw = saved.player.yaw;
    this.player.state.pitch = saved.player.pitch;
    this.player.respawn(new THREE.Vector3(...saved.player.position));
    this.player.state.health = saved.player.health;
    this.player.state.hunger = saved.player.hunger;
    this.spawnPoint.set(...saved.player.position);
    this.clearDroppedItems();
    this.clearMobs();
    this.clearRemotePlayers();
    this.furnaceStates = saved.furnaceStates ?? {};
    this.openedFurnaceKey = null;
    this.bossDefeated = saved.bossDefeated ?? false;
    this.bossSpawned = false;
    this.world = new World(this.scene, saved.seed, saved.modifiedChunks);
    this.world.renderDistance = this.settings.renderDistance;
    this.ensurePlayerSpawnIsOpen();
  }

  private attachEvents(): void {
    window.addEventListener("resize", () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    document.addEventListener("pointerlockchange", () => {
      const locked = document.pointerLockElement === this.renderer.domElement;
      if (!locked && !this.inventoryOpen && !this.settingsOpen) {
        this.paused = true;
        this.refreshUi();
      }
    });

    window.addEventListener("keydown", (event) => {
      if (event.repeat) {
        return;
      }

      if (event.code === "Escape") {
        this.paused = true;
        this.inventoryOpen = false;
        this.settingsOpen = false;
        this.craftingMode = null;
        this.openedFurnaceKey = null;
        document.exitPointerLock();
        this.refreshUi();
        return;
      }

      if (event.code === "KeyE") {
        this.toggleInventory();
        return;
      }

      if (event.code === "KeyO") {
        this.toggleSettings();
        return;
      }

      if (event.code === "KeyF") {
        this.consumeSelectedFood();
        return;
      }

      const hotbarIndex = Number.parseInt(event.key, 10);
      if (hotbarIndex >= 1 && hotbarIndex <= 9) {
        setHotbarSelection(this.inventory, hotbarIndex - 1);
        this.updateHeldItem();
        this.refreshUi();
      }

      this.keyState.add(event.code);
    });

    window.addEventListener("keyup", (event) => {
      this.keyState.delete(event.code);
    });

    window.addEventListener("beforeunload", () => {
      void this.persistWorld();
    });

    this.renderer.domElement.addEventListener("click", () => {
      if (!this.paused && !this.inventoryOpen && !this.settingsOpen && document.pointerLockElement !== this.renderer.domElement) {
        void this.renderer.domElement.requestPointerLock();
      } else if (this.paused && !this.inventoryOpen && !this.settingsOpen) {
        this.resume();
      }
    });

    this.renderer.domElement.addEventListener("mousemove", (event: MouseEvent) => {
      if (document.pointerLockElement !== this.renderer.domElement) {
        return;
      }
      this.pointerInput.x += event.movementX;
      this.pointerInput.y += event.movementY;
    });

    this.renderer.domElement.addEventListener("mousedown", (event: MouseEvent) => {
      if (document.pointerLockElement !== this.renderer.domElement || this.paused || this.inventoryOpen || this.settingsOpen) {
        return;
      }
      if (event.button === 0) {
        this.miningActive = true;
        this.handlePrimaryAction();
      } else if (event.button === 2) {
        this.handleSecondaryAction();
      }
    });
    window.addEventListener("mouseup", (event) => {
      if (event.button === 0) {
        if (this.miningElapsed <= 0.05) {
          this.updateMining(0.18);
        }
        this.resetMining();
      }
    });
    window.addEventListener("blur", () => this.resetMining());

    this.renderer.domElement.addEventListener("wheel", (event: WheelEvent) => {
      const delta = event.deltaY > 0 ? 1 : -1;
      moveHotbarSelection(this.inventory, delta);
      this.updateHeldItem();
      this.refreshUi();
    });

    this.renderer.domElement.addEventListener("contextmenu", (event: MouseEvent) => event.preventDefault());
    window.addEventListener("contextmenu", (event) => {
      if (document.pointerLockElement === this.renderer.domElement) {
        event.preventDefault();
      }
    });
  }

  private animate(): void {
    requestAnimationFrame(this.boundAnimate);
    const delta = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;
    this.attackCooldown = Math.max(0, this.attackCooldown - delta);
    this.updateDayNightCycle(elapsed);

    if (this.world) {
      this.world.update(this.player.state.position);
    }

    this.updateDroppedItems(delta);
    this.updateFurnaces(delta);
    this.updateMobs(delta, elapsed);

    if (!this.paused && !this.inventoryOpen && !this.settingsOpen && this.world) {
      const input = this.consumeInput();
      this.player.update(delta, input, (x, y, z) => this.world!.isSolidAt(Math.floor(x), Math.floor(y), Math.floor(z)));
      this.runSurvival(delta, elapsed);
    }

    this.updateTarget();
    this.updateMining(delta);
    this.flushPendingRemoteBlocks();
    this.maybeSendMultiplayerState(elapsed);
    this.updateHeldItemBob(elapsed);
    this.renderer.render(this.scene, this.camera);

    if (elapsed - this.lastSave > 10) {
      this.lastSave = elapsed;
      void this.persistWorld();
    }

    this.refreshUi();
  }

  private updateDayNightCycle(elapsed: number): void {
    const cycleDuration = 180;
    const angle = (elapsed / cycleDuration) * Math.PI * 2;
    const daylight = THREE.MathUtils.clamp((Math.sin(angle - Math.PI / 2) + 1) / 2, 0, 1);

    this.ambientLight.intensity = THREE.MathUtils.lerp(0.18, 0.72, daylight);
    this.sunLight.intensity = THREE.MathUtils.lerp(0.05, 1.0, daylight);
    this.sunLight.color.setRGB(
      THREE.MathUtils.lerp(0.35, 1, daylight),
      THREE.MathUtils.lerp(0.45, 0.98, daylight),
      THREE.MathUtils.lerp(0.7, 0.92, daylight),
    );
    this.sunLight.position.set(Math.cos(angle) * 90, THREE.MathUtils.lerp(-20, 95, daylight), Math.sin(angle) * 60);

    const sky = new THREE.Color().lerpColors(new THREE.Color("#081226"), new THREE.Color("#7ec8ff"), daylight);
    this.scene.background = sky;
  }

  private updateHeldItem(): void {
    const selectedItem = getSelectedSlot(this.inventory).itemId;
    if (selectedItem === null) {
      this.heldItemSprite.visible = false;
      return;
    }

    const tileName = getItemIconTile(selectedItem);
    const tileIndex = getTileIndex(tileName);
    const tileU = tileIndex % this.heldItemAtlas.tilesPerRow;
    const tileV = Math.floor(tileIndex / this.heldItemAtlas.tilesPerRow);
    const unit = 1 / this.heldItemAtlas.tilesPerRow;
    this.heldItemAtlas.texture.repeat.set(unit, unit);
    this.heldItemAtlas.texture.offset.set(tileU * unit, 1 - (tileV + 1) * unit);
    this.heldItemAtlas.texture.needsUpdate = true;
    this.heldItemSprite.visible = true;
  }

  private updateHeldItemBob(elapsed: number): void {
    if (!this.heldItemSprite.visible) {
      return;
    }

    const moving = this.keyState.has("KeyW") || this.keyState.has("KeyA") || this.keyState.has("KeyS") || this.keyState.has("KeyD");
    const bobAmount = moving && !this.paused && !this.inventoryOpen && !this.settingsOpen ? 0.03 : 0;
    this.heldItemSprite.position.set(0.62, -0.5 + Math.sin(elapsed * 7) * bobAmount, -1);
  }

  private consumeInput(): PlayerInputState {
    const input: PlayerInputState = {
      forward: (this.keyState.has("KeyW") ? 1 : 0) + (this.keyState.has("KeyS") ? -1 : 0),
      strafe: (this.keyState.has("KeyD") ? 1 : 0) + (this.keyState.has("KeyA") ? -1 : 0),
      jump: this.keyState.has("Space"),
      sprint: this.keyState.has("ShiftLeft") || this.keyState.has("ShiftRight"),
      crouch: this.keyState.has("ControlLeft") || this.keyState.has("ControlRight"),
      mouseDeltaX: this.pointerInput.x,
      mouseDeltaY: this.pointerInput.y,
    };
    this.pointerInput.x = 0;
    this.pointerInput.y = 0;
    return input;
  }

  private handlePrimaryAction(): void {
    if (this.tryAttackTargetedMob()) {
      this.resetMining();
      return;
    }
    if (this.tryAttackTargetedPlayer()) {
      this.resetMining();
      return;
    }
    if (!this.targetHit) {
      this.resetMining();
      return;
    }
    this.beginMiningCurrentTarget();
  }

  private handleSecondaryAction(): void {
    if (this.tryOpenCraftingTable()) {
      return;
    }
    if (this.tryOpenFurnace()) {
      return;
    }
    this.placeSelectedBlock();
  }

  private beginMiningCurrentTarget(): void {
    if (!this.targetHit) {
      this.resetMining();
      return;
    }

    const nextKey = `${this.targetHit.position.x},${this.targetHit.position.y},${this.targetHit.position.z}`;
    if (this.miningTargetKey !== nextKey) {
      this.miningElapsed = 0;
      this.miningTargetKey = nextKey;
    }
  }

  private resetMining(): void {
    this.miningActive = false;
    this.miningTargetKey = null;
    this.miningElapsed = 0;
    this.lastBreakStage = -1;
    this.breakOverlay.visible = false;
    this.breakOverlayMaterial.opacity = 0;
  }

  private updateMining(delta: number): void {
    if (!this.miningActive || !this.targetHit || !this.world) {
      this.breakOverlay.visible = false;
      return;
    }

    const currentKey = `${this.targetHit.position.x},${this.targetHit.position.y},${this.targetHit.position.z}`;
    if (this.miningTargetKey !== currentKey) {
      this.miningElapsed = 0;
      this.miningTargetKey = currentKey;
    }

    const block = this.targetHit.block;
    const breakTime = this.getBlockBreakTime(block);
    if (breakTime <= 0) {
      this.breakTargetBlock();
      this.resetMining();
      return;
    }

    this.miningElapsed += delta;
    const progress = THREE.MathUtils.clamp(this.miningElapsed / breakTime, 0, 1);
    this.updateBreakOverlay(progress);
    if (this.miningElapsed >= breakTime) {
      this.breakTargetBlock();
      this.miningElapsed = 0;
      this.miningTargetKey = null;
      if (!this.miningActive) {
        this.resetMining();
      }
    }
  }

  private getBlockBreakTime(blockId: BlockId): number {
    const def = getBlockDef(blockId);
    const hardness = def.hardness ?? 0;
    if (hardness <= 0) {
      return 0;
    }

    const selected = getSelectedSlot(this.inventory).itemId;
    const selectedDef = selected ? getBlockDef(selected) : null;
    const hasPreferredTool =
      def.preferredTool &&
      def.preferredTool !== "none" &&
      selectedDef?.toolType === def.preferredTool &&
      (selectedDef.toolMultiplier ?? 1) > 1;

    const toolSpeed = hasPreferredTool ? selectedDef?.toolMultiplier ?? 1 : 1;
    const base = hasPreferredTool ? hardness * 1.5 : hardness * 5;
    return Math.max(0.06, Math.min(1.75, base / toolSpeed / 2));
  }

  private updateBreakOverlay(progress: number): void {
    if (!this.targetHit) {
      this.breakOverlay.visible = false;
      return;
    }

    const stage = Math.min(this.breakStageTextures.length - 1, Math.floor(progress * this.breakStageTextures.length));
    if (stage !== this.lastBreakStage && this.breakStageTextures[stage]) {
      this.breakOverlayMaterial.map = this.breakStageTextures[stage];
      this.breakOverlayMaterial.needsUpdate = true;
      this.lastBreakStage = stage;
    }

    this.breakOverlay.position.set(
      this.targetHit.position.x + 0.5,
      this.targetHit.position.y + 0.5,
      this.targetHit.position.z + 0.5,
    );
    this.breakOverlay.visible = true;
    this.breakOverlayMaterial.opacity = THREE.MathUtils.lerp(0.2, 0.9, progress);
  }

  private updateTarget(): void {
    if (!this.world) {
      return;
    }
    const origin = this.camera.position.clone();
    const direction = this.player.getViewDirection();
    this.targetHit = voxelRaycast(origin, direction, PLAYER_REACH, (x, y, z) => this.world!.getBlock(x, y, z));
    this.targetedMob = this.raycastMob(origin, direction, PLAYER_REACH);
    this.targetedRemotePlayerId = this.raycastRemotePlayer(origin, direction, PLAYER_REACH);
    if (this.targetedMob) {
      this.highlight.visible = false;
      return;
    }
    if (this.targetedRemotePlayerId) {
      this.highlight.visible = false;
      return;
    }
    if (this.targetHit) {
      this.highlight.visible = true;
      this.highlight.position.set(
        this.targetHit.position.x + 0.5,
        this.targetHit.position.y + 0.5,
        this.targetHit.position.z + 0.5,
      );
    } else {
      this.highlight.visible = false;
    }
  }

  private raycastMob(origin: THREE.Vector3, direction: THREE.Vector3, maxDistance: number): Mob | null {
    let nearest: { mob: Mob; distance: number } | null = null;
    const normalizedDirection = direction.clone().normalize();

    for (const mob of this.mobs) {
      const center = mob.group.position.clone().add(new THREE.Vector3(0, 0.8, 0));
      const toMob = center.clone().sub(origin);
      const projected = toMob.dot(normalizedDirection);
      if (projected <= 0 || projected > maxDistance) {
        continue;
      }
      const closestPoint = origin.clone().addScaledVector(normalizedDirection, projected);
      const distanceToRay = center.distanceTo(closestPoint);
      if (distanceToRay > mob.hitRadius) {
        continue;
      }
      if (!nearest || projected < nearest.distance) {
        nearest = { mob, distance: projected };
      }
    }

    if (!nearest) {
      return null;
    }

    if (this.targetHit) {
      const blockDistance = this.targetHit.position.clone().addScalar(0.5).distanceTo(origin);
      if (blockDistance < nearest.distance) {
        return null;
      }
    }

    return nearest.mob;
  }

  private tryAttackTargetedMob(): boolean {
    if (!this.targetedMob || this.attackCooldown > 0) {
      return false;
    }

    this.attackCooldown = 0.35;
    const selectedItem = getSelectedSlot(this.inventory).itemId;
    const attackDamage = selectedItem ? getBlockDef(selectedItem).attackDamage ?? 1 : 1;
    this.targetedMob.health -= attackDamage;
    this.targetedMob.hurtTimer = 0.22;

    const knockback = this.targetedMob.group.position.clone().sub(this.player.state.position).setY(0);
    if (knockback.lengthSq() > 0) {
      knockback.normalize().multiplyScalar(4.2);
      this.targetedMob.velocity.add(knockback);
    }

    if (this.targetedMob.health <= 0) {
      const mob = this.targetedMob;
      const defeatedBoss = mob.isBoss;
      mob.drops.forEach((drop) => {
        const count = drop.min + Math.floor(Math.random() * (drop.max - drop.min + 1));
        if (count > 0) {
          this.spawnDroppedItem(drop.itemId, count, mob.group.position.clone().add(new THREE.Vector3(0, 0.6, 0)));
        }
      });
      this.scene.remove(mob.group);
      mob.materials.forEach((material) => material.dispose());
      this.mobs = this.mobs.filter((entry) => entry !== mob);
      this.targetedMob = null;
      if (defeatedBoss) {
        this.bossDefeated = true;
        this.paused = true;
        document.exitPointerLock();
      }
    }

    return true;
  }

  private raycastRemotePlayer(origin: THREE.Vector3, direction: THREE.Vector3, maxDistance: number): string | null {
    let nearest: { playerId: string; distance: number } | null = null;
    const normalizedDirection = direction.clone().normalize();

    for (const [playerId, player] of this.remotePlayers.entries()) {
      const center = player.position.clone().add(new THREE.Vector3(0, 1.05, 0));
      const toPlayer = center.clone().sub(origin);
      const projected = toPlayer.dot(normalizedDirection);
      if (projected <= 0 || projected > maxDistance) {
        continue;
      }
      const closestPoint = origin.clone().addScaledVector(normalizedDirection, projected);
      const distanceToRay = center.distanceTo(closestPoint);
      if (distanceToRay > 0.7) {
        continue;
      }
      if (!nearest || projected < nearest.distance) {
        nearest = { playerId, distance: projected };
      }
    }

    if (!nearest) {
      return null;
    }

    if (this.targetHit) {
      const blockDistance = this.targetHit.position.clone().addScalar(0.5).distanceTo(origin);
      if (blockDistance < nearest.distance) {
        return null;
      }
    }

    return nearest.playerId;
  }

  private tryAttackTargetedPlayer(): boolean {
    if (!this.targetedRemotePlayerId || this.attackCooldown > 0) {
      return false;
    }

    this.attackCooldown = 0.35;
    const selectedItem = getSelectedSlot(this.inventory).itemId;
    const attackDamage = selectedItem ? getBlockDef(selectedItem).attackDamage ?? 1 : 1;
    this.multiplayer.sendPlayerHit(this.targetedRemotePlayerId, attackDamage);
    const remote = this.remotePlayers.get(this.targetedRemotePlayerId);
    if (remote) {
      remote.children.forEach((child) => {
        if (child instanceof THREE.Mesh && !Array.isArray(child.material)) {
          child.material.emissive?.setHex(0xaa4444);
          window.setTimeout(() => child.material.emissive?.setHex(0x000000), 140);
        }
      });
    }
    return true;
  }

  private tryOpenCraftingTable(): boolean {
    if (!this.world || !this.targetHit) {
      return false;
    }

    if (this.targetHit.block !== BlockId.CraftingTable) {
      return false;
    }

    this.inventoryOpen = true;
    this.craftingMode = "table";
    this.craftGridSize = 3;
    this.paused = false;
    document.exitPointerLock();
    this.syncRecipe();
    this.refreshUi();
    return true;
  }

  private tryOpenFurnace(): boolean {
    if (!this.world || !this.targetHit || this.targetHit.block !== BlockId.Furnace) {
      return false;
    }

    const key = this.getBlockKey(this.targetHit.position.x, this.targetHit.position.y, this.targetHit.position.z);
    this.getOrCreateFurnaceState(key);
    this.inventoryOpen = true;
    this.craftingMode = "furnace";
    this.openedFurnaceKey = key;
    this.paused = false;
    document.exitPointerLock();
    this.refreshUi();
    return true;
  }

  private getOrCreateFurnaceState(key: string): FurnaceState {
    this.furnaceStates[key] ??= {
      input: { itemId: null, count: 0 },
      fuel: { itemId: null, count: 0 },
      output: { itemId: null, count: 0 },
      burnTime: 0,
      burnDuration: 0,
      cookTime: 0,
    };
    return this.furnaceStates[key];
  }

  private updateFurnaces(delta: number): void {
    Object.values(this.furnaceStates).forEach((furnace) => {
      furnace.burnTime = Math.max(0, furnace.burnTime - delta);

      const recipe = getSmeltRecipe(furnace.input.itemId);
      const outputMatches =
        recipe &&
        (furnace.output.itemId === null ||
          (furnace.output.itemId === recipe.output &&
            furnace.output.count < (BLOCK_DEFS[recipe.output].stackSize || 64)));

      if (recipe && outputMatches && furnace.burnTime <= 0 && canUseAsFuel(furnace.fuel.itemId) && furnace.fuel.count > 0) {
        furnace.burnDuration = getFuelTime(furnace.fuel.itemId);
        furnace.burnTime = furnace.burnDuration;
        furnace.fuel.count -= 1;
        if (furnace.fuel.count <= 0) {
          furnace.fuel.itemId = null;
          furnace.fuel.count = 0;
        }
      }

      if (recipe && outputMatches && furnace.burnTime > 0) {
        furnace.cookTime += delta;
        if (furnace.cookTime >= recipe.cookTime) {
          furnace.cookTime -= recipe.cookTime;
          furnace.input.count -= 1;
          if (furnace.input.count <= 0) {
            furnace.input.itemId = null;
            furnace.input.count = 0;
          }
          if (furnace.output.itemId === null) {
            furnace.output.itemId = recipe.output;
            furnace.output.count = 1;
          } else {
            furnace.output.count += 1;
          }
        }
      } else {
        furnace.cookTime = 0;
      }
    });
  }

  private handleFurnaceSlotClick(slotName: "input" | "fuel", rightClick: boolean): void {
    if (!this.openedFurnaceKey) {
      return;
    }

    const furnace = this.getOrCreateFurnaceState(this.openedFurnaceKey);
    const slot = furnace[slotName];
    const isFuelSlot = slotName === "fuel";

    if (!this.carried || !this.carried.itemId) {
      if (!slot.itemId) {
        return;
      }
      if (rightClick && slot.count > 1) {
        const picked = Math.ceil(slot.count / 2);
        slot.count -= picked;
        this.carried = { itemId: slot.itemId, count: picked };
      } else {
        this.carried = { ...slot };
        slot.itemId = null;
        slot.count = 0;
      }
      if (slot.count <= 0) {
        slot.itemId = null;
        slot.count = 0;
      }
      this.refreshUi();
      return;
    }

    if (isFuelSlot && !canUseAsFuel(this.carried.itemId)) {
      return;
    }
    if (!isFuelSlot && !getSmeltRecipe(this.carried.itemId)) {
      return;
    }

    if (!slot.itemId) {
      const placed = rightClick ? 1 : this.carried.count;
      slot.itemId = this.carried.itemId;
      slot.count = placed;
      this.carried.count -= placed;
    } else if (slot.itemId === this.carried.itemId) {
      const stackSize = BLOCK_DEFS[slot.itemId].stackSize || 64;
      const placed = Math.min(stackSize - slot.count, rightClick ? 1 : this.carried.count);
      slot.count += placed;
      this.carried.count -= placed;
    }

    if (this.carried.count <= 0) {
      this.carried = null;
    }
    this.refreshUi();
  }

  private handleFurnaceOutputClick(): void {
    if (!this.openedFurnaceKey) {
      return;
    }

    const furnace = this.getOrCreateFurnaceState(this.openedFurnaceKey);
    if (!furnace.output.itemId || furnace.output.count <= 0) {
      return;
    }

    if (!this.carried || !this.carried.itemId) {
      this.carried = { ...furnace.output };
      furnace.output.itemId = null;
      furnace.output.count = 0;
    } else if (this.carried.itemId === furnace.output.itemId) {
      const stackSize = BLOCK_DEFS[this.carried.itemId].stackSize || 64;
      const accepted = Math.min(stackSize - this.carried.count, furnace.output.count);
      this.carried.count += accepted;
      furnace.output.count -= accepted;
      if (furnace.output.count <= 0) {
        furnace.output.itemId = null;
        furnace.output.count = 0;
      }
    }

    this.refreshUi();
  }

  private clearFurnaceAt(x: number, y: number, z: number): void {
    const key = this.getBlockKey(x, y, z);
    const furnace = this.furnaceStates[key];
    if (!furnace) {
      return;
    }

    [furnace.input, furnace.fuel, furnace.output].forEach((slot) => {
      if (slot.itemId && slot.count > 0) {
        this.spawnDroppedItem(slot.itemId, slot.count, new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5));
      }
    });

    delete this.furnaceStates[key];
    if (this.openedFurnaceKey === key) {
      this.openedFurnaceKey = null;
      this.craftingMode = null;
      this.inventoryOpen = false;
    }
  }

  private getBlockKey(x: number, y: number, z: number): string {
    return `${x},${y},${z}`;
  }

  private breakTargetBlock(): void {
    if (!this.world || !this.targetHit || this.clock.elapsedTime - this.lastInteraction < 0.15) {
      return;
    }
    this.lastInteraction = this.clock.elapsedTime;
    const { x, y, z } = this.targetHit.position;
    const brokenBlock = this.world.getBlock(x, y, z);
    if (brokenBlock === BlockId.Air) {
      return;
    }
    if (brokenBlock === BlockId.Furnace) {
      this.clearFurnaceAt(x, y, z);
    }
    this.world.setBlock(x, y, z, BlockId.Air, true);
    this.multiplayer.sendBlockUpdate(x, y, z, BlockId.Air);
    if (brokenBlock === BlockId.Chest) {
      this.spawnChestLoot(new THREE.Vector3(x + 0.5, y + 0.35, z + 0.5));
    }
    const drop = BLOCK_DEFS[brokenBlock].drops;
    if (drop !== BlockId.Air) {
      this.spawnDroppedItem(drop, 1, new THREE.Vector3(x + 0.5, y + 0.35, z + 0.5));
    }
    this.resetMining();
  }

  private spawnChestLoot(position: THREE.Vector3): void {
    const lootTable: { itemId: BlockId; min: number; max: number; chance: number }[] = [
      { itemId: BlockId.Apple, min: 1, max: 3, chance: 0.55 },
      { itemId: BlockId.Coal, min: 1, max: 4, chance: 0.48 },
      { itemId: BlockId.IronIngot, min: 1, max: 2, chance: 0.34 },
      { itemId: BlockId.Wool, min: 1, max: 3, chance: 0.4 },
      { itemId: BlockId.Stick, min: 2, max: 5, chance: 0.45 },
    ];

    lootTable.forEach((entry) => {
      if (Math.random() <= entry.chance) {
        const count = entry.min + Math.floor(Math.random() * (entry.max - entry.min + 1));
        this.spawnDroppedItem(
          entry.itemId,
          count,
          position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.2, (Math.random() - 0.5) * 0.4)),
        );
      }
    });
  }

  private placeSelectedBlock(): void {
    if (!this.world || this.clock.elapsedTime - this.lastInteraction < 0.15) {
      return;
    }
    const selected = getSelectedSlot(this.inventory);
    if (!selected.itemId) {
      return;
    }
    if (selected.itemId === BlockId.Apple) {
      this.consumeSelectedFood();
      return;
    }
    if (!isPlaceableBlock(selected.itemId) || !this.targetHit) {
      return;
    }
    const placePos =
      this.world.getBlock(this.targetHit.previous.x, this.targetHit.previous.y, this.targetHit.previous.z) === BlockId.Air
        ? this.targetHit.previous.clone()
        : this.targetHit.position.clone().add(this.targetHit.normal);
    if (placePos.y < 0 || placePos.y >= WORLD_HEIGHT) {
      return;
    }
    if (this.world.getBlock(placePos.x, placePos.y, placePos.z) !== BlockId.Air) {
      return;
    }
    if (this.wouldCollidePlayer(placePos)) {
      return;
    }
    const itemId = consumeSelectedItem(this.inventory);
    if (!itemId) {
      return;
    }
    this.updateHeldItem();
    this.lastInteraction = this.clock.elapsedTime;
    this.world.setBlock(placePos.x, placePos.y, placePos.z, itemId, true);
    this.multiplayer.sendBlockUpdate(placePos.x, placePos.y, placePos.z, itemId);
  }

  private wouldCollidePlayer(position: THREE.Vector3): boolean {
    const playerPos = this.player.state.position;
    const half = this.player.collider.width / 2;
    return !(
      position.x + 1 <= playerPos.x - half ||
      position.x >= playerPos.x + half ||
      position.y + 1 <= playerPos.y ||
      position.y >= playerPos.y + this.player.collider.height ||
      position.z + 1 <= playerPos.z - half ||
      position.z >= playerPos.z + half
    );
  }

  private runSurvival(_delta: number, elapsed: number): void {
    if (elapsed - this.lastSurvival < 1) {
      return;
    }
    this.lastSurvival = elapsed;

    this.player.state.hunger = Math.max(0, this.player.state.hunger - 0.03 - (this.keyState.has("ShiftLeft") ? 0.03 : 0));
    if (this.player.state.hunger > 14 && this.player.state.health < 20) {
      this.player.heal(0.5);
      this.player.state.hunger = Math.max(0, this.player.state.hunger - 0.2);
    }
    if (this.player.state.hunger <= 0) {
      this.player.hurt(1);
    }
    if (this.player.state.position.y < -10 || this.player.state.health <= 0) {
      this.player.respawn(this.spawnPoint);
    }

    if (this.world) {
      const feetBlock = this.world.getBlock(
        Math.floor(this.player.state.position.x),
        Math.floor(this.player.state.position.y),
        Math.floor(this.player.state.position.z),
      );
      if (feetBlock === BlockId.Lava) {
        this.player.hurt(3);
      }
      this.spawnPoint.y = Math.max(this.spawnPoint.y, this.world.findSpawnHeight(0, 0));
      if (!this.bossSpawned && !this.bossDefeated && elapsed > 90) {
        this.spawnBossNearPlayer();
      }
    }
  }

  private consumeSelectedFood(): void {
    const selected = getSelectedSlot(this.inventory);
    if (selected.itemId === null || selected.count <= 0) {
      return;
    }
    const foodValue = getBlockDef(selected.itemId).foodValue ?? 0;
    if (foodValue <= 0) {
      return;
    }
    consumeSelectedItem(this.inventory);
    this.updateHeldItem();
    this.player.feed(foodValue);
    this.player.heal(Math.max(1, foodValue / 3));
  }

  private spawnDroppedItem(itemId: BlockId, count: number, position: THREE.Vector3): void {
    const mesh = new THREE.Mesh(this.pickupGeometry, this.getPickupMaterial(itemId));
    mesh.position.copy(position);
    this.scene.add(mesh);

    this.droppedItems.push({
      itemId,
      count,
      mesh,
      velocity: new THREE.Vector3((Math.random() - 0.5) * 2.4, 2.8 + Math.random() * 1.2, (Math.random() - 0.5) * 2.4),
      age: 0,
    });
  }

  private updateDroppedItems(delta: number): void {
    if (!this.world || this.droppedItems.length === 0) {
      return;
    }

    const playerCenter = this.player.state.position.clone().add(new THREE.Vector3(0, 0.9, 0));

    for (let index = this.droppedItems.length - 1; index >= 0; index -= 1) {
      const drop = this.droppedItems[index];
      drop.age += delta;
      drop.mesh.rotation.x += delta * 1.4;
      drop.mesh.rotation.y += delta * 2.2;
      drop.velocity.y -= 12 * delta;

      const next = drop.mesh.position.clone().addScaledVector(drop.velocity, delta);
      const groundY = Math.floor(next.y - 0.2);
      if (drop.velocity.y <= 0 && this.world.isSolidAt(Math.floor(next.x), groundY, Math.floor(next.z))) {
        next.y = groundY + 1.18;
        drop.velocity.y = 0;
        drop.velocity.x *= 0.82;
        drop.velocity.z *= 0.82;
      }
      drop.mesh.position.copy(next);

      if (drop.age > 0.2 && drop.mesh.position.distanceTo(playerCenter) < 1.5) {
        const remaining = addItem(this.inventory, drop.itemId, drop.count);
        if (remaining === 0) {
          this.scene.remove(drop.mesh);
          this.droppedItems.splice(index, 1);
        } else {
          drop.count = remaining;
        }
      }
    }
  }

  private getPickupMaterial(itemId: BlockId): THREE.MeshLambertMaterial {
    const existing = this.pickupMaterials.get(itemId);
    if (existing) {
      return existing;
    }

    const material = new THREE.MeshLambertMaterial({ color: BLOCK_DEFS[itemId].color });
    this.pickupMaterials.set(itemId, material);
    return material;
  }

  private clearDroppedItems(): void {
    for (const drop of this.droppedItems) {
      this.scene.remove(drop.mesh);
    }
    this.droppedItems = [];
  }

  private updateMobs(delta: number, elapsed: number): void {
    if (!this.world) {
      return;
    }

    if (this.mobs.length < 5 && elapsed - this.lastMobSpawn > 3 && this.world.chunks.size > 0) {
      this.spawnMobNearPlayer();
      this.lastMobSpawn = elapsed;
    }

    for (const mob of this.mobs) {
      mob.hurtTimer = Math.max(0, mob.hurtTimer - delta);
      mob.attackCooldown = Math.max(0, mob.attackCooldown - delta);
      mob.materials.forEach((material) => {
        material.emissive.setHex(mob.hurtTimer > 0 ? 0xaa4444 : 0x000000);
      });

      mob.wanderTimer -= delta;
      if (mob.wanderTimer <= 0) {
        const angle = Math.random() * Math.PI * 2;
        mob.direction.set(Math.cos(angle), 0, Math.sin(angle));
        mob.wanderTimer = 2 + Math.random() * 4;
      }

      if (mob.isBoss) {
        const toPlayer = this.player.state.position.clone().sub(mob.group.position).setY(0);
        if (toPlayer.lengthSq() > 0.01 && toPlayer.length() <= mob.followRange) {
          toPlayer.normalize();
          mob.direction.lerp(toPlayer, 0.15);
        }
      }

      const speed = mob.speed;
      mob.velocity.multiplyScalar(THREE.MathUtils.damp(1, 0, 5, delta));
      const nextX = mob.group.position.x + (mob.direction.x * speed + mob.velocity.x) * delta;
      const nextZ = mob.group.position.z + (mob.direction.z * speed + mob.velocity.z) * delta;
      const nextGround = this.world.findSpawnHeight(Math.floor(nextX), Math.floor(nextZ)) - 1;
      const heightDelta = Math.abs(nextGround - mob.group.position.y);

      if (heightDelta <= 1.5) {
        mob.group.position.x = nextX;
        mob.group.position.z = nextZ;
        mob.group.position.y = THREE.MathUtils.lerp(mob.group.position.y, nextGround, 0.25);
      } else {
        mob.wanderTimer = 0;
      }

      mob.group.rotation.y = Math.atan2(mob.direction.x, mob.direction.z);

      const playerDistance = mob.group.position.distanceTo(this.player.state.position);
      if (!mob.isBoss && playerDistance < 8) {
        const flee = mob.group.position.clone().sub(this.player.state.position).setY(0);
        if (flee.lengthSq() > 0.01) {
          flee.normalize();
          mob.direction.lerp(flee, 0.08);
        }
      }

      if (mob.isBoss && playerDistance < 2.4 && mob.attackCooldown <= 0) {
        mob.attackCooldown = 1.2;
        this.player.hurt(mob.attackDamage);
        const push = this.player.state.position.clone().sub(mob.group.position).setY(0);
        if (push.lengthSq() > 0.01) {
          push.normalize().multiplyScalar(0.8);
          this.player.state.position.add(push);
        }
      }
    }
  }

  private spawnMobNearPlayer(): void {
    if (!this.world) {
      return;
    }

    for (let attempt = 0; attempt < 12; attempt += 1) {
      const angle = Math.random() * Math.PI * 2;
      const distance = 8 + Math.random() * 14;
      const x = Math.floor(this.player.state.position.x + Math.cos(angle) * distance);
      const z = Math.floor(this.player.state.position.z + Math.sin(angle) * distance);
      const y = this.world.findSpawnHeight(x, z) - 1;

      if (Math.abs(y - this.player.state.position.y) > 6) {
        continue;
      }

      const blockBelow = this.world.getBlock(x, y - 1, z);
      if (blockBelow === BlockId.Air || blockBelow === BlockId.Water) {
        continue;
      }

      const spawn = new THREE.Vector3(x + 0.5, y, z + 0.5);
      const roll = Math.random();
      const mob =
        roll < 0.28
          ? this.createPigMob(spawn)
          : roll < 0.52
            ? this.createCowMob(spawn)
            : roll < 0.76
              ? this.createChickenMob(spawn)
              : this.createSheepMob(spawn);
      this.scene.add(mob.group);
      this.mobs.push(mob);
      return;
    }
  }

  private createPigMob(position: THREE.Vector3): Mob {
    const group = new THREE.Group();
    const bodyMaterial = this.pigBodyMaterial.clone();
    const noseMaterial = this.pigNoseMaterial.clone();
    const legMaterial = this.pigLegMaterial.clone();

    const body = new THREE.Mesh(this.pigBodyGeometry, bodyMaterial);
    body.position.set(0, 0.8, 0);
    group.add(body);

    const head = new THREE.Mesh(this.pigHeadGeometry, bodyMaterial);
    head.position.set(0, 0.88, 0.82);
    group.add(head);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.14), noseMaterial);
    nose.position.set(0, 0.82, 1.14);
    group.add(nose);

    const legOffsets: [number, number][] = [
      [-0.27, -0.42],
      [0.27, -0.42],
      [-0.27, 0.42],
      [0.27, 0.42],
    ];
    legOffsets.forEach(([x, z]) => {
      const leg = new THREE.Mesh(this.pigLegGeometry, legMaterial);
      leg.position.set(x, 0.34, z);
      group.add(leg);
    });

    group.position.copy(position);
    const angle = Math.random() * Math.PI * 2;
    return {
      kind: "pig",
      group,
      velocity: new THREE.Vector3(),
      direction: new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)),
      wanderTimer: 1 + Math.random() * 3,
      health: 10,
      hurtTimer: 0,
      hitRadius: 0.8,
      materials: [bodyMaterial, noseMaterial, legMaterial],
      name: "Pig",
      drops: [{ itemId: BlockId.Porkchop, min: 1, max: 2 }],
      attackDamage: 0,
      speed: 1.1,
      followRange: 0,
      isBoss: false,
      attackCooldown: 0,
    };
  }

  private createCowMob(position: THREE.Vector3): Mob {
    const group = new THREE.Group();
    const bodyMaterial = this.cowBodyMaterial.clone();
    const patchMaterial = this.cowPatchMaterial.clone();

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 1.5), bodyMaterial);
    body.position.set(0, 0.95, 0);
    group.add(body);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.6, 0.68), patchMaterial);
    head.position.set(0, 0.95, 0.95);
    group.add(head);

    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.18), patchMaterial);
    muzzle.position.set(0, 0.85, 1.34);
    group.add(muzzle);

    [
      [-0.32, -0.48],
      [0.32, -0.48],
      [-0.32, 0.48],
      [0.32, 0.48],
    ].forEach(([x, z]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.65, 0.2), bodyMaterial);
      leg.position.set(x, 0.38, z);
      group.add(leg);
    });

    const angle = Math.random() * Math.PI * 2;
    group.position.copy(position);
    return {
      kind: "cow",
      group,
      velocity: new THREE.Vector3(),
      direction: new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)),
      wanderTimer: 1 + Math.random() * 3,
      health: 12,
      hurtTimer: 0,
      hitRadius: 0.95,
      materials: [bodyMaterial, patchMaterial],
      name: "Cow",
      drops: [{ itemId: BlockId.Beef, min: 1, max: 2 }],
      attackDamage: 0,
      speed: 1.05,
      followRange: 0,
      isBoss: false,
      attackCooldown: 0,
    };
  }

  private createChickenMob(position: THREE.Vector3): Mob {
    const group = new THREE.Group();
    const bodyMaterial = this.chickenBodyMaterial.clone();
    const beakMaterial = this.chickenBeakMaterial.clone();
    const legMaterial = this.chickenLegMaterial.clone();

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.56, 0.62), bodyMaterial);
    body.position.set(0, 0.55, 0);
    group.add(body);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), bodyMaterial);
    head.position.set(0, 0.86, 0.28);
    group.add(head);

    const beak = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.18), beakMaterial);
    beak.position.set(0, 0.82, 0.53);
    group.add(beak);

    [
      [-0.12, -0.08],
      [0.12, -0.08],
    ].forEach(([x, z]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.06), legMaterial);
      leg.position.set(x, 0.18, z);
      group.add(leg);
    });

    const angle = Math.random() * Math.PI * 2;
    group.position.copy(position);
    return {
      kind: "chicken",
      group,
      velocity: new THREE.Vector3(),
      direction: new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)),
      wanderTimer: 0.8 + Math.random() * 2,
      health: 4,
      hurtTimer: 0,
      hitRadius: 0.5,
      materials: [bodyMaterial, beakMaterial, legMaterial],
      name: "Chicken",
      drops: [
        { itemId: BlockId.Chicken, min: 1, max: 1 },
        { itemId: BlockId.Feather, min: 0, max: 2 },
      ],
      attackDamage: 0,
      speed: 1.2,
      followRange: 0,
      isBoss: false,
      attackCooldown: 0,
    };
  }

  private createSheepMob(position: THREE.Vector3): Mob {
    const group = new THREE.Group();
    const bodyMaterial = this.sheepBodyMaterial.clone();
    const faceMaterial = this.pigLegMaterial.clone();

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.86, 1.28), bodyMaterial);
    body.position.set(0, 0.96, 0);
    group.add(body);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.52), faceMaterial);
    head.position.set(0, 0.9, 0.8);
    group.add(head);

    [
      [-0.28, -0.38],
      [0.28, -0.38],
      [-0.28, 0.38],
      [0.28, 0.38],
    ].forEach(([x, z]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.16), faceMaterial);
      leg.position.set(x, 0.36, z);
      group.add(leg);
    });

    const angle = Math.random() * Math.PI * 2;
    group.position.copy(position);
    return {
      kind: "sheep",
      group,
      velocity: new THREE.Vector3(),
      direction: new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)),
      wanderTimer: 0.8 + Math.random() * 2.5,
      health: 8,
      hurtTimer: 0,
      hitRadius: 0.8,
      materials: [bodyMaterial, faceMaterial],
      name: "Sheep",
      drops: [{ itemId: BlockId.Wool, min: 1, max: 2 }],
      attackDamage: 0,
      speed: 1.05,
      followRange: 0,
      isBoss: false,
      attackCooldown: 0,
    };
  }

  private spawnBossNearPlayer(): void {
    if (!this.world || this.bossSpawned || this.bossDefeated) {
      return;
    }

    for (let attempt = 0; attempt < 18; attempt += 1) {
      const angle = Math.random() * Math.PI * 2;
      const distance = 16 + Math.random() * 18;
      const x = Math.floor(this.player.state.position.x + Math.cos(angle) * distance);
      const z = Math.floor(this.player.state.position.z + Math.sin(angle) * distance);
      const y = this.world.findSpawnHeight(x, z) - 1;
      const blockBelow = this.world.getBlock(x, y - 1, z);
      if (blockBelow === BlockId.Air || blockBelow === BlockId.Water || blockBelow === BlockId.Lava) {
        continue;
      }

      const boss = this.createBossMob(new THREE.Vector3(x + 0.5, y, z + 0.5));
      this.scene.add(boss.group);
      this.mobs.push(boss);
      this.bossSpawned = true;
      return;
    }
  }

  private createBossMob(position: THREE.Vector3): Mob {
    const group = new THREE.Group();
    const bodyMaterial = this.bossBodyMaterial.clone();
    const coreMaterial = this.bossCoreMaterial.clone();

    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.4, 1.2), bodyMaterial);
    torso.position.set(0, 1.8, 0);
    group.add(torso);

    const head = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.1, 1.1), bodyMaterial);
    head.position.set(0, 3.55, 0.05);
    group.add(head);

    const core = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.3), coreMaterial);
    core.position.set(0, 1.9, 0.76);
    group.add(core);

    [
      [-0.65, 0.95],
      [0.65, 0.95],
      [-0.45, -0.95],
      [0.45, -0.95],
    ].forEach(([x, z]) => {
      const limb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.5, 0.42), bodyMaterial);
      limb.position.set(x, 0.8, z * 0.25);
      group.add(limb);
    });

    group.position.copy(position);
    return {
      kind: "boss",
      group,
      velocity: new THREE.Vector3(),
      direction: new THREE.Vector3(0, 0, 1),
      wanderTimer: 1.5,
      health: 70,
      hurtTimer: 0,
      hitRadius: 1.4,
      materials: [bodyMaterial, coreMaterial],
      name: "Nether King",
      drops: [{ itemId: BlockId.BossTrophy, min: 1, max: 1 }],
      attackDamage: 4,
      speed: 1.45,
      followRange: 20,
      isBoss: true,
      attackCooldown: 0,
    };
  }

  private clearMobs(): void {
    for (const mob of this.mobs) {
      this.scene.remove(mob.group);
      mob.materials.forEach((material) => material.dispose());
    }
    this.mobs = [];
  }

  private movePlayerToSafeSpawn(worldX: number, worldZ: number): void {
    if (!this.world) {
      return;
    }

    const safeY = this.world.findSpawnHeight(worldX, worldZ);
    this.spawnPoint.set(worldX + 0.5, safeY, worldZ + 0.5);
    this.player.respawn(this.spawnPoint);
  }

  private ensurePlayerSpawnIsOpen(): void {
    if (!this.world) {
      return;
    }

    const { x, z } = this.player.state.position;
    const baseX = Math.floor(x);
    const baseZ = Math.floor(z);
    const feetY = Math.floor(this.player.state.position.y);
    const headY = Math.floor(this.player.state.position.y + this.player.collider.height);
    const blocked =
      this.world.isSolidAt(baseX, feetY, baseZ) ||
      this.world.isSolidAt(baseX, feetY + 1, baseZ) ||
      this.world.isSolidAt(baseX, headY, baseZ);

    if (!blocked) {
      this.spawnPoint.set(x, this.player.state.position.y, z);
      return;
    }

    this.movePlayerToSafeSpawn(baseX, baseZ);
  }

  private toggleInventory(): void {
    this.resetMining();
    if (this.settingsOpen) {
      this.settingsOpen = false;
    }
    this.openedFurnaceKey = null;
    this.inventoryOpen = !this.inventoryOpen;
    this.craftingMode = this.inventoryOpen ? "player" : null;
    this.craftGridSize = 2;
    this.paused = false;
    if (this.inventoryOpen) {
      document.exitPointerLock();
      this.syncRecipe();
    } else {
      if (this.carried?.itemId) {
        addItem(this.inventory, this.carried.itemId, this.carried.count);
        this.carried = null;
      }
      this.returnCraftGridToInventory();
      void this.renderer.domElement.requestPointerLock();
    }
    this.refreshUi();
  }

  private closeInventory(): void {
    this.resetMining();
    this.inventoryOpen = false;
    this.craftingMode = null;
    this.openedFurnaceKey = null;
    this.returnCraftGridToInventory();
    if (this.carried?.itemId) {
      addItem(this.inventory, this.carried.itemId, this.carried.count);
      this.carried = null;
    }
    this.refreshUi();
    void this.renderer.domElement.requestPointerLock();
  }

  private toggleSettings(): void {
    this.resetMining();
    this.settingsOpen = !this.settingsOpen;
    this.inventoryOpen = false;
    this.craftingMode = null;
    this.openedFurnaceKey = null;
    this.paused = this.settingsOpen;
    if (this.settingsOpen) {
      document.exitPointerLock();
    }
    this.refreshUi();
  }

  private resume(): void {
    this.resetMining();
    this.paused = false;
    this.inventoryOpen = false;
    this.settingsOpen = false;
    this.craftingMode = null;
    this.openedFurnaceKey = null;
    void this.renderer.domElement.requestPointerLock();
    this.refreshUi();
  }

  private handleInventorySlotClick(index: number, rightClick: boolean): void {
    const slot = this.inventory.slots[index];
    if (!this.carried || !this.carried.itemId) {
      if (!slot.itemId) {
        return;
      }
      if (rightClick && slot.count > 1) {
        const picked = Math.ceil(slot.count / 2);
        slot.count -= picked;
        this.carried = { itemId: slot.itemId, count: picked };
        if (slot.count <= 0) {
          slot.itemId = null;
          slot.count = 0;
        }
      } else {
        this.carried = { ...slot };
        slot.itemId = null;
        slot.count = 0;
      }
    } else if (!slot.itemId) {
      if (rightClick) {
        slot.itemId = this.carried.itemId;
        slot.count = 1;
        this.carried.count -= 1;
      } else {
        slot.itemId = this.carried.itemId;
        slot.count = this.carried.count;
        this.carried.count = 0;
      }
      if (this.carried.count <= 0) {
        this.carried = null;
      }
    } else if (slot.itemId === this.carried.itemId) {
      const stackSize = BLOCK_DEFS[slot.itemId].stackSize;
      const amount = rightClick ? 1 : this.carried.count;
      const accepted = Math.min(stackSize - slot.count, amount);
      slot.count += accepted;
      this.carried.count -= accepted;
      if (this.carried.count <= 0) {
        this.carried = null;
      }
    } else if (!rightClick) {
      const swapped = { ...slot };
      slot.itemId = this.carried.itemId;
      slot.count = this.carried.count;
      this.carried = swapped;
    }
    compactInventory(this.inventory);
    this.updateHeldItem();
    this.refreshUi();
  }

  private handleCraftSlotClick(index: number, rightClick: boolean): void {
    if (index >= this.craftGridSize * this.craftGridSize) {
      return;
    }
    const item = this.craftGrid[index];
    if (!this.carried || !this.carried.itemId) {
      if (!item) {
        return;
      }
      this.craftGrid[index] = null;
      this.carried = { itemId: item, count: 1 };
    } else if (!item) {
      this.craftGrid[index] = this.carried.itemId;
      this.carried.count -= 1;
      if (this.carried.count <= 0) {
        this.carried = null;
      }
    } else if (!rightClick) {
      this.craftGrid[index] = this.carried.itemId;
      addItem(this.inventory, item, 1);
      this.carried.count -= 1;
      if (this.carried.count <= 0) {
        this.carried = null;
      }
    }
    this.syncRecipe();
    this.updateHeldItem();
    this.refreshUi();
  }

  private handleCraftResult(): void {
    if (!this.currentRecipe) {
      return;
    }
    if (!craftRecipe(this.currentRecipe, this.inventory)) {
      return;
    }
    const slotCount = this.craftGridSize * this.craftGridSize;
    for (let index = 0; index < slotCount; index += 1) {
      if (this.craftGrid[index] !== null) {
        this.craftGrid[index] = null;
      }
    }
    this.syncRecipe();
    this.refreshUi();
  }

  private returnCraftGridToInventory(): void {
    for (let index = 0; index < this.craftGrid.length; index += 1) {
      const itemId = this.craftGrid[index];
      if (itemId !== null) {
        addItem(this.inventory, itemId, 1);
        this.craftGrid[index] = null;
      }
    }
    this.syncRecipe();
  }

  private syncRecipe(): void {
    this.currentRecipe = findMatchingRecipe(this.craftGrid, this.craftGridSize);
  }

  private applySettings(settings: Settings): void {
    this.settings = settings;
    this.player.mouseSensitivity = settings.mouseSensitivity;
    if (this.world) {
      this.world.renderDistance = settings.renderDistance;
    }
    this.refreshUi();
  }

  private hostMultiplayer(payload: MultiplayerSettings): void {
    if (!this.world) {
      return;
    }
    this.multiplayerSettings = payload;
    this.multiplayerIsHost = true;
    this.multiplayerStatus = "Connecting as host...";
    this.multiplayer.connect({
      ...payload,
      isHost: true,
      seed: this.world.seed,
      modifiedChunks: this.world.serializeModifiedChunks(),
    });
    this.refreshUi();
  }

  private joinMultiplayer(payload: MultiplayerSettings): void {
    this.multiplayerSettings = payload;
    this.multiplayerIsHost = false;
    this.multiplayerStatus = "Joining room...";
    this.multiplayer.connect({
      ...payload,
      isHost: false,
      seed: this.world?.seed ?? 0,
      modifiedChunks: {},
    });
    this.refreshUi();
  }

  private disconnectMultiplayer(): void {
    this.multiplayer.disconnect();
    this.multiplayerConnected = false;
    this.multiplayerPlayerId = null;
    this.multiplayerStatus = "Offline";
    this.clearRemotePlayers();
    this.refreshUi();
  }

  private handleMultiplayerRoomState(payload: {
    playerId: string;
    roomId: string;
    seed: number;
    modifiedChunks: Record<string, number[]>;
    blockChanges: { x: number; y: number; z: number; blockId: number }[];
    players: RemotePlayerState[];
  }): void {
    this.multiplayerPlayerId = payload.playerId;
    this.multiplayerStatus = `In room ${payload.roomId}`;
    if (!this.multiplayerIsHost) {
      this.loadSharedWorld(payload.seed, payload.modifiedChunks);
    }
    this.clearRemotePlayers();
    payload.players.forEach((player) => {
      if (player.id !== payload.playerId) {
        this.handleRemotePlayerJoined(player);
      }
    });
    this.pendingRemoteBlocks.push(
      ...payload.blockChanges.map((entry) => ({
        x: entry.x,
        y: entry.y,
        z: entry.z,
        blockId: entry.blockId as BlockId,
      })),
    );
    this.refreshUi();
  }

  private loadSharedWorld(seed: number, modifiedChunks: Record<string, number[]>): void {
    this.world?.dispose();
    this.clearDroppedItems();
    this.clearMobs();
    this.clearRemotePlayers();
    this.world = new World(this.scene, seed, modifiedChunks);
    this.world.renderDistance = this.settings.renderDistance;
    this.movePlayerToSafeSpawn(0, 0);
  }

  private handleRemotePlayerJoined(player: RemotePlayerState): void {
    if (player.id === this.multiplayerPlayerId || this.remotePlayers.has(player.id)) {
      return;
    }
    const mesh = this.createRemotePlayerMesh();
    mesh.userData.playerName = player.name;
    this.remotePlayers.set(player.id, mesh);
    this.scene.add(mesh);
    this.updateRemotePlayerState(player.id, player.position, player.yaw);
  }

  private createRemotePlayerMesh(): THREE.Group {
    const group = new THREE.Group();
    const skin = new THREE.MeshLambertMaterial({ color: "#c69067", emissive: new THREE.Color("#151515") });
    const shirt = new THREE.MeshLambertMaterial({ color: "#57a9de", emissive: new THREE.Color("#101820") });
    const pants = new THREE.MeshLambertMaterial({ color: "#3052a6", emissive: new THREE.Color("#0c1020") });
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), skin);
    head.position.set(0, 1.72, 0);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.84, 0.32), shirt);
    torso.position.set(0, 1.08, 0);
    group.add(head, torso);
    [
      [-0.24, 1.08, skin],
      [0.24, 1.08, skin],
      [-0.12, 0.42, pants],
      [0.12, 0.42, pants],
    ].forEach(([x, y, material]) => {
      const limb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 0.18), material as THREE.Material);
      limb.position.set(x as number, y as number, 0);
      limb.frustumCulled = false;
      group.add(limb);
    });
    [head, torso].forEach((part) => {
      part.frustumCulled = false;
    });
    group.frustumCulled = false;
    return group;
  }

  private updateRemotePlayerState(playerId: string, position: [number, number, number], yaw: number): void {
    const player = this.remotePlayers.get(playerId);
    if (!player) {
      return;
    }
    player.position.set(position[0], position[1] - 0.9, position[2]);
    player.rotation.y = yaw;
  }

  private removeRemotePlayer(playerId: string): void {
    const player = this.remotePlayers.get(playerId);
    if (!player) {
      return;
    }
    this.scene.remove(player);
    player.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((material) => material.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    this.remotePlayers.delete(playerId);
  }

  private clearRemotePlayers(): void {
    Array.from(this.remotePlayers.keys()).forEach((playerId) => this.removeRemotePlayer(playerId));
  }

  private flushPendingRemoteBlocks(): void {
    if (!this.world || this.pendingRemoteBlocks.length === 0) {
      return;
    }

    for (let i = this.pendingRemoteBlocks.length - 1; i >= 0; i -= 1) {
      const update = this.pendingRemoteBlocks[i];
      const applied = this.world.setBlock(update.x, update.y, update.z, update.blockId, true);
      if (applied) {
        this.pendingRemoteBlocks.splice(i, 1);
      }
    }
  }

  private maybeSendMultiplayerState(elapsed: number): void {
    if (!this.multiplayerConnected || elapsed - this.lastMultiplayerSend < 0.05) {
      return;
    }
    this.lastMultiplayerSend = elapsed;
    this.multiplayer.sendPlayerState(
      [this.player.state.position.x, this.player.state.position.y, this.player.state.position.z],
      this.player.state.yaw,
      this.player.state.pitch,
    );
  }

  private async persistWorld(): Promise<void> {
    if (!this.world) {
      return;
    }
    await saveWorld({
      seed: this.world.seed,
      modifiedChunks: this.world.serializeModifiedChunks(),
      player: {
        position: [this.player.state.position.x, this.player.state.position.y, this.player.state.position.z],
        yaw: this.player.state.yaw,
        pitch: this.player.state.pitch,
        health: this.player.state.health,
        hunger: this.player.state.hunger,
        mode: "survival",
      },
      inventory: this.inventory,
      settings: this.settings,
      furnaceStates: this.furnaceStates,
      bossDefeated: this.bossDefeated,
      bossSpawned: this.bossSpawned,
    });
  }

  private getUiState(): UiState {
    const furnace = this.openedFurnaceKey ? this.getOrCreateFurnaceState(this.openedFurnaceKey) : null;
    return {
      inventory: this.inventory.slots,
      selectedHotbar: this.inventory.selectedHotbar,
      health: this.player.state.health,
      hunger: this.player.state.hunger,
      targetedBlockName: this.targetHit ? BLOCK_DEFS[this.targetHit.block].name : null,
      targetedMobName:
        this.targetedMob?.name ??
        (this.targetedRemotePlayerId ? String(this.remotePlayers.get(this.targetedRemotePlayerId)?.userData.playerName ?? "Player") : null),
      targetedPosition: this.targetHit
        ? `${this.targetHit.position.x}, ${this.targetHit.position.y}, ${this.targetHit.position.z}`
        : null,
      paused: this.paused,
      inventoryOpen: this.inventoryOpen,
      settingsOpen: this.settingsOpen,
      craftingMode: this.craftingMode,
      carried: this.carried,
      craftGrid: this.craftGrid,
      craftGridSize: this.craftGridSize,
      currentRecipe: this.currentRecipe,
      furnaceState: furnace
        ? {
            input: { ...furnace.input },
            fuel: { ...furnace.fuel },
            output: { ...furnace.output },
            burnProgress: furnace.burnDuration > 0 ? furnace.burnTime / furnace.burnDuration : 0,
            cookProgress: (() => {
              const recipe = getSmeltRecipe(furnace.input.itemId);
              return recipe ? Math.min(1, furnace.cookTime / recipe.cookTime) : 0;
            })(),
          }
        : null,
      objectiveText: this.bossDefeated
        ? "Victory! The Nether King is defeated."
        : this.bossSpawned
          ? "Defeat the Nether King to win."
          : "Survive and prepare. The Nether King appears after nightfall.",
      victory: this.bossDefeated,
      multiplayer: {
        status: this.multiplayerStatus,
        playerName: this.multiplayerSettings.playerName,
        roomId: this.multiplayerSettings.roomId,
        serverUrl: this.multiplayerSettings.serverUrl,
        connected: this.multiplayerConnected,
      },
      renderDistance: this.settings.renderDistance,
      mouseSensitivity: this.settings.mouseSensitivity,
    };
  }

  private refreshUi(): void {
    this.ui.update(this.getUiState());
  }
}
