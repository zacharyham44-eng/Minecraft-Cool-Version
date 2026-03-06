import * as THREE from "three";
import { BlockId } from "../blocks";

export type PlayerInputState = {
  forward: number;
  strafe: number;
  jump: boolean;
  sprint: boolean;
  crouch: boolean;
  mouseDeltaX: number;
  mouseDeltaY: number;
};

export type PlayerState = {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  yaw: number;
  pitch: number;
  grounded: boolean;
  health: number;
  hunger: number;
};

export class PlayerController {
  readonly camera: THREE.PerspectiveCamera;
  readonly state: PlayerState;
  readonly collider = {
    width: 0.6,
    height: 1.8,
  };
  readonly eyeHeight = 1.62;
  mouseSensitivity = 0.0022;
  private previousVerticalVelocity = 0;
  private crouchBlend = 0;

  constructor(camera: THREE.PerspectiveCamera, spawn = new THREE.Vector3(0, 42, 0)) {
    this.camera = camera;
    this.state = {
      position: spawn.clone(),
      velocity: new THREE.Vector3(),
      yaw: 0,
      pitch: 0,
      grounded: false,
      health: 20,
      hunger: 20,
    };
    this.syncCamera();
  }

  look(input: PlayerInputState): void {
    this.state.yaw -= input.mouseDeltaX * this.mouseSensitivity;
    this.state.pitch -= input.mouseDeltaY * this.mouseSensitivity;
    this.state.pitch = THREE.MathUtils.clamp(this.state.pitch, -Math.PI / 2 + 0.01, Math.PI / 2 - 0.01);
  }

  update(delta: number, input: PlayerInputState, isSolidAt: (x: number, y: number, z: number) => boolean): void {
    this.look(input);

    this.crouchBlend = THREE.MathUtils.damp(this.crouchBlend, input.crouch ? 1 : 0, 14, delta);
    const baseSpeed = input.sprint && this.state.hunger > 0 ? 7 : 4.5;
    const speed = input.crouch ? 1.9 : baseSpeed;
    const move = new THREE.Vector3(input.strafe, 0, -input.forward);
    if (move.lengthSq() > 0) {
      move.normalize();
      const yawMatrix = new THREE.Matrix4().makeRotationY(this.state.yaw);
      move.applyMatrix4(yawMatrix);
      this.state.velocity.x = move.x * speed;
      this.state.velocity.z = move.z * speed;
      if (input.sprint) {
        this.state.hunger = Math.max(0, this.state.hunger - delta * 0.18);
      }
    } else {
      this.state.velocity.x = THREE.MathUtils.damp(this.state.velocity.x, 0, 10, delta);
      this.state.velocity.z = THREE.MathUtils.damp(this.state.velocity.z, 0, 10, delta);
    }

    if (input.jump && this.state.grounded) {
      this.state.velocity.y = 6.2;
      this.state.grounded = false;
    }

    this.previousVerticalVelocity = this.state.velocity.y;
    this.state.velocity.y -= 18 * delta;
    this.moveAxis("x", this.state.velocity.x * delta, isSolidAt);
    this.moveAxis("z", this.state.velocity.z * delta, isSolidAt);
    this.moveAxis("y", this.state.velocity.y * delta, isSolidAt);
    this.syncCamera();
  }

  getViewDirection(): THREE.Vector3 {
    return new THREE.Vector3(
      -Math.sin(this.state.yaw) * Math.cos(this.state.pitch),
      Math.sin(this.state.pitch),
      -Math.cos(this.state.yaw) * Math.cos(this.state.pitch),
    ).normalize();
  }

  getFeetPosition(): THREE.Vector3 {
    return this.state.position.clone();
  }

  hurt(amount: number): void {
    this.state.health = Math.max(0, this.state.health - amount);
  }

  heal(amount: number): void {
    this.state.health = Math.min(20, this.state.health + amount);
  }

  feed(amount: number): void {
    this.state.hunger = Math.min(20, this.state.hunger + amount);
  }

  respawn(spawn: THREE.Vector3): void {
    this.state.position.copy(spawn);
    this.state.velocity.set(0, 0, 0);
    this.state.health = 20;
    this.state.hunger = 20;
    this.state.grounded = false;
    this.syncCamera();
  }

  private syncCamera(): void {
    const crouchOffset = THREE.MathUtils.lerp(0, 0.34, this.crouchBlend);
    this.camera.position.set(this.state.position.x, this.state.position.y + this.eyeHeight - crouchOffset, this.state.position.z);
    this.camera.rotation.order = "YXZ";
    this.camera.rotation.y = this.state.yaw;
    this.camera.rotation.x = this.state.pitch;
  }

  private moveAxis(axis: "x" | "y" | "z", amount: number, isSolidAt: (x: number, y: number, z: number) => boolean): void {
    if (amount === 0) {
      return;
    }

    this.state.position[axis] += amount;
    if (this.collides(isSolidAt)) {
      const direction = Math.sign(amount);
      while (this.collides(isSolidAt)) {
        this.state.position[axis] -= direction * 0.01;
      }
      if (axis === "y") {
        if (amount < 0) {
          this.state.grounded = true;
          if (this.previousVerticalVelocity < -10) {
            this.hurt(Math.floor(Math.abs(this.previousVerticalVelocity) - 9));
          }
        }
        this.state.velocity.y = 0;
      } else {
        this.state.velocity[axis] = 0;
      }
    } else if (axis === "y" && amount !== 0) {
      this.state.grounded = false;
    }
  }

  private collides(isSolidAt: (x: number, y: number, z: number) => boolean): boolean {
    const half = this.collider.width / 2;
    const minX = Math.floor(this.state.position.x - half);
    const maxX = Math.floor(this.state.position.x + half);
    const minY = Math.floor(this.state.position.y);
    const maxY = Math.floor(this.state.position.y + this.collider.height);
    const minZ = Math.floor(this.state.position.z - half);
    const maxZ = Math.floor(this.state.position.z + half);

    for (let x = minX; x <= maxX; x += 1) {
      for (let y = minY; y <= maxY; y += 1) {
        for (let z = minZ; z <= maxZ; z += 1) {
          if (isSolidAt(x, y, z)) {
            return true;
          }
        }
      }
    }
    return false;
  }
}

export function isSolidCollision(block: BlockId): boolean {
  return block !== BlockId.Air && block !== BlockId.Water && block !== BlockId.Apple;
}
