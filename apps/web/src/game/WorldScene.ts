import Phaser from "phaser";
import zone1ArchUrl from "../assets/game/maps/zone-1-arch.webp";
import zone1FloorUrl from "../assets/game/maps/zone-1-floor.webp";
import zone1PropsUrl from "../assets/game/maps/zone-1-props.webp";
import zone2ArchUrl from "../assets/game/maps/zone-2-arch.webp";
import zone2FloorUrl from "../assets/game/maps/zone-2-floor.webp";
import zone2PropsUrl from "../assets/game/maps/zone-2-props.webp";
import zone3FloorUrl from "../assets/game/maps/zone-3-floor.webp";
import zone3PropsUrl from "../assets/game/maps/zone-3-props.webp";
import zone4ArchUrl from "../assets/game/maps/zone-4-arch.webp";
import zone4FloorUrl from "../assets/game/maps/zone-4-floor.webp";
import zone4PropsUrl from "../assets/game/maps/zone-4-props.webp";
import zone5FloorUrl from "../assets/game/maps/zone-5-floor.webp";
import zone5PropsUrl from "../assets/game/maps/zone-5-props.webp";
import adrianWalkUrl from "../assets/game/sprites/adrian-walk.webp";
import josephineWalkUrl from "../assets/game/sprites/josephine-walk.webp";
import type { Direction, GameMountConfig, MoveVector } from "./types";
import {
  getChapterForY,
  getZoneTopY,
  MAP_WORLD_PER_TEX,
  PLAYER_DISPLAY_HEIGHT,
  PLAYER_DISPLAY_WIDTH,
  PLAYER_FRAME_HEIGHT,
  PLAYER_FRAME_WIDTH,
  PLAYER_HITBOX_HEIGHT,
  PLAYER_HITBOX_WIDTH,
  PLAYER_SPAWN,
  PLAYER_SPEED,
  resolveMovementVector,
  WORLD_COLLIDERS,
  WORLD_HEIGHT,
  WORLD_PLAYABLE_BOTTOM,
  WORLD_PROPS,
  WORLD_WIDTH,
  ZONE_HEIGHT,
  type ZoneId
} from "./worldConfig";

export const WORLD_SCENE_KEY = "world";

const FLOOR_ASSETS: readonly { zone: ZoneId; key: string; url: string }[] = [
  { zone: 1, key: "zone-1-floor", url: zone1FloorUrl },
  { zone: 2, key: "zone-2-floor", url: zone2FloorUrl },
  { zone: 3, key: "zone-3-floor", url: zone3FloorUrl },
  { zone: 4, key: "zone-4-floor", url: zone4FloorUrl },
  { zone: 5, key: "zone-5-floor", url: zone5FloorUrl }
];

const PROP_ASSETS: readonly { zone: ZoneId; key: string; url: string }[] = [
  { zone: 1, key: "zone-1-props", url: zone1PropsUrl },
  { zone: 2, key: "zone-2-props", url: zone2PropsUrl },
  { zone: 3, key: "zone-3-props", url: zone3PropsUrl },
  { zone: 4, key: "zone-4-props", url: zone4PropsUrl },
  { zone: 5, key: "zone-5-props", url: zone5PropsUrl }
];

const DOORWAY_WALLS: readonly {
  zone: ZoneId;
  key: string;
  url: string;
  worldHeight: number;
  /** Local Y threshold: player stands in front when shoes are below this, and passes underneath when stepping into the doorway */
  depthOffsetY: number;
}[] = [
  {
    zone: 1,
    key: "zone-1-arch",
    url: zone1ArchUrl,
    worldHeight: 306.28,
    depthOffsetY: 285
  },
  {
    zone: 2,
    key: "zone-2-arch",
    url: zone2ArchUrl,
    worldHeight: 539.72,
    depthOffsetY: 510
  },
  {
    zone: 4,
    key: "zone-4-arch",
    url: zone4ArchUrl,
    worldHeight: 392.51,
    depthOffsetY: 380
  }
];

const IDLE_FRAME: Record<Direction, number> = {
  down: 0,
  up: 3,
  left: 6,
  right: 9
};

const WALK_FRAMES: Record<Direction, readonly number[]> = {
  down: [1, 0, 2, 0],
  up: [4, 3, 5, 3],
  left: [7, 6, 8, 6],
  right: [10, 9, 11, 9]
};

type MovementKeys = {
  up: Phaser.Input.Keyboard.Key;
  down: Phaser.Input.Keyboard.Key;
  left: Phaser.Input.Keyboard.Key;
  right: Phaser.Input.Keyboard.Key;
};

const isInteractiveUiFocused = (): boolean => {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement)) return false;
  const tag = active.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  const role = active.getAttribute("role");
  return role === "menuitem" || role === "menu" || role === "dialog";
};

export class WorldScene extends Phaser.Scene {
  private readonly mountConfig: GameMountConfig;
  private player: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody | null =
    null;
  private arrowKeys: MovementKeys | null = null;
  private wasdKeys: MovementKeys | null = null;
  private analogVector: MoveVector = { x: 0, y: 0 };
  private facing: Direction = "up";
  private currentChapter: ZoneId = 1;
  private isPaused = false;
  private isMuted: boolean;
  private hasLoadError = false;

