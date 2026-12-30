import type {
  DimensionId,
  LevelDef,
  RuntimeGameState,
  TileDef,
  Vec3,
} from './types';

export interface GraphEdge {
  to: string;
  kind: 'physical' | 'illusion' | 'teleport';
  illusionId?: string;
}

export interface TileTransform {
  tile: TileDef;
  pos: Vec3;
  normal: Vec3;
  visible: boolean;
}

export function createInitialState(level: LevelDef): RuntimeGameState {
  const rotatorSteps: Record<string, number> = {};
  for (const r of level.rotators ?? []) {
    rotatorSteps[r.id] = r.initialStep ?? 0;
  }
  const boxPositions: Record<string, string> = {};
  for (const b of level.boxes ?? []) {
    boxPositions[b.id] = b.tileId;
  }
  const state: RuntimeGameState = {
    levelIndex: level.index,
    playerTile: level.startTile,
    shadowTile: level.shadowStartTile ?? null,
    rotatorSteps,
    boxPositions,
    collectedJewels: [],
    collectedEasterEgg: false,
    latchedButtons: [],
    activeButtons: [],
    activeDimension: 'real',
    portalOpen: false,
    activeIllusions: [],
    moves: 0,
    elapsedSeconds: 0,
    completed: false,
  };
  recomputeButtonsAndPortal(level, state);
  return state;
}

