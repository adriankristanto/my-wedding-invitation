import {
  Guide,
  guideTargets,
  proposalHint,
  type GuideAction,
  type GuideState
} from "./guide";
import { GuideMarker } from "./GuideMarker";
import { walkPath } from "./navigation";
import { StoryMarkers } from "./StoryMarkers";
import { blocksGameKeyboard } from "./keyboard";
import { RedThreadEffect } from "./redThread/RedThreadEffect";
import speechUrl from "../assets/game/story/speech.webp?no-inline";
import { mapArtwork } from "./memoryArt";
import promptUrl from "../assets/game/story/prompt.webp?no-inline";
import adrianSmileUrl from "../assets/game/story/adrian-smile.webp";
import josephineSmileUrl from "../assets/game/story/josephine-smile.webp";
import adrianUrl from "../assets/game/story/portrait.webp";
import josephineUrl from "../assets/game/story/partner-josephine.webp";
import {
  createCallTrigger,
  chooseGuestSpots,
  collectibleEncounter,
  guestFootprint,
  getLandmarks,
  landmarkDepth,
  nearestEncounter,
  tappedEncounters,
  partner,
  partnerEncounter,
  partnerFootprint,
  proposalEncounter,
  getStoryTriggers,
  type Encounter
} from "./story";
import Phaser from "phaser";
import zone1ArchUrl from "../assets/game/maps/zone-1-arch.webp?no-inline";
import zone1FloorUrl from "../assets/game/maps/zone-1-floor.webp";
import zone1PropsUrl from "../assets/game/maps/zone-1-props.webp";
import officeArchUrl from "../assets/game/maps/zone-2-adrian-arch.webp?no-inline";
import officeFloorUrl from "../assets/game/maps/zone-2-adrian-floor.webp?no-inline";
import officePropsUrl from "../assets/game/maps/zone-2-adrian-props.webp";
import zone2ArchUrl from "../assets/game/maps/zone-2-arch.webp";
import zone2FloorUrl from "../assets/game/maps/zone-2-floor.webp";
import zone2PropsUrl from "../assets/game/maps/zone-2-props.webp";
import zone3FloorUrl from "../assets/game/maps/zone-3-floor.webp";
import zone3PropsUrl from "../assets/game/maps/zone-3-props.webp";
import zone4ArchUrl from "../assets/game/maps/zone-4-arch.webp";
import zone4FloorUrl from "../assets/game/maps/zone-4-floor.webp?no-inline";
import zone4PropsUrl from "../assets/game/maps/zone-4-props.webp";
import zone5FloorUrl from "../assets/game/maps/zone-5-floor.webp";
import zone5PropsUrl from "../assets/game/maps/zone-5-props.webp";
import adrianWalkUrl from "../assets/game/sprites/adrian-walk.webp";
import josephineWalkUrl from "../assets/game/sprites/josephine-walk.webp";
import type { Direction, GameMountConfig, MoveVector, StoryPov } from "./types";
import {
  doorwayGeometry,
  getChapterForY,
  getPlayerFrameHitbox,
  getZoneTopY,
  MAP_WORLD_PER_TEX,
  PLAYER_DISPLAY_HEIGHT,
  PLAYER_DISPLAY_WIDTH,
  PLAYER_FRAME_HEIGHT,
  PLAYER_FRAME_WIDTH,
  PLAYER_SPAWN,
  PLAYER_SPEED,
  resolveMovementVector,
  getWorldLayout,
  WORLD_HEIGHT,
  WORLD_PLAYABLE_BOTTOM,
  WORLD_WIDTH,
  type WorldRect,
  type MovementInput,
  ZONE_HEIGHT,
  ZONE_COUNT,
  type ZoneId
} from "./worldConfig";

export const WORLD_SCENE_KEY = "world";

