import { FINALE_LEVELS } from './levels_finale';
import type { LevelDef, TileDef, Vec3 } from './types';

// Canonical 4 isometric viewing directions (FROM camera TO scene)
const ISO_NE: Vec3 = [-1, -1, -1]; // yaw +45°  (NO) -> camera (+,+,+)
const ISO_SE: Vec3 = [-1, -1, 1];  // yaw +135° (SO) -> camera (+,+,-)
const ISO_SW: Vec3 = [1, -1, 1];   // yaw -135° (SW) -> camera (-,+,-)
const ISO_NW: Vec3 = [1, -1, -1];  // yaw -45°  (NW) -> camera (-,+,+)

const PITCH_ISO = Math.atan(1 / Math.sqrt(2)); // 35.264°

/**
 * Exact orthographic optical-illusion placement helper.
 * Places a destination tile at `from + step + k * (-viewDir)` so it appears
 * flush next to `from` from camera angle `viewDir` while living at a totally different 3D height!
 */
function illPos(from: Vec3, step: Vec3, viewDir: Vec3, k: number): Vec3 {
  return [
    from[0] + step[0] - k * viewDir[0],
    from[1] + step[1] - k * viewDir[1],
    from[2] + step[2] - k * viewDir[2],
  ];
}

/**
 * Builds a 5x5 twin-world grid with strategic holes.
 */
function buildTwinGrid(
  prefix: 'm' | 's',
  originX: number,
  originZ: number,
  holes: [number, number][],
  isShadow: boolean,
  overrides: Record<string, Partial<TileDef>> = {}
): TileDef[] {
  const holeSet = new Set(holes.map(([x, z]) => `${x},${z}`));
  const tiles: TileDef[] = [];
  for (let z = 0; z < 5; z++) {
    for (let x = 0; x < 5; x++) {
      if (holeSet.has(`${x},${z}`)) continue;
      const id = `${prefix}_${x}_${z}`;
      const ov = overrides[id] ?? {};
      tiles.push({
        id,
        pos: [originX + x, 0, originZ + z],
        height: ov.height ?? 3.6,
        style: ov.style ?? (isShadow ? 'shadow' : 'stone'),
        isShadow: isShadow || undefined,
        decor: ov.decor,
        decorRot: ov.decorRot,
      });
    }
  }
  return tiles;
}

// ============================================================================
// PRECOMPUTED EXACT ILLUSION ANCHOR COORDINATES
// ============================================================================
// K1: Extended Erstes Licht (NO + NW + secret SO trophy!)
const K1_E_FROM: Vec3 = [4, 0, 0];
const K1_UP1: Vec3 = illPos(K1_E_FROM, [1, 0, 0], ISO_NE, 2); // [7, 2, 2]
const K1_W_FROM: Vec3 = [-4, 0, 0];
const K1_WP1: Vec3 = illPos(K1_W_FROM, [0, 0, -1], ISO_NW, 2); // [-6, 2, 1]
const K1_EGG: Vec3 = illPos([-6, 2, 3], [0, 0, 1], ISO_SE, 2); // [-4, 4, 2]

// K2: Vier Himmel (NO + SW + NW + secret SO trophy!)
const K2_IA: Vec3 = [4, 0, 0];
const K2_IB: Vec3 = illPos(K2_IA, [1, 0, 0], ISO_NE, 2); // [7, 2, 2]
const K2_IC: Vec3 = [7, 2, 5];
const K2_ID: Vec3 = illPos(K2_IC, [-1, 0, 0], ISO_SW, 2); // [4, 4, 3]
const K2_IE: Vec3 = [2, 4, 3];
const K2_IF: Vec3 = illPos(K2_IE, [0, 0, -1], ISO_NW, 2); // [0, 6, 4]
const K2_EGG: Vec3 = illPos(K2_IB, [0, 0, -1], ISO_SE, 2); // [9, 4, -1]

// K3: Falsche Brücke (NO + NW + SW + SO + secret button island via SW)
const K3_IA: Vec3 = [0, 0, 0];
const K3_IB: Vec3 = illPos(K3_IA, [1, 0, 0], ISO_NE, 2); // [3, 2, 2]
const K3_IC: Vec3 = [5, 2, 2];
const K3_ID: Vec3 = illPos(K3_IC, [0, 0, -1], ISO_NW, 2); // [3, 4, 3]
const K3_IE: Vec3 = [0, 4, 3];
const K3_IF: Vec3 = illPos(K3_IE, [-1, 0, 0], ISO_SW, 2); // [-3, 6, 1]
const K3_IG: Vec3 = [-5, 6, 1];
const K3_IH: Vec3 = illPos(K3_IG, [0, 0, 1], ISO_SE, 2); // [-3, 8, 0]
const K3_EGG: Vec3 = illPos(K3_IC, [1, 0, 0], ISO_SW, 2); // [4, 4, 0]

// K4: Gewicht der Stille (NW + NO + secret SO alcove)
const K4_IA: Vec3 = [0, 0, 4];
const K4_IB: Vec3 = illPos(K4_IA, [0, 0, 1], ISO_NW, 2); // [-2, 2, 7]
const K4_IC: Vec3 = [0, 2, 8];
const K4_ID: Vec3 = illPos(K4_IC, [1, 0, 0], ISO_NE, 2); // [3, 4, 10]
const K4_EGG: Vec3 = illPos([-2, 2, 8], [0, 0, -1], ISO_SE, 2); // [0, 4, 5]

// K5: Seitenwand (NO + wall teleporters + rear wall secret)
const K5_IA: Vec3 = [3, 0, 0];
const K5_IB: Vec3 = illPos(K5_IA, [1, 0, 0], ISO_NE, 2); // [6, 2, 2]

// K8: Zwischenwelten (NO + SO + NW + secret SW alt trophy)
const K8_IA: Vec3 = [2, 0, 0];
const K8_IB: Vec3 = illPos(K8_IA, [1, 0, 0], ISO_NE, 2); // [5, 2, 2]
const K8_IC: Vec3 = [7, 2, 2];
const K8_ID: Vec3 = illPos(K8_IC, [0, 0, -1], ISO_SE, 2); // [9, 4, -1]
const K8_IE: Vec3 = [9, 4, -3];
const K8_IF: Vec3 = illPos(K8_IE, [0, 0, -1], ISO_NW, 2); // [7, 6, -2]
const K8_EGG: Vec3 = illPos([-1, 0, -3], [-1, 0, 0], ISO_SW, 2); // [-4, 2, -5]

// K9: Dreifacher Winkel (NO + NW + SW + Wall Teleporter + 2 Blue Rotators)
const K9_IA: Vec3 = [3, 0, 0];
const K9_IB: Vec3 = illPos(K9_IA, [1, 0, 0], ISO_NE, 2); // [6, 2, 2]
const K9_IC: Vec3 = [6, 2, 5];
const K9_ID: Vec3 = illPos(K9_IC, [0, 0, 1], ISO_NW, 2); // [4, 4, 8]
const K9_IE: Vec3 = [2, 4, 8];
const K9_IF: Vec3 = illPos(K9_IE, [-1, 0, 0], ISO_SW, 2); // [-1, 6, 6]

// K10: Langer Kreuzgang (sprawling cloister: NO + NW + SE + secret SW)
const K10_IA: Vec3 = [5, 0, 0];
const K10_IB: Vec3 = illPos(K10_IA, [1, 0, 0], ISO_NE, 2); // [8, 2, 2]
const K10_IC: Vec3 = [8, 2, 6];
const K10_ID: Vec3 = illPos(K10_IC, [0, 0, 1], ISO_NW, 2); // [6, 4, 9]
const K10_IE: Vec3 = [2, 4, 9];
const K10_IF: Vec3 = illPos(K10_IE, [-1, 0, 0], ISO_SE, 2); // [3, 6, 7]
const K10_EGG: Vec3 = illPos([1, 4, 9], [-1, 0, 0], ISO_SW, 2); // [-2, 6, 7]

// K11: Die letzte Achse (NO + SO + NW + Dimension + Vertical Crown Wall + Rear Wall Trophy)
const K11_IA: Vec3 = [4, 0, -2];
const K11_IB: Vec3 = illPos(K11_IA, [1, 0, 0], ISO_NE, 2); // [7, 2, 0]
const K11_IC: Vec3 = [9, 2, 0];
const K11_ID: Vec3 = illPos(K11_IC, [0, 0, -1], ISO_SE, 2); // [11, 4, -3]

// K13: Hängende Gärten (NO + SW + East Wall + South Wall + Upside-Down Ceiling Trophy)
const K13_IA: Vec3 = [4, 0, 0];
const K13_IB: Vec3 = illPos(K13_IA, [1, 0, 0], ISO_NE, 2); // [7, 2, 2]
const K13_IC: Vec3 = [7, 2, 5];
const K13_ID: Vec3 = illPos(K13_IC, [-1, 0, 0], ISO_SW, 2); // [4, 4, 3]

// K14: Uhrwerk des Lichts (NO + NW + SO + 3 Blue Rotators + 2 Boxes + Secret SW gear)
const K14_IA: Vec3 = [4, 0, 0];
const K14_IB: Vec3 = illPos(K14_IA, [1, 0, 0], ISO_NE, 2); // [7, 2, 2]
const K14_IC: Vec3 = [7, 2, 5];
const K14_ID: Vec3 = illPos(K14_IC, [0, 0, 1], ISO_NW, 2); // [5, 4, 8]
const K14_IE: Vec3 = [2, 4, 8];
const K14_IF: Vec3 = illPos(K14_IE, [-1, 0, 0], ISO_SE, 2); // [3, 6, 6]
const K14_EGG: Vec3 = illPos([1, 6, 6], [-1, 0, 0], ISO_SW, 2); // [-2, 8, 4]

// K15: Himmelsspirale (Grand Finale: NO + NW + SW + Dimension + Box + Blue + Wall + Ceiling!)
const K15_IA: Vec3 = [4, 0, 0];
const K15_IB: Vec3 = illPos(K15_IA, [1, 0, 0], ISO_NE, 2); // [7, 2, 2]
const K15_IC: Vec3 = [8, 2, 5];
const K15_ID: Vec3 = illPos(K15_IC, [0, 0, 1], ISO_NW, 2); // [6, 4, 8]
const K15_IE: Vec3 = [2, 4, 8];
const K15_IF: Vec3 = illPos(K15_IE, [-1, 0, 0], ISO_SW, 2); // [-1, 6, 6]

