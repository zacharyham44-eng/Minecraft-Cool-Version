import { BLOCK_DEFS, BlockId, HOTBAR_SIZE, getAtlasDataUrl, getItemIconPosition } from "../game/blocks";
import type { InventorySlot } from "../game/inventory/inventory";
import type { Recipe } from "../game/crafting/recipes";

type CarriedSlot = InventorySlot | null;

export type UiState = {
  inventory: InventorySlot[];
  selectedHotbar: number;
  health: number;
  hunger: number;
  targetedBlockName: string | null;
  targetedMobName: string | null;
  targetedPosition: string | null;
  paused: boolean;
  inventoryOpen: boolean;
  settingsOpen: boolean;
  craftingMode: "player" | "table" | "furnace" | null;
  carried: CarriedSlot;
  craftGrid: (BlockId | null)[];
  craftGridSize: 2 | 3;
  currentRecipe: Recipe | null;
  furnaceState: {
    input: InventorySlot;
    fuel: InventorySlot;
    output: InventorySlot;
    burnProgress: number;
    cookProgress: number;
  } | null;
  objectiveText: string;
  victory: boolean;
  multiplayer: {
    status: string;
    playerName: string;
    roomId: string;
    serverUrl: string;
    connected: boolean;
  };
  renderDistance: number;
  mouseSensitivity: number;
};

export type UiCallbacks = {
  onResume: () => void;
  onSlotClick: (index: number, rightClick: boolean) => void;
  onCraftSlotClick: (index: number, rightClick: boolean) => void;
  onCraftResultClick: () => void;
  onFurnaceSlotClick: (slot: "input" | "fuel", rightClick: boolean) => void;
  onFurnaceOutputClick: () => void;
  onHotbarSelect: (index: number) => void;
  onCloseInventory: () => void;
  onApplySettings: (settings: { renderDistance: number; mouseSensitivity: number }) => void;
  onMultiplayerHost: (payload: { serverUrl: string; roomId: string; playerName: string }) => void;
  onMultiplayerJoin: (payload: { serverUrl: string; roomId: string; playerName: string }) => void;
  onMultiplayerDisconnect: () => void;
  onSaveNow: () => void;
  onEatSelected: () => void;
};

function itemLabel(itemId: BlockId | null): string {
  if (itemId === null) {
    return "";
  }
  return BLOCK_DEFS[itemId].name;
}

function itemIconStyle(itemId: BlockId | null): string {
  const icon = getItemIconPosition(itemId);
  if (!icon) {
    return "";
  }
  return [
    `--icon-x:-${icon.x}px`,
    `--icon-y:-${icon.y}px`,
    `--atlas-w:${icon.width}px`,
    `--atlas-h:${icon.height}px`,
  ].join(";");
}

function slotMarkup(slot: InventorySlot, selected = false, big = false): string {
  const name = itemLabel(slot.itemId);
  return `
    <div class="slot ${selected ? "selected" : ""} ${big ? "slot-big" : ""}" data-item-name="${name}">
      <span class="slot-icon ${slot.itemId === null ? "item-icon-empty" : ""}" style="${itemIconStyle(slot.itemId)}"></span>
      <span class="slot-count">${slot.count > 1 ? slot.count : ""}</span>
    </div>
  `;
}

function meterMarkup(value: number, kind: "heart" | "hunger"): string {
  const full = Math.floor(value / 2);
  const half = value % 2 >= 1 ? 1 : 0;
  return Array.from({ length: 10 }, (_, index) => {
    const state = index < full ? "full" : index === full && half ? "half" : "empty";
    return `<span class="${kind} ${kind}-${state}"></span>`;
  }).join("");
}

export class GameUi {
  readonly root: HTMLDivElement;
  readonly hud: HTMLDivElement;
  readonly hotbar: HTMLDivElement;
  readonly status: HTMLDivElement;
  readonly crosshair: HTMLDivElement;
  readonly modal: HTMLDivElement;
  readonly inventoryPanel: HTMLDivElement;
  readonly craftPanel: HTMLDivElement;
  readonly settingsPanel: HTMLDivElement;
  readonly pausePanel: HTMLDivElement;
  readonly carriedEl: HTMLDivElement;

  private state: UiState;
  private callbacks: UiCallbacks;
  private lastRenderKey = "";