function getMap(pov: StoryPov) {
  const layout = getWorldLayout(pov);
  const office =
    pov === "adrian"
      ? { floor: officeFloorUrl, props: officePropsUrl, arch: officeArchUrl }
      : { floor: zone2FloorUrl, props: zone2PropsUrl, arch: zone2ArchUrl };
  const floors: readonly { zone: ZoneId; key: string; url: string }[] = [
    { zone: 1, key: "zone-1-floor", url: zone1FloorUrl },
    { zone: 2, key: "zone-2-floor", url: office.floor },
    { zone: 3, key: "zone-3-floor", url: zone3FloorUrl },
    { zone: 4, key: "zone-4-floor", url: zone4FloorUrl },
    { zone: 5, key: "zone-5-floor", url: zone5FloorUrl }
  ];

  const sheets: readonly { zone: ZoneId; key: string; url: string }[] = [
    { zone: 1, key: "zone-1-props", url: zone1PropsUrl },
    { zone: 2, key: "zone-2-props", url: office.props },
    { zone: 3, key: "zone-3-props", url: zone3PropsUrl },
    { zone: 4, key: "zone-4-props", url: zone4PropsUrl },
    { zone: 5, key: "zone-5-props", url: zone5PropsUrl }
  ];

  const walls: readonly {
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
      worldHeight: doorwayGeometry[1].height,
      depthOffsetY: doorwayGeometry[1].height
    },
    {
      zone: 2,
      key: "zone-2-arch",
      url: office.arch,
      ...layout.officeWall
    },
    {
      zone: 4,
      key: "zone-4-arch",
      url: zone4ArchUrl,
      worldHeight: doorwayGeometry[4].height,
      depthOffsetY: doorwayGeometry[4].height
    }
  ];

  return {
    ...layout,
    floors,
    walls,
    textures: [...floors, ...sheets, ...walls]
  };
}

// The first viewport can extend into the second map on tall phones.
const INITIAL_ZONE_COUNT = 2;

const IDLE_FRAME: Record<Direction, number> = {
  down: 0,
  up: 3,
  left: 6,
  right: 9
};

const WALK_FPS = 7;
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

const proposalPromptY = partner.y - 350;

export class WorldScene extends Phaser.Scene {
  private readonly map: ReturnType<typeof getMap>;
  private readonly landmarks: ReturnType<typeof getLandmarks>;
  private readonly mountConfig: GameMountConfig;
  private player: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody | null =
    null;
  private arrowKeys: MovementKeys | null = null;
  private wasdKeys: MovementKeys | null = null;
  private analogVector: MoveVector = { x: 0, y: 0 };
  private facing: Direction = "up";
  private readonly obstacles: WorldRect[] = [];
  private route: MoveVector[] = [];
  private destination?: Phaser.GameObjects.Graphics;
  private stalled = 0;
  private stepDistance = 0;
  private currentChapter: ZoneId = 1;
  private thread?: RedThreadEffect;
  private proposalPrompt?: Phaser.GameObjects.Image;
  private isPaused = false;
  private isMuted: boolean;
  private readonly encounters = new Map<Encounter, Phaser.GameObjects.Image>();
  private walkingTo?: Encounter;
  private pendingTap?: {
    event: PointerEvent;
    point: MoveVector;
    target?: Encounter;
  };
  private loadingGuests = 0;
  private readonly prompts = new Map<Encounter, Phaser.GameObjects.Image>();
  private nearby: Encounter | null = null;
  private readonly guide = new Guide();
  private guideState?: GuideState;
  private guideMarker?: GuideMarker;
  private markers?: StoryMarkers;
  private pendingNotes: ReturnType<typeof getStoryTriggers>;
  private readonly checkCall = createCallTrigger();
  private hasLoadError = false;
  private loadedThrough: ZoneId = INITIAL_ZONE_COUNT;
  private mapLoad: "idle" | "loading" | "failed" = "idle";
  private showingMapWait = false;