  constructor(config: GameMountConfig) {
    super(WORLD_SCENE_KEY);
    this.mountConfig = config;
    this.isMuted = config.isMuted;
  }

  public preload(): void {
    this.hasLoadError = false;
    this.load.on(
      Phaser.Loader.Events.FILE_LOAD_ERROR,
      this.handleFileLoadError,
      this
    );

    for (const floor of FLOOR_ASSETS) {
      this.load.image(floor.key, floor.url);
    }
    for (const propSheet of PROP_ASSETS) {
      this.load.image(propSheet.key, propSheet.url);
    }
    for (const wall of DOORWAY_WALLS) {
      this.load.image(wall.key, wall.url);
    }

    const spriteUrl =
      this.mountConfig.pov === "adrian" ? adrianWalkUrl : josephineWalkUrl;
    this.load.spritesheet("player", spriteUrl, {
      frameWidth: PLAYER_FRAME_WIDTH,
      frameHeight: PLAYER_FRAME_HEIGHT
    });
  }

  public create(): void {
    this.load.off(
      Phaser.Loader.Events.FILE_LOAD_ERROR,
      this.handleFileLoadError,
      this
    );

    if (this.hasLoadError || !this.areRequiredTexturesLoaded()) {
      this.mountConfig.callbacks.onLoadFailed?.();
      return;
    }

    // Camera shows full floor down to WORLD_HEIGHT, while physics bounds keep
    // the player's feet above the bottom HUD controls
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_PLAYABLE_BOTTOM);

    // 1. Floor + wall base layer (depth 0)
    for (const floor of FLOOR_ASSETS) {
      this.add
        .image(0, getZoneTopY(floor.zone), floor.key)
        .setOrigin(0, 0)
        .setDisplaySize(WORLD_WIDTH, ZONE_HEIGHT)
        .setDepth(0);
    }

    // 2. Y-sorted 2.5D furniture props (sliced from the 5 zone prop sheets)
    for (const prop of WORLD_PROPS) {
      const sheetKey = `zone-${prop.zone}-props`;
      const texture = this.textures.get(sheetKey);
      if (!texture.has(prop.id)) {
        texture.add(
          prop.id,
          0,
          prop.tex.x,
          prop.tex.y,
          prop.tex.width,
          prop.tex.height
        );
      }

      const worldX = prop.tex.x * MAP_WORLD_PER_TEX;
      const worldY = getZoneTopY(prop.zone) + prop.tex.y * MAP_WORLD_PER_TEX;
      const worldW = prop.tex.width * MAP_WORLD_PER_TEX;
      const worldH = prop.tex.height * MAP_WORLD_PER_TEX;

      this.add
        .image(worldX, worldY, sheetKey, prop.id)
        .setOrigin(0, 0)
        .setDisplaySize(worldW, worldH)
        .setDepth(prop.depthY);
    }

    // 3. Doorway wall layers — player stands in front of walls in the room,
    //    then smoothly passes underneath the doorframe once stepping into the opening
    for (const wall of DOORWAY_WALLS) {
      const topY = getZoneTopY(wall.zone);
      this.add
        .image(0, topY, wall.key)
        .setOrigin(0, 0)
        .setDisplaySize(WORLD_WIDTH, wall.worldHeight)
        .setDepth(topY + wall.depthOffsetY);
    }

    // 4. Static Arcade Physics obstacle boxes
    const obstacles = this.physics.add.staticGroup();
    for (const rect of WORLD_COLLIDERS) {
      const zone = this.add.zone(
        rect.x + rect.width / 2,
        rect.y + rect.height / 2,
        rect.width,
        rect.height
      );
      this.physics.add.existing(zone, true);
      obstacles.add(zone);
    }

    // 5. Player sprite with tight shoe-level hitbox for 2.5D depth
    this.registerWalkAnimations();

    this.player = this.physics.add.sprite(
      PLAYER_SPAWN.x,
      PLAYER_SPAWN.y,
      "player",
      IDLE_FRAME[this.facing]
    );
    this.player.setDisplaySize(PLAYER_DISPLAY_WIDTH, PLAYER_DISPLAY_HEIGHT);
    this.player.setCollideWorldBounds(true);

    // Body size/offset are in unscaled source frame coordinates (128x256)
    const scaleX = PLAYER_DISPLAY_WIDTH / PLAYER_FRAME_WIDTH;
    const scaleY = PLAYER_DISPLAY_HEIGHT / PLAYER_FRAME_HEIGHT;
    const bodyW = PLAYER_HITBOX_WIDTH / scaleX;
    const bodyH = PLAYER_HITBOX_HEIGHT / scaleY;
    this.player.body.setSize(bodyW, bodyH);
    this.player.body.setOffset(
      (PLAYER_FRAME_WIDTH - bodyW) / 2,
      PLAYER_FRAME_HEIGHT - bodyH - 4
    );
    this.player.setDepth(this.player.body.bottom);

