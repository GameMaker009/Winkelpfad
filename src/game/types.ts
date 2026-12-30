export type Vec3 = [number, number, number];

export type DimensionId = 'real' | 'alt' | 'both';

export type TileStyle =
  | 'stone'
  | 'stair'
  | 'pillar'
  | 'accent'
  | 'shadow'
  | 'button'
  | 'portal'
  | 'teleporter'
  | 'dimgate'
  | 'blue'
  | 'secret';

export type DecorType = 'arch' | 'lantern' | 'tree' | 'obelisk' | 'dome' | 'fence' | 'banner' | 'column';

export interface TileDef {
  id: string;
  pos: Vec3;
  normal?: Vec3;
  dim?: DimensionId;
  style?: TileStyle;
  /** Optional column extrusion depth beneath the tile surface (in grid units) */
  height?: number;
  /** Links tile to a rotatable blue group or slidable yellow group */
  group?: string;
  /** Tile appears/rises when this button ID is active (or inactive if inverted) */
  hiddenUntil?: string;
  /** If true, hides when button is active instead of showing */
  hideWhenActive?: boolean;
  /** Teleporter pair identifier */
  pairId?: string;
  /** Color index (0 = emerald, 1 = violet, 2 = coral) for teleporter visual differentiation */
  pairColor?: number;
  /** Button identifier emitted when pressed */
  buttonId?: string;
  /** Whether button latches permanently once stepped/boxed on */
  latch?: boolean;
  /** Explicit physical neighbor tile IDs (for stairs, ramps, or wrapped corners) */
  links?: string[];
  /** True if part of the Shadow Twin realm */
  isShadow?: boolean;
  /** Optional architectural decoration placed along edge */
  decor?: DecorType;
  /** Rotation in quarter turns (0..3) for decor */
  decorRot?: number;
  /** Visual tint override */
  tint?: string;
}

export interface RotatorDef {
  id: string;
  pivot: Vec3;
  /** Axis of rotation ('y' vertical spindle, 'x', or 'z') */
  axis?: 'x' | 'y' | 'z';
  /** Number of 90-degree stops (usually 4) */
  stops?: number;
  initialStep?: number;
  /** Optional dimension visibility */
  dim?: DimensionId;
  /** Position of the interactive brass crank dial handle */
  handleOffset?: Vec3;
  /** If true, cannot be rotated while player stands on it (false by default: player rides it!) */
  lockWithPlayer?: boolean;
}

export interface BoxDef {
  id: string;
  tileId: string;
  dim?: DimensionId;
}

export interface JewelDef {
  id: string;
  tileId: string;
  isShadow?: boolean;
  dim?: DimensionId;
}

export interface EasterEggDef {
  id: string;
  tileId: string;
  name: string;
  whisper: string;
  dim?: DimensionId;
  isShadow?: boolean;
}

/**
 * Optical illusion link between two tiles that become visually adjacent
 * when the camera looks from a specific direction (yaw, pitch).
 */
export interface IllusionLinkDef {
  id: string;
  fromId: string;
  toId: string;
  /** Canonical viewing direction FROM camera TO scene (normalized automatically) */
  viewDir: Vec3;
  /** Optional angular dot tolerance (default ~0.955, ~17 deg cone) */
  minDot?: number;
  /** Optional dimension restriction */
  dim?: DimensionId;
  /** Label shown in whisper when illusion first clicks into place */
  label?: string;
  /** True if this illusion angle leads to a hidden trophy (skipped by Tipp auto-align and whisper label) */
  isSecret?: boolean;
}

export interface LevelPalette {
  skyTop: string;
  skyBottom: string;
  fog: string;
  stoneTop: string;
  stoneSideA: string;
  stoneSideB: string;
  accent: string;
  blueBlock: string;
  yellowBlock: string;
  shadowTop: string;
  shadowSide: string;
  altSkyTop?: string;
  altSkyBottom?: string;
  altStoneTop?: string;
  altStoneSide?: string;
  lightWarm: string;
  hemiSky: string;
  hemiGround: string;
  isDark?: boolean;
}

export interface CameraPreset {
  label: string;
  yaw: number;   // radians around Y
  pitch: number; // radians elevation from horizon
}

export interface LevelDef {
  index: number; // 0..19
  chapter: number; // 1..20
  title: string;
  subtitle: string;
  hint: string;
  palette: LevelPalette;
  startTile: string;
  portalTile: string;
  shadowStartTile?: string;
  /** Optional axis flip when mirroring player step to shadow twin */
  shadowMirror?: { x: 1 | -1; z: 1 | -1 };
  initialCamera: { yaw: number; pitch: number; zoom: number };
  /** Key camera angles that softly magnet-snap during rotation */
  snapAngles?: CameraPreset[];
  tiles: TileDef[];
  rotators?: RotatorDef[];
  boxes?: BoxDef[];
  jewels: JewelDef[];
  easterEgg: EasterEggDef;
  illusionLinks?: IllusionLinkDef[];
  /** Extra floating decorative ambient pillars for scenic depth */
  scenery?: { pos: Vec3; size: Vec3; rotY?: number; style?: 'pillar' | 'arch' | 'ring' }[];
}

export interface RuntimeGameState {
  levelIndex: number;
  playerTile: string;
  shadowTile: string | null;
  rotatorSteps: Record<string, number>;
  boxPositions: Record<string, string>;
  collectedJewels: string[];
  collectedEasterEgg: boolean;
  latchedButtons: string[];
  activeButtons: string[];
  activeDimension: 'real' | 'alt';
  portalOpen: boolean;
  activeIllusions: string[];
  moves: number;
  elapsedSeconds: number;
  completed: boolean;
}

export interface LevelProgress {
  completed: boolean;
  easterEgg: boolean;
  bestTime?: number;
}

export interface SavedProgress {
  unlocked: number; // max unlocked level index (0..19)
  levels: Record<number, LevelProgress>;
  muted: boolean;
  introSeen?: boolean;
}

export interface GameHudSnapshot {
  levelIndex: number;
  chapter: number;
  title: string;
  subtitle: string;
  hint: string;
  jewelsCollected: number;
  jewelsTotal: number;
  portalOpen: boolean;
  easterEggFound: boolean;
  easterEggName: string;
  hasShadowTwin: boolean;
  hasDimensions: boolean;
  activeDimension: 'real' | 'alt';
  activeIllusionCount: number;
  hasIllusions: boolean;
  hasTeleporters: boolean;
  snapAngles: CameraPreset[];
  yaw: number;
  pitch: number;
  allowUnderTilt: boolean;
  elapsedSeconds: number;
  moves: number;
  completed: boolean;
  whisper: { id: number; text: string } | null;
}