  constructor(config: GameMountConfig) {
    super(WORLD_SCENE_KEY);
    this.mountConfig = config;
    this.map = getMap(config.pov);
    this.pendingNotes = getStoryTriggers(config.pov, this.map.props);
    this.landmarks = getLandmarks(config.pov);
    this.isMuted = config.isMuted;
  }

  public preload(): void {
    this.hasLoadError = false;
    this.load.on(
      Phaser.Loader.Events.FILE_LOAD_ERROR,
      this.handleFileLoadError,
      this
    );

    for (const { zone, key, url } of this.map.textures) {
      if (zone <= INITIAL_ZONE_COUNT) this.load.image(key, url);
    }

    for (const { id } of this.landmarks) {
      this.load.image(id, mapArtwork(id, this.mountConfig.pov));
    }
    this.load.image("prompt", promptUrl);
    if (this.mountConfig.guestNpcs.length) this.load.image("speech", speechUrl);
    this.load.image(
      "partner",
      this.mountConfig.pov === "adrian" ? josephineUrl : adrianUrl
    );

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
      this.mountConfig.callbacks.onLoadFailed?.("assets");
      return;
    }

    for (const { zone } of this.map.floors) {
      if (zone <= INITIAL_ZONE_COUNT) this.drawZone(zone);
    }

    // Static Arcade Physics obstacle boxes
    const obstacles = this.physics.add.staticGroup();
    for (const rect of this.map.colliders) {
      this.addObstacle(obstacles, rect);
    }

    // Player sprite with tight shoe-level hitbox for 2.5D depth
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
    const frameHitbox = getPlayerFrameHitbox();
    this.player.body.setSize(frameHitbox.width, frameHitbox.height);
    this.player.body.setOffset(frameHitbox.offsetX, frameHitbox.offsetY);
    this.player.setDepth(this.player.body.bottom);

    this.physics.add.collider(this.player, obstacles);

    this.addStory(obstacles);
    this.guideMarker = new GuideMarker(this);
    this.destination = this.add
      .graphics()
      .setDepth(2)
      .lineStyle(13, 0xffffff, 0.95)
      .strokeCircle(0, 0, 32)
      .lineStyle(7, 0xb32b40)
      .strokeCircle(0, 0, 32)
      .fillStyle(0xb32b40)
      .fillCircle(0, 0, 10)
      .setVisible(false);
    this.listenForTaps();
    this.thread = new RedThreadEffect(this);

    // Keyboard controls (Arrows + WASD; enableCapture=false so UI navigation stays intact)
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

