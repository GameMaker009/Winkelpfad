import type { LevelDef, TileDef, Vec3 } from './types';

const ISO_NE: Vec3 = [-1, -1, -1];
const ISO_SE: Vec3 = [-1, -1, 1];
const ISO_SW: Vec3 = [1, -1, 1];
const ISO_NW: Vec3 = [1, -1, -1];
const PITCH_ISO = Math.atan(1 / Math.sqrt(2));

function illPos(from: Vec3, step: Vec3, viewDir: Vec3, k: number): Vec3 {
  return [
    from[0] + step[0] - k * viewDir[0],
    from[1] + step[1] - k * viewDir[1],
    from[2] + step[2] - k * viewDir[2],
  ];
}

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
// PRECOMPUTED EXACT ILLUSION ANCHORS FOR CHAPTERS 16–20
// ============================================================================
// K16: Echos der Tiefe (NO + NW + vertical canyon + upside-down arch + rear wall trophy)
const K16_IA: Vec3 = [3, 0, 0];
const K16_IB: Vec3 = illPos(K16_IA, [1, 0, 0], ISO_NE, 2); // [6, 2, 2]
const K16_IC: Vec3 = [7, 2, 4];
const K16_ID: Vec3 = illPos(K16_IC, [0, 0, 1], ISO_NW, 2); // [5, 4, 7]

// K18: Das Pendel (NO + SO + SW + secret NW alt trophy)
const K18_IA: Vec3 = [4, 0, 0];
const K18_IB: Vec3 = illPos(K18_IA, [1, 0, 0], ISO_NE, 2); // [7, 2, 2]
const K18_IC: Vec3 = [7, 2, 0];
const K18_ID: Vec3 = illPos(K18_IC, [0, 0, -1], ISO_SE, 2); // [9, 4, -3]
const K18_IE: Vec3 = [9, 4, -5];
const K18_IF: Vec3 = illPos(K18_IE, [-1, 0, 0], ISO_SW, 2); // [6, 6, -7]
const K18_EGG: Vec3 = illPos([-1, 0, -4], [0, 0, -1], ISO_NW, 2); // [-3, 2, -3]

// K19: Der Würfelturm (ALL 6 FACES + NO + SO illusions)
const K19_IA: Vec3 = [2, 2, 0];
const K19_IB: Vec3 = illPos(K19_IA, [1, 0, 0], ISO_NE, 2); // [5, 4, 2]
const K19_IC: Vec3 = [7, 4, 2];
const K19_ID: Vec3 = illPos(K19_IC, [0, 0, -1], ISO_SE, 2); // [9, 6, -1]

// K20: DIE GROSSE KATHEDRALE — Massive 5-Minute Grand Finale!
// 4 Illusions (NO, NW, SW, SO) + 3 Blue Rotators + 2 Boxes + 3 Buttons + 2 DimGates + 4 TP Pairs + 6 Faces!
const K20_IA: Vec3 = [5, 0, 0];
const K20_IB: Vec3 = illPos(K20_IA, [1, 0, 0], ISO_NE, 2); // [8, 2, 2]
const K20_IC: Vec3 = [9, 2, 6];
const K20_ID: Vec3 = illPos(K20_IC, [0, 0, 1], ISO_NW, 2); // [7, 4, 9]
const K20_IE: Vec3 = [3, 4, 9];
const K20_IF: Vec3 = illPos(K20_IE, [-1, 0, 0], ISO_SW, 2); // [0, 6, 7]
const K20_IG: Vec3 = [-2, 6, 5];
const K20_IH: Vec3 = illPos(K20_IG, [0, 0, -1], ISO_SE, 2); // [0, 8, 2]