  constructor(parent: HTMLElement, initialState: UiState, callbacks: UiCallbacks) {
    this.state = initialState;
    this.callbacks = callbacks;
    this.root = document.createElement("div");
    this.root.className = "game-ui";
    this.root.style.setProperty("--item-atlas-url", `url("${getAtlasDataUrl()}")`);
    this.root.innerHTML = `
      <div class="crosshair">+</div>
      <div class="hud">
        <div class="status minecraft-hud-panel"></div>
        <div class="hotbar"></div>
      </div>
      <div class="modal hidden">
        <div class="pause-panel hidden"></div>
        <div class="inventory-panel hidden"></div>
        <div class="settings-panel hidden"></div>
      </div>
      <div class="carried hidden"></div>
    `;

    this.crosshair = this.root.querySelector(".crosshair") as HTMLDivElement;
    this.hud = this.root.querySelector(".hud") as HTMLDivElement;
    this.hotbar = this.root.querySelector(".hotbar") as HTMLDivElement;
    this.status = this.root.querySelector(".status") as HTMLDivElement;
    this.modal = this.root.querySelector(".modal") as HTMLDivElement;
    this.pausePanel = this.root.querySelector(".pause-panel") as HTMLDivElement;
    this.inventoryPanel = this.root.querySelector(".inventory-panel") as HTMLDivElement;
    this.craftPanel = this.inventoryPanel;
    this.settingsPanel = this.root.querySelector(".settings-panel") as HTMLDivElement;
    this.carriedEl = this.root.querySelector(".carried") as HTMLDivElement;
    parent.appendChild(this.root);

    window.addEventListener("mousemove", (event) => {
      this.carriedEl.style.left = `${event.clientX + 12}px`;
      this.carriedEl.style.top = `${event.clientY + 12}px`;
    });

    this.render();
  }

  update(nextState: UiState): void {
    const nextRenderKey = this.createRenderKey(nextState);
    this.state = nextState;
    if (nextRenderKey === this.lastRenderKey) {
      return;
    }
    this.lastRenderKey = nextRenderKey;
    this.render();
  }

  private createRenderKey(state: UiState): string {
    const inventoryKey = state.inventory
      .map((slot) => `${slot.itemId ?? "empty"}:${slot.count}`)
      .join("|");
    const carriedKey = state.carried ? `${state.carried.itemId ?? "empty"}:${state.carried.count}` : "none";
    const craftKey = state.craftGrid.map((itemId) => itemId ?? "empty").join("|");
    const recipeKey = state.currentRecipe?.id ?? "none";
    const targetKey = `${state.targetedBlockName ?? "none"}@${state.targetedPosition ?? "none"}`;
    const mobKey = state.targetedMobName ?? "none";

    return [
      inventoryKey,
      state.selectedHotbar,
      state.health.toFixed(2),
      state.hunger.toFixed(2),
      targetKey,
      mobKey,
      state.paused,
      state.inventoryOpen,
      state.settingsOpen,
      state.craftingMode ?? "none",
      carriedKey,
      craftKey,
      state.craftGridSize,
      recipeKey,
      state.furnaceState?.input.itemId ?? "no-furnace",
      state.furnaceState?.input.count ?? 0,
      state.furnaceState?.fuel.itemId ?? "no-furnace",
      state.furnaceState?.fuel.count ?? 0,
      state.furnaceState?.output.itemId ?? "no-furnace",
      state.furnaceState?.output.count ?? 0,
      state.furnaceState?.burnProgress.toFixed(2) ?? "0",
      state.furnaceState?.cookProgress.toFixed(2) ?? "0",
      state.objectiveText,
      state.victory,
      state.multiplayer.status,
      state.multiplayer.playerName,
      state.multiplayer.roomId,
      state.multiplayer.serverUrl,
      state.multiplayer.connected,
      state.renderDistance,
      state.mouseSensitivity.toFixed(4),
    ].join(";");
  }

  private render(): void {
    this.renderStatus();
    this.renderHotbar();
    this.renderPausePanel();
    this.renderInventoryPanel();
    this.renderSettingsPanel();
    this.renderCarried();

    const showModal = this.state.paused || this.state.inventoryOpen || this.state.settingsOpen;
    this.modal.classList.toggle("hidden", !showModal);
    this.pausePanel.classList.toggle("hidden", !this.state.paused);
    this.inventoryPanel.classList.toggle("hidden", !this.state.inventoryOpen);
    this.settingsPanel.classList.toggle("hidden", !this.state.settingsOpen);
    this.crosshair.classList.toggle("hidden", this.state.inventoryOpen || this.state.settingsOpen);
  }

