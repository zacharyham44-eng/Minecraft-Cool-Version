import { WebSocketServer } from "ws";

const port = Number(process.env.PORT || 8080);
const rooms = new Map();

function send(socket, payload) {
  if (socket.readyState === socket.OPEN) {
    socket.send(JSON.stringify(payload));
  }
}

function broadcast(room, payload, exceptId = null) {
  for (const [playerId, player] of room.players.entries()) {
    if (playerId === exceptId) {
      continue;
    }
    send(player.socket, payload);
  }
}

function getRoom(roomId, seed, modifiedChunks) {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, {
      roomId,
      seed,
      modifiedChunks: modifiedChunks || {},
      blockChanges: [],
      players: new Map(),
      nextPlayerId: 1,
      hostId: null,
    });
  }
  return rooms.get(roomId);
}

function removePlayer(room, playerId) {
  room.players.delete(playerId);
  broadcast(room, { type: "player_left", playerId });
  if (room.players.size === 0) {
    rooms.delete(room.roomId);
    return;
  }
  if (room.hostId === playerId) {
    room.hostId = room.players.keys().next().value ?? null;
  }
}

const wss = new WebSocketServer({ port });

wss.on("connection", (socket) => {
  let joinedRoom = null;
  let joinedPlayerId = null;

  socket.on("message", (raw) => {
    let message;
    try {
      message = JSON.parse(String(raw));
    } catch {
      return;
    }

    if (message.type === "join_room") {
      const roomId = String(message.roomId || "default");
      const room = getRoom(roomId, message.seed ?? 12345, message.modifiedChunks ?? {});
      const playerId = `player-${room.nextPlayerId++}`;
      const player = {
        id: playerId,
        name: String(message.playerName || "Player"),
        socket,
        position: [0, 42, 0],
        yaw: 0,
        pitch: 0,
      };
      room.players.set(playerId, player);
      if (message.isHost && !room.hostId) {
        room.hostId = playerId;
      }

      joinedRoom = room;
      joinedPlayerId = playerId;

      send(socket, {
        type: "room_state",
        playerId,
        roomId,
        seed: room.seed,
        modifiedChunks: room.modifiedChunks,
        blockChanges: room.blockChanges,
        players: Array.from(room.players.values()).map((entry) => ({
          id: entry.id,
          name: entry.name,
          position: entry.position,
          yaw: entry.yaw,
          pitch: entry.pitch,
        })),
        hostId: room.hostId,
      });

      broadcast(
        room,
        {
          type: "player_joined",
          player: {
            id: playerId,
            name: player.name,
            position: player.position,
            yaw: player.yaw,
            pitch: player.pitch,
          },
        },
        playerId,
      );
      return;
    }

    if (!joinedRoom || !joinedPlayerId) {
      return;
    }

    if (message.type === "player_state") {
      const player = joinedRoom.players.get(joinedPlayerId);
      if (!player) {
        return;
      }
      player.position = message.position;
      player.yaw = message.yaw;
      player.pitch = message.pitch;
      broadcast(joinedRoom, { type: "player_state", playerId: joinedPlayerId, position: player.position, yaw: player.yaw, pitch: player.pitch }, joinedPlayerId);
      return;
    }

    if (message.type === "block_update") {
      joinedRoom.blockChanges.push({
        x: message.x,
        y: message.y,
        z: message.z,
        blockId: message.blockId,
      });
      if (joinedRoom.blockChanges.length > 5000) {
        joinedRoom.blockChanges.splice(0, joinedRoom.blockChanges.length - 5000);
      }
      broadcast(joinedRoom, { type: "block_update", x: message.x, y: message.y, z: message.z, blockId: message.blockId }, joinedPlayerId);
      return;
    }

    if (message.type === "player_hit") {
      const target = joinedRoom.players.get(String(message.targetPlayerId));
      if (!target) {
        return;
      }
      send(target.socket, {
        type: "player_hit",
        attackerPlayerId: joinedPlayerId,
        damage: Number(message.damage || 1),
      });
    }
  });

  socket.on("close", () => {
    if (joinedRoom && joinedPlayerId) {
      removePlayer(joinedRoom, joinedPlayerId);
    }
  });
});

console.log(`Multiplayer server running on ws://0.0.0.0:${port}`);