export function vecAdd(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function vecSub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function vecDot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function vecLen(a: Vec3): number {
  return Math.hypot(a[0], a[1], a[2]);
}

export function vecNorm(a: Vec3): Vec3 {
  const l = vecLen(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

export function rotatePoint90(p: Vec3, pivot: Vec3, axis: 'x' | 'y' | 'z', steps: number): Vec3 {
  const s = ((steps % 4) + 4) % 4;
  let x = p[0] - pivot[0];
  let y = p[1] - pivot[1];
  let z = p[2] - pivot[2];

  for (let i = 0; i < s; i++) {
    if (axis === 'y') {
      const nx = z;
      const nz = -x;
      x = nx;
      z = nz;
    } else if (axis === 'x') {
      const ny = -z;
      const nz = y;
      y = ny;
      z = nz;
    } else {
      const nx = -y;
      const ny = x;
      x = nx;
      y = ny;
    }
  }
  return [
    Math.round((x + pivot[0]) * 100) / 100,
    Math.round((y + pivot[1]) * 100) / 100,
    Math.round((z + pivot[2]) * 100) / 100,
  ];
}

export function rotateNormal90(n: Vec3, axis: 'x' | 'y' | 'z', steps: number): Vec3 {
  return rotatePoint90(n, [0, 0, 0], axis, steps);
}

export function isDimActive(dim: DimensionId | undefined, activeDim: 'real' | 'alt'): boolean {
  if (!dim || dim === 'both') return true;
  return dim === activeDim;
}

export function computeTileTransform(
  level: LevelDef,
  tile: TileDef,
  state: RuntimeGameState
): TileTransform {
  let pos: Vec3 = [tile.pos[0], tile.pos[1], tile.pos[2]];
  let normal: Vec3 = tile.normal ? [tile.normal[0], tile.normal[1], tile.normal[2]] : [0, 1, 0];

  if (tile.group) {
    const rot = level.rotators?.find((r) => r.id === tile.group);
    if (rot) {
      const step = state.rotatorSteps[rot.id] ?? 0;
      const axis = rot.axis ?? 'y';
      pos = rotatePoint90(pos, rot.pivot, axis, step);
      normal = rotateNormal90(normal, axis, step);
    }
  }

  let visible = isDimActive(tile.dim, state.activeDimension);
  if (visible && tile.hiddenUntil) {
    const isActive = state.activeButtons.includes(tile.hiddenUntil);
    visible = tile.hideWhenActive ? !isActive : isActive;
  }

  return { tile, pos, normal, visible };
}

export function getAllTileTransforms(
  level: LevelDef,
  state: RuntimeGameState
): Map<string, TileTransform> {
  const map = new Map<string, TileTransform>();
  for (const t of level.tiles) {
    map.set(t.id, computeTileTransform(level, t, state));
  }
  return map;
}

export function isBoxOnTile(state: RuntimeGameState, tileId: string): string | null {
  for (const [boxId, tId] of Object.entries(state.boxPositions)) {
    if (tId === tileId) return boxId;
  }
  return null;
}

export function recomputeButtonsAndPortal(level: LevelDef, state: RuntimeGameState): string[] {
  const newlyActivated: string[] = [];
  const prevSet = new Set(state.activeButtons);
  const nextSet = new Set<string>(state.latchedButtons);

  const transforms = getAllTileTransforms(level, state);

  for (const tile of level.tiles) {
    if (tile.style !== 'button' || !tile.buttonId) continue;
    const tf = transforms.get(tile.id);
    if (!tf || !isDimActive(tile.dim, state.activeDimension)) continue;
    const pressedByPlayer = state.playerTile === tile.id;
    const pressedByShadow = state.shadowTile === tile.id;
    const pressedByBox = isBoxOnTile(state, tile.id) !== null;
    if (pressedByPlayer || pressedByShadow || pressedByBox) {
      nextSet.add(tile.buttonId);
      if (tile.latch && !state.latchedButtons.includes(tile.buttonId)) {
        state.latchedButtons.push(tile.buttonId);
      }
    }
  }

  state.activeButtons = Array.from(nextSet);
  for (const id of state.activeButtons) {
    if (!prevSet.has(id)) newlyActivated.push(id);
  }

  const totalJewels = level.jewels.length;
  state.portalOpen = state.collectedJewels.length >= totalJewels;
  return newlyActivated;
}

/**
 * Computes camera direction vector (FROM camera TO scene origin) from yaw & pitch.
 */
export function cameraViewDir(yaw: number, pitch: number): Vec3 {
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  // Camera sits at (+cos(pitch)*sin(yaw), +sin(pitch), +cos(pitch)*cos(yaw))
  // So viewing ray FROM camera TO origin is negated:
  return vecNorm([-cp * Math.sin(yaw), -sp, -cp * Math.cos(yaw)]);
}

/** Computes orthonormal camera basis (right, up, forward) for orthographic projection. */
export function cameraBasis(yaw: number, pitch: number): { right: Vec3; up: Vec3; forward: Vec3 } {
  const forward = cameraViewDir(yaw, pitch);
  // Camera world-right = normalize(forward x (0,1,0)) = (cos(yaw), 0, -sin(yaw))
  const right: Vec3 = vecNorm([Math.cos(yaw), 0, -Math.sin(yaw)]);
  // up = right x forward
  const up: Vec3 = vecNorm([
    right[1] * forward[2] - right[2] * forward[1],
    right[2] * forward[0] - right[0] * forward[2],
    right[0] * forward[1] - right[1] * forward[0],
  ]);
  return { right, up, forward };
}

function getTileTangentAxes(normal: Vec3): [Vec3, Vec3] {
  const nx = Math.abs(normal[0]);
  const ny = Math.abs(normal[1]);
  if (ny >= nx && ny >= Math.abs(normal[2])) {
    return [[1, 0, 0], [0, 0, 1]];
  }
  if (nx >= Math.abs(normal[2])) {
    return [[0, 1, 0], [0, 0, 1]];
  }
  return [[1, 0, 0], [0, 1, 0]];
}

export interface EdgeMatch {
  id: string;
  fromId: string;
  toId: string;
  seamWorldA: Vec3;
  seamWorldB: Vec3;
  screenDist: number;
  isCurated: boolean;
}

/** Returns the 4 world-space edge midpoints of a tile's walkable face. */
export function getTileEdgeMidpoints(pos: Vec3, normal: Vec3): Vec3[] {
  const [t1, t2] = getTileTangentAxes(normal);
  const h = 0.5;
  return [
    [pos[0] + t1[0] * h, pos[1] + t1[1] * h, pos[2] + t1[2] * h],
    [pos[0] - t1[0] * h, pos[1] - t1[1] * h, pos[2] - t1[2] * h],
    [pos[0] + t2[0] * h, pos[1] + t2[1] * h, pos[2] + t2[2] * h],
    [pos[0] - t2[0] * h, pos[1] - t2[1] * h, pos[2] - t2[2] * h],
  ];
}

function project2D(p: Vec3, right: Vec3, up: Vec3): [number, number] {
  return [vecDot(p, right), vecDot(p, up)];
}

/**
 * Computes ALL visually aligned optical surface-edge links for the current camera angle!
 * 1. Curated level `illusionLinks` (active within generous angle cone).
 * 2. Dynamic edge-to-edge detection: ANY two non-adjacent visible walkable tiles whose
 *    surface edges visually lie on top of each other in orthographic screen space!
 */
export function computeDynamicEdgeMatches(
  level: LevelDef,
  state: RuntimeGameState,
  yaw: number,
  pitch: number,
  transforms?: Map<string, TileTransform>,
  edgeThreshold = 0.17
): EdgeMatch[] {
  const tMap = transforms ?? getAllTileTransforms(level, state);
  const { right, up, forward } = cameraBasis(yaw, pitch);
  const matches: EdgeMatch[] = [];
  const seenPairs = new Set<string>();

  const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

  // 1. Curated puzzle illusion links (forgiving cone so intended puzzles feel great)
  for (const link of level.illusionLinks ?? []) {
    if (!isDimActive(link.dim, state.activeDimension)) continue;
    const targetDir = vecNorm(link.viewDir);
    const dot = vecDot(forward, targetDir);
    const minDot = link.minDot ?? 0.94;
    if (dot >= minDot) {
      const a = tMap.get(link.fromId);
      const b = tMap.get(link.toId);
      if (!a || !b || !a.visible || !b.visible) continue;
      const pk = pairKey(a.tile.id, b.tile.id);
      seenPairs.add(pk);
      // Find closest visual edge pair for crisp seam glow line
      const edgesA = getTileEdgeMidpoints(a.pos, a.normal);
      const edgesB = getTileEdgeMidpoints(b.pos, b.normal);
      let bestDist = Infinity;
      let bestA = a.pos;
      let bestB = b.pos;
      for (const ea of edgesA) {
        const pa = project2D(ea, right, up);
        for (const eb of edgesB) {
          const pb = project2D(eb, right, up);
          const d = Math.hypot(pa[0] - pb[0], pa[1] - pb[1]);
          if (d < bestDist) {
            bestDist = d;
            bestA = ea;
            bestB = eb;
          }
        }
      }
      matches.push({
        id: link.id,
        fromId: a.tile.id,
        toId: b.tile.id,
        seamWorldA: bestA,
        seamWorldB: bestB,
        screenDist: bestDist,
        isCurated: true,
      });
    }
  }

  // 2. Universal dynamic edge-to-edge matching for EVERY visible tile surface!
  const visible: TileTransform[] = [];
  for (const tf of tMap.values()) {
    if (!tf.visible) continue;
    // Only consider front-facing surfaces visible to the camera
    const facing = -vecDot(tf.normal, forward);
    if (facing > 0.08) visible.push(tf);
  }

  // Precompute projected centers & edge midpoints for speed
  const meta = visible.map((tf) => ({
    tf,
    c2: project2D(tf.pos, right, up),
    edges: getTileEdgeMidpoints(tf.pos, tf.normal).map((e) => ({
      w: e,
      p: project2D(e, right, up),
    })),
  }));

  for (let i = 0; i < meta.length; i++) {
    const a = meta[i];
    for (let j = i + 1; j < meta.length; j++) {
      const b = meta[j];
      if (Boolean(a.tf.tile.isShadow) !== Boolean(b.tf.tile.isShadow)) continue;
      const pk = pairKey(a.tf.tile.id, b.tf.tile.id);
      if (seenPairs.has(pk)) continue;

      // Skip physically adjacent tiles on the same plane
      const samePlane =
        vecDot(a.tf.normal, b.tf.normal) > 0.92 &&
        Math.abs(vecDot(vecSub(a.tf.pos, b.tf.pos), a.tf.normal)) < 0.08;
      if (samePlane) {
        const manh =
          Math.abs(a.tf.pos[0] - b.tf.pos[0]) +
          Math.abs(a.tf.pos[1] - b.tf.pos[1]) +
          Math.abs(a.tf.pos[2] - b.tf.pos[2]);
        if (Math.abs(manh - 1) < 0.14) continue;
      }

      // Skip tiles whose centers visually stack directly on top of each other
      const cDist = Math.hypot(a.c2[0] - b.c2[0], a.c2[1] - b.c2[1]);
      if (cDist < 0.56 || cDist > 1.45) continue;

      let bestDist = Infinity;
      let bestEA: Vec3 = a.tf.pos;
      let bestEB: Vec3 = b.tf.pos;
      for (const ea of a.edges) {
        for (const eb of b.edges) {
          const d = Math.hypot(ea.p[0] - eb.p[0], ea.p[1] - eb.p[1]);
          if (d < bestDist) {
            bestDist = d;
            bestEA = ea.w;
            bestEB = eb.w;
          }
        }
      }

      if (bestDist <= edgeThreshold) {
        seenPairs.add(pk);
        matches.push({
          id: `dyn_${pk}`,
          fromId: a.tf.tile.id,
          toId: b.tf.tile.id,
          seamWorldA: bestEA,
          seamWorldB: bestEB,
          screenDist: bestDist,
          isCurated: false,
        });
      }
    }
  }

  return matches;
}

/** Evaluates which curated + dynamic optical illusion IDs are currently locked. */
export function computeActiveIllusions(
  level: LevelDef,
  state: RuntimeGameState,
  yaw: number,
  pitch: number
): string[] {
  return computeDynamicEdgeMatches(level, state, yaw, pitch).map((m) => m.id);
}

/**
 * Character-focused magnetic snap refinement.
 * When the player releases rotation near ANY surface-edge alignment around the character
 * (or near a curated illusion view), gently pulls `(yaw, pitch)` to the exact angle where
 * the two surfaces sit flush on top of each other!
 */
export function findHeroFocusSnapTarget(
  level: LevelDef,
  state: RuntimeGameState,
  currentYaw: number,
  currentPitch: number,
  allowUnderTilt: boolean
): { yaw: number; pitch: number; label?: string } | null {
  const tMap = getAllTileTransforms(level, state);
  const heroTf = tMap.get(state.playerTile);

  // 1. Check curated puzzle illusion views first (slightly stronger pull if close)
  for (const link of level.illusionLinks ?? []) {
    if (!isDimActive(link.dim, state.activeDimension)) continue;
    const cam = getCanonicalCameraFromDir(link.viewDir);
    const dYaw = Math.abs(Math.atan2(Math.sin(currentYaw - cam.yaw), Math.cos(currentYaw - cam.yaw)));
    const dPitch = Math.abs(currentPitch - cam.pitch);
    if (dYaw < 0.28 && dPitch < 0.26) {
      return { yaw: cam.yaw, pitch: cam.pitch, label: link.isSecret ? undefined : link.label };
    }
  }

  if (!heroTf) return null;

  // 2. Local numeric search for the closest surface-edge kiss involving tiles near the character!
  const minPitch = allowUnderTilt ? -1.15 : 0.08;
  const maxPitch = 1.24;

  const evalBestNearHero = (y: number, p: number): number => {
    const { right, up, forward } = cameraBasis(y, p);
    const nearTiles: { tf: TileTransform; c2: [number, number]; edges: [number, number][] }[] = [];
    for (const tf of tMap.values()) {
      if (!tf.visible || tf.tile.isShadow) continue;
      if (-vecDot(tf.normal, forward) <= 0.08) continue;
      nearTiles.push({
        tf,
        c2: project2D(tf.pos, right, up),
        edges: getTileEdgeMidpoints(tf.pos, tf.normal).map((e) => project2D(e, right, up)),
      });
    }

    let best = Infinity;
    for (let i = 0; i < nearTiles.length; i++) {
      const a = nearTiles[i];
      const da = Math.hypot(
        a.tf.pos[0] - heroTf.pos[0],
        a.tf.pos[1] - heroTf.pos[1],
        a.tf.pos[2] - heroTf.pos[2]
      );
      if (da > 4.6) continue; // Focus strongly around the character's zone!

      for (let j = 0; j < nearTiles.length; j++) {
        if (i === j) continue;
        const b = nearTiles[j];
        const samePlane =
          vecDot(a.tf.normal, b.tf.normal) > 0.92 &&
          Math.abs(vecDot(vecSub(a.tf.pos, b.tf.pos), a.tf.normal)) < 0.08;
        if (samePlane) {
          const manh =
            Math.abs(a.tf.pos[0] - b.tf.pos[0]) +
            Math.abs(a.tf.pos[1] - b.tf.pos[1]) +
            Math.abs(a.tf.pos[2] - b.tf.pos[2]);
          if (Math.abs(manh - 1) < 0.14) continue;
        }
        const cDist = Math.hypot(a.c2[0] - b.c2[0], a.c2[1] - b.c2[1]);
        if (cDist < 0.56 || cDist > 1.45) continue;

        for (const ea of a.edges) {
          for (const eb of b.edges) {
            const d = Math.hypot(ea[0] - eb[0], ea[1] - eb[1]);
            if (d < best) best = d;
          }
        }
      }
    }
    return best;
  };

  let bestYaw = currentYaw;
  let bestPitch = currentPitch;
  let bestDist = evalBestNearHero(currentYaw, currentPitch);
  // Only magnet-snap if user already brought two edges reasonably close!
  if (bestDist > 0.42) return null;

  // Coarse-to-fine local coordinate descent to kiss edges together smoothly
  let step = 0.09;
  for (let round = 0; round < 3; round++) {
    let improved = true;
    while (improved) {
      improved = false;
      const tries: [number, number][] = [
        [bestYaw + step, bestPitch],
        [bestYaw - step, bestPitch],
        [bestYaw, Math.min(maxPitch, bestPitch + step)],
        [bestYaw, Math.max(minPitch, bestPitch - step)],
      ];
      for (const [ty, tp] of tries) {
        if (Math.abs(ty - currentYaw) > 0.34 || Math.abs(tp - currentPitch) > 0.28) continue;
        const d = evalBestNearHero(ty, tp);
        if (d + 0.002 < bestDist) {
          bestDist = d;
          bestYaw = ty;
          bestPitch = tp;
          improved = true;
        }
      }
    }
    step *= 0.45;
  }

  if (bestDist < 0.16 && (Math.abs(bestYaw - currentYaw) > 0.006 || Math.abs(bestPitch - currentPitch) > 0.006)) {
    return { yaw: bestYaw, pitch: bestPitch };
  }
  return null;
}

function sameNormal(a: Vec3, b: Vec3): boolean {
  return vecDot(a, b) > 0.92;
}

/**
 * Builds the complete walkability graph for the current world state & camera angle.
 * Includes physical adjacency, explicit stair/corner links, ALL active dynamic/curated
 * optical surface-edge alignments, and automatic teleporter pairs.
 */
export function buildWalkGraph(
  level: LevelDef,
  state: RuntimeGameState,
  transforms?: Map<string, TileTransform>,
  edgeMatches?: EdgeMatch[]
): Map<string, GraphEdge[]> {
  const tMap = transforms ?? getAllTileTransforms(level, state);
  const graph = new Map<string, GraphEdge[]>();

  const pushEdge = (from: string, edge: GraphEdge) => {
    let list = graph.get(from);
    if (!list) {
      list = [];
      graph.set(from, list);
    }
    if (!list.some((e) => e.to === edge.to && e.kind === edge.kind)) {
      list.push(edge);
    }
  };

  const visibleList: TileTransform[] = [];
  for (const tf of tMap.values()) {
    if (tf.visible) visibleList.push(tf);
  }

  // 1. Physical adjacency (exact Manhattan distance 1 on same normal plane)
  for (let i = 0; i < visibleList.length; i++) {
    const a = visibleList[i];
    for (let j = i + 1; j < visibleList.length; j++) {
      const b = visibleList[j];
      if (Boolean(a.tile.isShadow) !== Boolean(b.tile.isShadow)) continue;
      if (!sameNormal(a.normal, b.normal)) continue;

      const dx = Math.abs(a.pos[0] - b.pos[0]);
      const dy = Math.abs(a.pos[1] - b.pos[1]);
      const dz = Math.abs(a.pos[2] - b.pos[2]);

      const manhattan = dx + dy + dz;
      const inPlane = Math.abs(vecDot(vecSub(a.pos, b.pos), a.normal)) < 0.08;
      if (inPlane && Math.abs(manhattan - 1) < 0.14) {
        pushEdge(a.tile.id, { to: b.tile.id, kind: 'physical' });
        pushEdge(b.tile.id, { to: a.tile.id, kind: 'physical' });
      }
    }
  }

  // 2. Explicit links
  for (const a of visibleList) {
    if (!a.tile.links) continue;
    for (const targetId of a.tile.links) {
      const b = tMap.get(targetId);
      if (!b || !b.visible) continue;
      pushEdge(a.tile.id, { to: b.tile.id, kind: 'physical' });
      pushEdge(b.tile.id, { to: a.tile.id, kind: 'physical' });
    }
  }

  // 3. ALL active optical edge-to-edge matches (curated + dynamic universal surface edges!)
  if (edgeMatches) {
    for (const m of edgeMatches) {
      pushEdge(m.fromId, { to: m.toId, kind: 'illusion', illusionId: m.id });
      pushEdge(m.toId, { to: m.fromId, kind: 'illusion', illusionId: m.id });
    }
  } else if (level.illusionLinks) {
    for (const link of level.illusionLinks) {
      if (!state.activeIllusions.includes(link.id)) continue;
      const a = tMap.get(link.fromId);
      const b = tMap.get(link.toId);
      if (!a || !b || !a.visible || !b.visible) continue;
      pushEdge(a.tile.id, { to: b.tile.id, kind: 'illusion', illusionId: link.id });
      pushEdge(b.tile.id, { to: a.tile.id, kind: 'illusion', illusionId: link.id });
    }
  }

  // 4. Teleporter pairs
  const byPair = new Map<string, TileTransform[]>();
  for (const tf of visibleList) {
    if (tf.tile.style === 'teleporter' && tf.tile.pairId) {
      let arr = byPair.get(tf.tile.pairId);
      if (!arr) {
        arr = [];
        byPair.set(tf.tile.pairId, arr);
      }
      arr.push(tf);
    }
  }
  for (const arr of byPair.values()) {
    if (arr.length === 2) {
      pushEdge(arr[0].tile.id, { to: arr[1].tile.id, kind: 'teleport' });
      pushEdge(arr[1].tile.id, { to: arr[0].tile.id, kind: 'teleport' });
    }
  }

  return graph;
}

export interface PathStep {
  toTile: string;
  kind: 'physical' | 'illusion' | 'teleport';
}

/**
 * BFS pathfinding avoiding tiles occupied by pushable boxes.
 * When stepping onto a teleporter tile as the FINAL clicked destination,
 * it automatically appends the teleport warp step to the paired exit!
 */
export function findPath(
  level: LevelDef,
  state: RuntimeGameState,
  fromTile: string,
  targetTile: string,
  allowShadow = false,
  edgeMatches?: EdgeMatch[]
): PathStep[] | null {
  if (fromTile === targetTile) return [];
  const tMap = getAllTileTransforms(level, state);
  const targetTf = tMap.get(targetTile);
  if (!targetTf || !targetTf.visible) return null;
  if (!allowShadow && targetTf.tile.isShadow) return null;
  if (isBoxOnTile(state, targetTile)) return null;

  const graph = buildWalkGraph(level, state, tMap, edgeMatches);
  const queue: string[] = [fromTile];
  const visited = new Set<string>([fromTile]);
  const parent = new Map<string, { prev: string; kind: GraphEdge['kind'] }>();

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr === targetTile) break;
    const edges = graph.get(curr) ?? [];
    for (const edge of edges) {
      if (visited.has(edge.to)) continue;
      if (isBoxOnTile(state, edge.to)) continue;
      const dest = tMap.get(edge.to);
      if (!dest || (!allowShadow && dest.tile.isShadow)) continue;
      visited.add(edge.to);
      parent.set(edge.to, { prev: curr, kind: edge.kind });
      queue.push(edge.to);
    }
  }

  if (!parent.has(targetTile)) return null;

  const steps: PathStep[] = [];
  let cur = targetTile;
  while (cur !== fromTile) {
    const p = parent.get(cur)!;
    steps.unshift({ toTile: cur, kind: p.kind });
    cur = p.prev;
  }

  // If the user explicitly clicked a teleporter pad and arrived via a non-teleport step,
  // auto-append the warp to the paired teleporter exit so the character steps in & pops out!
  const lastStep = steps[steps.length - 1];
  if (lastStep && lastStep.kind !== 'teleport') {
    const lastTf = tMap.get(lastStep.toTile);
    if (lastTf?.tile.style === 'teleporter' && lastTf.tile.pairId) {
      const edges = graph.get(lastStep.toTile) ?? [];
      const tpEdge = edges.find((e) => e.kind === 'teleport');
      if (tpEdge && !isBoxOnTile(state, tpEdge.to)) {
        steps.push({ toTile: tpEdge.to, kind: 'teleport' });
      }
    }
  }

  return steps;
}

/**
 * Checks whether a pushable box can be pushed by the player standing at playerTile.
 * Returns the destination tile ID if pushable, else null.
 */
export function getBoxPushTarget(
  level: LevelDef,
  state: RuntimeGameState,
  playerTile: string,
  boxId: string
): string | null {
  const boxTileId = state.boxPositions[boxId];
  if (!boxTileId) return null;

  const tMap = getAllTileTransforms(level, state);
  const pTf = tMap.get(playerTile);
  const bTf = tMap.get(boxTileId);
  if (!pTf || !bTf || !pTf.visible || !bTf.visible) return null;
  if (!sameNormal(pTf.normal, bTf.normal)) return null;

  const dir = vecSub(bTf.pos, pTf.pos);
  const dist = Math.abs(dir[0]) + Math.abs(dir[1]) + Math.abs(dir[2]);
  if (Math.abs(dist - 1) > 0.14) return null;

  const desiredPos = vecAdd(bTf.pos, dir);

  // Find visible empty tile matching desiredPos & same normal
  for (const tf of tMap.values()) {
    if (!tf.visible || tf.tile.isShadow) continue;
    if (!sameNormal(tf.normal, bTf.normal)) continue;
    const d =
      Math.abs(tf.pos[0] - desiredPos[0]) +
      Math.abs(tf.pos[1] - desiredPos[1]) +
      Math.abs(tf.pos[2] - desiredPos[2]);
    if (d < 0.18 && !isBoxOnTile(state, tf.tile.id)) {
      return tf.tile.id;
    }
  }
  return null;
}

/**
 * Finds the next Shadow Twin tile when the main hero moves by world delta `(dx, dy, dz)`.
 */
export function getShadowTwinStep(
  level: LevelDef,
  state: RuntimeGameState,
  fromMainTile: string,
  toMainTile: string
): string | null {
  if (!state.shadowTile) return null;
  const tMap = getAllTileTransforms(level, state);
  const mA = tMap.get(fromMainTile);
  const mB = tMap.get(toMainTile);
  const sCur = tMap.get(state.shadowTile);
  if (!mA || !mB || !sCur || !sCur.visible) return null;

  const mirror = level.shadowMirror ?? { x: 1, z: 1 };
  const dx = (mB.pos[0] - mA.pos[0]) * mirror.x;
  const dy = mB.pos[1] - mA.pos[1];
  const dz = (mB.pos[2] - mA.pos[2]) * mirror.z;

  if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > 1.8) return null;

  const desired: Vec3 = [sCur.pos[0] + dx, sCur.pos[1] + dy, sCur.pos[2] + dz];
  const graph = buildWalkGraph(level, state, tMap);
  const edges = graph.get(state.shadowTile) ?? [];

  for (const e of edges) {
    const tf = tMap.get(e.to);
    if (!tf || !tf.visible || !tf.tile.isShadow) continue;
    const dist =
      Math.abs(tf.pos[0] - desired[0]) +
      Math.abs(tf.pos[1] - desired[1]) +
      Math.abs(tf.pos[2] - desired[2]);
    if (dist < 0.25) return tf.tile.id;
  }
  return null;
}