  private renderStatus(): void {
    const target = this.state.targetedMobName
      ? this.state.targetedMobName
      : this.state.targetedBlockName
        ? `${this.state.targetedBlockName} ${this.state.targetedPosition ?? ""}`.trim()
        : "No target";
    this.status.innerHTML = `
      <div class="hud-meters">
        <div class="hud-meter-row hearts-row">${meterMarkup(Math.round(this.state.health), "heart")}</div>
        <div class="hud-meter-row hunger-row">${meterMarkup(Math.round(this.state.hunger), "hunger")}</div>
      </div>
      <div>Target: ${target}</div>
      <div>Objective: ${this.state.objectiveText}</div>
      <div>Multiplayer: ${this.state.multiplayer.status}</div>
      <div>WASD move, left click mine/attack, right click use/place, Ctrl crouch, E inventory</div>
    `;
  }

  private renderHotbar(): void {
    this.hotbar.innerHTML = "";
    for (let index = 0; index < HOTBAR_SIZE; index += 1) {
      const wrapper = document.createElement("button");
      wrapper.className = "slot-button hotbar-button";
      wrapper.innerHTML = slotMarkup(this.state.inventory[index], index === this.state.selectedHotbar);
      wrapper.addEventListener("click", () => this.callbacks.onHotbarSelect(index));
      this.hotbar.appendChild(wrapper);
    }
  }

  private renderPausePanel(): void {
    this.pausePanel.innerHTML = `
      <div class="minecraft-window pause-window">
        <h2>${this.state.victory ? "You Win" : "Game Menu"}</h2>
        <p>${this.state.victory ? "The Nether King has fallen. You beat the world." : "Resume to keep exploring the world."}</p>
        <div class="panel-actions">
          <button data-action="resume">${this.state.victory ? "Keep Playing" : "Back to Game"}</button>
          <button data-action="save">Save World</button>
          <button data-action="eat">Eat Selected</button>
        </div>
      </div>
    `;
    this.pausePanel.querySelector('[data-action="resume"]')?.addEventListener("click", () => this.callbacks.onResume());
    this.pausePanel.querySelector('[data-action="save"]')?.addEventListener("click", () => this.callbacks.onSaveNow());
    this.pausePanel.querySelector('[data-action="eat"]')?.addEventListener("click", () => this.callbacks.onEatSelected());
  }

