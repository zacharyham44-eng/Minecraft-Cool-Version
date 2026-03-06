type JoinPayload = {
  serverUrl: string;
  roomId: string;
  playerName: string;
  isHost: boolean;
  seed: number;
  modifiedChunks: Record<string, number[]>;
};

export type RemotePlayerState = {
  id: string;
  name: string;
  position: [number, number, number];
  yaw: number;
  pitch: number;
};

type ClientEvents = {
  onOpen: () => void;
  onClose: () => void;
  onRoomState: (payload: {
    playerId: string;
    roomId: string;
    seed: number;
    modifiedChunks: Record<string, number[]>;
    blockChanges: { x: number; y: number; z: number; blockId: number }[];
    players: RemotePlayerState[];
  }) => void;
  onPlayerJoined: (player: RemotePlayerState) => void;
  onPlayerLeft: (playerId: string) => void;
  onPlayerState: (playerId: string, state: Omit<RemotePlayerState, "id" | "name">) => void;
  onBlockUpdate: (update: { x: number; y: number; z: number; blockId: number }) => void;
  onPlayerHit: (payload: { attackerPlayerId: string; damage: number }) => void;
};

export class MultiplayerClient {
  private socket: WebSocket | null = null;

  constructor(private readonly events: ClientEvents) {}

  connect(payload: JoinPayload): void {
    this.disconnect();
    this.socket = new WebSocket(payload.serverUrl);

    this.socket.addEventListener("open", () => {
      this.events.onOpen();
      this.socket?.send(
        JSON.stringify({
          type: "join_room",
          roomId: payload.roomId,
          playerName: payload.playerName,
          isHost: payload.isHost,
          seed: payload.seed,
          modifiedChunks: payload.modifiedChunks,
        }),
      );
    });

    this.socket.addEventListener("close", () => this.events.onClose());
    this.socket.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data));
      switch (message.type) {
        case "room_state":
          this.events.onRoomState(message);
          break;
        case "player_joined":
          this.events.onPlayerJoined(message.player);
          break;
        case "player_left":
          this.events.onPlayerLeft(message.playerId);
          break;
        case "player_state":
          this.events.onPlayerState(message.playerId, {
            position: message.position,
            yaw: message.yaw,
            pitch: message.pitch,
          });
          break;
        case "block_update":
          this.events.onBlockUpdate(message);
          break;
        case "player_hit":
          this.events.onPlayerHit(message);
          break;
      }
    });
  }

  disconnect(): void {
    this.socket?.close();
    this.socket = null;
  }

  sendPlayerState(position: [number, number, number], yaw: number, pitch: number): void {
    this.socket?.send(JSON.stringify({ type: "player_state", position, yaw, pitch }));
  }

  sendBlockUpdate(x: number, y: number, z: number, blockId: number): void {
    this.socket?.send(JSON.stringify({ type: "block_update", x, y, z, blockId }));
  }

  sendPlayerHit(targetPlayerId: string, damage: number): void {
    this.socket?.send(JSON.stringify({ type: "player_hit", targetPlayerId, damage }));
  }
}