    // Smooth camera follow fitted cleanly to the 1080-unit corridor width
    this.updateMapBounds();
    this.cameras.main.startFollow(this.player, true, 0.14, 0.14);
    this.applyCameraZoom(this.scale.width);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.handleResize, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.load.off(
        Phaser.Loader.Events.FILE_LOAD_ERROR,
        this.handleFileLoadError,
        this
      );
      this.load.off(Phaser.Loader.Events.COMPLETE, this.finishZone, this);
      this.scale.off(Phaser.Scale.Events.RESIZE, this.handleResize, this);
    });

    this.mountConfig.callbacks.onReady?.();
  }

  public update(_time: number, delta: number): void {
    if (!this.player) return;

    if (this.isPaused) {
      this.stopPlayerMotion();
      return;
    }

    this.prepareNextZone();
    const allowKeyboard = !blocksGameKeyboard(document.activeElement);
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

    let movement = resolveMovementVector(
      input,
      PLAYER_SPEED,
      this.analogVector
    );
    if (this.route.length) {
      if (movement.facing) this.cancelWalk();
      else movement = this.followRoute(delta, input);
    }
    const { vx, vy, facing } = movement;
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
    // Two shoe contacts per four-frame walk cycle. Use resolved movement
    // so pushing against a wall can't generate steps.
    const body = this.player.body;
    const travelled = Math.hypot(body.deltaX(), body.deltaY());
    this.stepDistance = travelled > 0 ? this.stepDistance + travelled : 0;
    const stride = (PLAYER_SPEED * 2) / WALK_FPS;
    if (this.stepDistance >= stride) {
      this.stepDistance %= stride;
      if (!this.isMuted) this.mountConfig.callbacks.onFootstep?.(nextChapter);
    }
    if (nextChapter !== this.currentChapter) {
      this.currentChapter = nextChapter;
      this.mountConfig.callbacks.onChapterChanged?.(nextChapter);
    }
    this.checkStory(this.player.body.center.x, this.player.body.bottom);
    this.updateGuide(delta, travelled > 0.1);
    this.thread?.update(
      delta,
      { x: this.player.x, y: this.player.y },
      nextChapter,
      this.nearby?.target.kind === "proposal",
      this.guideState?.step === "thread"
    );
  }

  // Keep collision and story coordinates stable. Only the artwork is streamed.
  // Move the top boundary after every layer of the next zone is visible.
  private updateMapBounds(): void {
    const top = getZoneTopY(this.loadedThrough);
    // Leave room for the chapter label and retry control above the sprite
    // when the camera reaches the edge of the loaded world.
    // Once the restaurant is loaded its counter is the only upper boundary.
    const limit = top === 0 ? 0 : top + 3 * PLAYER_DISPLAY_HEIGHT;
    this.physics.world.setBounds(
      0,
      limit,
      WORLD_WIDTH,
      WORLD_PLAYABLE_BOTTOM - limit
    );
    this.cameras.main.setBounds(0, top, WORLD_WIDTH, WORLD_HEIGHT - top);
  }

  private prepareNextZone(): void {
    if (this.loadedThrough === ZONE_COUNT || !this.player) return;
    if (
      this.mapLoad === "idle" &&
      this.loadedThrough < this.currentChapter + 2
    ) {
      this.loadNextZone();
    }
    if (this.mapLoad !== "loading") return;
    const nearBoundary =
      this.player.body.y <
      this.physics.world.bounds.top + PLAYER_DISPLAY_HEIGHT;
    if (nearBoundary !== this.showingMapWait) {
      this.showingMapWait = nearBoundary;
      this.mountConfig.callbacks.onMapNotice?.(
        nearBoundary ? { status: "loading" } : null
      );
    }
  }

  private loadNextZone(): void {
    this.mapLoad = "loading";
    const next = this.loadedThrough + 1;
    for (const { zone, key, url } of this.map.textures) {
      if (zone === next && !this.textures.exists(key))
        this.load.image(key, url);
    }
    // Keep the smile optional so a missing expression cannot block the proposal.
    if (next === ZONE_COUNT && !this.textures.exists("partner-smile")) {
      this.load.image(
        "partner-smile",
        this.mountConfig.pov === "adrian" ? josephineSmileUrl : adrianSmileUrl,
        { responseType: "blob", maxRetries: 0, timeout: 4000 }
      );
    }
    this.load.once(Phaser.Loader.Events.COMPLETE, this.finishZone, this);
    this.load.start();
  }

  private finishZone(): void {
    const next = (this.loadedThrough + 1) as ZoneId;
    this.showingMapWait = false;
    if (
      this.map.textures.some(
        ({ zone, key }) => zone === next && !this.textures.exists(key)
      )
    ) {
      this.mapLoad = "failed";
      this.mountConfig.callbacks.onMapNotice?.({
        status: "failed",
        retry: () => {
          if (this.mapLoad !== "failed" || !this.scene.isActive()) return;
          this.mountConfig.callbacks.onMapNotice?.(null);
          this.loadNextZone();
        }
      });
      return;
    }
    this.drawZone(next);
    this.loadedThrough = next;
    this.updateMapBounds();
    this.mapLoad = "idle";
    this.mountConfig.callbacks.onMapNotice?.(null);
  }

  private drawZone(zone: ZoneId): void {
    // 1. Floor + wall base layer (depth 0)
    for (const floor of this.map.floors) {
      if (floor.zone !== zone) continue;
      this.add
        .image(0, getZoneTopY(floor.zone), floor.key)
        .setOrigin(0, 0)
        .setDisplaySize(WORLD_WIDTH, ZONE_HEIGHT)
        .setDepth(0);
    }

    // 2. Y-sorted 2.5D furniture props (sliced from the 5 zone prop sheets)
    for (const prop of this.map.props) {
      if (prop.zone !== zone) continue;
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
    for (const wall of this.map.walls) {
      if (wall.zone !== zone) continue;
      const topY = getZoneTopY(wall.zone);
      this.add
        .image(0, topY, wall.key)
        .setOrigin(0, 0)
        .setDisplaySize(WORLD_WIDTH, wall.worldHeight)
        .setDepth(topY + wall.depthOffsetY);
    }
  }

  private addObstacle(
    obstacles: Phaser.Physics.Arcade.StaticGroup,
    rect: WorldRect
  ): void {
    this.obstacles.push(rect);
    const zone = this.add.zone(
      rect.x + rect.width / 2,
      rect.y + rect.height / 2,
      rect.width,
      rect.height
    );
    this.physics.add.existing(zone, true);
    obstacles.add(zone);
  }

  private addStory(obstacles: Phaser.Physics.Arcade.StaticGroup): void {
    for (const landmark of this.landmarks) {
      const encounter = collectibleEncounter(landmark);
      const item = this.add.image(encounter.x, encounter.y, landmark.id);
      item.setScale(landmark.width / item.width);
      item.setDepth(
        landmarkDepth(landmark, item.displayHeight, this.map.props)
      );
      this.float(item);
      this.encounters.set(encounter, item);
    }

    this.markers = new StoryMarkers(this);
    const unsubscribe = this.mountConfig.watchDiscoveries((ids) => {
      this.pendingNotes = this.pendingNotes.filter((source) =>
        source.ids.some((id) => !ids.includes(id))
      );
      for (const [encounter, item] of this.encounters) {
        const { target } = encounter;
        if (target.kind !== "collectible" || !ids.includes(target.id)) continue;
        this.tweens.killTweensOf(item);
        item.setY(encounter.y);
        this.encounters.delete(encounter);
        if (this.walkingTo === encounter) this.cancelWalk();
        if (this.nearby === encounter) {
          this.nearby = null;
          this.mountConfig.callbacks.onInteractionChanged?.(null);
        }
      }
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, unsubscribe);
    this.events.once(Phaser.Scenes.Events.DESTROY, unsubscribe);

    const { x, y } = partner;
    const partnerSprite = this.add
      .image(x, y, "partner")
      .setOrigin(0.5, 1)
      .setDepth(y);
    partnerSprite.setScale(300 / partnerSprite.height);
    const prompt = this.add.image(x, proposalPromptY, "prompt").setDepth(y + 1);
    this.float(prompt);
    this.proposalPrompt = prompt;
    this.prompts.set(partnerEncounter, prompt);
    this.addObstacle(obstacles, partnerFootprint);
    this.encounters.set(partnerEncounter, partnerSprite);
    this.encounters.set(proposalEncounter, partnerSprite);

    // Optional avatars decode independently. One broken image cannot delay
    // the map or cause a load error. Detach listeners on scene shutdown.
    const guestSpots = chooseGuestSpots();
    this.mountConfig.guestNpcs.forEach((src, index) => {
      const spot = guestSpots[index];
      if (!spot) return;
      const image = new Image(142, 384);
      this.loadingGuests++;
      image.onerror = () => {
        this.loadingGuests--;
      };
      image.onload = () => {
        this.loadingGuests--;
        const key = "guest-" + index;
        if (!this.textures.addImage(key, image)) return;
        this.addObstacle(obstacles, guestFootprint(spot));
        // An avatar can finish loading in the middle of a walk.
        const goal = this.route.at(-1);
        if (goal) this.walkTo(goal, this.walkingTo);
        const avatar = this.add
          .image(spot.x, spot.y, key)
          .setOrigin(0.5, 1)
          .setDisplaySize(100, 270)
          .setDepth(spot.y);
        const guest: Encounter = {
          ...spot,
          radius: 164,
          target: { kind: "npc", index }
        };
        this.prompts.set(
          guest,
          this.add.image(spot.x, spot.y - 300, "speech").setDepth(spot.y + 1)
        );
        this.encounters.set(guest, avatar);
      };
      const detach = () => {
        image.onload = image.onerror = null;
      };
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, detach);
      this.events.once(Phaser.Scenes.Events.DESTROY, detach);
      image.src = src;
    });
  }

  private float(image: Phaser.GameObjects.Image): void {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    this.tweens.add({
      targets: image,
      y: image.y - 18,
      duration: 950,
      ease: "Sine.easeInOut",
      yoyo: true,
      repeat: -1
    });
  }

  public guideAction(action: GuideAction) {
    this.guide.action(action);
  }

  private updateGuide(delta: number, moved: boolean) {
    if (!this.player || !this.guideMarker) return;
    const { zoom, worldView } = this.cameras.main;
    const { center, bottom } = this.player.body;
    const { collectible, npc } =
      this.guideState?.active === false
        ? {}
        : guideTargets(
            this.encounters.keys(),
            this.nearby,
            center.x,
            bottom,
            (candidate) => {
              const y =
                this.prompts.get(candidate)?.y ??
                this.encounters.get(candidate)!.y;
              return (
                y >= worldView.top + 102 / zoom &&
                y <= worldView.bottom - 126 / zoom
              );
            }
          );
    const item = collectible === "offscreen" ? undefined : collectible;
    const guest = npc === "offscreen" ? undefined : npc;
    const camera =
      item?.target.kind === "collectible" && item.target.id === "camera";
    const compact = worldView.height * zoom < 400;
    const walkHintY = Math.max(
      worldView.top + (compact ? 87 : 126) / zoom,
      this.player.y - Math.min(385, worldView.height * 0.28)
    );
    const canPropose = this.nearby?.target.kind === "proposal";
    const atPartner = walkHintY <= partnerFootprint.y + partnerFootprint.height;
    const state = this.guide.update(delta, {
      moved,
      guest: guest
        ? true
        : npc === "offscreen" || this.loadingGuests > 0
          ? "offscreen"
          : false,
      collectible: item
        ? camera
          ? "camera"
          : "collectible"
        : collectible === "offscreen"
          ? "offscreen"
          : null,
      proposal:
        canPropose || atPartner
          ? proposalHint(
              this.proposalPrompt?.visible
                ? (proposalPromptY - worldView.top) * zoom
                : undefined,
              worldView.height * zoom,
              canPropose
            )
          : null
    });
    if (this.guideState !== state) {
      this.guideState = state;
      this.mountConfig.callbacks.onGuide?.(state);
      if (state.step === "thread") this.thread?.prompt();
    }
    const marker = this.guideMarker;
    marker.clear();
    if (state.step === "move") {
      marker.tap(
        WORLD_WIDTH / 2,
        walkHintY,
        (compact ? 13 : 18) / zoom,
        zoom,
        this.time.now,
        compact
      );
    }
    const target =
      state.step === "npc"
        ? guest
        : state.step === "camera" || state.step === "collectible"
          ? item
          : state.step === "partner"
            ? partnerEncounter
            : undefined;
    if (target) {
      const prompt = this.prompts.get(target);
      const sprite = prompt?.visible ? prompt : this.encounters.get(target);
      if (sprite)
        marker.tap(
          sprite.x,
          sprite.y,
          Math.max(18 / zoom, sprite.displayWidth * 0.6),
          zoom,
          this.time.now
        );
    }
  }

  private checkStory(x: number, y: number): void {
    for (let i = this.pendingNotes.length - 1; i >= 0; i--) {
      const trigger = this.pendingNotes[i];
      if (!trigger || y > trigger.y) continue;
      this.pendingNotes.splice(i, 1);
      this.markers?.discover(trigger, this.time.now);
      const view = this.cameras.main.worldView;
      this.mountConfig.callbacks.onLoreUnlocked?.(trigger.ids, {
        x: (trigger.x - view.left) / view.width,
        y: (trigger.y - view.top) / view.height
      });
    }
    this.markers?.draw(
      this.pendingNotes,
      this.cameras.main.worldView,
      this.time.now
    );
    const call = this.checkCall(y);
    if (call) {
      this.cancelWalk();
      this.mountConfig.callbacks.onInteract?.(call);
      return;
    }
    // The floating marker would otherwise cover the player's face behind the partner.
    this.proposalPrompt?.setVisible(
      y >= partner.y || Math.abs(x - partner.x) >= 90
    );
    // Reach the selected target even if another guest is closer to the player.
    const selected =
      this.walkingTo &&
      nearestEncounter(tappedEncounters(this.walkingTo), x, y);
    const nearest = selected ?? nearestEncounter(this.encounters.keys(), x, y);
    if (nearest !== this.nearby) {
      if (
        nearest?.target.kind === "proposal" &&
        this.textures.exists("partner-smile")
      ) {
        this.encounters.get(nearest)?.setTexture("partner-smile");
      } else if (this.nearby?.target.kind === "proposal") {
        this.encounters.get(this.nearby)?.setTexture("partner");
      }
      this.nearby = nearest;
      this.mountConfig.callbacks.onInteractionChanged?.(
        nearest?.target ?? null
      );
    }
    if (!this.route.length) this.walkingTo = undefined;
    if (selected) {
      this.cancelWalk();
      this.stopPlayerMotion();
      this.interact(selected);
    }
  }

  public triggerInteract(): void {
    if (this.isPaused || !this.nearby) return;
    this.cancelWalk();
    this.interact(this.nearby);
  }

  private interact(encounter: Encounter) {
    const { target } = encounter;
    if (target.kind !== "video-call") this.guide.action(target.kind);
    this.mountConfig.callbacks.onInteract?.(target);
  }

  public setMoveVector(vector: MoveVector): void {
    if (!this.isPaused) this.analogVector = vector;
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
    this.input?.keyboard?.resetKeys();
    if (paused) {
      this.guideMarker?.clear();
      this.pendingTap = undefined;
      this.cancelWalk();
      this.analogVector = { x: 0, y: 0 };
      this.stopPlayerMotion();
    }
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
  }

  private listenForTaps() {
    // Listen on the canvas only. HUD gestures and dialog dismissals never
    // start a walk, even if their controls disappear during the tap.
    const canvas = this.game.canvas;
    const cancel = () => {
      this.pendingTap = undefined;
    };
    const start = (e: PointerEvent) => {
      cancel();
      if (this.isPaused || !e.isPrimary || e.button !== 0) return;
      // The camera can scroll during a press. Resolve the original world
      // point and sprite now, but wait for a valid release before walking.
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const point = this.cameras.main.getWorldPoint(
        ((e.clientX - rect.left) * this.scale.width) / rect.width,
        ((e.clientY - rect.top) * this.scale.height) / rect.height
      );
      const mark = this.guideMarker?.centerAt(point);
      if (mark && this.guideState?.step === "move") {
        // The final walk marker can sit inside the partner's collision box.
        // Aim the player's feet at the aisle approach to avoid a detour.
        this.pendingTap = {
          event: e,
          point: { x: mark.x, y: Math.max(mark.y, proposalEncounter.y) }
        };
      } else {
        this.pendingTap = {
          event: e,
          point,
          target: this.targetAt(mark ?? point)
        };
      }
    };
    const move = (e: PointerEvent) => {
      const first = this.pendingTap?.event;
      if (
        first &&
        (first.pointerId !== e.pointerId ||
          Math.hypot(e.clientX - first.clientX, e.clientY - first.clientY) > 12)
      )
        cancel();
    };
    const end = (e: PointerEvent) => {
      move(e);
      const tap = this.pendingTap;
      cancel();
      if (
        this.isPaused ||
        !tap ||
        (tap.target && !this.encounters.has(tap.target))
      )
        return;
      this.walkTo(tap.point, tap.target);
    };
    const blur = () => {
      cancel();
      this.cancelWalk();
    };
    canvas.addEventListener("pointerdown", start);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", cancel);
    window.addEventListener("blur", blur);
    const detach = () => {
      canvas.removeEventListener("pointerdown", start);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", end);
      canvas.removeEventListener("pointercancel", cancel);
      window.removeEventListener("blur", blur);
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, detach);
    this.events.once(Phaser.Scenes.Events.DESTROY, detach);
  }

  private targetAt(point: MoveVector) {
    // Use the displayed sprite (including float), with forgiving touch
    // padding. Prefer the actual artwork over a neighbouring padded area.
    const padding = 10 / this.cameras.main.zoom;
    let hit: Encounter | undefined;
    let best = Infinity;
    for (const [encounter, image] of this.encounters) {
      if (encounter === proposalEncounter) continue;
      for (const sprite of [image, this.prompts.get(encounter)]) {
        if (!sprite?.visible) continue;
        const bounds = sprite.getBounds();
        const dx = Math.max(
          0,
          Math.abs(point.x - bounds.centerX) - bounds.width / 2
        );
        const dy = Math.max(
          0,
          Math.abs(point.y - bounds.centerY) - bounds.height / 2
        );
        const gap = Math.hypot(dx, dy);
        if (gap <= padding && gap < best) {
          hit = encounter;
          best = gap;
        }
      }
    }
    return hit;
  }

  private walkTo(point: MoveVector, target?: Encounter) {
    if (!this.player) return;
    this.cancelWalk();
    const { center, bottom } = this.player.body;
    const choices = target && tappedEncounters(target);
    this.route = walkPath(
      { x: center.x, y: bottom },
      target ?? point,
      this.obstacles,
      this.physics.world.bounds.top,
      choices ? ({ x, y }) => !!nearestEncounter(choices, x, y, 6) : undefined
    );
    const goal = this.route.at(-1);
    if (goal) {
      this.walkingTo = target;
      this.destination?.setPosition(goal.x, goal.y).setVisible(true);
    }
  }

  private cancelWalk() {
    this.walkingTo = undefined;
    this.route = [];
    this.stalled = 0;
    this.destination?.setVisible(false);
  }

  private followRoute(delta: number, input: MovementInput) {
    const body = this.player!.body;
    const idle = resolveMovementVector(input);
    // Stop rather than walking in place if physics blocks the route.
    this.stalled =
      Math.hypot(body.deltaX(), body.deltaY()) < 0.1 ? this.stalled + delta : 0;
    if (this.stalled > 400) {
      this.cancelWalk();
      return idle;
    }
    while (this.route.length) {
      const next = this.route[0]!;
      const x = next.x - body.center.x,
        y = next.y - body.bottom;
      const length = Math.hypot(x, y);
      if (length > 4) {
        const speed = Math.min(
          PLAYER_SPEED,
          (length * 1000) / Math.max(17, delta)
        );
        return resolveMovementVector(input, speed, {
          x: x / length,
          y: y / length
        });
      }
      this.route.shift();
    }
    this.destination?.setVisible(false);
    return idle;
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
        frameRate: WALK_FPS,
        repeat: -1
      });
    }
  }

  private handleFileLoadError(): void {
    this.hasLoadError = true;
  }

  private areRequiredTexturesLoaded(): boolean {
    const requiredKeys = [
      ...this.map.textures
        .filter(({ zone }) => zone <= INITIAL_ZONE_COUNT)
        .map((asset) => asset.key),
      "partner",
      "prompt",
      ...this.landmarks.map(({ id }) => id),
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