export const FINALE_LEVELS: LevelDef[] = [
  // ============================================================================
  // KAPITEL 16: ECHOS DER TIEFE — Vertical Canyon & 3 Teleporter Strata
  // ============================================================================
  {
    index: 15,
    chapter: 16,
    title: 'Echos der Tiefe',
    subtitle: 'Drei Teleporter-Ebenen führen durch eine tiefe Schlucht bis unter den Bogen',
    hint: 'Drehe nach NO & NW, nutze die Teleporter und sieh hinter die Felswand.',
    palette: {
      skyTop: '#163832',
      skyBottom: '#d8cfa8',
      fog: '#98aba0',
      stoneTop: '#f3efe2',
      stoneSideA: '#8da89d',
      stoneSideB: '#577368',
      accent: '#d48248',
      blueBlock: '#33679c',
      yellowBlock: '#e5b02c',
      shadowTop: '#1b2b28',
      shadowSide: '#0f1a18',
      lightWarm: '#ffefd2',
      hemiSky: '#6fa193',
      hemiGround: '#596e62',
    },
    startTile: 'st',
    portalTile: 'portal',
    initialCamera: { yaw: 0.44, pitch: 0.54, zoom: 18.5 },
    snapAngles: [
      { label: 'NO', yaw: Math.PI / 4, pitch: PITCH_ISO },
      { label: 'NW', yaw: -Math.PI / 4, pitch: PITCH_ISO },
      { label: 'Ost', yaw: Math.PI / 2 - 0.1, pitch: 0.08 },
      { label: 'Hinten', yaw: Math.PI, pitch: 0.08 },
    ],
    rotators: [
      { id: 'r16', pivot: [0, 0, 0], axis: 'y', stops: 4, initialStep: 0, handleOffset: [0, -0.55, 0] },
    ],
    boxes: [{ id: 'bx16', tileId: 'bx16_t' }],
    illusionLinks: [
      { id: 'il16_1', fromId: 'ia', toId: 'ib', viewDir: ISO_NE, minDot: 0.94, label: 'Ostklippe (NO)' },
      { id: 'il16_2', fromId: 'ic', toId: 'id', viewDir: ISO_NW, minDot: 0.94, label: 'Südsteg (NW)' },
    ],
    tiles: [
      // Tier 1 (Y=0): Canyon West rim + blue bridge + north box spur
      { id: 'st', pos: [-3, 0, 1], height: 4.4, style: 'accent', decor: 'lantern' },
      { id: 's0', pos: [-3, 0, 0], height: 4.0, style: 'stone' },
      { id: 's1', pos: [-2, 0, 0], height: 3.8, style: 'stone' },
      { id: 'r16_0', pos: [0, 0, 0], height: 3.6, style: 'blue', group: 'r16' },
      { id: 'r16_1', pos: [1, 0, 0], height: 0.75, style: 'blue', group: 'r16' },
      { id: 'r16_2', pos: [-1, 0, 0], height: 0.75, style: 'blue', group: 'r16' },
      { id: 'n1', pos: [0, 0, -2], height: 3.6, style: 'stone' },
      { id: 'bx16_t', pos: [0, 0, -3], height: 3.6, style: 'stone' },
      { id: 'btn16', pos: [0, 0, -4], height: 3.8, style: 'button', buttonId: 'b16', latch: true },
      { id: 'e1', pos: [2, 0, 0], height: 3.6, style: 'stone' },
      { id: 'ia', pos: K16_IA, height: 3.8, style: 'accent', hiddenUntil: 'b16' },

      // Tier 2 (Y=2) via NO
      { id: 'ib', pos: K16_IB, height: 4.6, style: 'accent' },
      { id: 'm1', pos: [7, 2, 2], height: 4.4, style: 'stone', decor: 'tree' },
      { id: 'm2', pos: [7, 2, 3], height: 4.4, style: 'stone' },
      { id: 'ic', pos: K16_IC, height: 4.6, style: 'accent' },

      // Tier 3 (Y=4) via NW -> Teleporter 1 to East Canyon Wall (+X)
      { id: 'id', pos: K16_ID, height: 5.2, style: 'accent' },
      { id: 'u1', pos: [4, 4, 7], height: 5.0, style: 'stone' },
      { id: 'u2', pos: [3, 4, 7], height: 5.0, style: 'stone', decor: 'lantern' },
      { id: 'tp16_1a', pos: [3, 4, 6], height: 5.2, style: 'teleporter', pairId: 'p16_1', pairColor: 0 },

      // Canyon Monolith core: x=[5.0..6.5], y=[2.5..5.5], z=[0.0..2.0]
      // East wall (+X at x=7.0)
      { id: 'tp16_1b', pos: [7.0, 5, 1], normal: [1, 0, 0], height: 0.5, style: 'teleporter', pairId: 'p16_1', pairColor: 0 },
      { id: 'ew1', pos: [7.0, 4, 1], normal: [1, 0, 0], height: 0.5, style: 'stone' },
      { id: 'ew2', pos: [7.0, 3, 1], normal: [1, 0, 0], height: 0.5, style: 'accent' },
      { id: 'tp16_2a', pos: [7.0, 3, 0], normal: [1, 0, 0], height: 0.5, style: 'teleporter', pairId: 'p16_2', pairColor: 1 },
      { id: 'tp16_3a', pos: [7.0, 5, 0], normal: [1, 0, 0], height: 0.5, style: 'teleporter', pairId: 'p16_3', pairColor: 2 },

      // Upside-down Canyon Bridge (-Y at y=2.0, exact unit spacing flush under core)
      { id: 'tp16_2b', pos: [6.0, 2.0, 1.5], normal: [0, -1, 0], height: 0.5, style: 'teleporter', pairId: 'p16_2', pairColor: 1 },
      { id: 'cl16_1', pos: [5.0, 2.0, 1.5], normal: [0, -1, 0], height: 0.5, style: 'stone' },
      { id: 'cl16_2', pos: [5.0, 2.0, 0.5], normal: [0, -1, 0], height: 0.5, style: 'accent' },
      { id: 'portal', pos: [6.0, 2.0, 0.5], normal: [0, -1, 0], height: 0.5, style: 'portal', decor: 'arch' },

      // Hidden Rear Cliff Wall (-Z at z=-0.5) — invisible from front!
      { id: 'tp16_3b', pos: [6.0, 5, -0.5], normal: [0, 0, -1], height: 0.5, style: 'teleporter', pairId: 'p16_3', pairColor: 2 },
      { id: 'rw16_1', pos: [5.0, 5, -0.5], normal: [0, 0, -1], height: 0.5, style: 'stone' },
      { id: 'egg16', pos: [5.0, 4, -0.5], normal: [0, 0, -1], height: 0.5, style: 'secret', decor: 'obelisk' },
    ],
    jewels: [
      { id: 'j16_1', tileId: 'n1' },
      { id: 'j16_2', tileId: 'm1' },
      { id: 'j16_3', tileId: 'u2' },
      { id: 'j16_4', tileId: 'ew2' },
      { id: 'j16_5', tileId: 'cl16_2' },
    ],
    easterEgg: {
      id: 'egg_16',
      tileId: 'egg16',
      name: 'Abgrundglocke',
      whisper: 'Trophäe entdeckt: Abgrundglocke',
    },
    scenery: [
      // Main canyon monolith backing East (+X=6.5), Rear (-Z=0.0), and Ceiling (-Y=2.5)
      { pos: [5.5, 4.0, 1.0], size: [2.0, 3.0, 2.0], style: 'pillar' },
      { pos: [-5.5, -1.5, -2.5], size: [1.5, 6.2, 1.5], style: 'pillar' },
    ],
  },

  // ============================================================================
  // KAPITEL 17: DOPPELTE KRONE — Verified Doubly-Inverted 5x5 Twin Maze!
  // ============================================================================
  {
    index: 16,
    chapter: 17,
    title: 'Doppelte Krone',
    subtitle: 'Beide Achsen sind vertauscht – jede Richtung spiegelt deinen Weg',
    hint: 'Links wird rechts und vorn wird hinten. Versetze deinen Zwilling an den Lücken.',
    palette: {
      skyTop: '#4a2130',
      skyBottom: '#e0c6c1',
      fog: '#b89da3',
      stoneTop: '#f7f0ef',
      stoneSideA: '#cfaab0',
      stoneSideB: '#9e757d',
      accent: '#d49d4a',
      blueBlock: '#3b6d96',
      yellowBlock: '#e5b02c',
      shadowTop: '#322b3d',
      shadowSide: '#1a1521',
      lightWarm: '#ffeae6',
      hemiSky: '#b58e98',
      hemiGround: '#59424b',
    },
    startTile: 'm_0_4',
    shadowStartTile: 's_4_0',
    shadowMirror: { x: -1, z: -1 },
    portalTile: 'm_4_0',
    initialCamera: { yaw: 0.34, pitch: 0.72, zoom: 16.5 },
    snapAngles: [
      { label: 'Vorne', yaw: 0.28, pitch: 0.76 },
      { label: 'NO', yaw: Math.PI / 4, pitch: PITCH_ISO },
      { label: 'NW', yaw: -Math.PI / 4, pitch: PITCH_ISO },
      { label: 'SO', yaw: (3 * Math.PI) / 4, pitch: PITCH_ISO },
    ],
    tiles: [
      ...buildTwinGrid('m', -6, -2, [[3, 4], [2, 2], [4, 1], [1, 2], [0, 2], [1, 4]], false, {
        m_0_4: { height: 4.2, style: 'accent', decor: 'lantern' },
        m_0_0: { height: 4.0, style: 'accent', decor: 'tree' },
        m_3_1: { height: 4.0, style: 'accent' },
        m_4_4: { height: 4.0, style: 'accent' },
        m_4_0: { height: 5.0, style: 'portal', decor: 'arch' },
      }),
      ...buildTwinGrid('s', 2, -2, [[0, 1], [0, 2], [0, 3], [2, 4], [1, 1], [3, 3]], true, {
        s_4_0: { height: 4.2 },
        s_0_4: { height: 4.2 },
        s_4_4: { height: 4.2 },
        s_0_0: { height: 4.6, style: 'shadow', decor: 'obelisk' },
      }),
    ],
    jewels: [
      { id: 'j17_m1', tileId: 'm_0_0' },
      { id: 'j17_m2', tileId: 'm_3_1' },
      { id: 'j17_m3', tileId: 'm_4_4' },
      { id: 'j17_s1', tileId: 's_0_4', isShadow: true },
      { id: 'j17_s2', tileId: 's_4_4', isShadow: true },
    ],
    easterEgg: {
      id: 'egg_17',
      tileId: 's_0_0',
      name: 'Gegenlicht-Siegel',
      whisper: 'Spiegel-Trophäe entdeckt: Gegenlicht-Siegel',
      isShadow: true,
    },
    scenery: [
      { pos: [0, -1.5, 0], size: [0.38, 7.2, 0.38], style: 'pillar' },
    ],
  },

  // ============================================================================
  // KAPITEL 18: DAS PENDEL — Dimension-Hopping Clockwork (2 Rotators, 2 Boxes, 3 Illusions)
  // ============================================================================
  {
    index: 17,
    chapter: 18,
    title: 'Das Pendel',
    subtitle: 'Schwinge zwischen Licht- und Anderswelt über doppelte Zahnräder',
    hint: 'Öffne die Brücken in beiden Dimensionen und richte NO, SO & SW aus.',
    palette: {
      skyTop: '#4f3028',
      skyBottom: '#f0cfa8',
      fog: '#cfad95',
      stoneTop: '#faf3e8',
      stoneSideA: '#d4a383',
      stoneSideB: '#9c6e52',
      accent: '#6b4ba8',
      blueBlock: '#3165a3',
      yellowBlock: '#e5b02c',
      shadowTop: '#2b2438',
      shadowSide: '#171221',
      altSkyTop: '#161133',
      altSkyBottom: '#5c4196',
      altStoneTop: '#e6ddff',
      altStoneSide: '#785fa8',
      lightWarm: '#ffe6c7',
      hemiSky: '#c7a495',
      hemiGround: '#946e59',
    },
    startTile: 'st',
    portalTile: 'portal',
    initialCamera: { yaw: 0.36, pitch: 0.56, zoom: 19.5 },
    snapAngles: [
      { label: 'NO', yaw: Math.PI / 4, pitch: PITCH_ISO },
      { label: 'SO', yaw: (3 * Math.PI) / 4, pitch: PITCH_ISO },
      { label: 'SW', yaw: (-3 * Math.PI) / 4, pitch: PITCH_ISO },
      { label: 'NW', yaw: -Math.PI / 4, pitch: PITCH_ISO },
    ],
    rotators: [
      { id: 'r18a', pivot: [0, 0, 0], axis: 'y', stops: 4, initialStep: 0, handleOffset: [0, -0.55, 0] },
      { id: 'r18b', pivot: [7, 2, 2], axis: 'y', stops: 4, initialStep: 0, handleOffset: [0, -0.55, 0] },
    ],
    boxes: [
      { id: 'bx18_a', tileId: 'a18_box', dim: 'alt' },
      { id: 'bx18_r', tileId: 'r18_box', dim: 'real' },
    ],
    illusionLinks: [
      { id: 'il18_1', fromId: 'ia', toId: 'ib', viewDir: ISO_NE, minDot: 0.94, label: 'Pendelsteg (NO)' },
      { id: 'il18_2', fromId: 'ic', toId: 'id', viewDir: ISO_SE, minDot: 0.94, label: 'Gegenpendel (SO)' },
      { id: 'il18_3', fromId: 'ie', toId: 'if_t', viewDir: ISO_SW, minDot: 0.94, label: 'Kronpendel (SW)' },
      { id: 'il18_egg', fromId: 'a18_anc', toId: 'egg18', viewDir: ISO_NW, minDot: 0.94, dim: 'alt', isSecret: true },
    ],
    tiles: [
      // Tier 1 (Y=0): Dual-dimension base with rotary gear + alt box + real box
      { id: 'st', pos: [-3, 0, 0], dim: 'both', height: 4.4, style: 'accent', decor: 'lantern' },
      { id: 's1', pos: [-2, 0, 0], dim: 'both', height: 3.8, style: 'stone' },
      { id: 'r18a_0', pos: [0, 0, 0], dim: 'both', height: 3.8, style: 'blue', group: 'r18a' },
      { id: 'r18a_1', pos: [1, 0, 0], dim: 'both', height: 0.75, style: 'blue', group: 'r18a' },
      { id: 'r18a_2', pos: [-1, 0, 0], dim: 'both', height: 0.75, style: 'blue', group: 'r18a' },
      { id: 'gate18', pos: [0, 0, -2], dim: 'both', height: 4.0, style: 'dimgate' },

      // Alt North wing + hidden NW trophy anchor
      { id: 'a18_1', pos: [0, 0, -3], dim: 'alt', height: 3.8, style: 'stone' },
      { id: 'a18_box', pos: [1, 0, -3], dim: 'alt', height: 3.8, style: 'stone' },
      { id: 'btn18_a', pos: [2, 0, -3], dim: 'alt', height: 4.0, style: 'button', buttonId: 'b18_a', latch: true },
      { id: 'a18_2', pos: [0, 0, -4], dim: 'alt', height: 3.8, style: 'stone' },
      { id: 'a18_anc', pos: [-1, 0, -4], dim: 'alt', height: 4.0, style: 'accent', decor: 'lantern' },
      { id: 'egg18', pos: K18_EGG, dim: 'alt', height: 4.8, style: 'secret', decor: 'obelisk' },

      // Real South wing (box 2 unlocks upper bridge!)
      { id: 'r18_s1', pos: [0, 0, 2], dim: 'real', height: 3.6, style: 'stone' },
      { id: 'r18_box', pos: [0, 0, 3], dim: 'real', height: 3.6, style: 'stone' },
      { id: 'btn18_r', pos: [0, 0, 4], dim: 'real', height: 3.8, style: 'button', buttonId: 'b18_r', latch: true },

      // Real East bridge unlocked by alt button b18_a
      { id: 'e1', pos: [2, 0, 0], dim: 'real', height: 3.6, style: 'stone' },
      { id: 'e2', pos: [3, 0, 0], dim: 'real', height: 2.2, style: 'accent', hiddenUntil: 'b18_a' },
      { id: 'ia', pos: K18_IA, dim: 'real', height: 4.0, style: 'accent', hiddenUntil: 'b18_a' },

      // Tier 2 (Y=2) via NO + second rotator
      { id: 'ib', pos: K18_IB, dim: 'both', height: 4.6, style: 'blue', group: 'r18b' },
      { id: 'r18b_1', pos: [8, 2, 2], dim: 'both', height: 0.75, style: 'blue', group: 'r18b' },
      { id: 'r18b_2', pos: [6, 2, 2], dim: 'both', height: 0.75, style: 'blue', group: 'r18b' },
      { id: 'ic', pos: K18_IC, dim: 'both', height: 4.8, style: 'accent', decor: 'tree' },

      // Tier 3 (Y=4) via SO (bridge segment hidden until real box button b18_r!)
      { id: 'id', pos: K18_ID, dim: 'both', height: 5.4, style: 'accent' },
      { id: 'u1', pos: [9, 4, -4], dim: 'both', height: 3.0, style: 'accent', hiddenUntil: 'b18_r' },
      { id: 'ie', pos: K18_IE, dim: 'both', height: 5.6, style: 'accent', decor: 'lantern' },

      // Tier 4 (Y=6) summit via SW
      { id: 'if_t', pos: K18_IF, dim: 'both', height: 6.4, style: 'accent' },
      { id: 'p1', pos: [5, 6, -7], dim: 'both', height: 6.2, style: 'stone' },
      { id: 'p2', pos: [4, 6, -7], dim: 'both', height: 6.4, style: 'stone' },
      { id: 'portal', pos: [4, 6, -8], dim: 'both', height: 7.0, style: 'portal', decor: 'arch' },
    ],
    jewels: [
      { id: 'j18_1', tileId: 'a18_2', dim: 'alt' },
      { id: 'j18_2', tileId: 'r18_s1', dim: 'real' },
      { id: 'j18_3', tileId: 'ic', dim: 'both' },
      { id: 'j18_4', tileId: 'ie', dim: 'both' },
      { id: 'j18_5', tileId: 'p2', dim: 'both' },
    ],
    easterEgg: {
      id: 'egg_18',
      tileId: 'egg18',
      name: 'Mondpendel',
      whisper: 'Astrale Trophäe entdeckt: Mondpendel',
      dim: 'alt',
    },
    scenery: [
      { pos: [-5, -1.5, -2], size: [1.5, 6.2, 1.5], style: 'pillar' },
      { pos: [12, -1, 1], size: [1.6, 6.8, 1.6], style: 'pillar' },
    ],
  },

  // ============================================================================
  // KAPITEL 19: DER WÜRFELTURM — ALL 6 FACES + Dual Illusions + Blue Rotator!
  // ============================================================================
  {
    index: 18,
    chapter: 19,
    title: 'Der Würfelturm',
    subtitle: 'Erobere alle sechs Seiten des schwebenden Turms und die Himmelsbrücken',
    hint: 'Der Turm hat oben, unten, links, rechts, vorn und hinten Wege!',
    palette: {
      skyTop: '#1c3e5e',
      skyBottom: '#dcebf5',
      fog: '#b8cfde',
      stoneTop: '#f5f8fc',
      stoneSideA: '#99b8cf',
      stoneSideB: '#6588a3',
      accent: '#d9994a',
      blueBlock: '#2d62a3',
      yellowBlock: '#ebba3a',
      shadowTop: '#213140',
      shadowSide: '#111b24',
      lightWarm: '#fff5e0',
      hemiSky: '#8cb8d6',
      hemiGround: '#6c8091',
    },
    startTile: 'st',
    portalTile: 'portal',
    initialCamera: { yaw: 0.65, pitch: 0.56, zoom: 17.5 },
    snapAngles: [
      { label: 'NO', yaw: Math.PI / 4, pitch: PITCH_ISO },
      { label: 'SO', yaw: (3 * Math.PI) / 4, pitch: PITCH_ISO },
      { label: 'Hinten', yaw: Math.PI, pitch: 0.1 },
      { label: 'Decke', yaw: 0.4, pitch: -0.78 },
    ],
    rotators: [
      { id: 'r19', pivot: [5, 4, 2], axis: 'y', stops: 4, initialStep: 0, handleOffset: [0, -0.55, 0] },
    ],
    illusionLinks: [
      { id: 'il19_1', fromId: 'ia', toId: 'ib', viewDir: ISO_NE, minDot: 0.94, label: 'Turmspiegel (NO)' },
      { id: 'il19_2', fromId: 'ic', toId: 'id', viewDir: ISO_SE, minDot: 0.94, label: 'Krone erreicht (SO)' },
    ],
    tiles: [
      // MAIN CUBE CORE: [-1.5..1.5]^3 (centered at 0,0,0)
      // 1. TOP FACE (+Y at y=2)
      { id: 'st', pos: [-1, 2, 1], normal: [0, 1, 0], height: 0.5, style: 'accent', decor: 'lantern' },
      { id: 't01', pos: [0, 2, 1], normal: [0, 1, 0], height: 0.5, style: 'stone' },
      { id: 't11', pos: [1, 2, 1], normal: [0, 1, 0], height: 0.5, style: 'stone' },
      { id: 't10', pos: [1, 2, 0], normal: [0, 1, 0], height: 0.5, style: 'accent' },
      { id: 'ia', pos: K19_IA, normal: [0, 1, 0], height: 0.5, style: 'accent' },
      { id: 'tp_te', pos: [1, 2, -1], normal: [0, 1, 0], height: 0.5, style: 'teleporter', pairId: 'p19_1', pairColor: 0 },

      // 2. EAST FACE (+X at x=2)
      { id: 'tp_et', pos: [2, 1, -1], normal: [1, 0, 0], height: 0.5, style: 'teleporter', pairId: 'p19_1', pairColor: 0 },
      { id: 'e10', pos: [2, 1, 0], normal: [1, 0, 0], height: 0.5, style: 'stone' },
      { id: 'e00', pos: [2, 0, 0], normal: [1, 0, 0], height: 0.5, style: 'accent' },
      { id: 'tp_es', pos: [2, -1, 0], normal: [1, 0, 0], height: 0.5, style: 'teleporter', pairId: 'p19_2', pairColor: 1 },

      // 3. SOUTH FACE (+Z at z=2)
      { id: 'tp_se', pos: [1, -1, 2], normal: [0, 0, 1], height: 0.5, style: 'teleporter', pairId: 'p19_2', pairColor: 1 },
      { id: 's0', pos: [0, -1, 2], normal: [0, 0, 1], height: 0.5, style: 'stone' },
      { id: 's1', pos: [-1, -1, 2], normal: [0, 0, 1], height: 0.5, style: 'accent' },
      { id: 'tp_sw', pos: [-1, 0, 2], normal: [0, 0, 1], height: 0.5, style: 'teleporter', pairId: 'p19_3', pairColor: 2 },

      // 4. WEST FACE (-X at x=-2)
      { id: 'tp_ws', pos: [-2, 0, 1], normal: [-1, 0, 0], height: 0.5, style: 'teleporter', pairId: 'p19_3', pairColor: 2 },
      { id: 'w1', pos: [-2, 0, 0], normal: [-1, 0, 0], height: 0.5, style: 'stone' },
      { id: 'w2', pos: [-2, 1, 0], normal: [-1, 0, 0], height: 0.5, style: 'accent' },
      { id: 'tp_wn', pos: [-2, 1, -1], normal: [-1, 0, 0], height: 0.5, style: 'teleporter', pairId: 'p19_4', pairColor: 0 },

      // 5. NORTH BACK FACE (-Z at z=-2)
      { id: 'tp_nw', pos: [-1, 1, -2], normal: [0, 0, -1], height: 0.5, style: 'teleporter', pairId: 'p19_4', pairColor: 0 },
      { id: 'n0', pos: [0, 1, -2], normal: [0, 0, -1], height: 0.5, style: 'stone' },
      { id: 'n1', pos: [0, 0, -2], normal: [0, 0, -1], height: 0.5, style: 'accent' },
      { id: 'tp_nb', pos: [0, -1, -2], normal: [0, 0, -1], height: 0.5, style: 'teleporter', pairId: 'p19_5', pairColor: 1 },

      // 6. BOTTOM CEILING (-Y at y=-2) — HIDDEN TROPHY!
      { id: 'tp_bn', pos: [0, -2, -1], normal: [0, -1, 0], height: 0.5, style: 'teleporter', pairId: 'p19_5', pairColor: 1 },
      { id: 'b0', pos: [0, -2, 0], normal: [0, -1, 0], height: 0.5, style: 'stone' },
      { id: 'egg19', pos: [-1, -2, 0], normal: [0, -1, 0], height: 0.5, style: 'secret', decor: 'obelisk' },

      // Sky towers reached via NO illusion from Top Face!
      { id: 'ib', pos: K19_IB, height: 5.0, style: 'blue', group: 'r19' },
      { id: 'r19_1', pos: [6, 4, 2], height: 0.75, style: 'blue', group: 'r19' },
      { id: 'r19_2', pos: [4, 4, 2], height: 0.75, style: 'blue', group: 'r19' },
      { id: 'r_n1', pos: [5, 4, 0], height: 4.8, style: 'stone', decor: 'tree' },
      { id: 'ic', pos: K19_IC, height: 5.2, style: 'accent' },

      // Summit Crown (Y=6) via SO illusion
      { id: 'id', pos: K19_ID, height: 6.2, style: 'accent' },
      { id: 'p1', pos: [9, 6, -2], height: 6.2, style: 'stone' },
      { id: 'portal', pos: [9, 6, -3], height: 7.0, style: 'portal', decor: 'arch' },
    ],
    jewels: [
      { id: 'j19_1', tileId: 'e00' },
      { id: 'j19_2', tileId: 's1' },
      { id: 'j19_3', tileId: 'w2' },
      { id: 'j19_4', tileId: 'n1' },
      { id: 'j19_5', tileId: 'r_n1' },
      { id: 'j19_6', tileId: 'p1' },
    ],
    easterEgg: {
      id: 'egg_19',
      tileId: 'egg19',
      name: 'Frostkristall',
      whisper: 'Trophäe entdeckt: Frostkristall',
    },
    scenery: [
      { pos: [0, 0, 0], size: [3.0, 3.0, 3.0], style: 'pillar' },
      { pos: [-5.5, 2, -4], size: [1.1, 5.2, 1.1], style: 'pillar' },
    ],
  },

  // ============================================================================
  // KAPITEL 20: DIE GROSSE KATHEDRALE — MASSIVE 5-MINUTE GRAND FINALE!
  // 4 Illusions (NO/NW/SW/SO) + 3 Blue Rotators + 2 Boxes + 3 Buttons +
  // 2 DimGates + 4 TP Pairs + East Wall + Front Crown + Ceiling + Hidden Rear Trophy!
  // ============================================================================
  {
    index: 19,
    chapter: 20,
    title: 'Die Große Kathedrale',
    subtitle: 'Das große Finale – alle Welten, Winkel und Wände in einem Bauwerk',
    hint: 'Lass dir Zeit: erobere erst den Hof, dann die vier Himmelsflügel und die Krone.',
    palette: {
      skyTop: '#120f26',
      skyBottom: '#e0b97e',
      fog: '#685275',
      stoneTop: '#fcf7ee',
      stoneSideA: '#d9c298',
      stoneSideB: '#9c835e',
      accent: '#d99e3b',
      blueBlock: '#2f65ad',
      yellowBlock: '#ebba3a',
      shadowTop: '#2b2442',
      shadowSide: '#141024',
      altSkyTop: '#0f0829',
      altSkyBottom: '#553696',
      altStoneTop: '#ebe0ff',
      altStoneSide: '#785ca8',
      lightWarm: '#ffebb5',
      hemiSky: '#9a94cf',
      hemiGround: '#b58d6b',
      isDark: true,
    },
    startTile: 'st',
    portalTile: 'portal',
    initialCamera: { yaw: 0.36, pitch: 0.56, zoom: 22.5 },
    snapAngles: [
      { label: 'NO', yaw: Math.PI / 4, pitch: PITCH_ISO },
      { label: 'NW', yaw: -Math.PI / 4, pitch: PITCH_ISO },
      { label: 'SW', yaw: (-3 * Math.PI) / 4, pitch: PITCH_ISO },
      { label: 'SO', yaw: (3 * Math.PI) / 4, pitch: PITCH_ISO },
      { label: 'Decke', yaw: 0, pitch: -0.78 },
    ],
    rotators: [
      { id: 'r20a', pivot: [0, 0, 0], axis: 'y', stops: 4, initialStep: 0, handleOffset: [0, -0.55, 0] },
      { id: 'r20b', pivot: [9, 2, 4], axis: 'y', stops: 4, initialStep: 0, handleOffset: [0, -0.55, 0] },
      { id: 'r20c', pivot: [0, 6, 7], axis: 'y', stops: 4, initialStep: 0, handleOffset: [0, -0.55, 0] },
    ],
    boxes: [
      { id: 'bx20_alt', tileId: 'a20_box', dim: 'alt' },
      { id: 'bx20_real', tileId: 'm20_box', dim: 'real' },
    ],
    illusionLinks: [
      { id: 'il20_1', fromId: 'ia', toId: 'ib', viewDir: ISO_NE, minDot: 0.94, label: 'Ost-Schiff verbunden (NO)' },
      { id: 'il20_2', fromId: 'ic', toId: 'id', viewDir: ISO_NW, minDot: 0.94, label: 'Süd-Chor verbunden (NW)' },
      { id: 'il20_3', fromId: 'ie', toId: 'if_t', viewDir: ISO_SW, minDot: 0.94, label: 'West-Empore verbunden (SW)' },
      { id: 'il20_4', fromId: 'ig', toId: 'ih', viewDir: ISO_SE, minDot: 0.94, label: 'Hochaltar erreicht (SO)' },
    ],
    tiles: [
      // === WING 1 (Y=0): GRAND NAVE, ROTATOR A, ASTRAL & REAL BOX PUZZLES ===
      { id: 'st', pos: [-4, 0, 2], dim: 'both', height: 4.8, style: 'accent', decor: 'lantern' },
      { id: 'n_w1', pos: [-4, 0, 1], dim: 'both', height: 4.2, style: 'stone' },
      { id: 'n_w2', pos: [-4, 0, 0], dim: 'both', height: 4.2, style: 'stone', decor: 'tree' },
      { id: 'n_w3', pos: [-3, 0, 0], dim: 'both', height: 4.0, style: 'stone' },
      { id: 'n_w4', pos: [-2, 0, 0], dim: 'both', height: 4.0, style: 'stone' },
      { id: 'r20a_0', pos: [0, 0, 0], dim: 'both', height: 4.0, style: 'blue', group: 'r20a' },
      { id: 'r20a_1', pos: [1, 0, 0], dim: 'both', height: 0.75, style: 'blue', group: 'r20a' },
      { id: 'r20a_2', pos: [-1, 0, 0], dim: 'both', height: 0.75, style: 'blue', group: 'r20a' },

      // North Astral Chapel (Dimension Gate + Box 1 -> button b20_east)
      { id: 'gate20_1', pos: [0, 0, -2], dim: 'both', height: 4.2, style: 'dimgate' },
      { id: 'a20_1', pos: [0, 0, -3], dim: 'alt', height: 3.8, style: 'stone' },
      { id: 'a20_box', pos: [0, 0, -4], dim: 'alt', height: 3.8, style: 'stone' },
      { id: 'btn20_e', pos: [0, 0, -5], dim: 'alt', height: 4.2, style: 'button', buttonId: 'b20_east', latch: true },
      { id: 'a20_j', pos: [-1, 0, -3], dim: 'alt', height: 4.2, style: 'accent', decor: 'lantern' },
      { id: 'a20_j2', pos: [-2, 0, -3], dim: 'alt', height: 4.2, style: 'stone' },

      // South Real Transept (Box 2 -> button b20_south, lifts choir arch!)
      { id: 'r20_s1', pos: [0, 0, 2], dim: 'real', height: 3.8, style: 'stone' },
      { id: 'm20_box', pos: [0, 0, 3], dim: 'real', height: 3.8, style: 'stone' },
      { id: 'btn20_s', pos: [0, 0, 4], dim: 'real', height: 4.0, style: 'button', buttonId: 'b20_south', latch: true },
      { id: 'r20_s2', pos: [1, 0, 2], dim: 'real', height: 3.8, style: 'stone', decor: 'tree' },
      { id: 'r20_s3', pos: [2, 0, 2], dim: 'real', height: 4.0, style: 'accent' },

      // East Nave Bridge (revealed by alt button b20_east)
      { id: 'e20_1', pos: [2, 0, 0], dim: 'real', height: 3.6, style: 'stone' },
      { id: 'e20_2', pos: [3, 0, 0], dim: 'real', height: 2.2, style: 'accent', hiddenUntil: 'b20_east' },
      { id: 'e20_3', pos: [4, 0, 0], dim: 'real', height: 2.2, style: 'stone', hiddenUntil: 'b20_east' },
      { id: 'ia', pos: K20_IA, dim: 'real', height: 4.2, style: 'accent', hiddenUntil: 'b20_east' },

      // === WING 2 (Y=2): EAST GALLERY via NO + ROTATOR B + SIDE-WALL CHAPEL ===
      { id: 'ib', pos: K20_IB, dim: 'both', height: 4.8, style: 'accent' },
      { id: 'm20_1', pos: [9, 2, 2], dim: 'both', height: 4.6, style: 'stone', decor: 'lantern' },
      { id: 'r20b_0', pos: [9, 2, 4], dim: 'both', height: 4.6, style: 'blue', group: 'r20b' },
      { id: 'r20b_1', pos: [9, 2, 3], dim: 'both', height: 0.75, style: 'blue', group: 'r20b' },
      { id: 'r20b_2', pos: [9, 2, 5], dim: 'both', height: 0.75, style: 'blue', group: 'r20b' },
      // East outer spur (button b20_spire + jewel!)
      { id: 'sp20_1', pos: [11, 2, 4], dim: 'both', height: 4.6, style: 'stone' },
      { id: 'sp20_2', pos: [12, 2, 4], dim: 'both', height: 4.8, style: 'accent', decor: 'tree' },
      { id: 'btn20_sp', pos: [12, 2, 5], dim: 'both', height: 4.8, style: 'button', buttonId: 'b20_spire', latch: true },
      // South-east launchpad
      { id: 'ic', pos: K20_IC, dim: 'both', height: 5.0, style: 'accent' },

      // === WING 3 (Y=4): SOUTH CHOIR via NW ===
      { id: 'id', pos: K20_ID, dim: 'both', height: 5.4, style: 'accent' },
      { id: 'ch20_1', pos: [6, 4, 9], dim: 'both', height: 5.2, style: 'stone' },
      { id: 'ch20_2', pos: [5, 4, 9], dim: 'both', height: 3.0, style: 'accent', hiddenUntil: 'b20_south' },
      { id: 'ch20_3', pos: [4, 4, 9], dim: 'both', height: 5.2, style: 'stone', decor: 'lantern' },
      { id: 'ie', pos: K20_IE, dim: 'both', height: 5.4, style: 'accent' },

      // === WING 4 (Y=6): WEST EMPORA via SW + ROTATOR C ===
      { id: 'if_t', pos: K20_IF, dim: 'both', height: 6.2, style: 'blue', group: 'r20c' },
      { id: 'r20c_1', pos: [-1, 6, 7], dim: 'both', height: 0.75, style: 'blue', group: 'r20c' },
      { id: 'r20c_2', pos: [1, 6, 7], dim: 'both', height: 0.75, style: 'blue', group: 'r20c' },
      { id: 'em20_1', pos: [-2, 6, 7], dim: 'both', height: 6.2, style: 'stone', decor: 'tree' },
      { id: 'em20_2', pos: [-2, 6, 6], dim: 'both', height: 6.2, style: 'stone' },
      { id: 'ig', pos: K20_IG, dim: 'both', height: 6.4, style: 'accent' },

      // === WING 5 (Y=8): HIGH ALTAR via SO -> TELEPORTER TO GRAND CROWN ===
      { id: 'ih', pos: K20_IH, dim: 'both', height: 7.2, style: 'accent' },
      { id: 'al20_1', pos: [1, 8, 2], dim: 'both', height: 7.0, style: 'stone' },
      { id: 'al20_2', pos: [1, 8, 1], dim: 'both', height: 3.0, style: 'accent', hiddenUntil: 'b20_spire' },
      { id: 'tp20_w1', pos: [1, 8, 0], dim: 'both', height: 7.2, style: 'teleporter', pairId: 'p20_1', pairColor: 0 },

      // === WING 6: GRAND CROWN MONOLITH (core [-2.0..1.0] x [9.5..12.5] x [-3.5..-1.5]) ===
      // Front vertical wall (+Z at z=-1.0)
      { id: 'tp20_w2', pos: [0, 10, -1.0], normal: [0, 0, 1], dim: 'both', height: 0.5, style: 'teleporter', pairId: 'p20_1', pairColor: 0 },
      { id: 'fw20_1', pos: [0, 11, -1.0], normal: [0, 0, 1], dim: 'both', height: 0.5, style: 'stone' },
      { id: 'fw20_2', pos: [-1, 11, -1.0], normal: [0, 0, 1], dim: 'both', height: 0.5, style: 'accent' },
      { id: 'tp20_e1', pos: [-1, 12, -1.0], normal: [0, 0, 1], dim: 'both', height: 0.5, style: 'teleporter', pairId: 'p20_2', pairColor: 1 },
      { id: 'tp20_bk1', pos: [-2, 11, -1.0], normal: [0, 0, 1], dim: 'both', height: 0.5, style: 'teleporter', pairId: 'p20_bk', pairColor: 2 },

      // East crown side wall (+X at x=1.5)
      { id: 'tp20_e2', pos: [1.5, 11, -2.0], normal: [1, 0, 0], dim: 'both', height: 0.5, style: 'teleporter', pairId: 'p20_2', pairColor: 1 },
      { id: 'ew20_1', pos: [1.5, 10, -2.0], normal: [1, 0, 0], dim: 'both', height: 0.5, style: 'stone' },
      { id: 'tp20_c1', pos: [1.5, 10, -3.0], normal: [1, 0, 0], dim: 'both', height: 0.5, style: 'teleporter', pairId: 'p20_3', pairColor: 0 },

      // Upside-down cathedral ceiling (-Y at y=9.0) — FINAL PORTAL!
      { id: 'tp20_c2', pos: [0.5, 9.0, -2.5], normal: [0, -1, 0], dim: 'both', height: 0.5, style: 'teleporter', pairId: 'p20_3', pairColor: 0 },
      { id: 'cl20_1', pos: [-0.5, 9.0, -2.5], normal: [0, -1, 0], dim: 'both', height: 0.5, style: 'stone' },
      { id: 'portal', pos: [-1.5, 9.0, -2.5], normal: [0, -1, 0], dim: 'both', height: 0.5, style: 'portal', decor: 'arch' },

      // HIDDEN REAR WALL (-Z at z=-4.0) + Dimension Gate -> Heart of the Cathedral Trophy!
      { id: 'tp20_bk2', pos: [-2.0, 11, -4.0], normal: [0, 0, -1], dim: 'both', height: 0.5, style: 'teleporter', pairId: 'p20_bk', pairColor: 2 },
      { id: 'bk20_gate', pos: [-1.0, 11, -4.0], normal: [0, 0, -1], dim: 'both', height: 0.5, style: 'dimgate' },
      { id: 'bk20_alt', pos: [0.0, 11, -4.0], normal: [0, 0, -1], dim: 'alt', height: 0.5, style: 'stone' },
      { id: 'egg20', pos: [0.0, 10, -4.0], normal: [0, 0, -1], dim: 'alt', height: 0.5, style: 'secret', decor: 'obelisk' },
    ],
    jewels: [
      { id: 'j20_1', tileId: 'a20_j2', dim: 'alt' },
      { id: 'j20_2', tileId: 'r20_s3', dim: 'real' },
      { id: 'j20_3', tileId: 'sp20_2', dim: 'both' },
      { id: 'j20_4', tileId: 'ch20_3', dim: 'both' },
      { id: 'j20_5', tileId: 'em20_1', dim: 'both' },
      { id: 'j20_6', tileId: 'al20_1', dim: 'both' },
      { id: 'j20_7', tileId: 'fw20_2', dim: 'both' },
      { id: 'j20_8', tileId: 'cl20_1', dim: 'both' },
    ],
    easterEgg: {
      id: 'egg_20',
      tileId: 'egg20',
      name: 'Herz der Kathedrale',
      whisper: 'Letzte Trophäe entdeckt: Herz der Kathedrale',
      dim: 'alt',
    },
    scenery: [
      // Backing monolith for Front (+Z=-1.5), Rear (-Z=-3.5), East (+X=1.0), Ceiling (-Y=9.5)
      { pos: [-0.5, 11.0, -2.5], size: [3.0, 3.0, 2.0], style: 'pillar' },
      { pos: [-7.0, -1.0, -2.5], size: [1.8, 7.6, 1.8], style: 'pillar' },
      { pos: [13.5, -1.0, 1.5], size: [1.6, 7.2, 1.6], style: 'pillar' },
    ],
  },
];