  private renderInventoryPanel(): void {
    const isTable = this.state.craftingMode === "table";
    const isFurnace = this.state.craftingMode === "furnace";
    const gridCount = this.state.craftGridSize * this.state.craftGridSize;
    const recipeOutput = this.state.currentRecipe
      ? slotMarkup({ itemId: this.state.currentRecipe.output.itemId, count: this.state.currentRecipe.output.count }, false, true)
      : slotMarkup({ itemId: null, count: 0 }, false, true);
    const furnace = this.state.furnaceState;

    this.inventoryPanel.innerHTML = `
      <div class="minecraft-window inventory-window ${isTable ? "crafting-table-window" : isFurnace ? "furnace-window" : "player-inventory-window"}">
        <button class="window-close" data-action="close">X</button>
        <div class="window-title">${isTable ? "Crafting" : isFurnace ? "Furnace" : "Inventory"}</div>
        ${
          isFurnace
            ? `
              <div class="furnace-layout">
                <button class="slot-button furnace-slot" data-action="furnace-input">${slotMarkup(
                  furnace?.input ?? { itemId: null, count: 0 },
                  false,
                  true,
                )}</button>
                <div class="furnace-progress-column">
                  <div class="furnace-fire"><span style="height:${Math.round((furnace?.burnProgress ?? 0) * 14)}px"></span></div>
                  <div class="furnace-arrow"><span style="width:${Math.round((furnace?.cookProgress ?? 0) * 22)}px"></span></div>
                </div>
                <button class="slot-button furnace-slot" data-action="furnace-output">${slotMarkup(
                  furnace?.output ?? { itemId: null, count: 0 },
                  false,
                  true,
                )}</button>
                <button class="slot-button furnace-slot" data-action="furnace-fuel">${slotMarkup(
                  furnace?.fuel ?? { itemId: null, count: 0 },
                  false,
                  true,
                )}</button>
              </div>
            `
            : isTable
            ? `
              <div class="table-craft-layout">
                <div class="craft-grid craft-grid-3" data-grid="craft"></div>
                <div class="craft-arrow"></div>
                <button class="slot-button craft-result-slot" data-action="craft">${recipeOutput}</button>
              </div>
            `
            : `
              <div class="inventory-top-layout">
                <div class="player-preview">
                  <div class="player-preview-figure">
                    <span class="steve-head"></span>
                    <span class="steve-arm steve-arm-left"></span>
                    <span class="steve-arm steve-arm-right"></span>
                    <span class="steve-torso"></span>
                    <span class="steve-leg steve-leg-left"></span>
                    <span class="steve-leg steve-leg-right"></span>
                  </div>
                </div>
                <div class="player-craft-panel">
                  <div class="craft-grid craft-grid-2" data-grid="craft"></div>
                  <div class="craft-arrow"></div>
                  <button class="slot-button craft-result-slot" data-action="craft">${recipeOutput}</button>
                </div>
              </div>
            `
        }
        <div class="section-label">Inventory</div>
        <div class="inventory-main-grid"></div>
        <div class="section-label hotbar-label">Hotbar</div>
        <div class="inventory-hotbar-grid"></div>
        <div class="inventory-hover-label" data-hover-label></div>
      </div>
    `;

    this.inventoryPanel.querySelector('[data-action="close"]')?.addEventListener("click", () => this.callbacks.onCloseInventory());
    if (isFurnace) {
      this.inventoryPanel.querySelector('[data-action="furnace-input"]')?.addEventListener("click", () => this.callbacks.onFurnaceSlotClick("input", false));
      this.inventoryPanel.querySelector('[data-action="furnace-input"]')?.addEventListener("contextmenu", (event) => {
        event.preventDefault();
        this.callbacks.onFurnaceSlotClick("input", true);
      });
      this.inventoryPanel.querySelector('[data-action="furnace-fuel"]')?.addEventListener("click", () => this.callbacks.onFurnaceSlotClick("fuel", false));
      this.inventoryPanel.querySelector('[data-action="furnace-fuel"]')?.addEventListener("contextmenu", (event) => {
        event.preventDefault();
        this.callbacks.onFurnaceSlotClick("fuel", true);
      });
      this.inventoryPanel.querySelector('[data-action="furnace-output"]')?.addEventListener("click", () => this.callbacks.onFurnaceOutputClick());
    } else {
      this.inventoryPanel.querySelector('[data-action="craft"]')?.addEventListener("click", () => this.callbacks.onCraftResultClick());
    }

    const craftGrid = this.inventoryPanel.querySelector('[data-grid="craft"]') as HTMLDivElement | null;
    if (craftGrid) {
      for (let index = 0; index < gridCount; index += 1) {
        const button = document.createElement("button");
        button.className = "slot-button inventory-slot craft-slot";
        const itemId = this.state.craftGrid[index];
        button.innerHTML = slotMarkup({ itemId, count: itemId === null ? 0 : 1 }, false, true);
        button.addEventListener("click", () => this.callbacks.onCraftSlotClick(index, false));
        button.addEventListener("contextmenu", (event) => {
          event.preventDefault();
          this.callbacks.onCraftSlotClick(index, true);
        });
        craftGrid.appendChild(button);
      }
    }

    const inventoryMain = this.inventoryPanel.querySelector(".inventory-main-grid") as HTMLDivElement;
    for (let index = 9; index < this.state.inventory.length; index += 1) {
      const button = document.createElement("button");
      button.className = "slot-button inventory-slot";
      button.innerHTML = slotMarkup(this.state.inventory[index], false, true);
      button.addEventListener("click", () => this.callbacks.onSlotClick(index, false));
      button.addEventListener("contextmenu", (event) => {
        event.preventDefault();
        this.callbacks.onSlotClick(index, true);
      });
      inventoryMain.appendChild(button);
    }

    const inventoryHotbar = this.inventoryPanel.querySelector(".inventory-hotbar-grid") as HTMLDivElement;
    for (let index = 0; index < HOTBAR_SIZE; index += 1) {
      const button = document.createElement("button");
      button.className = "slot-button inventory-slot";
      button.innerHTML = slotMarkup(this.state.inventory[index], index === this.state.selectedHotbar, true);
      button.addEventListener("click", () => this.callbacks.onSlotClick(index, false));
      button.addEventListener("contextmenu", (event) => {
        event.preventDefault();
        this.callbacks.onSlotClick(index, true);
      });
      inventoryHotbar.appendChild(button);
    }

    this.bindHoverLabels(this.inventoryPanel);
  }