export const LEVELS: LevelDef[] = [
  // ============================================================================
  // KAPITEL 1: ERSTES LICHT — Extended Onboarding Journey + Secret SO Trophy
  // ============================================================================
  {
    index: 0,
    chapter: 1,
    title: 'Erstes Licht',
    subtitle: 'Weite Terrassen und verborgene Winkel führen zum ersten Tor',
    hint: 'Drehe die Welt mit Finger oder Maus nach NO und NW.',
    palette: {
      skyTop: '#8db4c7',
      skyBottom: '#f2dfd0',
      fog: '#ead9cb',
      stoneTop: '#f4eee4',
      stoneSideA: '#d9cbb9',
      stoneSideB: '#c2b09a',
      accent: '#d98a5f',
      blueBlock: '#3d6ea8',
      yellowBlock: '#e0a938',
      shadowTop: '#32394a',
      shadowSide: '#1d2330',
      lightWarm: '#fff0d6',
      hemiSky: '#a8cbe0',
      hemiGround: '#d8b79d',
    },
    startTile: 'st',
    portalTile: 'portal',
    initialCamera: { yaw: 0.2, pitch: 0.5, zoom: 16.5 },
    snapAngles: [
      { label: 'NO', yaw: Math.PI / 4, pitch: PITCH_ISO },
      { label: 'SO', yaw: (3 * Math.PI) / 4, pitch: PITCH_ISO },
      { label: 'SW', yaw: (-3 * Math.PI) / 4, pitch: PITCH_ISO },
      { label: 'NW', yaw: -Math.PI / 4, pitch: PITCH_ISO },
    ],
    rotators: [
      {
        id: 'r1',
        pivot: [0, 0, 0],
        axis: 'y',
        stops: 4,
        initialStep: 0,
        handleOffset: [0, -0.55, 0],
      },
      {
        id: 'r1b',
        pivot: [0, 0, -5],
        axis: 'y',
        stops: 4,
        initialStep: 0,
        handleOffset: [0, -0.55, 0],
      },
    ],
    illusionLinks: [
      { id: 'il1_1', fromId: 'e2', toId: 'up1', viewDir: ISO_NE, minDot: 0.94, label: 'Verborgene Kante gefunden (NO)' },
      { id: 'il1_2', fromId: 'w2', toId: 'wp1', viewDir: ISO_NW, minDot: 0.94, label: 'Zweiter Winkel ausgerichtet (NW)' },
      { id: 'il1_egg', fromId: 'wp3', toId: 'egg1', viewDir: ISO_SE, minDot: 0.94, isSecret: true },
    ],
    tiles: [
      // Long South entrance promenade
      { id: 'st', pos: [0, 0, 5], height: 4.2, style: 'accent', decor: 'lantern' },
      { id: 's0', pos: [0, 0, 4], height: 3.6, style: 'stone' },
      { id: 's1', pos: [0, 0, 3], height: 3.4, style: 'stone' },
      { id: 's2', pos: [1, 0, 3], height: 3.4, style: 'stone' },
      { id: 's3', pos: [-1, 0, 3], height: 3.4, style: 'stone', decor: 'tree' },

      // Center blue rotary bridge
      { id: 'b0', pos: [0, 0, 0], height: 3.2, style: 'blue', group: 'r1' },
      { id: 'b1', pos: [1, 0, 0], height: 0.7, style: 'blue', group: 'r1' },
      { id: 'b2', pos: [2, 0, 0], height: 0.7, style: 'blue', group: 'r1' },

      // East gallery + elevated NO illusion terrace
      { id: 'e1', pos: [3, 0, 0], height: 3.0, style: 'stone' },
      { id: 'e2', pos: [4, 0, 0], height: 3.5, style: 'accent', decor: 'tree' },
      { id: 'up1', pos: K1_UP1, height: 4.5, style: 'accent' },
      { id: 'up2', pos: [8, 2, 2], height: 4.8, style: 'stone' },
      { id: 'up3', pos: [8, 2, 3], height: 4.8, style: 'stone' },
      { id: 'up4', pos: [8, 2, 4], height: 5.0, style: 'accent', decor: 'lantern' },

      // West gallery + elevated NW illusion wing + hidden SO trophy spur
      { id: 'w1', pos: [-3, 0, 0], height: 3.0, style: 'stone' },
      { id: 'w2', pos: [-4, 0, 0], height: 3.5, style: 'accent', decor: 'lantern' },
      { id: 'wp1', pos: K1_WP1, height: 4.6, style: 'accent' },
      { id: 'wp2', pos: [-6, 2, 2], height: 4.8, style: 'stone' },
      { id: 'wp3', pos: [-6, 2, 3], height: 4.8, style: 'stone', decor: 'tree' },
      { id: 'wp4', pos: [-7, 2, 3], height: 5.0, style: 'accent' },

      // Hidden trophy pillar reached only via unhinted SO illusion from wp3
      { id: 'egg1', pos: K1_EGG, height: 5.4, style: 'secret', decor: 'obelisk' },

      // North winding portal approach with second blue rotator + side shrines
      { id: 'n1', pos: [0, 0, -3], height: 3.2, style: 'stone' },
      { id: 'r1b_0', pos: [0, 0, -5], height: 3.6, style: 'blue', group: 'r1b' },
      { id: 'r1b_1', pos: [1, 0, -5], height: 0.7, style: 'blue', group: 'r1b' },
      { id: 'r1b_2', pos: [-1, 0, -5], height: 0.7, style: 'blue', group: 'r1b' },
      { id: 'ne1', pos: [2, 0, -5], height: 3.6, style: 'stone' },
      { id: 'ne2', pos: [3, 0, -5], height: 3.8, style: 'accent', decor: 'lantern' },
      { id: 'nw1', pos: [-2, 0, -5], height: 3.6, style: 'stone' },
      { id: 'nw2', pos: [-3, 0, -5], height: 3.8, style: 'button', buttonId: 'b1_gate', latch: true },
      { id: 'n_br', pos: [0, 0, -7], height: 2.2, style: 'accent', hiddenUntil: 'b1_gate' },
      { id: 'portal', pos: [0, 0, -8], height: 5.0, style: 'portal', decor: 'arch' },
    ],
    jewels: [
      { id: 'j1_1', tileId: 'up4' },
      { id: 'j1_2', tileId: 'wp4' },
      { id: 'j1_3', tileId: 's3' },
      { id: 'j1_4', tileId: 'ne2' },
      { id: 'j1_5', tileId: 'n1' },
    ],
    easterEgg: {
      id: 'egg_1',
      tileId: 'egg1',
      name: 'Stummer Kranich',
      whisper: 'Trophäe entdeckt: Stummer Kranich',
    },
    scenery: [
      { pos: [-5.2, -1.8, -4.5], size: [1.5, 5.5, 1.5], style: 'pillar' },
      { pos: [6.8, -2.5, 5.2], size: [1.4, 5.0, 1.4], style: 'pillar' },
    ],
  },

  // ============================================================================
  // KAPITEL 2: VIER HIMMEL — Sweeping 4-Tier Sky Island Journey
  // ============================================================================
  {
    index: 1,
    chapter: 2,
    title: 'Vier Himmel',
    subtitle: 'Vier schwebende Ebenen, verbunden durch ferne Blickwinkel',
    hint: 'Drehe die Welt nach NO, SW und NW, um alle Ebenen zu erklimmen.',
    palette: {
      skyTop: '#3e8496',
      skyBottom: '#e5d4b3',
      fog: '#d7cab0',
      stoneTop: '#f5ece0',
      stoneSideA: '#dfc49c',
      stoneSideB: '#c39f72',
      accent: '#c86a4b',
      blueBlock: '#33669c',
      yellowBlock: '#e5b02c',
      shadowTop: '#2b3340',
      shadowSide: '#1a202b',
      lightWarm: '#ffebd0',
      hemiSky: '#7ab5c4',
      hemiGround: '#c4986d',
    },
    startTile: 'st',
    portalTile: 'portal',
    initialCamera: { yaw: 0.25, pitch: 0.56, zoom: 17.5 },
    snapAngles: [
      { label: 'NO', yaw: Math.PI / 4, pitch: PITCH_ISO },
      { label: 'SO', yaw: (3 * Math.PI) / 4, pitch: PITCH_ISO },
      { label: 'SW', yaw: (-3 * Math.PI) / 4, pitch: PITCH_ISO },
      { label: 'NW', yaw: -Math.PI / 4, pitch: PITCH_ISO },
    ],
    rotators: [
      { id: 'r2', pivot: [1, 0, 0], axis: 'y', stops: 4, initialStep: 0, handleOffset: [0, -0.55, 0] },
    ],
    boxes: [{ id: 'bx2', tileId: 'm2' }],
    illusionLinks: [
      { id: 'il2_1', fromId: 'ia', toId: 'ib', viewDir: ISO_NE, minDot: 0.94, label: 'Brücke nach Nordost' },
      { id: 'il2_2', fromId: 'ic', toId: 'id', viewDir: ISO_SW, minDot: 0.94, label: 'Pfad aus Südwest' },
      { id: 'il2_3', fromId: 'ie', toId: 'if_t', viewDir: ISO_NW, minDot: 0.94, label: 'Himmelsbrücke (NW)' },
      { id: 'il2_egg', fromId: 'ib', toId: 'egg2', viewDir: ISO_SE, minDot: 0.94, isSecret: true },
    ],
    tiles: [
      // Tier 1 (Y=0) long entry + blue bridge
      { id: 'st', pos: [-3, 0, 1], height: 4.5, style: 'accent', decor: 'lantern' },
      { id: 's0', pos: [-3, 0, 0], height: 4.0, style: 'stone' },
      { id: 's1', pos: [-2, 0, 0], height: 4.0, style: 'stone' },
      { id: 's2', pos: [-1, 0, 0], height: 3.8, style: 'stone' },
      { id: 'b0', pos: [1, 0, 0], height: 3.6, style: 'blue', group: 'r2' },
      { id: 'b1', pos: [2, 0, 0], height: 0.75, style: 'blue', group: 'r2' },
      { id: 'b2', pos: [0, 0, 0], height: 0.75, style: 'blue', group: 'r2' },
      // North garden spur
      { id: 'n1', pos: [1, 0, -2], height: 3.8, style: 'stone' },
      { id: 'n2', pos: [1, 0, -3], height: 4.0, style: 'stone' },
      { id: 'n3', pos: [2, 0, -3], height: 4.2, style: 'accent', decor: 'tree' },
      // East launchpad
      { id: 'e1', pos: [3, 0, 0], height: 3.8, style: 'stone' },
      { id: 'ia', pos: K2_IA, height: 4.2, style: 'accent' },

      // Tier 2 (Y=2) wide terrace + pushable box unlocking Tier 3 bridge!
      { id: 'ib', pos: K2_IB, height: 4.6, style: 'accent' },
      { id: 'm1', pos: [7, 2, 3], height: 4.2, style: 'stone' },
      { id: 'm2', pos: [8, 2, 3], height: 4.2, style: 'stone' },
      { id: 'btn2', pos: [9, 2, 3], height: 4.4, style: 'button', buttonId: 'b2_u', latch: true },
      { id: 'm3', pos: [7, 2, 4], height: 4.2, style: 'stone' },
      { id: 'm4', pos: [6, 2, 4], height: 4.4, style: 'accent', decor: 'lantern' },
      { id: 'm5', pos: [8, 2, 4], height: 4.4, style: 'stone', decor: 'tree' },
      { id: 'ic', pos: K2_IC, height: 4.5, style: 'accent' },

      // Tier 3 (Y=4) bridge deck (u1 raised by b2_u!)
      { id: 'id', pos: K2_ID, height: 5.0, style: 'accent' },
      { id: 'u1', pos: [3, 4, 3], height: 2.6, style: 'accent', hiddenUntil: 'b2_u' },
      { id: 'u2', pos: [3, 4, 2], height: 4.6, style: 'stone', decor: 'tree' },
      { id: 'ie', pos: K2_IE, height: 5.0, style: 'accent' },

      // Tier 4 (Y=6) summit sanctuary
      { id: 'if_t', pos: K2_IF, height: 5.8, style: 'accent' },
      { id: 't1', pos: [0, 6, 3], height: 5.6, style: 'stone' },
      { id: 't2', pos: [0, 6, 2], height: 5.6, style: 'stone' },
      { id: 't3', pos: [-1, 6, 2], height: 5.8, style: 'accent', decor: 'lantern' },
      { id: 'portal', pos: [-1, 6, 1], height: 6.4, style: 'portal', decor: 'arch' },

      // Hidden SO Trophy island behind middle tower
      { id: 'egg2', pos: K2_EGG, height: 5.6, style: 'secret', decor: 'obelisk' },
    ],
    jewels: [
      { id: 'j2_1', tileId: 'n3' },
      { id: 'j2_2', tileId: 'm4' },
      { id: 'j2_3', tileId: 'm5' },
      { id: 'j2_4', tileId: 'u2' },
      { id: 'j2_5', tileId: 't3' },
    ],
    easterEgg: {
      id: 'egg_2',
      tileId: 'egg2',
      name: 'Messingkompass',
      whisper: 'Trophäe entdeckt: Messingkompass',
    },
    scenery: [
      { pos: [10.2, -0.5, 0.8], size: [1.5, 6.8, 1.5], style: 'pillar' },
      { pos: [-4.5, -1.8, 3.8], size: [1.6, 5.8, 1.6], style: 'pillar' },
    ],
  },

  // ============================================================================
  // KAPITEL 3: FALSCHE BRÜCKE — 5-Tier All-Direction Illusion Marathon
  // ============================================================================
  {
    index: 2,
    chapter: 3,
    title: 'Falsche Brücke',
    subtitle: 'Alle vier Himmelsrichtungen öffnen eine unmögliche Passage',
    hint: 'Nutze NO, NW, SW und SO – jede Richtung führt eine Etage höher.',
    palette: {
      skyTop: '#a86475',
      skyBottom: '#f2c7ad',
      fog: '#eabfae',
      stoneTop: '#f9efe6',
      stoneSideA: '#e0b3a0',
      stoneSideB: '#c28b79',
      accent: '#7a4f6d',
      blueBlock: '#3d6ea8',
      yellowBlock: '#e5b02c',
      shadowTop: '#312b3a',
      shadowSide: '#1c1824',
      lightWarm: '#ffe2c7',
      hemiSky: '#c78ea0',
      hemiGround: '#a87668',
    },
    startTile: 'st',
    portalTile: 'portal',
    initialCamera: { yaw: 0.18, pitch: 0.52, zoom: 18.0 },
    snapAngles: [
      { label: 'NO', yaw: Math.PI / 4, pitch: PITCH_ISO },
      { label: 'SO', yaw: (3 * Math.PI) / 4, pitch: PITCH_ISO },
      { label: 'SW', yaw: (-3 * Math.PI) / 4, pitch: PITCH_ISO },
      { label: 'NW', yaw: -Math.PI / 4, pitch: PITCH_ISO },
    ],
    rotators: [
      { id: 'r3', pivot: [-4, 6, -1], axis: 'y', stops: 4, initialStep: 0, handleOffset: [0, -0.55, 0] },
    ],
    illusionLinks: [
      { id: 'il3_1', fromId: 'ia', toId: 'ib', viewDir: ISO_NE, minDot: 0.94, label: 'NO-Illusion verbunden' },
      { id: 'il3_2', fromId: 'ic', toId: 'id', viewDir: ISO_NW, minDot: 0.94, label: 'NW-Illusion verbunden' },
      { id: 'il3_3', fromId: 'ie', toId: 'if_t', viewDir: ISO_SW, minDot: 0.94, label: 'SW-Illusion verbunden' },
      { id: 'il3_4', fromId: 'ig', toId: 'ih', viewDir: ISO_SE, minDot: 0.94, label: 'SO-Illusion verbunden' },
      { id: 'il3_egg', fromId: 'ic', toId: 'egg3', viewDir: ISO_SW, minDot: 0.94, isSecret: true },
    ],
    tiles: [
      // Tier 1 (Y=0)
      { id: 'st', pos: [-4, 0, 1], height: 4.8, style: 'accent', decor: 'lantern' },
      { id: 's0', pos: [-4, 0, 0], height: 4.4, style: 'stone' },
      { id: 's1', pos: [-3, 0, 0], height: 4.2, style: 'stone' },
      { id: 's2', pos: [-2, 0, 0], height: 4.0, style: 'stone' },
      { id: 's3', pos: [-1, 0, 0], height: 4.0, style: 'stone', decor: 'tree' },
      { id: 'ia', pos: K3_IA, height: 4.4, style: 'accent' },

      // Tier 2 (Y=2) via NO
      { id: 'ib', pos: K3_IB, height: 4.6, style: 'accent' },
      { id: 'm1', pos: [4, 2, 2], height: 4.2, style: 'stone' },
      { id: 'm2', pos: [4, 2, 3], height: 4.2, style: 'stone' },
      { id: 'm3', pos: [5, 2, 3], height: 4.4, style: 'accent', decor: 'lantern' },
      { id: 'ic', pos: K3_IC, height: 4.8, style: 'accent', decor: 'tree' },

      // Tier 3 (Y=4) via NW (includes sneaky side switch for hidden trophy!)
      { id: 'id', pos: K3_ID, height: 5.0, style: 'accent' },
      { id: 'u1', pos: [2, 4, 3], height: 4.8, style: 'stone' },
      { id: 'u2', pos: [1, 4, 3], height: 4.8, style: 'stone' },
      { id: 'u3', pos: [1, 4, 4], height: 4.6, style: 'button', buttonId: 'b3_egg', latch: true },
      { id: 'ie', pos: K3_IE, height: 5.2, style: 'accent', decor: 'lantern' },

      // Tier 4 (Y=6) via SW + rotary bridge spur!
      { id: 'if_t', pos: K3_IF, height: 5.8, style: 'accent' },
      { id: 'a1', pos: [-4, 6, 1], height: 5.5, style: 'stone' },
      { id: 'a2', pos: [-4, 6, 2], height: 5.5, style: 'stone', decor: 'tree' },
      { id: 'r3_0', pos: [-4, 6, -1], height: 5.8, style: 'blue', group: 'r3' },
      { id: 'r3_1', pos: [-4, 6, 0], height: 0.75, style: 'blue', group: 'r3' },
      { id: 'r3_2', pos: [-4, 6, -2], height: 0.75, style: 'blue', group: 'r3' },
      { id: 'a3', pos: [-4, 6, -3], height: 6.0, style: 'accent', decor: 'lantern' },
      { id: 'ig', pos: K3_IG, height: 5.8, style: 'accent' },

      // Tier 5 (Y=8) apex via SO
      { id: 'ih', pos: K3_IH, height: 6.4, style: 'accent' },
      { id: 'p1', pos: [-2, 8, 0], height: 6.4, style: 'stone' },
      { id: 'p2', pos: [-2, 8, -1], height: 6.6, style: 'accent' },
      { id: 'portal', pos: [-1, 8, -1], height: 7.2, style: 'portal', decor: 'arch' },

      // Hidden trophy revealed by b3_egg and reached ONLY via secret SW angle from ic
      { id: 'egg3', pos: K3_EGG, height: 5.2, style: 'secret', decor: 'obelisk', hiddenUntil: 'b3_egg' },
    ],
    jewels: [
      { id: 'j3_1', tileId: 'm3' },
      { id: 'j3_2', tileId: 'u2' },
      { id: 'j3_3', tileId: 'a2' },
      { id: 'j3_4', tileId: 'a3' },
      { id: 'j3_5', tileId: 'p2' },
    ],
    easterEgg: {
      id: 'egg_3',
      tileId: 'egg3',
      name: 'Schwebender Stein',
      whisper: 'Trophäe entdeckt: Schwebender Stein',
    },
    scenery: [
      { pos: [-6.5, -1, -3], size: [1.5, 6.8, 1.5], style: 'pillar' },
      { pos: [7.5, -1, -2.5], size: [1.4, 5.8, 1.4], style: 'pillar' },
    ],
  },

  // ============================================================================
  // KAPITEL 4: GEWICHT DER STILLE — Courtyard Chasm, 2 Boxes & Hidden SO Trophy
  // ============================================================================
  {
    index: 3,
    chapter: 4,
    title: 'Gewicht der Stille',
    subtitle: 'Schlitze im Hof, zwei Schalter und verborgene Gartenterrassen',
    hint: 'Schiebe die Kiste auf den Knopf – danach helfen dir NW und NO.',
    palette: {
      skyTop: '#6c9082',
      skyBottom: '#e6eadb',
      fog: '#d8e0cf',
      stoneTop: '#f3f2ea',
      stoneSideA: '#c4cfc0',
      stoneSideB: '#9eb09a',
      accent: '#d47451',
      blueBlock: '#3b6d96',
      yellowBlock: '#dfab37',
      shadowTop: '#26332f',
      shadowSide: '#17211d',
      lightWarm: '#fff4da',
      hemiSky: '#a6c4b8',
      hemiGround: '#8fa18a',
    },
    startTile: 'st',
    portalTile: 'portal',
    initialCamera: { yaw: 0.4, pitch: 0.56, zoom: 17.5 },
    snapAngles: [
      { label: 'NO', yaw: Math.PI / 4, pitch: PITCH_ISO },
      { label: 'SO', yaw: (3 * Math.PI) / 4, pitch: PITCH_ISO },
      { label: 'SW', yaw: (-3 * Math.PI) / 4, pitch: PITCH_ISO },
      { label: 'NW', yaw: -Math.PI / 4, pitch: PITCH_ISO },
    ],
    rotators: [
      { id: 'r4', pivot: [-5, 0, 0], axis: 'y', stops: 4, initialStep: 0, handleOffset: [0, -0.55, 0] },
    ],
    boxes: [{ id: 'box4', tileId: 'c10' }],
    illusionLinks: [
      { id: 'il4_1', fromId: 'ia', toId: 'ib', viewDir: ISO_NW, minDot: 0.94, label: 'Brücke nach Nordwest' },
      { id: 'il4_2', fromId: 'ic', toId: 'id', viewDir: ISO_NE, minDot: 0.94, label: 'Sonnenterrasse verbunden' },
      { id: 'il4_egg', fromId: 'm0', toId: 'egg4', viewDir: ISO_SE, minDot: 0.94, isSecret: true },
    ],
    tiles: [
      // Extended Courtyard with center chasm at (0,0,1)
      { id: 'st', pos: [-3, 0, 2], height: 4.2, style: 'accent', decor: 'lantern' },
      { id: 's0', pos: [-2, 0, 2], height: 3.6, style: 'stone' },
      { id: 'c02', pos: [-1, 0, 2], height: 3.4, style: 'stone' },
      { id: 'c12', pos: [0, 0, 2], height: 3.4, style: 'stone' },
      { id: 'c22', pos: [1, 0, 2], height: 3.4, style: 'stone' },
      { id: 'c32', pos: [2, 0, 2], height: 3.4, style: 'stone', decor: 'tree' },

      { id: 'c01', pos: [-1, 0, 1], height: 3.4, style: 'stone' },
      // Strategic gap at (0,0,1)
      { id: 'c21', pos: [1, 0, 1], height: 3.4, style: 'stone' },
      { id: 'btn4_e', pos: [2, 0, 1], height: 3.4, style: 'button', buttonId: 'b_egg', latch: true },

      { id: 'c00', pos: [-1, 0, 0], height: 3.8, style: 'accent', decor: 'tree' },
      { id: 'c10', pos: [0, 0, 0], height: 3.4, style: 'stone' },
      { id: 'c20', pos: [1, 0, 0], height: 3.4, style: 'stone' },
      { id: 'btn4', pos: [2, 0, 0], height: 3.4, style: 'button', buttonId: 'b_bridge', latch: true },

      // West courtyard alcove + blue rotator shrine!
      { id: 'w1', pos: [-2, 0, 0], height: 3.6, style: 'stone' },
      { id: 'w2', pos: [-3, 0, 0], height: 3.8, style: 'accent', decor: 'lantern' },
      { id: 'r4_0', pos: [-5, 0, 0], height: 3.6, style: 'blue', group: 'r4' },
      { id: 'r4_1', pos: [-4, 0, 0], height: 0.75, style: 'blue', group: 'r4' },
      { id: 'r4_2', pos: [-6, 0, 0], height: 0.75, style: 'blue', group: 'r4' },
      { id: 'ws1', pos: [-5, 0, -2], height: 3.8, style: 'stone' },
      { id: 'ws2', pos: [-5, 0, -3], height: 4.0, style: 'accent', decor: 'tree' },

      // Rising bridge to illusion launchpad
      { id: 'br1', pos: [0, 0, 3], height: 2.2, style: 'accent', hiddenUntil: 'b_bridge' },
      { id: 'ia', pos: K4_IA, height: 3.8, style: 'accent', hiddenUntil: 'b_bridge' },

      // Elevated terrace (Y=2) via NW
      { id: 'ib', pos: K4_IB, height: 4.5, style: 'accent' },
      { id: 'm0', pos: [-2, 2, 8], height: 4.6, style: 'stone' },
      { id: 'm1', pos: [-1, 2, 8], height: 4.6, style: 'stone', decor: 'lantern' },
      { id: 'ic', pos: K4_IC, height: 4.8, style: 'accent' },

      // Hidden trophy pedestal revealed by b_egg + secret SO illusion from m0!
      { id: 'egg4', pos: K4_EGG, height: 5.0, style: 'secret', decor: 'obelisk', hiddenUntil: 'b_egg' },

      // Apex Portal garden (Y=4) via NO
      { id: 'id', pos: K4_ID, height: 5.4, style: 'accent' },
      { id: 'u1', pos: [4, 4, 10], height: 5.0, style: 'stone' },
      { id: 'u2', pos: [4, 4, 9], height: 5.2, style: 'stone', decor: 'tree' },
      { id: 'u3', pos: [5, 4, 9], height: 5.4, style: 'accent' },
      { id: 'portal', pos: [5, 4, 8], height: 6.0, style: 'portal', decor: 'arch' },
    ],
    jewels: [
      { id: 'j4_1', tileId: 'w2' },
      { id: 'j4_2', tileId: 'ws2' },
      { id: 'j4_3', tileId: 'c32' },
      { id: 'j4_4', tileId: 'm1' },
      { id: 'j4_5', tileId: 'u3' },
    ],
    easterEgg: {
      id: 'egg_4',
      tileId: 'egg4',
      name: 'Altes Siegel',
      whisper: 'Trophäe entdeckt: Altes Siegel',
    },
    scenery: [
      { pos: [5.5, -2.5, 4], size: [1.3, 5.2, 1.3], style: 'pillar' },
      { pos: [-5, -2, 5.5], size: [1.4, 5.6, 1.4], style: 'pillar' },
    ],
  },

  // ============================================================================
  // KAPITEL 5: SEITENWAND — Long Gravity Wall Journey + Hidden Rear Wall Trophy
  // ============================================================================
  {
    index: 4,
    chapter: 5,
    title: 'Seitenwand',
    subtitle: 'Reise über zwei Turmwände bis zum hochgelegenen Leuchtturm',
    hint: 'Drehe die Welt um die Turmwand – auch nach hinten!',
    palette: {
      skyTop: '#2f4e78',
      skyBottom: '#f0c89f',
      fog: '#c9b3a3',
      stoneTop: '#f5efe6',
      stoneSideA: '#b4c0cf',
      stoneSideB: '#8596ab',
      accent: '#28a99e',
      blueBlock: '#376ca8',
      yellowBlock: '#e5b02c',
      shadowTop: '#232c3d',
      shadowSide: '#141b29',
      lightWarm: '#ffdfb8',
      hemiSky: '#6b8eb8',
      hemiGround: '#b5927a',
    },
    startTile: 'st',
    portalTile: 'portal',
    initialCamera: { yaw: 0.62, pitch: 0.52, zoom: 16.5 },
    snapAngles: [
      { label: 'NO', yaw: Math.PI / 4, pitch: PITCH_ISO },
      { label: 'Ost', yaw: Math.PI / 2 - 0.1, pitch: 0.08 },
      { label: 'Süd', yaw: 0, pitch: 0.08 },
      { label: 'Hinten', yaw: Math.PI, pitch: 0.1 },
    ],
    illusionLinks: [
      { id: 'il5_1', fromId: 'ia', toId: 'ib', viewDir: ISO_NE, minDot: 0.94, label: 'Turmbrücke verbunden' },
    ],
    tiles: [
      // Island A (Y=0) long pier
      { id: 'st', pos: [-2, 0, 0], height: 4.5, style: 'accent', decor: 'lantern' },
      { id: 'a0', pos: [-1, 0, 0], height: 4.0, style: 'stone' },
      { id: 'a1', pos: [0, 0, 0], height: 4.0, style: 'stone' },
      { id: 'a2', pos: [1, 0, 0], height: 4.0, style: 'stone', decor: 'tree' },
      { id: 'a3', pos: [2, 0, 0], height: 4.0, style: 'stone' },
      { id: 'ia', pos: K5_IA, height: 4.2, style: 'accent' },

      // Island B (Y=2) -> Teleporter to East Wall
      { id: 'ib', pos: K5_IB, height: 4.6, style: 'accent' },
      { id: 'b1', pos: [6, 2, 1], height: 4.2, style: 'stone', decor: 'tree' },
      { id: 'b2', pos: [6, 2, 0], height: 4.2, style: 'stone' },
      { id: 'tp1a', pos: [6, 2, -1], height: 4.4, style: 'teleporter', pairId: 'p5a', pairColor: 0 },

      // Long East Vertical Wall (+X normal at x=9, core outer face at x=8.5)
      { id: 'tp1b', pos: [9, 2, -1], normal: [1, 0, 0], height: 0.5, style: 'teleporter', pairId: 'p5a', pairColor: 0 },
      { id: 'w1', pos: [9, 2, 0], normal: [1, 0, 0], height: 0.5, style: 'stone' },
      { id: 'w2', pos: [9, 1, 0], normal: [1, 0, 0], height: 0.5, style: 'accent' },
      { id: 'w3', pos: [9, 1, 1], normal: [1, 0, 0], height: 0.5, style: 'stone' },
      { id: 'w4', pos: [9, 0, 1], normal: [1, 0, 0], height: 0.5, style: 'teleporter', pairId: 'p5f', pairColor: 0 },
      { id: 'w5', pos: [9, -1, 1], normal: [1, 0, 0], height: 0.5, style: 'stone' },
      { id: 'tp_sec_a', pos: [9, 2, 1], normal: [1, 0, 0], height: 0.5, style: 'teleporter', pairId: 'p5s', pairColor: 2 },
      { id: 'tp2a', pos: [9, -1, 0], normal: [1, 0, 0], height: 0.5, style: 'teleporter', pairId: 'p5b', pairColor: 1 },

      // FRONT SOUTH WALL (+Z normal at z=2, core front face at z=1.5)
      { id: 'tp5_fa', pos: [8, 0, 2], normal: [0, 0, 1], height: 0.5, style: 'teleporter', pairId: 'p5f', pairColor: 0 },
      { id: 'fw5_1', pos: [7, 0, 2], normal: [0, 0, 1], height: 0.5, style: 'accent' },
      { id: 'fw5_2', pos: [6, 0, 2], normal: [0, 0, 1], height: 0.5, style: 'button', buttonId: 'b5_top', latch: true },

      // HIDDEN BACK WALL (-Z normal at z=-2, core back face at z=-1.5) — invisible from front!
      { id: 'tp_sec_b', pos: [7, 1, -2], normal: [0, 0, -1], height: 0.5, style: 'teleporter', pairId: 'p5s', pairColor: 2 },
      { id: 'bw1', pos: [6, 1, -2], normal: [0, 0, -1], height: 0.5, style: 'stone' },
      { id: 'egg5', pos: [6, 0, -2], normal: [0, 0, -1], height: 0.5, style: 'secret', decor: 'obelisk' },

      // High West Lighthouse Sanctuary (Y=4)
      { id: 'tp2b', pos: [1, 4, -3], height: 5.5, style: 'teleporter', pairId: 'p5b', pairColor: 1 },
      { id: 'c1', pos: [0, 4, -3], height: 5.0, style: 'stone' },
      { id: 'c2', pos: [-1, 4, -3], height: 5.0, style: 'stone' },
      { id: 'c3', pos: [-2, 4, -3], height: 5.2, style: 'accent', decor: 'lantern' },
      { id: 'c4', pos: [-2, 4, -4], height: 3.0, style: 'accent', hiddenUntil: 'b5_top' },
      { id: 'portal', pos: [-3, 4, -4], height: 6.2, style: 'portal', decor: 'arch' },
    ],
    jewels: [
      { id: 'j5_1', tileId: 'b1' },
      { id: 'j5_2', tileId: 'w2' },
      { id: 'j5_3', tileId: 'w5' },
      { id: 'j5_4', tileId: 'fw5_1' },
      { id: 'j5_5', tileId: 'c3' },
    ],
    easterEgg: {
      id: 'egg_5',
      tileId: 'egg5',
      name: 'Verlorenes Echo',
      whisper: 'Trophäe entdeckt: Verlorenes Echo',
    },
    scenery: [
      // Main tower core backing East (+X face at x=8.5) and Back (-Z face at z=-1.5)
      { pos: [7.0, 0.5, 0.0], size: [3.0, 4.4, 3.0], style: 'pillar' },
      { pos: [-4.5, -1, 2.5], size: [1.3, 5.5, 1.3], style: 'pillar' },
    ],
  },

  // ============================================================================
  // KAPITEL 6: WAND & DECKE — Full 5-Face 3D Cube + Hidden West Wall Trophy
  // ============================================================================
  {
    index: 5,
    chapter: 6,
    title: 'Wand & Decke',
    subtitle: 'Wandle über Boden, Wände und kopfüber unter dem Würfel',
    hint: 'Drehe den Würfel rundherum – auch nach unten und nach links.',
    palette: {
      skyTop: '#161b33',
      skyBottom: '#3c4870',
      fog: '#2c3556',
      stoneTop: '#dce2f0',
      stoneSideA: '#8b96b8',
      stoneSideB: '#5c678c',
      accent: '#d98a4a',
      blueBlock: '#4278ba',
      yellowBlock: '#e5b23a',
      shadowTop: '#21263b',
      shadowSide: '#121524',
      lightWarm: '#ffdca8',
      hemiSky: '#687eb5',
      hemiGround: '#3d3359',
      isDark: true,
    },
    startTile: 'st',
    portalTile: 'portal',
    initialCamera: { yaw: 0.72, pitch: 0.56, zoom: 11.8 },
    snapAngles: [
      { label: 'Oben', yaw: Math.PI / 4, pitch: 0.62 },
      { label: 'Ost', yaw: Math.PI / 2 - 0.08, pitch: 0.06 },
      { label: 'Süd', yaw: 0, pitch: 0.06 },
      { label: 'Decke', yaw: Math.PI / 4, pitch: -0.68 },
    ],
    tiles: [
      // TOP FACE (+Y normal, y=2) — core [-1.5..1.5]
      { id: 'st', pos: [-1, 2, 1], normal: [0, 1, 0], height: 0.5, style: 'accent', decor: 'lantern' },
      { id: 't01', pos: [0, 2, 1], normal: [0, 1, 0], height: 0.5, style: 'stone' },
      { id: 't11', pos: [1, 2, 1], normal: [0, 1, 0], height: 0.5, style: 'accent' },
      { id: 't10', pos: [1, 2, 0], normal: [0, 1, 0], height: 0.5, style: 'stone' },
      { id: 't00', pos: [0, 2, 0], normal: [0, 1, 0], height: 0.5, style: 'stone' },
      { id: 't0m', pos: [0, 2, -1], normal: [0, 1, 0], height: 0.5, style: 'stone' },
      { id: 'tp_tn', pos: [-1, 2, -1], normal: [0, 1, 0], height: 0.5, style: 'teleporter', pairId: 'tn', pairColor: 1 },
      { id: 'tp_fw', pos: [1, 2, -1], normal: [0, 1, 0], height: 0.5, style: 'teleporter', pairId: 'fw', pairColor: 0 },

      // NORTH BACK FACE (-Z normal, z=-2) — unlocks ceiling bridge!
      { id: 'tp_nt', pos: [-1, 1, -2], normal: [0, 0, -1], height: 0.5, style: 'teleporter', pairId: 'tn', pairColor: 1 },
      { id: 'nw1', pos: [0, 1, -2], normal: [0, 0, -1], height: 0.5, style: 'accent' },
      { id: 'nw2', pos: [0, 0, -2], normal: [0, 0, -1], height: 0.5, style: 'button', buttonId: 'b6_n', latch: true },

      // EAST VERTICAL WALL (+X normal, x=2)
      { id: 'tp_wf', pos: [2, 1, -1], normal: [1, 0, 0], height: 0.5, style: 'teleporter', pairId: 'fw', pairColor: 0 },
      { id: 'w10', pos: [2, 1, 0], normal: [1, 0, 0], height: 0.5, style: 'stone' },
      { id: 'w11', pos: [2, 1, 1], normal: [1, 0, 0], height: 0.5, style: 'stone' },
      { id: 'w01', pos: [2, 0, 1], normal: [1, 0, 0], height: 0.5, style: 'accent' },
      { id: 'w00', pos: [2, 0, 0], normal: [1, 0, 0], height: 0.5, style: 'stone' },
      { id: 'tp_es', pos: [2, -1, 0], normal: [1, 0, 0], height: 0.5, style: 'teleporter', pairId: 'es', pairColor: 2 },

      // SOUTH VERTICAL WALL (+Z normal, z=2)
      { id: 'tp_se', pos: [1, -1, 2], normal: [0, 0, 1], height: 0.5, style: 'teleporter', pairId: 'es', pairColor: 2 },
      { id: 'sw0', pos: [0, -1, 2], normal: [0, 0, 1], height: 0.5, style: 'stone' },
      { id: 'sw1', pos: [0, 0, 2], normal: [0, 0, 1], height: 0.5, style: 'accent' },
      { id: 'sw2', pos: [-1, 0, 2], normal: [0, 0, 1], height: 0.5, style: 'stone' },
      { id: 'tp_wc', pos: [-1, -1, 2], normal: [0, 0, 1], height: 0.5, style: 'teleporter', pairId: 'wc', pairColor: 1 },

      // BOTTOM CEILING (-Y normal, y=-2) — UPSIDE DOWN!
      { id: 'tp_cw', pos: [-1, -2, 1], normal: [0, -1, 0], height: 0.5, style: 'teleporter', pairId: 'wc', pairColor: 1 },
      { id: 'c01', pos: [0, -2, 1], normal: [0, -1, 0], height: 0.5, style: 'stone' },
      { id: 'c11', pos: [1, -2, 1], normal: [0, -1, 0], height: 0.5, style: 'stone' },
      { id: 'c10', pos: [1, -2, 0], normal: [0, -1, 0], height: 0.5, style: 'accent' },
      { id: 'c00', pos: [0, -2, 0], normal: [0, -1, 0], height: 0.5, style: 'stone' },
      { id: 'cm0', pos: [-1, -2, 0], normal: [0, -1, 0], height: 0.5, style: 'accent', hiddenUntil: 'b6_n' },
      // Secret teleporter from ceiling back corner to hidden WEST wall!
      { id: 'tp_sec_a', pos: [1, -2, -1], normal: [0, -1, 0], height: 0.5, style: 'teleporter', pairId: 'cw_sec', pairColor: 0 },
      { id: 'portal', pos: [-1, -2, -1], normal: [0, -1, 0], height: 0.5, style: 'portal', decor: 'arch' },

      // HIDDEN WEST VERTICAL WALL (-X normal, x=-2) — completely unseen from front!
      { id: 'tp_sec_b', pos: [-2, -1, -1], normal: [-1, 0, 0], height: 0.5, style: 'teleporter', pairId: 'cw_sec', pairColor: 0 },
      { id: 'xw1', pos: [-2, 0, -1], normal: [-1, 0, 0], height: 0.5, style: 'stone' },
      { id: 'egg6', pos: [-2, 0, 0], normal: [-1, 0, 0], height: 0.5, style: 'secret', decor: 'obelisk' },
    ],
    jewels: [
      { id: 'j6_1', tileId: 't11' },
      { id: 'j6_2', tileId: 'nw1' },
      { id: 'j6_3', tileId: 'w01' },
      { id: 'j6_4', tileId: 'sw1' },
      { id: 'j6_5', tileId: 'c10' },
      { id: 'j6_6', tileId: 't0m' },
    ],
    easterEgg: {
      id: 'egg_6',
      tileId: 'egg6',
      name: 'Sternenuhr',
      whisper: 'Trophäe entdeckt: Sternenuhr',
    },
    scenery: [
      { pos: [0, 0, 0], size: [3, 3, 3], style: 'pillar' },
      { pos: [-4.5, 2.2, -3], size: [0.9, 4.2, 0.9], style: 'pillar' },
      { pos: [4.8, -2.5, -2.5], size: [0.9, 3.8, 0.9], style: 'pillar' },
    ],
  },

  // ============================================================================
  // KAPITEL 7: ZWILLINGSPFAD — Verified 5x5 Twin Hole Labyrinth (win=20, trophy=36)
  // ============================================================================
  {
    index: 6,
    chapter: 7,
    title: 'Zwillingspfad',
    subtitle: 'Nutze die Abgründe beider Welten, um deinen Zwilling zu versetzen',
    hint: 'Bleibt dein Schatten vor einem Loch stehen, verschiebt sich euer Abstand.',
    palette: {
      skyTop: '#4c596b',
      skyBottom: '#d9d5cc',
      fog: '#bfbcc0',
      stoneTop: '#f2efe9',
      stoneSideA: '#c9c4ba',
      stoneSideB: '#9e978d',
      accent: '#c97b63',
      blueBlock: '#3d6ea8',
      yellowBlock: '#e0a938',
      shadowTop: '#3a425e',
      shadowSide: '#1c2133',
      lightWarm: '#fff2e0',
      hemiSky: '#a8b7cc',
      hemiGround: '#595566',
    },
    startTile: 'm_0_4',
    shadowStartTile: 's_0_4',
    shadowMirror: { x: 1, z: 1 },
    portalTile: 'm_4_0',
    initialCamera: { yaw: 0.36, pitch: 0.72, zoom: 16.5 },
    snapAngles: [
      { label: 'Vorne', yaw: 0.32, pitch: 0.76 },
      { label: 'NO', yaw: Math.PI / 4, pitch: PITCH_ISO },
      { label: 'NW', yaw: -Math.PI / 4, pitch: PITCH_ISO },
      { label: 'SO', yaw: (3 * Math.PI) / 4, pitch: PITCH_ISO },
    ],
    tiles: [
      ...buildTwinGrid('m', -6, -2, [[4, 3], [1, 0], [2, 3], [1, 1], [3, 3], [1, 3]], false, {
        m_0_4: { height: 4.2, style: 'accent', decor: 'lantern' },
        m_0_1: { height: 4.0, style: 'accent', decor: 'tree' },
        m_3_4: { height: 4.0, style: 'accent' },
        m_4_2: { height: 4.0, style: 'accent' },
        m_4_0: { height: 5.0, style: 'portal', decor: 'arch' },
      }),
      ...buildTwinGrid('s', 2, -2, [[1, 0], [0, 2], [2, 0], [3, 0], [1, 4], [4, 0]], true, {
        s_0_4: { height: 4.2 },
        s_4_4: { height: 4.2 },
        s_4_1: { height: 4.2 },
        s_0_0: { height: 4.4, style: 'shadow', decor: 'obelisk' },
      }),
    ],
    jewels: [
      { id: 'j7_m1', tileId: 'm_0_1' },
      { id: 'j7_m2', tileId: 'm_3_4' },
      { id: 'j7_m3', tileId: 'm_4_2' },
      { id: 'j7_s1', tileId: 's_4_4', isShadow: true },
      { id: 'j7_s2', tileId: 's_4_1', isShadow: true },
    ],
    easterEgg: {
      id: 'egg_7',
      tileId: 's_0_0',
      name: 'Spiegelscherbe',
      whisper: 'Schatten-Trophäe entdeckt: Spiegelscherbe',
      isShadow: true,
    },
    scenery: [
      { pos: [0, -1.5, 0], size: [0.4, 7.0, 0.4], style: 'pillar' },
    ],
  },

  // ============================================================================
  // KAPITEL 8: ZWISCHENWELTEN — Expansive Dual-Dimension Temple + Secret SW Trophy
  // ============================================================================
  {
    index: 7,
    chapter: 8,
    title: 'Zwischenwelten',
    subtitle: 'Wechsle zwischen Lichtwelt und Anderswelt über drei Perspektiven',
    hint: 'Öffne in der Anderswelt die Brücke und drehe danach nach NO, SO & NW.',
    palette: {
      skyTop: '#d49a7e',
      skyBottom: '#f5e1cf',
      fog: '#ebd5c5',
      stoneTop: '#f7efe6',
      stoneSideA: '#dfb89d',
      stoneSideB: '#bd8f71',
      accent: '#7a52b5',
      blueBlock: '#3d6ea8',
      yellowBlock: '#e5b02c',
      shadowTop: '#312b45',
      shadowSide: '#1b1629',
      altSkyTop: '#241a42',
      altSkyBottom: '#6a529c',
      altStoneTop: '#e3d9ff',
      altStoneSide: '#7c65a8',
      lightWarm: '#ffe6ca',
      hemiSky: '#c7a4d6',
      hemiGround: '#a88474',
    },
    startTile: 'st',
    portalTile: 'portal',
    initialCamera: { yaw: 0.36, pitch: 0.54, zoom: 18.0 },
    snapAngles: [
      { label: 'NO', yaw: Math.PI / 4, pitch: PITCH_ISO },
      { label: 'SO', yaw: (3 * Math.PI) / 4, pitch: PITCH_ISO },
      { label: 'SW', yaw: (-3 * Math.PI) / 4, pitch: PITCH_ISO },
      { label: 'NW', yaw: -Math.PI / 4, pitch: PITCH_ISO },
    ],
    boxes: [{ id: 'box8', tileId: 'a_0_m2', dim: 'alt' }],
    illusionLinks: [
      { id: 'il8_1', fromId: 'ia', toId: 'ib', viewDir: ISO_NE, minDot: 0.94, label: 'Brücke in der Lichtwelt (NO)' },
      { id: 'il8_2', fromId: 'ic', toId: 'id', viewDir: ISO_SE, minDot: 0.94, label: 'Kronenpfad (SO)' },
      { id: 'il8_3', fromId: 'ie', toId: 'if_t', viewDir: ISO_NW, minDot: 0.94, label: 'Spiegelterrasse (NW)' },
      { id: 'il8_egg', fromId: 'a_m1_m3', toId: 'egg8', viewDir: ISO_SW, minDot: 0.94, dim: 'alt', isSecret: true },
    ],
    tiles: [
      // SHARED REALM
      { id: 'st', pos: [-4, 0, 0], dim: 'both', height: 4.2, style: 'accent', decor: 'lantern' },
      { id: 's0', pos: [-3, 0, 0], dim: 'both', height: 3.6, style: 'stone' },
      { id: 's1', pos: [-2, 0, 0], dim: 'both', height: 3.6, style: 'stone' },
      { id: 'gate8', pos: [-1, 0, 0], dim: 'both', height: 4.2, style: 'dimgate' },

      // REAL BRANCH
      { id: 'r_j1a', pos: [-3, 0, -1], dim: 'real', height: 3.2, style: 'stone' },
      { id: 'r_j1b', pos: [-3, 0, -2], dim: 'real', height: 3.6, style: 'stone' },
      { id: 'r_j1c', pos: [-4, 0, -2], dim: 'real', height: 3.8, style: 'accent', decor: 'tree' },

      // Raised bridge after pressing alt button
      { id: 'rb0', pos: [0, 0, 0], dim: 'real', height: 2.2, style: 'accent', hiddenUntil: 'b_alt8' },
      { id: 'rb1', pos: [1, 0, 0], dim: 'real', height: 2.2, style: 'accent', hiddenUntil: 'b_alt8' },
      { id: 'ia', pos: K8_IA, dim: 'real', height: 3.8, style: 'accent', hiddenUntil: 'b_alt8' },

      // Mid terrace (Y=2) via NO
      { id: 'ib', pos: K8_IB, dim: 'both', height: 4.6, style: 'accent' },
      { id: 'm1', pos: [6, 2, 2], dim: 'both', height: 4.6, style: 'stone' },
      { id: 'ic', pos: K8_IC, dim: 'both', height: 4.8, style: 'stone', decor: 'tree' },

      // High terrace (Y=4) via SO + upper astral wing!
      { id: 'id', pos: K8_ID, dim: 'both', height: 5.5, style: 'accent' },
      { id: 'u1', pos: [9, 4, -2], dim: 'both', height: 5.2, style: 'stone' },
      { id: 'gate8_u', pos: [10, 4, -2], dim: 'both', height: 5.4, style: 'dimgate' },
      { id: 'au1', pos: [11, 4, -2], dim: 'alt', height: 5.4, style: 'accent', decor: 'lantern' },
      { id: 'au2', pos: [11, 4, -3], dim: 'alt', height: 5.4, style: 'button', buttonId: 'b8_top', latch: true },
      { id: 'ie', pos: K8_IE, dim: 'both', height: 5.4, style: 'accent', decor: 'lantern' },

      // Summit (Y=6) via NW
      { id: 'if_t', pos: K8_IF, dim: 'both', height: 6.2, style: 'accent' },
      { id: 'p1', pos: [6, 6, -2], dim: 'both', height: 3.0, style: 'accent', hiddenUntil: 'b8_top' },
      { id: 'portal', pos: [5, 6, -2], dim: 'both', height: 6.8, style: 'portal', decor: 'arch' },

      // ASTRAL DIMENSION wing + hidden SW trophy alcove
      { id: 'a_m1_m1', pos: [-1, 0, -1], dim: 'alt', height: 3.4, style: 'stone' },
      { id: 'a_m1_m2', pos: [-1, 0, -2], dim: 'alt', height: 3.4, style: 'stone' },
      { id: 'a_m1_m3', pos: [-1, 0, -3], dim: 'alt', height: 3.6, style: 'accent' },
      { id: 'a_0_m2', pos: [0, 0, -2], dim: 'alt', height: 3.4, style: 'stone' },
      { id: 'a_1_m2', pos: [1, 0, -2], dim: 'alt', height: 3.4, style: 'stone' },
      { id: 'a_2_m2', pos: [2, 0, -2], dim: 'alt', height: 3.6, style: 'button', buttonId: 'b_alt8', latch: true },
      { id: 'a_0_m3', pos: [0, 0, -3], dim: 'alt', height: 4.0, style: 'accent', decor: 'lantern' },
      // Only visible in Anderswelt and reached via unhinted SW illusion from a_m1_m3!
      { id: 'egg8', pos: K8_EGG, dim: 'alt', height: 4.8, style: 'secret', decor: 'obelisk' },
    ],
    jewels: [
      { id: 'j8_1', tileId: 'r_j1c', dim: 'real' },
      { id: 'j8_2', tileId: 'ic', dim: 'both' },
      { id: 'j8_3', tileId: 'a_0_m3', dim: 'alt' },
      { id: 'j8_4', tileId: 'au1', dim: 'alt' },
      { id: 'j8_5', tileId: 'p1', dim: 'both' },
    ],
    easterEgg: {
      id: 'egg_8',
      tileId: 'egg8',
      name: 'Aetherblume',
      whisper: 'Astrale Trophäe entdeckt: Aetherblume',
      dim: 'alt',
    },
    scenery: [
      { pos: [3.5, -2.5, 4], size: [1.4, 5, 1.4], style: 'pillar' },
      { pos: [-5.5, -2, -3.5], size: [1.2, 5.8, 1.2], style: 'pillar' },
    ],
  },

  // ============================================================================
  // KAPITEL 9: DREIFACHER WINKEL — 2 Blue Rotators + Box + Wall Vault + 3 Illusions
  // ============================================================================
  {
    index: 8,
    chapter: 9,
    title: 'Dreifacher Winkel',
    subtitle: 'Zwei blaue Brücken, drei Illusionen und ein geheimes Wandgewölbe',
    hint: 'Nutze NO, NW und SW und erkunde die Seitenwand des oberen Turms.',
    palette: {
      skyTop: '#2a6f7a',
      skyBottom: '#e8d0a0',
      fog: '#cfc59f',
      stoneTop: '#f6efe0',
      stoneSideA: '#d9bc86',
      stoneSideB: '#b89458',
      accent: '#2e8b82',
      blueBlock: '#2d62a3',
      yellowBlock: '#e5b02c',
      shadowTop: '#233238',
      shadowSide: '#142024',
      lightWarm: '#ffebc2',
      hemiSky: '#7ab3ba',
      hemiGround: '#b59362',
    },
    startTile: 'st',
    portalTile: 'portal',
    initialCamera: { yaw: 0.35, pitch: 0.52, zoom: 18.0 },
    snapAngles: [
      { label: 'NO', yaw: Math.PI / 4, pitch: PITCH_ISO },
      { label: 'NW', yaw: -Math.PI / 4, pitch: PITCH_ISO },
      { label: 'SW', yaw: (-3 * Math.PI) / 4, pitch: PITCH_ISO },
      { label: 'SO', yaw: (3 * Math.PI) / 4, pitch: PITCH_ISO },
    ],
    rotators: [
      { id: 'r9a', pivot: [0, 0, 2], axis: 'y', stops: 4, initialStep: 0, handleOffset: [0, -0.55, 0] },
      { id: 'r9b', pivot: [-1, 6, 6], axis: 'y', stops: 4, initialStep: 0, handleOffset: [0, -0.55, 0] },
    ],
    boxes: [{ id: 'box9', tileId: 'bx9' }],
    illusionLinks: [
      { id: 'il9_1', fromId: 'ia9', toId: 'ib9', viewDir: ISO_NE, minDot: 0.94, label: 'Sonnenbrücke (NO)' },
      { id: 'il9_2', fromId: 'ic9', toId: 'id9', viewDir: ISO_NW, minDot: 0.94, label: 'Lagunenpfad (NW)' },
      { id: 'il9_3', fromId: 'ie9', toId: 'if9', viewDir: ISO_SW, minDot: 0.94, label: 'Kronenbrücke (SW)' },
    ],
    tiles: [
      // Tier 1 (Y=0): entry + first blue rotator + box & button
      { id: 'st', pos: [-3, 0, 2], height: 4.2, style: 'accent', decor: 'lantern' },
      { id: 's0', pos: [-2, 0, 2], height: 3.6, style: 'stone' },
      { id: 'r9a_0', pos: [0, 0, 2], height: 3.6, style: 'blue', group: 'r9a' },
      { id: 'r9a_1', pos: [1, 0, 2], height: 0.75, style: 'blue', group: 'r9a' },
      { id: 'r9a_2', pos: [-1, 0, 2], height: 0.75, style: 'blue', group: 'r9a' },
      { id: 's2', pos: [2, 0, 2], height: 3.5, style: 'stone' },
      { id: 's3', pos: [3, 0, 2], height: 3.8, style: 'accent', decor: 'tree' },
      { id: 'bx9', pos: [2, 0, 1], height: 3.4, style: 'stone' },
      { id: 'btn9', pos: [2, 0, 0], height: 3.5, style: 'button', buttonId: 'b9', latch: true },
      { id: 'ia9', pos: K9_IA, height: 4.0, style: 'accent', hiddenUntil: 'b9' },

      // Tier 2 (Y=2) via NO + East balcony spur
      { id: 'ib9', pos: K9_IB, height: 4.4, style: 'accent' },
      { id: 'm9_1', pos: [6, 2, 3], height: 4.2, style: 'stone' },
      { id: 'm9_e1', pos: [7, 2, 3], height: 4.2, style: 'stone' },
      { id: 'm9_e2', pos: [8, 2, 3], height: 4.4, style: 'accent', decor: 'tree' },
      { id: 'm9_e3', pos: [8, 2, 2], height: 4.4, style: 'button', buttonId: 'b9_top', latch: true },
      { id: 'm9_2', pos: [6, 2, 4], height: 4.2, style: 'stone', decor: 'lantern' },
      { id: 'ic9', pos: K9_IC, height: 4.6, style: 'accent' },

      // Tier 3 (Y=4) via NW -> side-wall detour teleporter
      { id: 'id9', pos: K9_ID, height: 5.0, style: 'accent' },
      { id: 'tp9a', pos: [4, 4, 7], height: 4.8, style: 'teleporter', pairId: 'p9w', pairColor: 0 },
      { id: 'm9_3', pos: [3, 4, 8], height: 4.8, style: 'stone' },
      { id: 'ie9', pos: K9_IE, height: 5.0, style: 'stone' },

      // Side Wall Vault (+Z normal at z=4, backing core front face at z=3.5)
      { id: 'tp9b', pos: [4, 4, 4], normal: [0, 0, 1], height: 0.5, style: 'teleporter', pairId: 'p9w', pairColor: 0 },
      { id: 'w9_j', pos: [4, 5, 4], normal: [0, 0, 1], height: 0.5, style: 'accent' },
      { id: 'w9_s', pos: [3, 5, 4], normal: [0, 0, 1], height: 0.5, style: 'button', buttonId: 'b9_egg', latch: true },

      // Tier 4 Apex (Y=6) via SW + second blue rotator!
      { id: 'if9', pos: K9_IF, height: 6.2, style: 'blue', group: 'r9b' },
      { id: 'b9_arm', pos: [-2, 6, 6], height: 0.75, style: 'blue', group: 'r9b' },
      { id: 'j9_t', pos: [-3, 6, 6], height: 6.0, style: 'accent', decor: 'lantern' },
      { id: 'p9_1', pos: [-1, 6, 4], height: 3.0, style: 'accent', hiddenUntil: 'b9_top' },
      { id: 'portal', pos: [-1, 6, 3], height: 6.8, style: 'portal', decor: 'arch' },

      // Hidden trophy revealed beneath the wall vault only after pressing w9_s!
      { id: 'egg9', pos: [3, 4, 4], normal: [0, 0, 1], height: 0.5, style: 'secret', decor: 'obelisk', hiddenUntil: 'b9_egg' },
    ],
    jewels: [
      { id: 'j9_1', tileId: 's3' },
      { id: 'j9_2', tileId: 'm9_e2' },
      { id: 'j9_3', tileId: 'm9_2' },
      { id: 'j9_4', tileId: 'w9_j' },
      { id: 'j9_5', tileId: 'j9_t' },
      { id: 'j9_6', tileId: 'p9_1' },
    ],
    easterEgg: {
      id: 'egg_9',
      tileId: 'egg9',
      name: 'Sonnenuhr',
      whisper: 'Trophäe entdeckt: Sonnenuhr',
    },
    scenery: [
      { pos: [3.5, 4.5, 3.0], size: [2.4, 2.8, 1.0], style: 'pillar' },
      { pos: [-4, -1, 1.5], size: [1.6, 5.5, 1.6], style: 'pillar' },
    ],
  },

  // ============================================================================
  // KAPITEL 10: LANGER KREUZGANG — NEW Sprawling Meditative Journey!
  // ============================================================================
  {
    index: 9,
    chapter: 10,
    title: 'Langer Kreuzgang',
    subtitle: 'Eine weite, ruhige Reise durch Arkaden, Brücken und stille Höfe',
    hint: 'Lass dir Zeit und verbinde die Kreuzgänge über NO, NW und SO.',
    palette: {
      skyTop: '#a68b67',
      skyBottom: '#f2e4cb',
      fog: '#e6d8c0',
      stoneTop: '#faf5eb',
      stoneSideA: '#dbc7a7',
      stoneSideB: '#b89f7c',
      accent: '#7d5a3b',
      blueBlock: '#3b6a94',
      yellowBlock: '#e0aa3a',
      shadowTop: '#332b24',
      shadowSide: '#1c1712',
      lightWarm: '#ffefd4',
      hemiSky: '#c9b495',
      hemiGround: '#a88c6a',
    },
    startTile: 'st',
    portalTile: 'portal',
    initialCamera: { yaw: 0.3, pitch: 0.56, zoom: 19.0 },
    snapAngles: [
      { label: 'NO', yaw: Math.PI / 4, pitch: PITCH_ISO },
      { label: 'NW', yaw: -Math.PI / 4, pitch: PITCH_ISO },
      { label: 'SO', yaw: (3 * Math.PI) / 4, pitch: PITCH_ISO },
      { label: 'SW', yaw: (-3 * Math.PI) / 4, pitch: PITCH_ISO },
    ],
    rotators: [
      { id: 'r10a', pivot: [1, 0, 0], axis: 'y', stops: 4, initialStep: 0, handleOffset: [0, -0.55, 0] },
      { id: 'r10b', pivot: [8, 2, 4], axis: 'y', stops: 4, initialStep: 0, handleOffset: [0, -0.55, 0] },
    ],
    boxes: [{ id: 'bx10', tileId: 'sb10' }],
    illusionLinks: [
      { id: 'il10_1', fromId: 'ia', toId: 'ib', viewDir: ISO_NE, minDot: 0.94, label: 'Ost-Arkade verbunden (NO)' },
      { id: 'il10_2', fromId: 'ic', toId: 'id', viewDir: ISO_NW, minDot: 0.94, label: 'Süd-Kreuzgang (NW)' },
      { id: 'il10_3', fromId: 'ie', toId: 'if_t', viewDir: ISO_SE, minDot: 0.94, label: 'Hoher Chor (SO)' },
      { id: 'il10_egg', fromId: 'e_anc', toId: 'egg10', viewDir: ISO_SW, minDot: 0.94, isSecret: true },
    ],
    tiles: [
      // Tier 1 (Y=0): Sweeping western cloister loop + blue bridge
      { id: 'st', pos: [-3, 0, 2], height: 4.2, style: 'accent', decor: 'lantern' },
      { id: 'w0', pos: [-3, 0, 1], height: 3.6, style: 'stone' },
      { id: 'w1', pos: [-3, 0, 0], height: 3.6, style: 'stone', decor: 'tree' },
      { id: 'w2', pos: [-2, 0, 0], height: 3.6, style: 'stone' },
      { id: 'w3', pos: [-1, 0, 0], height: 3.6, style: 'stone' },
      { id: 'r10a_0', pos: [1, 0, 0], height: 3.6, style: 'blue', group: 'r10a' },
      { id: 'r10a_1', pos: [2, 0, 0], height: 0.75, style: 'blue', group: 'r10a' },
      { id: 'r10a_2', pos: [0, 0, 0], height: 0.75, style: 'blue', group: 'r10a' },
      // North shrine spur reachable by rotating r10a
      { id: 'n1', pos: [1, 0, -2], height: 3.6, style: 'stone' },
      { id: 'n2', pos: [1, 0, -3], height: 3.8, style: 'accent', decor: 'lantern' },
      { id: 'n3', pos: [2, 0, -3], height: 3.8, style: 'stone' },
      // East causeway
      { id: 'e1', pos: [3, 0, 0], height: 3.6, style: 'stone' },
      { id: 'e2', pos: [4, 0, 0], height: 3.6, style: 'stone' },
      { id: 'ia', pos: K10_IA, height: 4.0, style: 'accent' },

      // Tier 2 (Y=2): Long promenade with second blue rotator
      { id: 'ib', pos: K10_IB, height: 4.6, style: 'accent' },
      { id: 'r10b_0', pos: [8, 2, 4], height: 4.4, style: 'blue', group: 'r10b' },
      { id: 'r10b_1', pos: [8, 2, 3], height: 0.75, style: 'blue', group: 'r10b' },
      { id: 'r10b_2', pos: [8, 2, 5], height: 0.75, style: 'blue', group: 'r10b' },
      { id: 'b_spur1', pos: [10, 2, 4], height: 4.6, style: 'stone' },
      { id: 'b_spur2', pos: [11, 2, 4], height: 4.8, style: 'accent', decor: 'tree' },
      { id: 'ic', pos: K10_IC, height: 4.6, style: 'accent' },

      // Tier 3 (Y=4): Long South terrace + box lane gating choir + hidden SW trophy anchor
      { id: 'id', pos: K10_ID, height: 5.2, style: 'accent' },
      { id: 's1', pos: [5, 4, 9], height: 5.0, style: 'stone' },
      { id: 's2', pos: [4, 4, 9], height: 5.0, style: 'stone', decor: 'lantern' },
      { id: 'sb10', pos: [4, 4, 10], height: 5.0, style: 'stone' },
      { id: 'btn10_c', pos: [4, 4, 11], height: 5.2, style: 'button', buttonId: 'b10_choir', latch: true },
      { id: 's3', pos: [3, 4, 9], height: 5.0, style: 'stone' },
      { id: 'ie', pos: K10_IE, height: 5.2, style: 'accent' },
      { id: 'e_anc', pos: [1, 4, 9], height: 5.2, style: 'stone', decor: 'tree' },

      // Hidden trophy pedestal far behind the South gallery (SW secret illusion!)
      { id: 'egg10', pos: K10_EGG, height: 5.8, style: 'secret', decor: 'obelisk' },

      // Tier 4 (Y=6): Grand quiet sanctuary
      { id: 'if_t', pos: K10_IF, height: 6.2, style: 'accent' },
      { id: 'p1', pos: [3, 6, 6], height: 3.0, style: 'accent', hiddenUntil: 'b10_choir' },
      { id: 'p2', pos: [3, 6, 5], height: 6.2, style: 'stone' },
      { id: 'p3', pos: [4, 6, 5], height: 6.4, style: 'accent', decor: 'lantern' },
      { id: 'portal', pos: [4, 6, 4], height: 7.0, style: 'portal', decor: 'arch' },
    ],
    jewels: [
      { id: 'j10_1', tileId: 'n3' },
      { id: 'j10_2', tileId: 'b_spur2' },
      { id: 'j10_3', tileId: 's2' },
      { id: 'j10_4', tileId: 'e_anc' },
      { id: 'j10_5', tileId: 'p3' },
      { id: 'j10_6', tileId: 'w1' },
    ],
    easterEgg: {
      id: 'egg_10',
      tileId: 'egg10',
      name: 'Pilgerkelch',
      whisper: 'Trophäe entdeckt: Pilgerkelch',
    },
    scenery: [
      { pos: [-5.5, -1, 5.5], size: [1.5, 6.2, 1.5], style: 'pillar' },
      { pos: [12, -1, 1], size: [1.6, 6.8, 1.6], style: 'pillar' },
    ],
  },

  // ============================================================================
  // KAPITEL 11: DIE LETZTE ACHSE — Light/Astral + Vertical Crown + Rear-Wall Trophy
  // ============================================================================
  {
    index: 10,
    chapter: 11,
    title: 'Die letzte Achse',
    subtitle: 'Licht, Anderswelt, Illusionen und das senkrechte Kronentor',
    hint: 'Schau auch hinter die Kronenwand – nicht alles liegt auf der Vorderseite.',
    palette: {
      skyTop: '#1f2345',
      skyBottom: '#d9a882',
      fog: '#8d7280',
      stoneTop: '#faf5ea',
      stoneSideA: '#d6c3a5',
      stoneSideB: '#9e8b73',
      accent: '#d6a442',
      blueBlock: '#376bb0',
      yellowBlock: '#ebba3a',
      shadowTop: '#312b48',
      shadowSide: '#191529',
      altSkyTop: '#181136',
      altSkyBottom: '#5a3f96',
      altStoneTop: '#e7ddff',
      altStoneSide: '#7860a8',
      lightWarm: '#ffe6b8',
      hemiSky: '#8c94c9',
      hemiGround: '#b58d72',
      isDark: true,
    },
    startTile: 'st',
    portalTile: 'portal',
    initialCamera: { yaw: 0.42, pitch: 0.54, zoom: 17.5 },
    snapAngles: [
      { label: 'NO', yaw: Math.PI / 4, pitch: PITCH_ISO },
      { label: 'SO', yaw: (3 * Math.PI) / 4, pitch: PITCH_ISO },
      { label: 'Wand', yaw: 0, pitch: 0.14 },
      { label: 'Hinten', yaw: Math.PI, pitch: 0.14 },
    ],
    rotators: [
      { id: 'r11', pivot: [0, 0, 2], axis: 'y', stops: 4, initialStep: 0, handleOffset: [0, -0.55, 0] },
      { id: 'r11b', pivot: [8, 2, 2], axis: 'y', stops: 4, initialStep: 0, handleOffset: [0, -0.55, 0] },
    ],
    boxes: [{ id: 'bx11', tileId: 'a_0_m2', dim: 'alt' }],
    illusionLinks: [
      { id: 'il11_1', fromId: 'ia11', toId: 'ib11', viewDir: ISO_NE, minDot: 0.94, label: 'Erste Achse ausgerichtet (NO)' },
      { id: 'il11_2', fromId: 'ic11', toId: 'id11', viewDir: ISO_SE, minDot: 0.94, label: 'Letzte Achse ausgerichtet (SO)' },
    ],
    tiles: [
      // Start & Blue Rotator (arms swing clear of s2, r_e1, gate11 on all 4 steps)
      { id: 'st', pos: [-4, 0, 2], dim: 'both', height: 4.5, style: 'accent', decor: 'lantern' },
      { id: 's1', pos: [-3, 0, 2], dim: 'both', height: 4.0, style: 'stone' },
      { id: 's2', pos: [-2, 0, 2], dim: 'both', height: 4.0, style: 'stone' },
      { id: 'b0', pos: [0, 0, 2], dim: 'both', height: 4.2, style: 'blue', group: 'r11' },
      { id: 'b1', pos: [1, 0, 2], dim: 'both', height: 0.75, style: 'blue', group: 'r11' },
      { id: 'b2', pos: [-1, 0, 2], dim: 'both', height: 0.75, style: 'blue', group: 'r11' },
      { id: 'r_e1', pos: [2, 0, 2], dim: 'real', height: 4.6, style: 'accent', decor: 'tree' },
      { id: 'gate11', pos: [0, 0, 0], dim: 'both', height: 4.4, style: 'dimgate' },

      // Astral realm push-box
      { id: 'a_0_m1', pos: [0, 0, -1], dim: 'alt', height: 3.6, style: 'stone' },
      { id: 'a_0_m2', pos: [0, 0, -2], dim: 'alt', height: 3.6, style: 'stone' },
      { id: 'btn11', pos: [0, 0, -3], dim: 'alt', height: 3.8, style: 'button', buttonId: 'b11', latch: true },
      { id: 'a_1_m1', pos: [1, 0, -1], dim: 'alt', height: 4.2, style: 'accent', decor: 'lantern' },
      { id: 'a_2_m1', pos: [2, 0, -1], dim: 'alt', height: 4.2, style: 'stone' },

      // Real bridge raised by b11
      { id: 'br11_1', pos: [1, 0, 0], dim: 'real', height: 2.2, style: 'accent', hiddenUntil: 'b11' },
      { id: 'br11_2', pos: [2, 0, 0], dim: 'real', height: 2.2, style: 'accent', hiddenUntil: 'b11' },
      { id: 'br11_3', pos: [3, 0, 0], dim: 'real', height: 2.2, style: 'stone', hiddenUntil: 'b11' },
      { id: 'br11_4', pos: [4, 0, 0], dim: 'real', height: 2.2, style: 'stone', hiddenUntil: 'b11' },
      { id: 'br11_5', pos: [4, 0, -1], dim: 'real', height: 2.2, style: 'stone', hiddenUntil: 'b11' },
      { id: 'ia11', pos: K11_IA, dim: 'real', height: 4.2, style: 'accent', hiddenUntil: 'b11' },

      // Tier 2 (Y=2) via NO + second blue rotator spur (zero overlap on all 4 steps)
      { id: 'ib11', pos: K11_IB, dim: 'both', height: 4.6, style: 'accent' },
      { id: 'm11_1', pos: [8, 2, 0], dim: 'both', height: 4.6, style: 'stone' },
      { id: 'r11b_0', pos: [8, 2, 2], dim: 'both', height: 4.6, style: 'blue', group: 'r11b' },
      { id: 'r11b_1', pos: [8, 2, 1], dim: 'both', height: 0.75, style: 'blue', group: 'r11b' },
      { id: 'r11b_2', pos: [8, 2, 3], dim: 'both', height: 0.75, style: 'blue', group: 'r11b' },
      { id: 'm11_s2', pos: [8, 2, 4], dim: 'both', height: 4.8, style: 'accent', decor: 'lantern' },
      { id: 'ic11', pos: K11_IC, dim: 'both', height: 4.8, style: 'stone' },

      // Tier 3 (Y=4) via SO -> Gravity Teleporter
      { id: 'id11', pos: K11_ID, dim: 'both', height: 5.4, style: 'accent' },
      { id: 'tp11a', pos: [11, 4, -2], dim: 'both', height: 5.4, style: 'teleporter', pairId: 'p11', pairColor: 1 },

      // VERTICAL CROWN WALL (+Z normal at z=-3, backing wall z=[-4.7..-3.6])
      { id: 'tp11b', pos: [7, 4, -3], normal: [0, 0, 1], dim: 'both', height: 0.6, style: 'teleporter', pairId: 'p11', pairColor: 1 },
      { id: 'w11_m', pos: [7, 5, -3], normal: [0, 0, 1], dim: 'both', height: 0.6, style: 'accent' },
      { id: 'w11_r', pos: [8, 5, -3], normal: [0, 0, 1], dim: 'both', height: 0.6, style: 'teleporter', pairId: 'p11_bk', pairColor: 2 },
      { id: 'portal', pos: [7, 6, -3], normal: [0, 0, 1], dim: 'both', height: 0.6, style: 'portal', decor: 'arch' },

      // HIDDEN REAR FACE OF CROWN WALL (-Z normal at z=-5.3, backing face at z=-4.7!)
      { id: 'w11_bk1', pos: [8, 5, -5.3], normal: [0, 0, -1], dim: 'both', height: 0.6, style: 'teleporter', pairId: 'p11_bk', pairColor: 2 },
      { id: 'w11_bk2', pos: [7, 5, -5.3], normal: [0, 0, -1], dim: 'both', height: 0.6, style: 'stone' },
      { id: 'egg11', pos: [6, 5, -5.3], normal: [0, 0, -1], dim: 'both', height: 0.6, style: 'secret', decor: 'obelisk' },
    ],
    jewels: [
      { id: 'j11_1', tileId: 'r_e1', dim: 'real' },
      { id: 'j11_2', tileId: 'a_2_m1', dim: 'alt' },
      { id: 'j11_3', tileId: 'ia11', dim: 'real' },
      { id: 'j11_4', tileId: 'm11_s2', dim: 'both' },
      { id: 'j11_5', tileId: 'm11_1', dim: 'both' },
      { id: 'j11_6', tileId: 'w11_m', dim: 'both' },
    ],
    easterEgg: {
      id: 'egg_11',
      tileId: 'egg11',
      name: 'Krone der Stille',
      whisper: 'Trophäe entdeckt: Krone der Stille',
    },
    scenery: [
      // Backing crown wall spanning z=[-4.7..-3.6] flush against front (+Z) and rear (-Z) tiles
      { pos: [7, 5, -4.15], size: [3.4, 3.8, 1.1], style: 'pillar' },
      { pos: [-5, -1.5, -2.5], size: [1.4, 6.2, 1.4], style: 'pillar' },
    ],
  },

  // ============================================================================
  // KAPITEL 12: SPIEGELHALLE — NEW Verified Mirrored-X 5x5 Twin Labyrinth!
  // ============================================================================
  {
    index: 11,
    chapter: 12,
    title: 'Spiegelhalle',
    subtitle: 'Dein Schatten läuft seitlich entgegengesetzt – nutze jedes Loch klug',
    hint: 'Gehst du nach rechts, weicht dein Zwilling nach links aus.',
    palette: {
      skyTop: '#233b38',
      skyBottom: '#ced9d3',
      fog: '#b2c2ba',
      stoneTop: '#f0f4f1',
      stoneSideA: '#b5c4bd',
      stoneSideB: '#85968f',
      accent: '#b8764a',
      blueBlock: '#3b6d96',
      yellowBlock: '#e0a938',
      shadowTop: '#2e3c47',
      shadowSide: '#172026',
      lightWarm: '#eef7f0',
      hemiSky: '#8fa8a0',
      hemiGround: '#4a5752',
    },
    startTile: 'm_0_4',
    shadowStartTile: 's_4_4',
    shadowMirror: { x: -1, z: 1 },
    portalTile: 'm_4_0',
    initialCamera: { yaw: 0.32, pitch: 0.72, zoom: 16.5 },
    snapAngles: [
      { label: 'Vorne', yaw: 0.25, pitch: 0.78 },
      { label: 'NO', yaw: Math.PI / 4, pitch: PITCH_ISO },
      { label: 'NW', yaw: -Math.PI / 4, pitch: PITCH_ISO },
      { label: 'SO', yaw: (3 * Math.PI) / 4, pitch: PITCH_ISO },
    ],
    tiles: [
      ...buildTwinGrid('m', -6, -2, [[2, 2], [3, 0], [3, 1], [1, 0], [0, 3], [2, 4]], false, {
        m_0_4: { height: 4.2, style: 'accent', decor: 'lantern' },
        m_0_0: { height: 4.0, style: 'accent', decor: 'tree' },
        m_3_2: { height: 4.0, style: 'accent' },
        m_4_4: { height: 4.0, style: 'accent' },
        m_4_0: { height: 5.0, style: 'portal', decor: 'arch' },
      }),
      ...buildTwinGrid('s', 2, -2, [[2, 2], [4, 3], [2, 3], [0, 2], [1, 1], [0, 1]], true, {
        s_4_4: { height: 4.2 },
        s_0_4: { height: 4.2 },
        s_4_1: { height: 4.2 },
        s_0_0: { height: 4.5, style: 'shadow', decor: 'obelisk' },
      }),
    ],
    jewels: [
      { id: 'j12_m1', tileId: 'm_0_0' },
      { id: 'j12_m2', tileId: 'm_3_2' },
      { id: 'j12_m3', tileId: 'm_4_4' },
      { id: 'j12_s1', tileId: 's_0_4', isShadow: true },
      { id: 'j12_s2', tileId: 's_4_1', isShadow: true },
    ],
    easterEgg: {
      id: 'egg_12',
      tileId: 's_0_0',
      name: 'Silberfaden',
      whisper: 'Spiegel-Trophäe entdeckt: Silberfaden',
      isShadow: true,
    },
    scenery: [
      { pos: [0, -1.5, 0], size: [0.35, 7.2, 0.35], style: 'pillar' },
    ],
  },

  // ============================================================================
  // KAPITEL 13: HÄNGENDE GÄRTEN — NEW Sweeping Wall/Ceiling Garden Journey!
  // ============================================================================
  {
    index: 12,
    chapter: 13,
    title: 'Hängende Gärten',
    subtitle: 'Schlendere über Klippen, steile Gartenwände und geheime Bögen',
    hint: 'Nutze NO & SW und schau tief unter die schwebenden Gartenterrassen.',
    palette: {
      skyTop: '#366b56',
      skyBottom: '#ebe0c3',
      fog: '#d1cdb6',
      stoneTop: '#f5f2e6',
      stoneSideA: '#9eb8a0',
      stoneSideB: '#6e8c72',
      accent: '#d6745a',
      blueBlock: '#376da3',
      yellowBlock: '#e5b02c',
      shadowTop: '#24362c',
      shadowSide: '#15211b',
      lightWarm: '#fff2d6',
      hemiSky: '#8fc2a8',
      hemiGround: '#829476',
    },
    startTile: 'st',
    portalTile: 'portal',
    initialCamera: { yaw: 0.42, pitch: 0.54, zoom: 17.5 },
    snapAngles: [
      { label: 'NO', yaw: Math.PI / 4, pitch: PITCH_ISO },
      { label: 'SW', yaw: (-3 * Math.PI) / 4, pitch: PITCH_ISO },
      { label: 'Wand', yaw: Math.PI / 2 - 0.1, pitch: 0.08 },
      { label: 'Unten', yaw: 0.35, pitch: -0.78 },
    ],
    rotators: [
      { id: 'r13', pivot: [10, 2, 4], axis: 'y', stops: 4, initialStep: 0, handleOffset: [0, -0.55, 0] },
    ],
    illusionLinks: [
      { id: 'il13_1', fromId: 'ia', toId: 'ib', viewDir: ISO_NE, minDot: 0.94, label: 'Klippensteg (NO)' },
      { id: 'il13_2', fromId: 'ic', toId: 'id', viewDir: ISO_SW, minDot: 0.94, label: 'Gartenbrücke (SW)' },
    ],
    tiles: [
      // Wide lower garden terrace (Y=0) — underside holds hidden trophy!
      { id: 'st', pos: [-2, 0, 1], height: 2.0, style: 'accent', decor: 'lantern' },
      { id: 'g0', pos: [-1, 0, 1], height: 2.0, style: 'stone', decor: 'tree' },
      { id: 'g1', pos: [0, 0, 1], height: 2.0, style: 'stone' },
      { id: 'g2', pos: [1, 0, 1], height: 2.0, style: 'stone' },
      { id: 'g3', pos: [2, 0, 1], height: 2.0, style: 'stone', decor: 'tree' },
      { id: 'g4', pos: [2, 0, 0], height: 2.0, style: 'stone' },
      { id: 'g5', pos: [3, 0, 0], height: 2.0, style: 'stone' },
      { id: 'ia', pos: K13_IA, height: 2.2, style: 'accent' },

      // Sneaky return teleporter right from the mid garden underside to hidden ceiling!
      { id: 'g_tp_a', pos: [-2, 0, 0], height: 2.0, style: 'teleporter', pairId: 'p13_u', pairColor: 0 },

      // HIDDEN UPSIDE-DOWN CEILING (-Y normal, y=-2.5) directly under start garden!
      { id: 'g_tp_b', pos: [-1, -2.5, 1], normal: [0, -1, 0], height: 0.5, style: 'teleporter', pairId: 'p13_u', pairColor: 0 },
      { id: 'uc1', pos: [0, -2.5, 1], normal: [0, -1, 0], height: 0.5, style: 'stone' },
      { id: 'egg13', pos: [1, -2.5, 1], normal: [0, -1, 0], height: 0.5, style: 'secret', decor: 'obelisk' },

      // Mid floating terrace (Y=2) via NO + blue rotator pavilion!
      { id: 'ib', pos: K13_IB, height: 4.4, style: 'accent' },
      { id: 'm1', pos: [7, 2, 3], height: 4.2, style: 'stone', decor: 'lantern' },
      { id: 'm2', pos: [7, 2, 4], height: 4.2, style: 'stone' },
      { id: 'm3', pos: [8, 2, 4], height: 4.4, style: 'stone', decor: 'tree' },
      { id: 'r13_0', pos: [10, 2, 4], height: 4.4, style: 'blue', group: 'r13' },
      { id: 'r13_1', pos: [9, 2, 4], height: 0.75, style: 'blue', group: 'r13' },
      { id: 'r13_2', pos: [11, 2, 4], height: 0.75, style: 'blue', group: 'r13' },
      { id: 'gp1', pos: [10, 2, 2], height: 4.6, style: 'accent', decor: 'lantern' },
      { id: 'gp2', pos: [10, 2, 6], height: 4.6, style: 'button', buttonId: 'b13_u', latch: true },
      { id: 'ic', pos: K13_IC, height: 4.6, style: 'accent' },

      // High garden bridge (Y=4) via SW -> Vertical East Wall teleport!
      { id: 'id', pos: K13_ID, height: 5.0, style: 'accent' },
      { id: 'u1', pos: [4, 4, 4], height: 4.8, style: 'stone' },
      { id: 'u2', pos: [3, 4, 4], height: 2.8, style: 'accent', hiddenUntil: 'b13_u' },
      { id: 'tp13a', pos: [3, 4, 3], height: 5.0, style: 'teleporter', pairId: 'p13_w', pairColor: 1 },

      // Vertical Wall Terrace (+X normal at x=1.5, core at x=[0.0..1.0])
      { id: 'tp13b', pos: [1.5, 4, 3], normal: [1, 0, 0], height: 0.5, style: 'teleporter', pairId: 'p13_w', pairColor: 1 },
      { id: 'w13_1', pos: [1.5, 5, 3], normal: [1, 0, 0], height: 0.5, style: 'stone' },
      { id: 'w13_2', pos: [1.5, 5, 2], normal: [1, 0, 0], height: 0.5, style: 'accent' },
      { id: 'w13_3', pos: [1.5, 6, 2], normal: [1, 0, 0], height: 0.5, style: 'stone' },
      { id: 'portal', pos: [1.5, 6, 1], normal: [1, 0, 0], height: 0.5, style: 'portal', decor: 'arch' },
    ],
    jewels: [
      { id: 'j13_1', tileId: 'g3' },
      { id: 'j13_2', tileId: 'm3' },
      { id: 'j13_3', tileId: 'gp1' },
      { id: 'j13_4', tileId: 'u1' },
      { id: 'j13_5', tileId: 'w13_2' },
      { id: 'j13_6', tileId: 'w13_3' },
    ],
    easterEgg: {
      id: 'egg_13',
      tileId: 'egg13',
      name: 'Goldenes Blatt',
      whisper: 'Trophäe entdeckt: Goldenes Blatt',
    },
    scenery: [
      // Backing monolith for the elevated vertical East wall tiles (right face at x=1.0)
      { pos: [0.4, 5.0, 2.0], size: [1.2, 3.2, 3.2], style: 'pillar' },
      // Solid slab beneath start garden backing upside-down ceiling tiles (bottom at y=-2.0)
      { pos: [0.0, -1.5, 1.0], size: [3.2, 1.0, 1.4], style: 'pillar' },
    ],
  },

  // ============================================================================
  // KAPITEL 14: UHRWERK DES LICHTS — NEW 3 Blue Rotators + 2 Boxes + 3 Illusions!
  // ============================================================================
  {
    index: 13,
    chapter: 14,
    title: 'Uhrwerk des Lichts',
    subtitle: 'Drei blaue Zahnräder, zwei Kisten und verborgene Achsen',
    hint: 'Bringe beide Kisten auf die Knöpfe und drehe nach NO, NW & SO.',
    palette: {
      skyTop: '#2b344a',
      skyBottom: '#d9a47e',
      fog: '#a8928d',
      stoneTop: '#f5efe6',
      stoneSideA: '#c49d80',
      stoneSideB: '#946e55',
      accent: '#b85c3e',
      blueBlock: '#2d62a3',
      yellowBlock: '#e5b02c',
      shadowTop: '#242938',
      shadowSide: '#141721',
      lightWarm: '#ffe6c7',
      hemiSky: '#7d8eb0',
      hemiGround: '#a87d63',
    },
    startTile: 'st',
    portalTile: 'portal',
    initialCamera: { yaw: 0.34, pitch: 0.56, zoom: 18.5 },
    snapAngles: [
      { label: 'NO', yaw: Math.PI / 4, pitch: PITCH_ISO },
      { label: 'NW', yaw: -Math.PI / 4, pitch: PITCH_ISO },
      { label: 'SO', yaw: (3 * Math.PI) / 4, pitch: PITCH_ISO },
      { label: 'SW', yaw: (-3 * Math.PI) / 4, pitch: PITCH_ISO },
    ],
    rotators: [
      { id: 'r14a', pivot: [0, 0, 0], axis: 'y', stops: 4, initialStep: 0, handleOffset: [0, -0.55, 0] },
      { id: 'r14b', pivot: [9, 2, 2], axis: 'y', stops: 4, initialStep: 0, handleOffset: [0, -0.55, 0] },
      { id: 'r14c', pivot: [3, 6, 6], axis: 'y', stops: 4, initialStep: 0, handleOffset: [0, -0.55, 0] },
    ],
    boxes: [
      { id: 'bx14_1', tileId: 't_box1' },
      { id: 'bx14_2', tileId: 'm_box2' },
    ],
    illusionLinks: [
      { id: 'il14_1', fromId: 'ia', toId: 'ib', viewDir: ISO_NE, minDot: 0.94, label: 'Erstes Rad gekoppelt (NO)' },
      { id: 'il14_2', fromId: 'ic', toId: 'id', viewDir: ISO_NW, minDot: 0.94, label: 'Zweites Rad gekoppelt (NW)' },
      { id: 'il14_3', fromId: 'ie', toId: 'if_t', viewDir: ISO_SE, minDot: 0.94, label: 'Kronrad gekoppelt (SO)' },
      { id: 'il14_egg', fromId: 'c_anc', toId: 'egg14', viewDir: ISO_SW, minDot: 0.94, isSecret: true },
    ],
    tiles: [
      // Tier 1 (Y=0): West entry + rotary gear 1 + Box 1 -> button b14_1
      { id: 'st', pos: [-3, 0, 0], height: 4.2, style: 'accent', decor: 'lantern' },
      { id: 's1', pos: [-2, 0, 0], height: 3.6, style: 'stone' },
      { id: 'r14a_0', pos: [0, 0, 0], height: 3.6, style: 'blue', group: 'r14a' },
      { id: 'r14a_1', pos: [1, 0, 0], height: 0.75, style: 'blue', group: 'r14a' },
      { id: 'r14a_2', pos: [-1, 0, 0], height: 0.75, style: 'blue', group: 'r14a' },
      // North box lane (rotate r14a to connect!)
      { id: 'n1', pos: [0, 0, -2], height: 3.6, style: 'stone' },
      { id: 't_box1', pos: [0, 0, -3], height: 3.6, style: 'stone' },
      { id: 'btn14_1', pos: [0, 0, -4], height: 3.8, style: 'button', buttonId: 'b14_1', latch: true },
      // East bridge rising after b14_1
      { id: 'e1', pos: [2, 0, 0], height: 3.4, style: 'stone' },
      { id: 'e2', pos: [3, 0, 0], height: 2.2, style: 'accent', hiddenUntil: 'b14_1' },
      { id: 'ia', pos: K14_IA, height: 3.8, style: 'accent', hiddenUntil: 'b14_1' },

      // Tier 2 (Y=2) via NO: rotary gear 2 + Box 2 -> button b14_2 (zero arm overlap)
      { id: 'ib', pos: K14_IB, height: 4.4, style: 'accent' },
      { id: 'm_c', pos: [7, 2, 3], height: 4.2, style: 'stone' },
      { id: 'r14b_0', pos: [9, 2, 2], height: 4.4, style: 'blue', group: 'r14b' },
      { id: 'r14b_1', pos: [8, 2, 2], height: 0.75, style: 'blue', group: 'r14b' },
      { id: 'r14b_2', pos: [10, 2, 2], height: 0.75, style: 'blue', group: 'r14b' },
      { id: 'm_box2', pos: [11, 2, 2], height: 4.2, style: 'stone' },
      { id: 'btn14_2', pos: [12, 2, 2], height: 4.4, style: 'button', buttonId: 'b14_2', latch: true },
      { id: 'm_s1', pos: [7, 2, 4], height: 4.2, style: 'stone' },
      { id: 'tp14a', pos: [8, 2, 4], height: 4.4, style: 'teleporter', pairId: 'p14_w', pairColor: 0 },
      { id: 'ic', pos: K14_IC, height: 4.6, style: 'accent', decor: 'lantern' },

      // Side-wall gear tower (+X at x=11.5, backing monolith right face at x=11.0)
      { id: 'tp14b', pos: [11.5, 3, 6], normal: [1, 0, 0], height: 0.5, style: 'teleporter', pairId: 'p14_w', pairColor: 0 },
      { id: 'wg14_1', pos: [11.5, 4, 6], normal: [1, 0, 0], height: 0.5, style: 'accent' },
      { id: 'wg14_2', pos: [11.5, 4, 5], normal: [1, 0, 0], height: 0.5, style: 'button', buttonId: 'b14_3', latch: true },

      // Tier 3 (Y=4) via NW
      { id: 'id', pos: K14_ID, height: 5.0, style: 'accent' },
      { id: 'u1', pos: [4, 4, 8], height: 4.8, style: 'stone' },
      { id: 'u2', pos: [3, 4, 8], height: 4.8, style: 'stone', decor: 'tree' },
      { id: 'ie', pos: K14_IE, height: 5.2, style: 'accent' },

      // Tier 4 (Y=6) via SO: rotary gear 3 + portal + secret SW trophy spur!
      { id: 'if_t', pos: K14_IF, height: 6.0, style: 'blue', group: 'r14c' },
      { id: 'r14c_1', pos: [2, 6, 6], height: 0.75, style: 'blue', group: 'r14c' },
      { id: 'r14c_2', pos: [4, 6, 6], height: 0.75, style: 'blue', group: 'r14c' },
      { id: 'c_anc', pos: [1, 6, 6], height: 6.0, style: 'stone', decor: 'lantern' },
      { id: 'p1', pos: [3, 6, 4], height: 3.0, style: 'accent', hiddenUntil: 'b14_3' },
      { id: 'portal', pos: [3, 6, 3], height: 6.8, style: 'portal', decor: 'arch' },

      // Hidden trophy gear revealed by b14_2 + secret SW illusion from c_anc!
      { id: 'egg14', pos: K14_EGG, height: 6.8, style: 'secret', decor: 'obelisk', hiddenUntil: 'b14_2' },
    ],
    jewels: [
      { id: 'j14_1', tileId: 'n1' },
      { id: 'j14_2', tileId: 'm_box2' },
      { id: 'j14_3', tileId: 'wg14_1' },
      { id: 'j14_4', tileId: 'u2' },
      { id: 'j14_5', tileId: 'c_anc' },
      { id: 'j14_6', tileId: 'p1' },
    ],
    easterEgg: {
      id: 'egg_14',
      tileId: 'egg14',
      name: 'Unruh',
      whisper: 'Trophäe entdeckt: Unruh',
    },
    scenery: [
      { pos: [10.0, 3.5, 5.5], size: [2.0, 3.0, 2.0], style: 'pillar' },
      { pos: [-4, -1.5, -3], size: [1.5, 6.0, 1.5], style: 'pillar' },
      { pos: [10.8, -1, 1.5], size: [1.4, 5.8, 1.4], style: 'pillar' },
    ],
  },

  // ============================================================================
  // KAPITEL 15: HIMMELSSPIRALE — GRAND FINALE (ALL 15 Worlds Combined!)
  // ============================================================================
  {
    index: 14,
    chapter: 15,
    title: 'Himmelsspirale',
    subtitle: 'Das große Finale aus Dimension, Illusion, Wand und umgekehrtem Himmel',
    hint: 'Meistere Licht- & Anderswelt, NO/NW/SW, die Frontwand und die Decke.',
    palette: {
      skyTop: '#131229',
      skyBottom: '#d6b27c',
      fog: '#725d7a',
      stoneTop: '#faf5ea',
      stoneSideA: '#d4be96',
      stoneSideB: '#998262',
      accent: '#e0ae48',
      blueBlock: '#376bb0',
      yellowBlock: '#ebba3a',
      shadowTop: '#2e2948',
      shadowSide: '#171329',
      altSkyTop: '#160d33',
      altSkyBottom: '#573c96',
      altStoneTop: '#ebe0ff',
      altStoneSide: '#785ea8',
      lightWarm: '#ffebb8',
      hemiSky: '#8c94c9',
      hemiGround: '#b58d72',
      isDark: true,
    },
    startTile: 'st',
    portalTile: 'portal',
    initialCamera: { yaw: 0.4, pitch: 0.56, zoom: 19.0 },
    snapAngles: [
      { label: 'NO', yaw: Math.PI / 4, pitch: PITCH_ISO },
      { label: 'NW', yaw: -Math.PI / 4, pitch: PITCH_ISO },
      { label: 'SW', yaw: (-3 * Math.PI) / 4, pitch: PITCH_ISO },
      { label: 'Decke', yaw: 0, pitch: -0.78 },
    ],
    rotators: [
      { id: 'r15', pivot: [0, 0, 0], axis: 'y', stops: 4, initialStep: 0, handleOffset: [0, -0.55, 0] },
    ],
    boxes: [{ id: 'bx15', tileId: 'a15_1', dim: 'alt' }],
    illusionLinks: [
      { id: 'il15_1', fromId: 'ia', toId: 'ib', viewDir: ISO_NE, minDot: 0.94, label: 'Erste Spirale (NO)' },
      { id: 'il15_2', fromId: 'ic', toId: 'id', viewDir: ISO_NW, minDot: 0.94, label: 'Zweite Spirale (NW)' },
      { id: 'il15_3', fromId: 'ie', toId: 'if_t', viewDir: ISO_SW, minDot: 0.94, label: 'Himmelstor (SW)' },
    ],
    tiles: [
      // Tier 1 (Y=0): Start + Blue Rotator + Dimension Gate
      { id: 'st', pos: [-3, 0, 0], dim: 'both', height: 4.5, style: 'accent', decor: 'lantern' },
      { id: 's1', pos: [-2, 0, 0], dim: 'both', height: 4.0, style: 'stone' },
      { id: 'r15_0', pos: [0, 0, 0], dim: 'both', height: 4.0, style: 'blue', group: 'r15' },
      { id: 'r15_1', pos: [1, 0, 0], dim: 'both', height: 0.75, style: 'blue', group: 'r15' },
      { id: 'r15_2', pos: [-1, 0, 0], dim: 'both', height: 0.75, style: 'blue', group: 'r15' },
      { id: 'gate15', pos: [0, 0, -2], dim: 'both', height: 4.2, style: 'dimgate' },

      // Astral puzzle box lane (North)
      { id: 'a15_0', pos: [0, 0, -3], dim: 'alt', height: 3.8, style: 'stone' },
      { id: 'a15_1', pos: [1, 0, -3], dim: 'alt', height: 3.8, style: 'stone' },
      { id: 'btn15', pos: [2, 0, -3], dim: 'alt', height: 4.0, style: 'button', buttonId: 'b15', latch: true },
      { id: 'a15_j', pos: [-1, 0, -3], dim: 'alt', height: 4.0, style: 'accent', decor: 'lantern' },

      // Real east wing raised by b15
      { id: 'e1', pos: [2, 0, 0], dim: 'real', height: 3.8, style: 'stone' },
      { id: 'e2', pos: [3, 0, 0], dim: 'real', height: 2.2, style: 'accent', hiddenUntil: 'b15' },
      { id: 'ia', pos: K15_IA, dim: 'real', height: 4.2, style: 'accent', hiddenUntil: 'b15' },

      // Tier 2 (Y=2) via NO
      { id: 'ib', pos: K15_IB, dim: 'both', height: 4.6, style: 'accent' },
      { id: 'm1', pos: [8, 2, 2], dim: 'both', height: 4.4, style: 'stone', decor: 'tree' },
      { id: 'm2', pos: [8, 2, 3], dim: 'both', height: 4.4, style: 'stone' },
      { id: 'm3', pos: [8, 2, 4], dim: 'both', height: 4.4, style: 'stone' },
      { id: 'ic', pos: K15_IC, dim: 'both', height: 4.8, style: 'accent' },

      // Tier 3 (Y=4) via NW
      { id: 'id', pos: K15_ID, dim: 'both', height: 5.2, style: 'accent' },
      { id: 'u1', pos: [5, 4, 8], dim: 'both', height: 5.0, style: 'stone' },
      { id: 'u2', pos: [4, 4, 8], dim: 'both', height: 5.0, style: 'stone', decor: 'lantern' },
      { id: 'u3', pos: [3, 4, 8], dim: 'both', height: 5.0, style: 'stone' },
      { id: 'ie', pos: K15_IE, dim: 'both', height: 5.4, style: 'accent' },

      // Tier 4 (Y=6) via SW -> Crown Wall Teleporter
      { id: 'if_t', pos: K15_IF, dim: 'both', height: 6.0, style: 'accent' },
      { id: 'c1', pos: [-1, 6, 5], dim: 'both', height: 6.0, style: 'stone' },
      { id: 'tp15a', pos: [-1, 6, 4], dim: 'both', height: 6.2, style: 'teleporter', pairId: 'p15_w', pairColor: 1 },

      // FINAL CROWN MONOLITH (core [-2.5..0.5] x [6.5..9.5] x [-1.5..0.5])
      // Front vertical wall (+Z normal at z=1.0)
      { id: 'tp15b', pos: [-1, 8, 1.0], normal: [0, 0, 1], dim: 'both', height: 0.5, style: 'teleporter', pairId: 'p15_w', pairColor: 1 },
      { id: 'fw1', pos: [-1, 7, 1.0], normal: [0, 0, 1], dim: 'both', height: 0.5, style: 'accent' },
      { id: 'tp15_ceil_a', pos: [0, 7, 1.0], normal: [0, 0, 1], dim: 'both', height: 0.5, style: 'teleporter', pairId: 'p15_c', pairColor: 0 },
      // Upside-down crown ceiling (-Y normal at y=6.0)
      { id: 'tp15_ceil_b', pos: [0, 6.0, -0.5], normal: [0, -1, 0], dim: 'both', height: 0.5, style: 'teleporter', pairId: 'p15_c', pairColor: 0 },
      { id: 'cl1', pos: [-1, 6.0, -0.5], normal: [0, -1, 0], dim: 'both', height: 0.5, style: 'stone' },
      { id: 'portal', pos: [-2, 6.0, -0.5], normal: [0, -1, 0], dim: 'both', height: 0.5, style: 'portal', decor: 'arch' },

      // Dimension gate right on the crown back-link so only Anderswelt reveals the secret trophy!
      { id: 'tp15_sec_a', pos: [-2, 7, 1.0], normal: [0, 0, 1], dim: 'both', height: 0.5, style: 'teleporter', pairId: 'p15_bk', pairColor: 2 },
      // Hidden rear wall (-Z normal at z=-2.0) — trophy ONLY visible from behind in alt realm!
      { id: 'tp15_sec_b', pos: [-2, 7, -2.0], normal: [0, 0, -1], dim: 'both', height: 0.5, style: 'teleporter', pairId: 'p15_bk', pairColor: 2 },
      { id: 'bk15_1', pos: [-1, 7, -2.0], normal: [0, 0, -1], dim: 'both', height: 0.5, style: 'dimgate' },
      { id: 'egg15', pos: [0, 7, -2.0], normal: [0, 0, -1], dim: 'alt', height: 0.5, style: 'secret', decor: 'obelisk' },
    ],
    jewels: [
      { id: 'j15_1', tileId: 'a15_j', dim: 'alt' },
      { id: 'j15_2', tileId: 'ia', dim: 'real' },
      { id: 'j15_3', tileId: 'm1', dim: 'both' },
      { id: 'j15_4', tileId: 'u2', dim: 'both' },
      { id: 'j15_5', tileId: 'fw1', dim: 'both' },
      { id: 'j15_6', tileId: 'cl1', dim: 'both' },
    ],
    easterEgg: {
      id: 'egg_15',
      tileId: 'egg15',
      name: 'Achse der Ewigkeit',
      whisper: 'Trophäe entdeckt: Achse der Ewigkeit',
      dim: 'alt',
    },
    scenery: [
      // Backing monolith for front (+Z at z=0.5), rear (-Z at z=-1.5), and ceiling (-Y at y=6.5)
      { pos: [-1.0, 7.8, -0.5], size: [3.2, 2.6, 2.0], style: 'pillar' },
      { pos: [-5.5, -1.5, -3], size: [1.5, 6.8, 1.5], style: 'pillar' },
    ],
  },
  ...FINALE_LEVELS,
];