    this.physics.add.collider(this.player, obstacles);

    // 6. Keyboard controls (Arrows + WASD; enableCapture=false so UI navigation stays intact)
    if (this.input.keyboard) {
      const { KeyCodes } = Phaser.Input.Keyboard;
      this.arrowKeys = {
        up: this.input.keyboard.addKey(KeyCodes.UP, false),
        down: this.input.keyboard.addKey(KeyCodes.DOWN, false),
        left: this.input.keyboard.addKey(KeyCodes.LEFT, false),
        right: this.input.keyboard.addKey(KeyCodes.RIGHT, false)
      };
      this.wasdKeys = {
        up: this.input.keyboard.addKey(KeyCodes.W, false),
        down: this.input.keyboard.addKey(KeyCodes.S, false),
        left: this.input.keyboard.addKey(KeyCodes.A, false),
        right: this.input.keyboard.addKey(KeyCodes.D, false)
      };
    }

    // 7. Smooth camera follow fitted cleanly to the 1080-unit corridor width
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.startFollow(this.player, true, 0.14, 0.14);
    this.applyCameraZoom(this.scale.width);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.handleResize, this);

    this.sound.mute = this.isMuted;

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.load.off(
        Phaser.Loader.Events.FILE_LOAD_ERROR,
        this.handleFileLoadError,
        this
      );
      this.scale.off(Phaser.Scale.Events.RESIZE, this.handleResize, this);
    });

    this.mountConfig.callbacks.onReady?.();
  }

  public update(): void {
    if (!this.player) return;

    if (this.isPaused) {
      this.stopPlayerMotion();
      return;
    }

    const allowKeyboard = !isInteractiveUiFocused();
    const input = {
      up:
        allowKeyboard &&
        (Boolean(this.arrowKeys?.up.isDown) ||
          Boolean(this.wasdKeys?.up.isDown)),
      down:
        allowKeyboard &&
        (Boolean(this.arrowKeys?.down.isDown) ||
          Boolean(this.wasdKeys?.down.isDown)),
      left:
        allowKeyboard &&
        (Boolean(this.arrowKeys?.left.isDown) ||
          Boolean(this.wasdKeys?.left.isDown)),
      right:
        allowKeyboard &&
        (Boolean(this.arrowKeys?.right.isDown) ||
          Boolean(this.wasdKeys?.right.isDown))
    };

    const { vx, vy, facing } = resolveMovementVector(
      input,
      PLAYER_SPEED,
      this.analogVector
    );
    this.player.body.setVelocity(vx, vy);

    if (facing !== null) {
      this.facing = facing;
      this.player.anims.play(`walk-${facing}`, true);
    } else {
      this.player.anims.stop();
      this.player.setFrame(IDLE_FRAME[this.facing]);
    }

    // Keep player depth synced to shoe bottom for 2.5D overlap behind/in front of props
    this.player.setDepth(this.player.body.bottom);

    const nextChapter = getChapterForY(this.player.body.bottom);
    if (nextChapter !== this.currentChapter) {
      this.currentChapter = nextChapter;
      this.mountConfig.callbacks.onChapterChanged?.(nextChapter);
    }
  }

  public setMoveVector(vector: MoveVector): void {
    this.analogVector = vector;
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
    if (paused) {
      this.analogVector = { x: 0, y: 0 };
      this.stopPlayerMotion();
    }
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.sound) {
      this.sound.mute = muted;
    }
  }

  private stopPlayerMotion(): void {
    if (!this.player) return;
    this.player.body.setVelocity(0, 0);
    this.player.anims.stop();
    this.player.setFrame(IDLE_FRAME[this.facing]);
  }

  private registerWalkAnimations(): void {
    const directions: readonly Direction[] = ["down", "up", "left", "right"];
    for (const dir of directions) {
      const key = `walk-${dir}`;
      if (this.anims.exists(key)) continue;
      this.anims.create({
        key,
        frames: WALK_FRAMES[dir].map((frame) => ({ key: "player", frame })),
        frameRate: 7,
        repeat: -1
      });
    }
  }

  private handleFileLoadError(): void {
    this.hasLoadError = true;
  }

  private areRequiredTexturesLoaded(): boolean {
    const requiredKeys = [
      ...FLOOR_ASSETS.map((asset) => asset.key),
      ...PROP_ASSETS.map((asset) => asset.key),
      ...DOORWAY_WALLS.map((asset) => asset.key),
      "player"
    ];

    return requiredKeys.every(
      (key) =>
        this.textures.exists(key) && this.textures.get(key).key !== "__MISSING"
    );
  }

  private handleResize(gameSize: Phaser.Structs.Size): void {
    this.applyCameraZoom(gameSize.width);
  }

  private applyCameraZoom(viewportWidth: number): void {
    if (!this.cameras?.main || viewportWidth <= 0) return;
    this.cameras.main.setZoom(viewportWidth / WORLD_WIDTH);
  }
}