  private renderSettingsPanel(): void {
    this.settingsPanel.innerHTML = `
      <div class="minecraft-window settings-window">
        <h2>Settings</h2>
        <label>
          Render distance
          <input type="range" min="2" max="8" step="1" value="${this.state.renderDistance}" data-setting="renderDistance" />
        </label>
        <label>
          Mouse sensitivity
          <input type="range" min="0.001" max="0.005" step="0.0002" value="${this.state.mouseSensitivity}" data-setting="mouseSensitivity" />
        </label>
        <div class="panel-actions">
          <button data-action="apply">Apply</button>
          <button data-action="host">${this.state.multiplayer.connected ? "Reconnect Host" : "Host Game"}</button>
          <button data-action="join">Join Game</button>
          <button data-action="disconnect">Disconnect</button>
          <button data-action="resume">Resume</button>
        </div>
        <label>
          Player name
          <input type="text" value="${this.state.multiplayer.playerName}" data-setting="playerName" />
        </label>
        <label>
          Room code
          <input type="text" value="${this.state.multiplayer.roomId}" data-setting="roomId" />
        </label>
        <label>
          Server URL
          <input type="text" value="${this.state.multiplayer.serverUrl}" data-setting="serverUrl" />
        </label>
        <div class="multiplayer-status">Multiplayer: ${this.state.multiplayer.status}</div>
      </div>
    `;

    this.settingsPanel.querySelector('[data-action="apply"]')?.addEventListener("click", () => {
      const renderDistance = Number((this.settingsPanel.querySelector('[data-setting="renderDistance"]') as HTMLInputElement).value);
      const mouseSensitivity = Number((this.settingsPanel.querySelector('[data-setting="mouseSensitivity"]') as HTMLInputElement).value);
      this.callbacks.onApplySettings({ renderDistance, mouseSensitivity });
    });
    const getMultiplayerPayload = () => ({
      playerName: (this.settingsPanel.querySelector('[data-setting="playerName"]') as HTMLInputElement).value.trim() || "Player",
      roomId: (this.settingsPanel.querySelector('[data-setting="roomId"]') as HTMLInputElement).value.trim() || "default",
      serverUrl: (this.settingsPanel.querySelector('[data-setting="serverUrl"]') as HTMLInputElement).value.trim() || "ws://localhost:8080",
    });
    this.settingsPanel.querySelector('[data-action="host"]')?.addEventListener("click", () => this.callbacks.onMultiplayerHost(getMultiplayerPayload()));
    this.settingsPanel.querySelector('[data-action="join"]')?.addEventListener("click", () => this.callbacks.onMultiplayerJoin(getMultiplayerPayload()));
    this.settingsPanel.querySelector('[data-action="disconnect"]')?.addEventListener("click", () => this.callbacks.onMultiplayerDisconnect());
    this.settingsPanel.querySelector('[data-action="resume"]')?.addEventListener("click", () => this.callbacks.onResume());
  }

  private renderCarried(): void {
    if (!this.state.carried || !this.state.carried.itemId || this.state.carried.count <= 0) {
      this.carriedEl.classList.add("hidden");
      this.carriedEl.innerHTML = "";
      return;
    }
    this.carriedEl.classList.remove("hidden");
    this.carriedEl.innerHTML = slotMarkup(this.state.carried, false, true);
  }

  private bindHoverLabels(container: HTMLElement): void {
    const label = container.querySelector("[data-hover-label]") as HTMLDivElement | null;
    if (!label) {
      return;
    }

    container.querySelectorAll<HTMLElement>("[data-item-name]").forEach((slot) => {
      slot.addEventListener("mouseenter", () => {
        const name = slot.dataset.itemName ?? "";
        label.textContent = name;
        label.classList.toggle("visible", name.length > 0);
      });
      slot.addEventListener("mouseleave", () => {
        label.textContent = "";
        label.classList.remove("visible");
      });
    });
  }
}