/** Finds the closest walkable tile adjacent to a box so tapping a faraway box walks you to it. */
export function findBestAdjacentTile(
  level: LevelDef,
  state: RuntimeGameState,
  boxId: string
): string | null {
  const boxTileId = state.boxPositions[boxId];
  if (!boxTileId) return null;
  const tMap = getAllTileTransforms(level, state);
  const bTf = tMap.get(boxTileId);
  if (!bTf) return null;

  const candidates: string[] = [];
  for (const tf of tMap.values()) {
    if (!tf.visible || tf.tile.isShadow) continue;
    if (!sameNormal(tf.normal, bTf.normal)) continue;
    const d =
      Math.abs(tf.pos[0] - bTf.pos[0]) +
      Math.abs(tf.pos[1] - bTf.pos[1]) +
      Math.abs(tf.pos[2] - bTf.pos[2]);
    if (Math.abs(d - 1) < 0.14 && !isBoxOnTile(state, tf.tile.id)) {
      candidates.push(tf.tile.id);
    }
  }

  let best: string | null = null;
  let bestLen = Infinity;
  for (const c of candidates) {
    const p = findPath(level, state, state.playerTile, c);
    if (p && p.length < bestLen) {
      bestLen = p.length;
      best = c;
    }
  }
  return best;
}

export function getCanonicalCameraFromDir(viewDir: Vec3): { yaw: number; pitch: number } {
  const d = vecNorm(viewDir);
  // Since viewDir = (-cos(p)*sin(y), -sin(p), -cos(p)*cos(y)):
  const pitch = Math.asin(Math.max(-0.98, Math.min(0.98, -d[1])));
  const yaw = Math.atan2(-d[0], -d[2]);
  return { yaw, pitch };
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}
