import { DEFAULT_KEY_BINDINGS, parseKeyBindings, type KeyBindings } from "./key-bindings";
import { MAX_PLAYER_SPEED_STAT,MIN_PLAYER_SPEED_STAT, PALADIN_STATS } from "./stats";

/** The player's options (plan V63). Read the graphics and sound switches through the two resolvers below. */

export { MAX_PLAYER_SPEED_STAT, MIN_PLAYER_SPEED_STAT };
/** Percent of today's loudness, whole steps (DC-V63-22). */
export const MIN_VOLUME_PERCENT = 0;
export const MAX_VOLUME_PERCENT = 100;

export const ROTATION_SPEEDS = ["slow", "normal", "fast"] as const;
export type RotationSpeed = (typeof ROTATION_SPEEDS)[number];

const DEFAULT_GRAPHICS = {
  allEffects: true,
  screenShake: true,
  weaponBeam: true,
  particles: true,
  projectileGlow: true,
  playerStatuses: true,
  screenFlashes: true,
  damageNumbers: true,
  healthBars: true,
  animatedBackground: true,
  phaseBanner: true,
};

const DEFAULT_SOUNDS = {
  volumePercent: MAX_VOLUME_PERCENT,
  muted: false,
  music: true,
  allEffects: true,
  almostHit: true,
  hitOnEnemy: true,
  hitOnPlayer: true,
  enemyShots: true,
  lowHealthHeartbeat: true,
};

export type GraphicsOptions = Readonly<Record<keyof typeof DEFAULT_GRAPHICS, boolean>>;
export type SoundOptions = Readonly<
  { volumePercent: number } & Record<Exclude<keyof typeof DEFAULT_SOUNDS, "volumePercent">, boolean>
>;

export type GameOptions = Readonly<{
  openOnStartup: boolean;
  playerSpeedStat: number;
  startCountdown: boolean;
  cameraRotationSpeed: RotationSpeed;
  graphics: GraphicsOptions;
  sounds: SoundOptions;
  keys: KeyBindings;
}>;

export const DEFAULT_GAME_OPTIONS: GameOptions = {
  openOnStartup: true,
  playerSpeedStat: PALADIN_STATS.speed,
  startCountdown: true,
  cameraRotationSpeed: "normal",
  graphics: DEFAULT_GRAPHICS,
  sounds: DEFAULT_SOUNDS,
  keys: DEFAULT_KEY_BINDINGS,
};

type Fields = Record<string, unknown>;

const fieldsOf = (value: unknown): Fields =>
  typeof value === "object" && value !== null ? (value as Fields) : {};

const flag = (value: unknown, fallback: boolean): boolean => (typeof value === "boolean" ? value : fallback);

const whole = (value: unknown, min: number, max: number, fallback: number): number =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max ? value : fallback;

const flags = <T extends Record<string, boolean>>(value: unknown, defaults: T): T => {
  const fields = fieldsOf(value);
  return Object.fromEntries(Object.entries(defaults).map(([key, fallback]) => [key, flag(fields[key], fallback)])) as T;
};

/** Each field is checked alone: a missing or invalid one takes its default, unknown ones are dropped. */
export function parseGameOptions(value: unknown): GameOptions {
  const fields = fieldsOf(value);
  const defaults = DEFAULT_GAME_OPTIONS;
  const sounds = fieldsOf(fields.sounds);
  const { volumePercent, ...switches } = DEFAULT_SOUNDS;
  return {
    openOnStartup: flag(fields.openOnStartup, defaults.openOnStartup),
    playerSpeedStat: whole(fields.playerSpeedStat, MIN_PLAYER_SPEED_STAT, MAX_PLAYER_SPEED_STAT, defaults.playerSpeedStat),
    startCountdown: flag(fields.startCountdown, defaults.startCountdown),
    cameraRotationSpeed: ROTATION_SPEEDS.find((speed) => speed === fields.cameraRotationSpeed) ?? defaults.cameraRotationSpeed,
    graphics: flags(fields.graphics, DEFAULT_GRAPHICS),
    sounds: {
      volumePercent: whole(sounds.volumePercent, MIN_VOLUME_PERCENT, MAX_VOLUME_PERCENT, volumePercent),
      ...flags(sounds, switches),
    },
    keys: parseKeyBindings(fields.keys),
  };
}

/** The graphics switches as drawn: "All effects" off overrides all but damage numbers and health bars (DC-V63-20). */
export function shownGraphics({ graphics }: GameOptions): GraphicsOptions {
  if (graphics.allEffects) return graphics;
  const off = Object.fromEntries(Object.keys(graphics).map((key) => [key, false])) as GraphicsOptions;
  return { ...off, damageNumbers: graphics.damageNumbers, healthBars: graphics.healthBars };
}

/** The sounds as played: "All effects" off silences every effect and leaves the music (DC-V63-23). */
export function heardSounds({ sounds }: GameOptions): SoundOptions {
  if (sounds.allEffects) return sounds;
  return {
    ...sounds,
    almostHit: false,
    hitOnEnemy: false,
    hitOnPlayer: false,
    enemyShots: false,
    lowHealthHeartbeat: false,
  };
}
