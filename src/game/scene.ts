import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import {
  computeActiveIllusions,
  computeDynamicEdgeMatches,
  createInitialState,
  findBestAdjacentTile,
  findHeroFocusSnapTarget,
  findPath,
  getAllTileTransforms,
  getBoxPushTarget,
  getCanonicalCameraFromDir,
  getShadowTwinStep,
  isBoxOnTile,
  isDimActive,
  recomputeButtonsAndPortal,
  vecAdd,
  vecNorm,
  type EdgeMatch,
  type PathStep,
  type TileTransform,
} from './engine';
import { LEVELS } from './levels';
import {
  createBlueTileTexture,
  createContactShadowTexture,
  createCrateTexture,
  createSkyGradientTexture,
  createStoneSideTexture,
  createStoneTopTexture,
} from './textures';
import type {
  CameraPreset,
  GameHudSnapshot,
  LevelDef,
  RuntimeGameState,
  TileDef,
  Vec3,
} from './types';

// Reusable scratch math objects (zero GC in render loop)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _upY = new THREE.Vector3(0, 1, 0);
const _quatA = new THREE.Quaternion();
const _quatB = new THREE.Quaternion();

interface PixelParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  isConverge?: boolean;
  startPos?: THREE.Vector3;
  targetPos?: THREE.Vector3;
  baseScale: number;
}

interface DustRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface TileVisual {
  def: TileDef;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  currentPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  currentNormal: THREE.Vector3;
  targetNormal: THREE.Vector3;
  currentScaleY: number;
  targetScaleY: number;
  buttonCap?: THREE.Mesh;
  buttonCore?: THREE.Mesh;
  portalDisc?: THREE.Mesh;
  portalHalo?: THREE.Mesh;
  tpRing?: THREE.Mesh;
  tpDiamonds?: THREE.Group;
  dimPrism?: THREE.Group;
  baseHeight: number;
}

interface JewelVisual {
  id: string;
  tileId: string;
  isShadow: boolean;
  isTrophy?: boolean;
  group: THREE.Group;
  crystal: THREE.Mesh;
  ringA: THREE.Mesh;
  ringB: THREE.Mesh;
  trophyBody?: THREE.Group;
  trophyCrest?: THREE.Mesh;
  baseGlow?: THREE.Mesh;
  collected: boolean;
  collectAnim: number;
}

interface BoxVisual {
  id: string;
  group: THREE.Group;
  currentPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  currentNormal: THREE.Vector3;
  hitMesh: THREE.Mesh;
}

interface RotatorVisual {
  id: string;
  handleGroup: THREE.Group;
  currentAngle: number;
  targetAngle: number;
  basePivot: THREE.Vector3;
}

interface ActiveWalk {
  steps: PathStep[];
  stepIndex: number;
  phase: 'step' | 'tpOut' | 'tpIn';
  t: number;
  duration: number;
  fromPos: THREE.Vector3;
  toPos: THREE.Vector3;
  fromNormal: THREE.Vector3;
  toNormal: THREE.Vector3;
  shadowFromPos: THREE.Vector3 | null;
  shadowToPos: THREE.Vector3 | null;
  shadowNextTile: string | null;
  shadowBumpDir: THREE.Vector3 | null;
  fromTileId: string;
  isIllusionStep: boolean;
  pendingBoxPush?: { boxId: string; toTile: string };
}

export interface SceneCallbacks {
  onHudUpdate: (snapshot: GameHudSnapshot) => void;
  onLevelComplete: (data: {
    levelIndex: number;
    chapter: number;
    title: string;
    easterEggFound: boolean;
    easterEggName: string;
    elapsedSeconds: number;
    moves: number;
    isFinal: boolean;
  }) => void;
  onWebGLContextLost?: () => void;
  onWebGLContextRestored?: () => void;
}

const TELEPORT_COLORS = [0x26b59f, 0x8a5de0, 0xe06c50];

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class WinkelpfadScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private isSoftwareGl: boolean;
  private sound: SoundEngine;
  private callbacks: SceneCallbacks;

  private worldRoot = new THREE.Group();
  private skyMesh!: THREE.Mesh;
  private keyLight!: THREE.DirectionalLight;
  private fillLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private ambientMotes!: THREE.Points;
  private contactShadowTex: THREE.CanvasTexture;
  private pixelGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
  private ringGeo = new THREE.RingGeometry(0.18, 0.34, 24);

  // Level runtime
  private level: LevelDef = LEVELS[0];
  private state: RuntimeGameState = createInitialState(LEVELS[0]);
  private isMenuPreview = true;

  // Visual maps
  private tileVisuals = new Map<string, TileVisual>();
  private jewelVisuals = new Map<string, JewelVisual>();
  private boxVisuals = new Map<string, BoxVisual>();
  private rotatorVisuals = new Map<string, RotatorVisual>();
  private eggVisual: JewelVisual | null = null;
  private illusionLineGroup = new THREE.Group();
  private illusionLines = new Map<string, THREE.Line>();
  private hitTargets: THREE.Object3D[] = [];
  private disposableTextures: THREE.Texture[] = [];
  private disposableMaterials: THREE.Material[] = [];
  private disposableGeometries: THREE.BufferGeometry[] = [];

  // Characters
  private heroGroup: THREE.Group;
  private heroBody: THREE.Group;
  private heroDropY = 6.5;
  private heroDropVel = 0;
  private heroDropping = false;
  private heroSquash = 1;
  private heroPos = new THREE.Vector3();
  private heroNormal = new THREE.Vector3(0, 1, 0);
  private heroFacing = 0;

  private shadowGroup: THREE.Group;
  private shadowBody: THREE.Group;
  private shadowPos = new THREE.Vector3();
  private shadowBumpOffset = new THREE.Vector3();
  private shadowBumpT = 0;

  // Effects
  private particles: PixelParticle[] = [];
  private dustRings: DustRing[] = [];
  private activeWalk: ActiveWalk | null = null;

  // Camera spherical orbit around dynamic scene center (lightly biased toward hero!)
  private worldBaseCenter = new THREE.Vector3();
  private camCenter = new THREE.Vector3();
  private camYaw = Math.PI / 4;
  private camPitch = Math.atan(1 / Math.sqrt(2));
  private camZoom = 11;
  private targetYaw = Math.PI / 4;
  private targetPitch = Math.atan(1 / Math.sqrt(2));
  private targetZoom = 11;
  private edgeMatches: EdgeMatch[] = [];
  private dynamicSeamLines: THREE.Line[] = [];

  // Pointer/Touch input
  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private isDragging = false;
  private dragMoved = false;
  private pointerId = -1;
  private downX = 0;
  private downY = 0;
  private lastX = 0;
  private lastY = 0;
  private activePointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist = 0;
  private dragSnapCooldown = 0;

  // Loop & timing
  private frameId = 0;
  private clock = new THREE.Clock();
  private disposed = false;
  private whisperCounter = 0;
  private whisper: { id: number; text: string } | null = null;
  private whisperTimer: number | null = null;
  private lastHudEmit = 0;
  private resizeObserver: ResizeObserver;
  private maxAniso = 4;

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onWebGLContextLost?.();
  };
  private handleContextRestored = () => {
    this.callbacks.onWebGLContextRestored?.();
  };

  constructor(container: HTMLElement, sound: SoundEngine, callbacks: SceneCallbacks) {
    this.container = container;
    this.sound = sound;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    const dom = this.renderer.domElement;
    dom.style.width = '100%';
    dom.style.height = '100%';
    dom.style.display = 'block';
    dom.style.touchAction = 'none';
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);
    this.container.appendChild(dom);

    this.scene = new THREE.Scene();

    // Studio environment map for crisp metallic brass & crystal reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    const aspect = w / h;
    this.camera = new THREE.OrthographicCamera(
      (-this.camZoom * aspect) / 2,
      (this.camZoom * aspect) / 2,
      this.camZoom / 2,
      -this.camZoom / 2,
      -80,
      120
    );

    this.contactShadowTex = createContactShadowTexture();
    this.setupLightingAndBackdrop();

    this.scene.add(this.worldRoot);
    this.scene.add(this.illusionLineGroup);

    // Composite hero & shadow twin
    const heroBuilt = this.buildCharacterMesh(false);
    this.heroGroup = heroBuilt.root;
    this.heroBody = heroBuilt.body;
    this.scene.add(this.heroGroup);

    const shadowBuilt = this.buildCharacterMesh(true);
    this.shadowGroup = shadowBuilt.root;
    this.shadowBody = shadowBuilt.body;
    this.shadowGroup.visible = false;
    this.scene.add(this.shadowGroup);

    this.bindInputEvents();

    this.resizeObserver = new ResizeObserver(() => this.updateSize());
    this.resizeObserver.observe(container);
    this.updateSize();

    this.loadLevel(0, true);
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.clock.start();
    this.startLoop();
  }

  private setupLightingAndBackdrop(): void {
    // Large inverted sky gradient sphere
    const skyGeo = new THREE.SphereGeometry(75, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyMesh);

    this.hemiLight = new THREE.HemisphereLight(0xa8cbe0, 0xd8b79d, 0.92);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff0d6, 1.85);
    this.keyLight.position.set(12, 22, 14);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 2048;
    this.keyLight.shadow.mapSize.height = 2048;
    const d = 22;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 70;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight(0xc2d8f2, 0.52);
    this.fillLight.position.set(-14, 10, -8);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight(0xffe7c2, 0.45);
    this.rimLight.position.set(-6, 12, -16);
    this.scene.add(this.rimLight);

    // Subtle floating dust/light motes
    const moteCount = 65;
    const positions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 26;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 16;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 26;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.09,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.ambientMotes = new THREE.Points(moteGeo, moteMat);
    this.scene.add(this.ambientMotes);
  }

  /** Builds a composite 7-part Monument-style cloaked wanderer character pivoted at bottom center. */
  private buildCharacterMesh(isShadow: boolean): { root: THREE.Group; body: THREE.Group } {
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    const cloakColor = isShadow ? 0x20273b : 0xfcf9f2;
    const trimColor = isShadow ? 0x8ea2db : 0xd49d4a;
    const faceColor = isShadow ? 0x0c0f18 : 0x2a2422;
    const sashColor = isShadow ? 0x5c72b8 : 0xc9694f;

    const cloakMat = new THREE.MeshStandardMaterial({
      color: cloakColor,
      roughness: isShadow ? 0.55 : 0.72,
      metalness: isShadow ? 0.18 : 0.02,
      emissive: isShadow ? 0x1a264f : 0x000000,
      emissiveIntensity: isShadow ? 0.45 : 0,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: trimColor,
      roughness: 0.25,
      metalness: 0.85,
    });
    const faceMat = new THREE.MeshStandardMaterial({
      color: faceColor,
      roughness: 0.45,
      metalness: 0.05,
    });
    const sashMat = new THREE.MeshStandardMaterial({
      color: sashColor,
      roughness: 0.6,
      metalness: 0.05,
    });

    // Contact shadow disc grounded at y = 0.02
    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(0.76, 0.76),
      new THREE.MeshBasicMaterial({
        map: this.contactShadowTex,
        transparent: true,
        opacity: isShadow ? 0.35 : 0.48,
        depthWrite: false,
      })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.02;
    root.add(shadowDisc);

    // 1. Two tiny grounded feet
    const footGeo = new THREE.CylinderGeometry(0.05, 0.055, 0.09, 10);
    const footL = new THREE.Mesh(footGeo, faceMat);
    footL.position.set(-0.08, 0.045, 0.02);
    footL.castShadow = !this.isSoftwareGl;
    const footR = new THREE.Mesh(footGeo, faceMat);
    footR.position.set(0.08, 0.045, 0.02);
    footR.castShadow = !this.isSoftwareGl;
    body.add(footL, footR);

    // 2. Flared cloak skirt
    const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.56, 18), cloakMat);
    skirt.position.y = 0.35;
    skirt.castShadow = !this.isSoftwareGl;
    body.add(skirt);

    // 3. Brass hem trim ring
    const hem = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.014, 8, 24), trimMat);
    hem.rotation.x = Math.PI / 2;
    hem.position.y = 0.09;
    body.add(hem);

    // 4. Shoulder cape & sash collar
    const cape = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.19, 0.16, 16), sashMat);
    cape.position.y = 0.55;
    cape.castShadow = !this.isSoftwareGl;
    body.add(cape);

    // 5. Head sphere
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 14), faceMat);
    head.position.set(0, 0.72, 0.01);
    head.castShadow = !this.isSoftwareGl;
    body.add(head);

    // 6. Signature tall conical architectural hood hat
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.42, 18), cloakMat);
    hat.position.y = 0.94;
    hat.rotation.x = -0.06;
    hat.castShadow = !this.isSoftwareGl;
    body.add(hat);

    // 7. Tiny brass finial spire on hat tip
    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), trimMat);
    finial.position.set(0, 1.16, -0.02);
    body.add(finial);

    // 8. Small scarf tail behind neck
    const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.24, 0.03), sashMat);
    scarf.position.set(0, 0.52, -0.15);
    scarf.rotation.x = 0.26;
    body.add(scarf);

    if (isShadow) {
      const aura = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.016, 8, 28),
        new THREE.MeshBasicMaterial({
          color: 0x8ea2db,
          transparent: true,
          opacity: 0.55,
        })
      );
      aura.rotation.x = Math.PI / 2;
      aura.position.y = 0.04;
      root.add(aura);
    }

    return { root, body };
  }

  public setMenuPreview(active: boolean): void {
    this.isMenuPreview = active;
  }

  public resetLevel(): void {
    this.sound.unlock();
    this.loadLevel(this.level.index, this.isMenuPreview);
  }

  public loadLevel(index: number, isPreview = false): void {
    this.isMenuPreview = isPreview;
    this.level = LEVELS[Math.max(0, Math.min(LEVELS.length - 1, index))];
    this.state = createInitialState(this.level);
    this.activeWalk = null;
    this.whisper = null;
    this.clearLevelVisuals();

    this.applyPalette(this.level.palette, 'real');
    this.buildLevelGeometry();

    // Compute scenic bounding center for balanced orthographic framing
    const box = new THREE.Box3();
    for (const t of this.level.tiles) {
      box.expandByPoint(new THREE.Vector3(t.pos[0], t.pos[1], t.pos[2]));
    }
    box.getCenter(this.worldBaseCenter);
    // Lift center slightly for airy Monument Valley composition
    this.worldBaseCenter.y += 0.2;
    this.camCenter.copy(this.worldBaseCenter);

    this.camYaw = this.level.initialCamera.yaw;
    this.targetYaw = this.level.initialCamera.yaw;
    this.camPitch = this.level.initialCamera.pitch;
    this.targetPitch = this.level.initialCamera.pitch;
    this.camZoom = this.level.initialCamera.zoom;
    this.targetZoom = this.level.initialCamera.zoom;
    this.updateCameraTransform();

    // Refresh illusions immediately at spawn angle
    this.edgeMatches = computeDynamicEdgeMatches(
      this.level,
      this.state,
      this.camYaw,
      this.camPitch
    );
    this.state.activeIllusions = this.edgeMatches.map((m) => m.id);

    // Sync initial visual positions immediately (no lerp on load)
    this.syncWorldTargets(true);

    // Trigger signature drop-in fall onto start platform!
    const startTf = getAllTileTransforms(this.level, this.state).get(this.state.playerTile);
    if (startTf) {
      this.heroPos.set(startTf.pos[0], startTf.pos[1], startTf.pos[2]);
      this.heroNormal.set(startTf.normal[0], startTf.normal[1], startTf.normal[2]);
    }
    this.heroDropY = 6.2;
    this.heroDropVel = 0;
    this.heroDropping = true;
    this.heroSquash = 1;
    this.heroGroup.visible = true;
    this.heroGroup.scale.set(1, 1, 1);

    if (this.state.shadowTile) {
      const shTf = getAllTileTransforms(this.level, this.state).get(this.state.shadowTile);
      if (shTf) {
        this.shadowPos.set(shTf.pos[0], shTf.pos[1], shTf.pos[2]);
        this.shadowGroup.position.copy(this.shadowPos);
      }
      this.shadowGroup.visible = true;
      this.shadowGroup.scale.set(1, 1, 1);
    } else {
      this.shadowGroup.visible = false;
    }

    this.emitHud(true);
  }

  private clearLevelVisuals(): void {
    while (this.worldRoot.children.length > 0) {
      this.worldRoot.remove(this.worldRoot.children[0]);
    }
    while (this.illusionLineGroup.children.length > 0) {
      this.illusionLineGroup.remove(this.illusionLineGroup.children[0]);
    }
    this.tileVisuals.clear();
    this.jewelVisuals.clear();
    this.boxVisuals.clear();
    this.rotatorVisuals.clear();
    this.illusionLines.clear();
    this.dynamicSeamLines = [];
    this.edgeMatches = [];
    this.eggVisual = null;
    this.hitTargets = [];

    for (const p of this.particles) this.scene.remove(p.mesh);
    this.particles = [];
    for (const r of this.dustRings) this.scene.remove(r.mesh);
    this.dustRings = [];

    for (const t of this.disposableTextures) t.dispose();
    this.disposableTextures = [];
    for (const m of this.disposableMaterials) m.dispose();
    this.disposableMaterials = [];
    for (const g of this.disposableGeometries) g.dispose();
    this.disposableGeometries = [];
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.disposableTextures.push(t);
    return t;
  }
  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMaterials.push(m);
    return m;
  }
  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeometries.push(g);
    return g;
  }

  private applyPalette(pal: LevelDef['palette'], dim: 'real' | 'alt'): void {
    const top = dim === 'alt' && pal.altSkyTop ? pal.altSkyTop : pal.skyTop;
    const bot = dim === 'alt' && pal.altSkyBottom ? pal.altSkyBottom : pal.skyBottom;
    const skyTex = this.trackTex(createSkyGradientTexture(top, bot));
    const skyMat = this.skyMesh.material as THREE.MeshBasicMaterial;
    if (skyMat.map) skyMat.map.dispose();
    skyMat.map = skyTex;
    skyMat.needsUpdate = true;

    const fogColor = dim === 'alt' && pal.altSkyBottom ? pal.altSkyBottom : pal.fog;
    this.scene.fog = new THREE.FogExp2(fogColor, 0.014);
    this.scene.background = new THREE.Color(bot);

    this.keyLight.color.set(dim === 'alt' ? '#d4c9ff' : pal.lightWarm);
    this.keyLight.intensity = dim === 'alt' ? 1.55 : 1.85;
    this.hemiLight.color.set(dim === 'alt' ? '#7a63bd' : pal.hemiSky);
    this.hemiLight.groundColor.set(dim === 'alt' ? '#2c204a' : pal.hemiGround);
  }

  private buildLevelGeometry(): void {
    const pal = this.level.palette;

    // Shared procedural PBR textures for this chapter
    const stoneTopTex = this.trackTex(createStoneTopTexture(pal.stoneTop, this.maxAniso, false));
    const accentTopTex = this.trackTex(createStoneTopTexture(pal.accent, this.maxAniso, false));
    const stoneSideTexA = this.trackTex(createStoneSideTexture(pal.stoneSideA, this.maxAniso));
    const stoneSideTexB = this.trackTex(createStoneSideTexture(pal.stoneSideB, this.maxAniso));
    const shadowTopTex = this.trackTex(createStoneTopTexture(pal.shadowTop, this.maxAniso, true));
    const shadowSideTex = this.trackTex(createStoneSideTexture(pal.shadowSide, this.maxAniso));
    const blueTopTex = this.trackTex(createBlueTileTexture(pal.blueBlock, this.maxAniso));
    const crateTex = this.trackTex(createCrateTexture(this.maxAniso));

    const altTopTex = pal.altStoneTop
      ? this.trackTex(createStoneTopTexture(pal.altStoneTop, this.maxAniso, false))
      : stoneTopTex;
    const altSideTex = pal.altStoneSide
      ? this.trackTex(createStoneSideTexture(pal.altStoneSide, this.maxAniso))
      : stoneSideTexA;

    const stoneTopMat = this.trackMat(new THREE.MeshStandardMaterial({ map: stoneTopTex, roughness: 0.82, metalness: 0.02 }));
    const accentTopMat = this.trackMat(new THREE.MeshStandardMaterial({ map: accentTopTex, roughness: 0.68, metalness: 0.08 }));
    const sideMatA = this.trackMat(new THREE.MeshStandardMaterial({ map: stoneSideTexA, roughness: 0.88, metalness: 0.02 }));
    const sideMatB = this.trackMat(new THREE.MeshStandardMaterial({ map: stoneSideTexB, roughness: 0.9, metalness: 0.02 }));
    const shadowTopMat = this.trackMat(new THREE.MeshStandardMaterial({ map: shadowTopTex, roughness: 0.65, metalness: 0.14 }));
    const shadowSideMat = this.trackMat(new THREE.MeshStandardMaterial({ map: shadowSideTex, roughness: 0.72, metalness: 0.12 }));
    const blueTopMat = this.trackMat(new THREE.MeshStandardMaterial({ map: blueTopTex, roughness: 0.34, metalness: 0.18 }));
    const blueSideMat = this.trackMat(new THREE.MeshStandardMaterial({ color: pal.blueBlock, roughness: 0.42, metalness: 0.16 }));
    const secretTopMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xe6c87a, roughness: 0.35, metalness: 0.45 }));
    const altTopMat = this.trackMat(new THREE.MeshStandardMaterial({ map: altTopTex, roughness: 0.42, metalness: 0.15 }));
    const altSideMat = this.trackMat(new THREE.MeshStandardMaterial({ map: altSideTex, roughness: 0.55, metalness: 0.12 }));
    const brassMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xe2bc6b, roughness: 0.24, metalness: 0.88 }));

    // Decorative ambient pillars / floating monoliths (and solid central core on Level 6!)
    if (this.level.scenery) {
      for (const sc of this.level.scenery) {
        const g = this.trackGeo(new THREE.BoxGeometry(sc.size[0], sc.size[1], sc.size[2]));
        const m = new THREE.Mesh(g, [sideMatA, sideMatB, stoneTopMat, sideMatB, sideMatA, sideMatB]);
        m.position.set(sc.pos[0], sc.pos[1], sc.pos[2]);
        if (sc.rotY) m.rotation.y = sc.rotY;
        m.castShadow = !this.isSoftwareGl;
        m.receiveShadow = !this.isSoftwareGl;
        this.worldRoot.add(m);
      }
    }

    // Build interactive brass rotator crank handles beneath blue pivot blocks
    if (this.level.rotators) {
      for (const rot of this.level.rotators) {
        const hg = new THREE.Group();
        const off = rot.handleOffset ?? [0, -0.55, 0];
        const piv = new THREE.Vector3(rot.pivot[0] + off[0], rot.pivot[1] + off[1], rot.pivot[2] + off[2]);
        hg.position.copy(piv);

        // Central spindle collar
        const hub = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 16)), brassMat);
        hg.add(hub);

        // 4 classic Monument-Valley rotary pegs sticking horizontally out
        const pegGeo = this.trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.65, 10));
        const knobGeo = this.trackGeo(new THREE.SphereGeometry(0.11, 12, 10));
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          const arm = new THREE.Group();
          arm.rotation.y = a;
          const peg = new THREE.Mesh(pegGeo, brassMat);
          peg.rotation.z = Math.PI / 2;
          peg.position.x = 0.45;
          const knob = new THREE.Mesh(knobGeo, blueSideMat);
          knob.position.x = 0.78;
          knob.userData = { kind: 'rotator', rotatorId: rot.id };
          this.hitTargets.push(knob);
          arm.add(peg, knob);
          hg.add(arm);
        }
        this.worldRoot.add(hg);
        this.rotatorVisuals.set(rot.id, {
          id: rot.id,
          handleGroup: hg,
          currentAngle: ((rot.initialStep ?? 0) * Math.PI) / 2,
          targetAngle: ((rot.initialStep ?? 0) * Math.PI) / 2,
          basePivot: piv,
        });
      }
    }

    // Build all tiles
    for (const def of this.level.tiles) {
      const group = new THREE.Group();
      const baseH = def.height ?? 1.2;
      const isAltOnly = def.dim === 'alt';

      // Choose top & side PBR materials
      let topMat = stoneTopMat;
      let sideMat = sideMatA;
      if (isAltOnly) {
        topMat = altTopMat;
        sideMat = altSideMat;
      } else if (def.isShadow || def.style === 'shadow') {
        topMat = shadowTopMat;
        sideMat = shadowSideMat;
      } else if (def.style === 'blue') {
        topMat = blueTopMat;
        sideMat = blueSideMat;
      } else if (def.style === 'accent' || def.style === 'portal') {
        topMat = accentTopMat;
        sideMat = sideMatA;
      } else if (def.style === 'secret') {
        topMat = secretTopMat;
        sideMat = sideMatB;
      }

      // Main architectural block extending downward from local y=0 to y=-baseH
      const geo = this.trackGeo(new THREE.BoxGeometry(0.985, baseH, 0.985));
      const mesh = new THREE.Mesh(geo, [sideMat, sideMatB, topMat, sideMatB, sideMat, sideMatB]);
      mesh.position.y = -baseH / 2;
      mesh.castShadow = !this.isSoftwareGl;
      mesh.receiveShadow = !this.isSoftwareGl;
      mesh.userData = { kind: 'tile', tileId: def.id };
      group.add(mesh);
      this.hitTargets.push(mesh);

      // Subtle top rim cap for tactile beveled edge
      const capGeo = this.trackGeo(new THREE.BoxGeometry(1.0, 0.05, 1.0));
      const cap = new THREE.Mesh(capGeo, topMat);
      cap.position.y = -0.025;
      cap.receiveShadow = !this.isSoftwareGl;
      cap.userData = { kind: 'tile', tileId: def.id };
      group.add(cap);

      // Extra special-block details
      const visual: TileVisual = {
        def,
        group,
        hitMesh: mesh,
        currentPos: new THREE.Vector3(...def.pos),
        targetPos: new THREE.Vector3(...def.pos),
        currentNormal: new THREE.Vector3(...(def.normal ?? [0, 1, 0])).normalize(),
        targetNormal: new THREE.Vector3(...(def.normal ?? [0, 1, 0])).normalize(),
        currentScaleY: 1,
        targetScaleY: 1,
        baseHeight: baseH,
      };

      // Pressure button plate
      if (def.style === 'button') {
        const bezel = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.36, 0.4, 0.05, 18)), brassMat);
        bezel.position.y = 0.025;
        group.add(bezel);

        const capMat = this.trackMat(new THREE.MeshStandardMaterial({
          color: 0xd96b4e,
          roughness: 0.4,
          metalness: 0.15,
          emissive: 0x000000,
          emissiveIntensity: 0,
        }));
        const bCap = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 18)), capMat);
        bCap.position.y = 0.06;
        bCap.userData = { kind: 'tile', tileId: def.id };
        group.add(bCap);
        visual.buttonCap = bCap;
        visual.buttonCore = bCap;
      }

      // Goal Portal monument archway
      if (def.style === 'portal') {
        const archMat = isAltOnly ? altSideMat : stoneTopMat;
        const archGroup = new THREE.Group();
        const pillarGeo = this.trackGeo(new THREE.BoxGeometry(0.16, 1.05, 0.22));
        const pL = new THREE.Mesh(pillarGeo, archMat);
        pL.position.set(-0.32, 0.52, -0.2);
        pL.castShadow = !this.isSoftwareGl;
        const pR = new THREE.Mesh(pillarGeo, archMat);
        pR.position.set(0.32, 0.52, -0.2);
        pR.castShadow = !this.isSoftwareGl;

        const archTop = new THREE.Mesh(
          this.trackGeo(new THREE.TorusGeometry(0.32, 0.095, 12, 24, Math.PI)),
          archMat
        );
        archTop.position.set(0, 1.02, -0.2);
        archTop.castShadow = !this.isSoftwareGl;

        const crown = new THREE.Mesh(this.trackGeo(new THREE.OctahedronGeometry(0.11, 0)), brassMat);
        crown.position.set(0, 1.52, -0.2);

        const discMat = this.trackMat(new THREE.MeshBasicMaterial({
          color: 0x3b4459,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
        }));
        const disc = new THREE.Mesh(this.trackGeo(new THREE.CircleGeometry(0.28, 24)), discMat);
        disc.position.set(0, 0.66, -0.2);

        const haloMat = this.trackMat(new THREE.MeshBasicMaterial({
          color: 0xffdf80,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
        }));
        const halo = new THREE.Mesh(this.trackGeo(new THREE.RingGeometry(0.34, 0.44, 28)), haloMat);
        halo.position.set(0, 0.66, -0.18);

        // Floor step trim
        const baseStep = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.86, 0.07, 0.86)), brassMat);
        baseStep.position.y = 0.035;

        archGroup.add(pL, pR, archTop, crown, disc, halo, baseStep);
        archGroup.traverse((c) => {
          if (c instanceof THREE.Mesh) c.userData = { kind: 'tile', tileId: def.id };
        });
        group.add(archGroup);
        visual.portalDisc = disc;
        visual.portalHalo = halo;
      }

      // Teleporter pad (color-coded + rotating geometric diamonds!)
      if (def.style === 'teleporter') {
        const tpHex = TELEPORT_COLORS[(def.pairColor ?? 0) % TELEPORT_COLORS.length];
        const bezel = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.4, 0.44, 0.07, 8)), brassMat);
        bezel.position.y = 0.035;
        group.add(bezel);

        const ringMat = this.trackMat(new THREE.MeshBasicMaterial({
          color: tpHex,
          transparent: true,
          opacity: 0.92,
        }));
        const ring = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 16)), ringMat);
        ring.position.y = 0.04;
        ring.userData = { kind: 'tile', tileId: def.id };
        group.add(ring);
        visual.tpRing = ring;

        const dGroup = new THREE.Group();
        dGroup.position.y = 0.36;
        const dGeo = this.trackGeo(new THREE.OctahedronGeometry(0.065, 0));
        const dMat = this.trackMat(new THREE.MeshStandardMaterial({
          color: tpHex,
          emissive: tpHex,
          emissiveIntensity: 0.65,
          roughness: 0.2,
          metalness: 0.3,
        }));
        for (let i = 0; i < 3; i++) {
          const dm = new THREE.Mesh(dGeo, dMat);
          const a = (i * Math.PI * 2) / 3;
          dm.position.set(Math.cos(a) * 0.22, i * 0.08, Math.sin(a) * 0.22);
          dGroup.add(dm);
        }
        group.add(dGroup);
        visual.tpDiamonds = dGroup;
      }

      // Dimension Gate (Prism Twin Arch!)
      if (def.style === 'dimgate') {
        const dg = new THREE.Group();
        const postGeo = this.trackGeo(new THREE.BoxGeometry(0.11, 1.0, 0.11));
        const postMat = this.trackMat(new THREE.MeshStandardMaterial({
          color: 0x6f4ab8,
          roughness: 0.25,
          metalness: 0.6,
          emissive: 0x452680,
          emissiveIntensity: 0.35,
        }));
        const pl = new THREE.Mesh(postGeo, postMat);
        pl.position.set(-0.34, 0.5, 0);
        const pr = new THREE.Mesh(postGeo, postMat);
        pr.position.set(0.34, 0.5, 0);
        const topBar = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.84, 0.12, 0.16)), brassMat);
        topBar.position.y = 1.02;
        const veil = new THREE.Mesh(
          this.trackGeo(new THREE.PlaneGeometry(0.56, 0.92)),
          this.trackMat(new THREE.MeshBasicMaterial({
            color: 0xa78bfa,
            transparent: true,
            opacity: 0.38,
            side: THREE.DoubleSide,
          }))
        );
        veil.position.y = 0.5;
        dg.add(pl, pr, topBar, veil);
        dg.traverse((c) => {
          if (c instanceof THREE.Mesh) c.userData = { kind: 'tile', tileId: def.id };
        });
        group.add(dg);
        visual.dimPrism = dg;
      }

      // Subtle architectural decor props (never obstructing paths)
      if (def.decor && def.style !== 'portal') {
        this.attachDecor(group, def.decor, def.decorRot ?? 0, brassMat, stoneTopMat, accentTopMat);
      }

      this.worldRoot.add(group);
      this.tileVisuals.set(def.id, visual);
    }

    // Build pushable boxes
    const crateMat = this.trackMat(new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.62, metalness: 0.18 }));
    for (const bx of this.level.boxes ?? []) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.64, 0.64, 0.64)), crateMat);
      body.position.y = 0.32;
      body.castShadow = !this.isSoftwareGl;
      body.receiveShadow = !this.isSoftwareGl;
      body.userData = { kind: 'box', boxId: bx.id };
      this.hitTargets.push(body);
      g.add(body);

      // Tiny brass top clasp
      const clasp = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.06, 8)), brassMat);
      clasp.position.y = 0.66;
      g.add(clasp);

      this.worldRoot.add(g);
      this.boxVisuals.set(bx.id, {
        id: bx.id,
        group: g,
        currentPos: new THREE.Vector3(),
        targetPos: new THREE.Vector3(),
        currentNormal: new THREE.Vector3(0, 1, 0),
        hitMesh: body,
      });
    }

    // Build Jewels
    for (const j of this.level.jewels) {
      const isSh = Boolean(j.isShadow);
      const vis = this.buildCollectibleMesh(
        j.id,
        j.tileId,
        isSh,
        false,
        isSh ? 0x99b3ff : 0x5be8d8,
        brassMat
      );
      this.jewelVisuals.set(j.id, vis);
    }

    // Pool of dynamic seam glow lines for ANY newly aligned surface edges
    this.dynamicSeamLines = [];
    for (let i = 0; i < 12; i++) {
      const geo = this.trackGeo(new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(),
        new THREE.Vector3(),
      ]));
      const mat = this.trackMat(new THREE.LineBasicMaterial({
        color: 0xffdf7e,
        transparent: true,
        opacity: 0.92,
      }));
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      this.illusionLineGroup.add(line);
      this.dynamicSeamLines.push(line);
    }

    // Build Collectible Golden Trophy (distinct silhouette from cyan jewels!)
    const ee = this.level.easterEgg;
    this.eggVisual = this.buildTrophyMesh(
      ee.id,
      ee.tileId,
      Boolean(ee.isShadow)
    );

    // Build subtle shimmering lines for optical illusions
    for (const link of this.level.illusionLinks ?? []) {
      const geo = this.trackGeo(new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(),
        new THREE.Vector3(),
      ]));
      const mat = this.trackMat(new THREE.LineBasicMaterial({
        color: 0xffea9f,
        transparent: true,
        opacity: 0.9,
      }));
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      this.illusionLineGroup.add(line);
      this.illusionLines.set(link.id, line);
    }
  }

  private buildCollectibleMesh(
    id: string,
    tileId: string,
    isShadow: boolean,
    isEgg: boolean,
    gemColor: number,
    brassMat: THREE.Material
  ): JewelVisual {
    const group = new THREE.Group();
    const crystalGeo = this.trackGeo(
      isEgg ? new THREE.DodecahedronGeometry(0.18, 0) : new THREE.OctahedronGeometry(0.2, 0)
    );
    const crystalMat = this.trackMat(new THREE.MeshPhysicalMaterial({
      color: gemColor,
      emissive: gemColor,
      emissiveIntensity: isEgg ? 0.45 : 0.35,
      roughness: 0.12,
      metalness: isEgg ? 0.65 : 0.1,
      clearcoat: 1.0,
    }));
    const crystal = new THREE.Mesh(crystalGeo, crystalMat);
    crystal.scale.set(0.85, isEgg ? 1.0 : 1.25, 0.85);
    crystal.position.y = 0.56;
    crystal.userData = { kind: isEgg ? 'egg' : 'tile', tileId };
    group.add(crystal);

    const ringGeo = this.trackGeo(new THREE.TorusGeometry(0.28, 0.015, 8, 28));
    const ringA = new THREE.Mesh(ringGeo, brassMat);
    ringA.position.y = 0.56;
    const ringB = new THREE.Mesh(ringGeo, brassMat);
    ringB.position.y = 0.56;
    ringB.rotation.y = Math.PI / 2;
    group.add(ringA, ringB);

    this.worldRoot.add(group);
    return {
      id,
      tileId,
      isShadow,
      group,
      crystal,
      ringA,
      ringB,
      collected: false,
      collectAnim: 0,
    };
  }

  private buildTrophyMesh(
    id: string,
    tileId: string,
    isShadow: boolean
  ): JewelVisual {
    const group = new THREE.Group();

    const goldMat = this.trackMat(new THREE.MeshPhysicalMaterial({
      color: 0xdca93a,
      emissive: 0x6b4308,
      emissiveIntensity: 0.14,
      metalness: 0.92,
      roughness: 0.2,
      clearcoat: 0.85,
    }));
    const brightGoldMat = this.trackMat(new THREE.MeshPhysicalMaterial({
      color: 0xf4d36a,
      emissive: 0x8f5d0c,
      emissiveIntensity: 0.18,
      metalness: 0.88,
      roughness: 0.16,
      clearcoat: 0.95,
    }));
    const plinthMat = this.trackMat(new THREE.MeshStandardMaterial({
      color: 0x3b2c20,
      roughness: 0.48,
      metalness: 0.3,
    }));

    // Ultra-subtle ground shimmer ring — only reveals softly when the hero draws near
    const baseGlowGeo = this.trackGeo(new THREE.TorusGeometry(0.24, 0.012, 8, 28));
    const baseGlowMat = this.trackMat(new THREE.MeshBasicMaterial({
      color: 0xffd966,
      transparent: true,
      opacity: 0.0,
    }));
    const baseGlow = new THREE.Mesh(baseGlowGeo, baseGlowMat);
    baseGlow.rotation.x = Math.PI / 2;
    baseGlow.position.y = 0.025;
    group.add(baseGlow);

    // Upright rotating trophy assembly (compact heirloom scale so it hides naturally!)
    const trophyBody = new THREE.Group();
    trophyBody.position.y = 0.04;
    trophyBody.scale.setScalar(0.76);

    // 1. Stepped dark-bronze pedestal base
    const baseLower = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.18, 0.21, 0.08, 8)), plinthMat);
    baseLower.position.y = 0.04;
    const baseUpper = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.145, 0.17, 0.07, 8)), plinthMat);
    baseUpper.position.y = 0.115;
    const baseCollar = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.11, 0.135, 0.045, 16)), brightGoldMat);
    baseCollar.position.y = 0.17;

    // 2. Slim tapered stem with central decorative knop
    const stem = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.038, 0.055, 0.18, 14)), goldMat);
    stem.position.y = 0.27;
    const knop = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.062, 14, 10)), brightGoldMat);
    knop.scale.set(1.0, 0.65, 1.0);
    knop.position.y = 0.265;

    // 3. Flared golden chalice cup using LatheGeometry
    const cupProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.065, 0.0),
      new THREE.Vector2(0.115, 0.045),
      new THREE.Vector2(0.155, 0.12),
      new THREE.Vector2(0.175, 0.22),
      new THREE.Vector2(0.195, 0.285),
      new THREE.Vector2(0.165, 0.285),
      new THREE.Vector2(0.14, 0.2),
      new THREE.Vector2(0.095, 0.095),
      new THREE.Vector2(0.0, 0.065),
    ];
    const cupGeo = this.trackGeo(new THREE.LatheGeometry(cupProfile, 24));
    const cup = new THREE.Mesh(cupGeo, goldMat);
    cup.position.y = 0.34;
    cup.userData = { kind: 'egg', tileId };

    // 4. Polished gold lip rim
    const lip = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.185, 0.02, 10, 28)), brightGoldMat);
    lip.rotation.x = Math.PI / 2;
    lip.position.y = 0.625;

    // 5. Two graceful curved side handles
    const handleGeo = this.trackGeo(new THREE.TorusGeometry(0.092, 0.019, 8, 18, Math.PI * 1.18));
    const leftHandle = new THREE.Mesh(handleGeo, brightGoldMat);
    leftHandle.position.set(-0.172, 0.505, 0);
    leftHandle.rotation.z = Math.PI * 0.44;
    const rightHandle = new THREE.Mesh(handleGeo, brightGoldMat);
    rightHandle.position.set(0.172, 0.505, 0);
    rightHandle.rotation.z = Math.PI * 0.44;
    rightHandle.rotation.y = Math.PI;

    // 6. Floating miniature golden diamond crest above the chalice
    const crestGeo = this.trackGeo(new THREE.OctahedronGeometry(0.072, 0));
    const crestMat = this.trackMat(new THREE.MeshPhysicalMaterial({
      color: 0xffe99a,
      emissive: 0xc98c1c,
      emissiveIntensity: 0.34,
      roughness: 0.14,
      metalness: 0.45,
      clearcoat: 0.95,
    }));
    const trophyCrest = new THREE.Mesh(crestGeo, crestMat);
    trophyCrest.scale.set(0.9, 1.35, 0.9);
    trophyCrest.position.y = 0.77;
    trophyCrest.userData = { kind: 'egg', tileId };

    trophyBody.add(
      baseLower,
      baseUpper,
      baseCollar,
      stem,
      knop,
      cup,
      lip,
      leftHandle,
      rightHandle,
      trophyCrest
    );
    trophyBody.traverse((c) => {
      if (c instanceof THREE.Mesh) {
        c.userData = { kind: 'egg', tileId };
        c.castShadow = !this.isSoftwareGl;
      }
    });
    group.add(trophyBody);

    // Dummy references kept for type compatibility with JewelVisual
    const dummyRing = new THREE.Mesh();
    dummyRing.visible = false;

    this.worldRoot.add(group);
    return {
      id,
      tileId,
      isShadow,
      isTrophy: true,
      group,
      crystal: cup,
      ringA: dummyRing,
      ringB: dummyRing,
      trophyBody,
      trophyCrest,
      baseGlow,
      collected: false,
      collectAnim: 0,
    };
  }

  private attachDecor(
    group: THREE.Group,
    type: TileDef['decor'],
    rot: number,
    brassMat: THREE.Material,
    stoneMat: THREE.Material,
    accentMat: THREE.Material
  ): void {
    const dGroup = new THREE.Group();
    dGroup.rotation.y = (rot * Math.PI) / 2;

    if (type === 'lantern') {
      const post = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.025, 0.035, 0.56, 6)), brassMat);
      post.position.set(0.38, 0.28, -0.38);
      const glow = new THREE.Mesh(
        this.trackGeo(new THREE.OctahedronGeometry(0.075, 0)),
        this.trackMat(new THREE.MeshBasicMaterial({ color: 0xffe49e }))
      );
      glow.position.set(0.38, 0.6, -0.38);
      dGroup.add(post, glow);
    } else if (type === 'tree') {
      const trunk = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.03, 0.045, 0.28, 6)), accentMat);
      trunk.position.set(0.38, 0.14, 0.38);
      const crownMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x4b7562, roughness: 0.8 }));
      const foliage = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.14, 0.58, 7)), crownMat);
      foliage.position.set(0.38, 0.52, 0.38);
      foliage.castShadow = !this.isSoftwareGl;
      dGroup.add(trunk, foliage);
    } else if (type === 'obelisk') {
      const ob = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.03, 0.09, 0.62, 4)), stoneMat);
      ob.position.set(-0.34, 0.31, -0.34);
      const tip = new THREE.Mesh(this.trackGeo(new THREE.OctahedronGeometry(0.045, 0)), brassMat);
      tip.position.set(-0.34, 0.66, -0.34);
      dGroup.add(ob, tip);
    }
    group.add(dGroup);
  }

  private syncWorldTargets(immediate = false): void {
    const transforms = getAllTileTransforms(this.level, this.state);

    for (const [id, vis] of this.tileVisuals.entries()) {
      const tf = transforms.get(id);
      if (!tf) continue;
      vis.targetPos.set(tf.pos[0], tf.pos[1], tf.pos[2]);
      vis.targetNormal.set(tf.normal[0], tf.normal[1], tf.normal[2]).normalize();
      vis.targetScaleY = tf.visible ? 1 : 0.001;
      vis.hitMesh.visible = tf.visible;

      if (immediate) {
        vis.currentPos.copy(vis.targetPos);
        vis.currentNormal.copy(vis.targetNormal);
        vis.currentScaleY = vis.targetScaleY;
        vis.group.position.copy(vis.currentPos);
        vis.group.quaternion.setFromUnitVectors(_upY, vis.currentNormal);
        vis.group.scale.set(1, vis.currentScaleY, 1);
        vis.group.visible = tf.visible;
      }

      // Update button visual state
      if (vis.def.style === 'button' && vis.def.buttonId && vis.buttonCap) {
        const pressed = this.state.activeButtons.includes(vis.def.buttonId);
        vis.buttonCap.position.y = pressed ? 0.028 : 0.065;
        const m = vis.buttonCap.material as THREE.MeshStandardMaterial;
        m.color.setHex(pressed ? 0x56d19a : 0xd96b4e);
        m.emissive.setHex(pressed ? 0x2a8c62 : 0x000000);
        m.emissiveIntensity = pressed ? 0.55 : 0;
      }

      // Portal core activation
      if (vis.def.style === 'portal' && vis.portalDisc && vis.portalHalo) {
        const dm = vis.portalDisc.material as THREE.MeshBasicMaterial;
        const hm = vis.portalHalo.material as THREE.MeshBasicMaterial;
        if (this.state.portalOpen) {
          dm.color.setHex(0xfff1c4);
          dm.opacity = 0.96;
          hm.opacity = 0.85;
        } else {
          dm.color.setHex(0x3a4357);
          dm.opacity = 0.72;
          hm.opacity = 0;
        }
      }
    }

    // Update rotator crank targets
    for (const [id, rv] of this.rotatorVisuals.entries()) {
      const step = this.state.rotatorSteps[id] ?? 0;
      rv.targetAngle = (step * Math.PI) / 2;
      if (immediate) {
        rv.currentAngle = rv.targetAngle;
        rv.handleGroup.rotation.y = rv.currentAngle;
      }
    }

    // Update box targets
    for (const [id, bv] of this.boxVisuals.entries()) {
      const bxDef = this.level.boxes?.find((b) => b.id === id);
      const tId = this.state.boxPositions[id];
      const tf = tId ? transforms.get(tId) : undefined;
      const visible = Boolean(tf && tf.visible && isDimActive(bxDef?.dim, this.state.activeDimension));
      bv.group.visible = visible;
      bv.hitMesh.visible = visible;
      if (tf) {
        bv.targetPos.set(tf.pos[0], tf.pos[1], tf.pos[2]);
        bv.currentNormal.set(tf.normal[0], tf.normal[1], tf.normal[2]).normalize();
        if (immediate) {
          bv.currentPos.copy(bv.targetPos);
          bv.group.position.copy(bv.currentPos);
          bv.group.quaternion.setFromUnitVectors(_upY, bv.currentNormal);
        }
      }
    }

    // Update jewels & easter egg visibility
    for (const jv of this.jewelVisuals.values()) {
      const tf = transforms.get(jv.tileId);
      const collected = this.state.collectedJewels.includes(jv.id);
      jv.collected = collected;
      if (tf) {
        jv.group.position.set(tf.pos[0], tf.pos[1], tf.pos[2]);
        jv.group.quaternion.setFromUnitVectors(_upY, _vecA.set(...tf.normal).normalize());
      }
      jv.group.visible = Boolean(tf?.visible && !collected);
    }

    if (this.eggVisual) {
      const tf = transforms.get(this.eggVisual.tileId);
      this.eggVisual.collected = this.state.collectedEasterEgg;
      if (tf) {
        this.eggVisual.group.position.set(tf.pos[0], tf.pos[1], tf.pos[2]);
        this.eggVisual.group.quaternion.setFromUnitVectors(_upY, _vecA.set(...tf.normal).normalize());
      }
      this.eggVisual.group.visible = Boolean(tf?.visible && !this.state.collectedEasterEgg);
    }

    // Update optical illusion shimmer bridges (curated + dynamic universal surface edges!)
    for (const line of this.illusionLines.values()) {
      line.visible = false;
    }
    for (const line of this.dynamicSeamLines) {
      line.visible = false;
    }
    let dynIdx = 0;
    for (const m of this.edgeMatches) {
      const line = m.isCurated
        ? this.illusionLines.get(m.id)
        : this.dynamicSeamLines[dynIdx++];
      if (!line) continue;
      const posAttr = line.geometry.getAttribute('position') as THREE.BufferAttribute;
      posAttr.setXYZ(0, m.seamWorldA[0], m.seamWorldA[1] + 0.05, m.seamWorldA[2]);
      posAttr.setXYZ(1, m.seamWorldB[0], m.seamWorldB[1] + 0.05, m.seamWorldB[2]);
      posAttr.needsUpdate = true;
      line.visible = true;
    }
  }

  private spawnPixelBurst(pos: THREE.Vector3, colorHex: number, converge = false): void {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < 20; i++) {
      const mesh = new THREE.Mesh(this.pixelGeo, mat);
      const target = pos.clone().add(
        new THREE.Vector3(
          (Math.random() - 0.5) * 0.45,
          0.15 + Math.random() * 0.95,
          (Math.random() - 0.5) * 0.45
        )
      );
      const far = pos.clone().add(
        new THREE.Vector3(
          (Math.random() - 0.5) * 1.4,
          0.05 + Math.random() * 1.6,
          (Math.random() - 0.5) * 1.4
        )
      );
      mesh.position.copy(converge ? far : target);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: far.clone().sub(target).multiplyScalar(2.4),
        life: 0,
        maxLife: 0.42 + Math.random() * 0.22,
        isConverge: converge,
        startPos: converge ? far : target,
        targetPos: converge ? target : far,
        baseScale: 0.7 + Math.random() * 0.65,
      });
    }
  }

  private spawnSparkleBurst(pos: THREE.Vector3, colorHex: number, count = 14): void {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.pixelGeo, mat);
      mesh.position.copy(pos).add(new THREE.Vector3(0, 0.55, 0));
      mesh.scale.setScalar(0.75);
      this.scene.add(mesh);
      const angle = Math.random() * Math.PI * 2;
      const spd = 0.8 + Math.random() * 1.6;
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(angle) * spd, 1.2 + Math.random() * 1.8, Math.sin(angle) * spd),
        life: 0,
        maxLife: 0.55 + Math.random() * 0.35,
        baseScale: 0.65 + Math.random() * 0.5,
      });
    }
  }

  private spawnDustRing(pos: THREE.Vector3, normal: THREE.Vector3, colorHex = 0xfff3dc): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.6,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.position.copy(pos).addScaledVector(normal, 0.04);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    this.scene.add(mesh);
    this.dustRings.push({ mesh, life: 0, maxLife: 0.45 });
  }

  private showWhisper(text: string): void {
    this.whisperCounter++;
    this.whisper = { id: this.whisperCounter, text };
    if (this.whisperTimer !== null) clearTimeout(this.whisperTimer);
    this.whisperTimer = window.setTimeout(() => {
      this.whisper = null;
      this.emitHud(true);
    }, 2800);
    this.emitHud(true);
  }

  // ============================================================================
  // PUBLIC CAMERA CONTROLS (used by compact bottom dock for easy mobile play)
  // ============================================================================
  public rotateBy(deltaYaw: number): void {
    this.sound.unlock();
    this.targetYaw += deltaYaw;
  }

  public setYaw(yaw: number): void {
    this.sound.unlock();
    this.targetYaw = yaw;
    this.tryMagneticSnap();
  }

  public setPitch(pitch: number): void {
    this.sound.unlock();
    const allowUnder = this.hasWallOrCeilingTiles();
    const minPitch = allowUnder ? -1.18 : 0.06;
    const maxPitch = 1.25;
    this.targetPitch = THREE.MathUtils.clamp(pitch, minPitch, maxPitch);
  }

  public hasWallOrCeilingTiles(): boolean {
    return this.level.tiles.some((t) => t.normal && t.normal[1] < 0.5);
  }

  public snapToPreset(preset: CameraPreset): void {
    this.sound.unlock();
    this.targetYaw = preset.yaw;
    this.targetPitch = preset.pitch;
  }

  public showIllusionHint(): void {
    this.sound.unlock();
    // If level has non-secret optical illusions, smoothly rotate toward the first unsolved one!
    const links = this.level.illusionLinks ?? [];
    for (const link of links) {
      if (link.isSecret) continue;
      if (!this.state.activeIllusions.includes(link.id) && isDimActive(link.dim, this.state.activeDimension)) {
        const cam = getCanonicalCameraFromDir(link.viewDir);
        this.targetYaw = cam.yaw;
        this.targetPitch = cam.pitch;
        this.showWhisper('Perspektive ausgerichtet');
        this.sound.playIllusionLock();
        return;
      }
    }
    this.showWhisper(this.level.hint);
  }

  private updateCameraTransform(): void {
    const cp = Math.cos(this.camPitch);
    const sp = Math.sin(this.camPitch);
    const dist = 34;
    this.camera.position.set(
      this.camCenter.x + dist * cp * Math.sin(this.camYaw),
      this.camCenter.y + dist * sp,
      this.camCenter.z + dist * cp * Math.cos(this.camYaw)
    );
    this.camera.lookAt(this.camCenter);
  }

  private updateSize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h);
    this.updateFrustum();
  }

  private updateFrustum(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const aspect = w / h;
    // Slightly adapt zoom on narrow mobile portrait screens so full monument stays visible
    const portraitBoost = aspect < 0.85 ? 1.0 / (aspect * 1.15) : 1;
    const z = this.camZoom * portraitBoost;
    this.camera.left = (-z * aspect) / 2;
    this.camera.right = (z * aspect) / 2;
    this.camera.top = z / 2;
    this.camera.bottom = -z / 2;
    this.camera.updateProjectionMatrix();
  }

  // ============================================================================
  // INPUT HANDLING: Tap to act/walk, Drag to rotate H+V, Pinch/Wheel to zoom
  // ============================================================================
  private bindInputEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: false });
  }

  private onPointerDown = (e: PointerEvent) => {
    this.sound.unlock();
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      this.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      this.isDragging = false;
      return;
    }
    this.pointerId = e.pointerId;
    this.isDragging = true;
    this.dragMoved = false;
    this.downX = this.lastX = e.clientX;
    this.downY = this.lastY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.activePointers.has(e.pointerId)) {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (this.lastPinchDist > 0) {
        const delta = this.lastPinchDist - dist;
        this.targetZoom = THREE.MathUtils.clamp(this.targetZoom + delta * 0.025, 6.5, 34);
      }
      this.lastPinchDist = dist;
      return;
    }
    if (!this.isDragging || e.pointerId !== this.pointerId) return;
    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    this.lastX = e.clientX;
    this.lastY = e.clientY;

    if (Math.hypot(e.clientX - this.downX, e.clientY - this.downY) > 7) {
      this.dragMoved = true;
    }

    if (this.dragMoved && !this.isMenuPreview) {
      this.targetYaw -= dx * 0.0082;
      const allowUnder = this.hasWallOrCeilingTiles();
      const minPitch = allowUnder ? -1.18 : 0.06;
      const maxPitch = 1.25;
      this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + dy * 0.0072, minPitch, maxPitch);
      this.emitHud(false);
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size < 2) this.lastPinchDist = 0;

    if (e.pointerId === this.pointerId) {
      const wasTap = this.isDragging && !this.dragMoved;
      this.isDragging = false;
      this.pointerId = -1;

      if (wasTap && !this.isMenuPreview && !this.state.completed) {
        this.handleTap(e.clientX, e.clientY);
      } else if (!wasTap && !this.isMenuPreview) {
        // Gentle magnetic snap toward illusion angle when player releases drag near it!
        this.tryMagneticSnap();
      }
    }
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.targetZoom = THREE.MathUtils.clamp(this.targetZoom + e.deltaY * 0.01, 6.5, 34);
  };

  private tryMagneticSnap(): void {
    if (this.dragSnapCooldown > 0) return;
    const snap = findHeroFocusSnapTarget(
      this.level,
      this.state,
      this.targetYaw,
      this.targetPitch,
      this.hasWallOrCeilingTiles()
    );
    if (snap) {
      this.targetYaw = snap.yaw;
      this.targetPitch = snap.pitch;
      this.dragSnapCooldown = 0.38;
      this.sound.playIllusionLock();
      if (snap.label && !this.isMenuPreview) {
        this.showWhisper(snap.label);
      }
    }
  }

  private handleTap(clientX: number, clientY: number): void {
    if (this.activeWalk || this.heroDropping) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitTargets, false);
    const visibleHit = hits.find((h) => h.object.visible);
    if (!visibleHit) return;

    const data = visibleHit.object.userData as {
      kind?: string;
      tileId?: string;
      boxId?: string;
      rotatorId?: string;
    };

    if (data.kind === 'rotator' && data.rotatorId) {
      this.activateRotator(data.rotatorId);
      return;
    }

    if (data.kind === 'box' && data.boxId) {
      this.handleBoxTap(data.boxId);
      return;
    }

    if (data.kind === 'tile' && data.tileId) {
      const tile = this.level.tiles.find((t) => t.id === data.tileId);
      if (!tile) return;

      // Tapping a blue rotator block:
      // - If already standing on this tile -> rotate!
      // - If reachable via path -> walk onto it!
      // - Otherwise (disconnected) -> rotate to align!
      if (tile.style === 'blue' && tile.group) {
        if (tile.id === this.state.playerTile) {
          this.activateRotator(tile.group);
          return;
        }
        const path = findPath(this.level, this.state, this.state.playerTile, tile.id, false, this.edgeMatches);
        if (path && path.length > 0 && !isBoxOnTile(this.state, tile.id)) {
          this.startWalk(path);
        } else {
          this.activateRotator(tile.group);
        }
        return;
      }

      // If tile holds a box, redirect to box push logic
      const boxHere = isBoxOnTile(this.state, tile.id);
      if (boxHere) {
        this.handleBoxTap(boxHere);
        return;
      }

      // Normal walkable tile (including portals, teleporters, dimension gates, buttons, easter eggs)
      if (tile.isShadow) {
        this.showWhisper('Du steuerst nur die helle Figur.');
        return;
      }
      if (tile.id === this.state.playerTile) {
        // Clicking own tile if it's a teleporter triggers a direct warp!
        if (tile.style === 'teleporter' && tile.pairId) {
          const partner = this.level.tiles.find(
            (t) => t.pairId === tile.pairId && t.id !== tile.id
          );
          if (partner && !isBoxOnTile(this.state, partner.id)) {
            this.startWalk([{ toTile: partner.id, kind: 'teleport' }]);
          }
        }
        return;
      }

      // Check if reachable via physical, dynamic surface-edge, curated illusion, or teleporter!
      const path = findPath(this.level, this.state, this.state.playerTile, tile.id, false, this.edgeMatches);
      if (!path) return;
      this.startWalk(path);
    }
  }

  private handleBoxTap(boxId: string): void {
    const pushTarget = getBoxPushTarget(this.level, this.state, this.state.playerTile, boxId);
    if (pushTarget) {
      const boxTile = this.state.boxPositions[boxId];
      // Step into box's tile while pushing box onto pushTarget!
      this.startWalk([{ toTile: boxTile, kind: 'physical' }], { boxId, toTile: pushTarget });
      return;
    }
    // Not adjacent yet: walk to closest reachable adjacent tile
    const adj = findBestAdjacentTile(this.level, this.state, boxId);
    if (adj && adj !== this.state.playerTile) {
      const p = findPath(this.level, this.state, this.state.playerTile, adj);
      if (p) this.startWalk(p);
    }
  }

  private activateRotator(rotatorId: string): void {
    const rot = this.level.rotators?.find((r) => r.id === rotatorId);
    if (!rot) return;
    const stops = rot.stops ?? 4;
    this.state.rotatorSteps[rotatorId] = ((this.state.rotatorSteps[rotatorId] ?? 0) + 1) % stops;
    this.state.moves++;
    this.sound.playRotate();

    recomputeButtonsAndPortal(this.level, this.state);
    this.syncWorldTargets(false);

    // If player is riding a tile on this rotator, keep hero anchored smoothly
    this.emitHud(true);
  }

  private startWalk(
    steps: PathStep[],
    pendingBoxPush?: { boxId: string; toTile: string }
  ): void {
    if (steps.length === 0) return;
    const transforms = getAllTileTransforms(this.level, this.state);
    const first = steps[0];
    const fromTf = transforms.get(this.state.playerTile);
    const toTf = transforms.get(first.toTile);
    if (!fromTf || !toTf) return;

    const isTp = first.kind === 'teleport';
    const shadowNext = !isTp ? getShadowTwinStep(this.level, this.state, this.state.playerTile, first.toTile) : null;
    const shFromTf = this.state.shadowTile ? transforms.get(this.state.shadowTile) : null;
    const shToTf = shadowNext ? transforms.get(shadowNext) : null;

    let bumpDir: THREE.Vector3 | null = null;
    if (!isTp && this.state.shadowTile && !shadowNext) {
      const m = this.level.shadowMirror ?? { x: 1, z: 1 };
      bumpDir = new THREE.Vector3(
        (toTf.pos[0] - fromTf.pos[0]) * m.x,
        0,
        (toTf.pos[2] - fromTf.pos[2]) * m.z
      ).normalize().multiplyScalar(0.16);
    }

    this.activeWalk = {
      steps,
      stepIndex: 0,
      phase: isTp ? 'tpOut' : 'step',
      t: 0,
      duration: isTp ? 0.34 : first.kind === 'illusion' ? 0.38 : 0.25,
      fromPos: new THREE.Vector3(...fromTf.pos),
      toPos: new THREE.Vector3(...toTf.pos),
      fromNormal: new THREE.Vector3(...fromTf.normal).normalize(),
      toNormal: new THREE.Vector3(...toTf.normal).normalize(),
      shadowFromPos: shFromTf ? new THREE.Vector3(...shFromTf.pos) : null,
      shadowToPos: shToTf ? new THREE.Vector3(...shToTf.pos) : null,
      shadowNextTile: shadowNext,
      shadowBumpDir: bumpDir,
      fromTileId: this.state.playerTile,
      isIllusionStep: first.kind === 'illusion',
      pendingBoxPush,
    };

    if (isTp) {
      this.sound.playTeleporter();
      this.spawnPixelBurst(this.activeWalk.fromPos, 0x7ff5e3, false);
    } else if (pendingBoxPush) {
      this.state.boxPositions[pendingBoxPush.boxId] = pendingBoxPush.toTile;
      this.sound.playBoxPush();
      this.syncWorldTargets(false);
    } else {
      this.sound.playStep(false);
    }
  }

  private advanceWalk(dt: number): void {
    const w = this.activeWalk;
    if (!w) return;

    w.t += dt / w.duration;
    const u = Math.min(1, w.t);
    const ease = u * u * (3 - 2 * u);

    if (w.phase === 'tpOut') {
      // Pixelation dissolve: stepped shrinking scale!
      const stepped = Math.max(0.01, Math.floor((1 - u) * 6) / 6);
      this.heroBody.scale.set(stepped, stepped, stepped);
      if (u >= 1) {
        // Jump straight to exit teleporter and pixelate in!
        this.heroPos.copy(w.toPos);
        this.heroNormal.copy(w.toNormal);
        this.heroGroup.position.copy(this.heroPos);
        this.heroGroup.quaternion.setFromUnitVectors(_upY, this.heroNormal);
        this.spawnPixelBurst(w.toPos, 0xa882ff, true);
        w.phase = 'tpIn';
        w.t = 0;
        w.duration = 0.34;
      }
      return;
    }

    if (w.phase === 'tpIn') {
      const stepped = Math.min(1, Math.ceil(u * 6) / 6);
      this.heroBody.scale.set(stepped, stepped, stepped);
      if (u >= 1) {
        this.heroBody.scale.set(1, 1, 1);
        this.completeSingleStep(w);
      }
      return;
    }

    // Normal or optical illusion walk step with subtle architectural hop
    this.heroPos.lerpVectors(w.fromPos, w.toPos, ease);
    this.heroNormal.lerpVectors(w.fromNormal, w.toNormal, ease).normalize();
    const hop = Math.sin(u * Math.PI) * 0.14;
    this.heroBody.position.y = hop;

    // Orient hero facing smoothly along travel direction on local plane
    _vecB.subVectors(w.toPos, w.fromPos);
    if (_vecB.lengthSq() > 0.001 && Math.abs(this.heroNormal.y) > 0.7) {
      const targetAngle = Math.atan2(_vecB.x, _vecB.z);
      this.heroFacing = targetAngle;
    }

    // Shadow twin synchronized stride or gentle bump
    if (w.shadowFromPos && w.shadowToPos) {
      this.shadowPos.lerpVectors(w.shadowFromPos, w.shadowToPos, ease);
      this.shadowBody.position.y = hop;
      this.shadowBody.rotation.y = this.heroFacing;
    } else if (w.shadowBumpDir && u < 0.5) {
      this.shadowBumpOffset.copy(w.shadowBumpDir).multiplyScalar(Math.sin(u * Math.PI * 2));
      if (u > 0.2 && this.shadowBumpT <= 0) {
        this.sound.playShadowBump();
        this.shadowBumpT = 0.25;
      }
    }

    if (u >= 1) {
      this.heroBody.position.y = 0;
      this.shadowBody.position.y = 0;
      this.shadowBumpOffset.set(0, 0, 0);
      this.completeSingleStep(w);
    }
  }

  private completeSingleStep(w: ActiveWalk): void {
    const step = w.steps[w.stepIndex];
    this.state.playerTile = step.toTile;
    this.state.moves++;
    if (w.shadowNextTile) {
      this.state.shadowTile = w.shadowNextTile;
    }

    // Trigger arrival checks: buttons, jewels, easter egg, dimension gate, portal!
    const newlyButtons = recomputeButtonsAndPortal(this.level, this.state);
    if (newlyButtons.length > 0) {
      this.sound.playButton(true);
      this.showWhisper('Brücke aktiviert');
    }

    // Check jewel collection (both main & shadow!)
    const transforms = getAllTileTransforms(this.level, this.state);
    for (const j of this.level.jewels) {
      if (this.state.collectedJewels.includes(j.id)) continue;
      if (!isDimActive(j.dim, this.state.activeDimension)) continue;
      const hitMain = !j.isShadow && j.tileId === this.state.playerTile;
      const hitShadow = j.isShadow && j.tileId === this.state.shadowTile;
      if (hitMain || hitShadow) {
        this.state.collectedJewels.push(j.id);
        this.sound.playJewel(this.state.collectedJewels.length - 1);
        const tf = transforms.get(j.tileId);
        if (tf) this.spawnSparkleBurst(_vecC.set(...tf.pos), j.isShadow ? 0x99b3ff : 0x5be8d8, 18);
        recomputeButtonsAndPortal(this.level, this.state);
        if (this.state.portalOpen) {
          this.sound.playPortalOpen();
          this.showWhisper('Alle Juwelen gesammelt — das Portal ist offen!');
        }
      }
    }

    // Check Easter Egg Relic!
    const ee = this.level.easterEgg;
    if (
      !this.state.collectedEasterEgg &&
      isDimActive(ee.dim, this.state.activeDimension) &&
      ((!ee.isShadow && ee.tileId === this.state.playerTile) ||
        (ee.isShadow && ee.tileId === this.state.shadowTile))
    ) {
      this.state.collectedEasterEgg = true;
      this.sound.playEasterEgg();
      const tf = transforms.get(ee.tileId);
      if (tf) this.spawnSparkleBurst(_vecC.set(...tf.pos), 0xffd166, 22);
      this.showWhisper(ee.whisper);
    }

    // Check Dimension Gate toggle!
    const landedTile = this.level.tiles.find((t) => t.id === this.state.playerTile);
    if (landedTile?.style === 'dimgate') {
      const nextDim = this.state.activeDimension === 'real' ? 'alt' : 'real';
      this.state.activeDimension = nextDim;
      this.sound.playDimensionShift(nextDim === 'alt');
      this.applyPalette(this.level.palette, nextDim);
      this.showWhisper(nextDim === 'alt' ? 'Anderswelt betreten' : 'Zurück in deiner Welt');
      this.spawnPixelBurst(this.heroPos, nextDim === 'alt' ? 0xb794f6 : 0xffdfa0, false);
      this.edgeMatches = computeDynamicEdgeMatches(
        this.level,
        this.state,
        this.camYaw,
        this.camPitch
      );
      this.state.activeIllusions = this.edgeMatches.map((m) => m.id);
      recomputeButtonsAndPortal(this.level, this.state);
      this.syncWorldTargets(false);
      // Stop walking right after shifting dimension so player sees the new world!
      this.activeWalk = null;
      this.emitHud(true);
      return;
    }

    // Check Goal Portal!
    if (this.state.playerTile === this.level.portalTile) {
      if (this.state.portalOpen) {
        this.state.completed = true;
        this.activeWalk = null;
        this.sound.playLevelComplete();
        this.spawnSparkleBurst(this.heroPos, 0xffe48f, 28);
        this.syncWorldTargets(false);
        this.emitHud(true);
        window.setTimeout(() => {
          if (this.disposed) return;
          this.callbacks.onLevelComplete({
            levelIndex: this.level.index,
            chapter: this.level.chapter,
            title: this.level.title,
            easterEggFound: this.state.collectedEasterEgg,
            easterEggName: this.level.easterEgg.name,
            elapsedSeconds: this.state.elapsedSeconds,
            moves: this.state.moves,
            isFinal: this.level.index === LEVELS.length - 1,
          });
        }, 680);
        return;
      } else {
        this.sound.playPortalLocked();
        const remaining = this.level.jewels.length - this.state.collectedJewels.length;
        this.showWhisper(
          remaining === 1
            ? 'Noch 1 Juwel bis sich das Portal öffnet.'
            : `Noch ${remaining} Juwelen bis sich das Portal öffnet.`
        );
      }
    }

    this.syncWorldTargets(false);

    // Next step in path?
    w.stepIndex++;
    if (w.stepIndex < w.steps.length) {
      const nextStep = w.steps[w.stepIndex];
      const nextFrom = transforms.get(this.state.playerTile);
      const nextTo = transforms.get(nextStep.toTile);
      if (nextFrom && nextTo && nextTo.visible && !isBoxOnTile(this.state, nextStep.toTile)) {
        const isTp = nextStep.kind === 'teleport';
        const shNext = !isTp
          ? getShadowTwinStep(this.level, this.state, this.state.playerTile, nextStep.toTile)
          : null;
        const shFromTf = this.state.shadowTile ? transforms.get(this.state.shadowTile) : null;
        const shToTf = shNext ? transforms.get(shNext) : null;

        w.phase = isTp ? 'tpOut' : 'step';
        w.t = 0;
        w.duration = isTp ? 0.34 : nextStep.kind === 'illusion' ? 0.38 : 0.25;
        w.fromPos.set(...nextFrom.pos);
        w.toPos.set(...nextTo.pos);
        w.fromNormal.set(...nextFrom.normal).normalize();
        w.toNormal.set(...nextTo.normal).normalize();
        w.shadowFromPos = shFromTf ? new THREE.Vector3(...shFromTf.pos) : null;
        w.shadowToPos = shToTf ? new THREE.Vector3(...shToTf.pos) : null;
        w.shadowNextTile = shNext;
        w.shadowBumpDir =
          !isTp && this.state.shadowTile && !shNext
            ? new THREE.Vector3(
                (nextTo.pos[0] - nextFrom.pos[0]) * (this.level.shadowMirror?.x ?? 1),
                0,
                (nextTo.pos[2] - nextFrom.pos[2]) * (this.level.shadowMirror?.z ?? 1)
              )
                .normalize()
                .multiplyScalar(0.16)
            : null;
        w.pendingBoxPush = undefined;

        if (isTp) {
          this.sound.playTeleporter();
          this.spawnPixelBurst(w.fromPos, 0x7ff5e3, false);
        } else {
          this.sound.playStep(false);
        }
        this.emitHud(false);
        return;
      }
    }

    this.activeWalk = null;
    this.emitHud(true);
  }

  private emitHud(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastHudEmit < 250) return;
    this.lastHudEmit = now;

    this.callbacks.onHudUpdate({
      levelIndex: this.level.index,
      chapter: this.level.chapter,
      title: this.level.title,
      subtitle: this.level.subtitle,
      hint: this.level.hint,
      jewelsCollected: this.state.collectedJewels.length,
      jewelsTotal: this.level.jewels.length,
      portalOpen: this.state.portalOpen,
      easterEggFound: this.state.collectedEasterEgg,
      easterEggName: this.level.easterEgg.name,
      hasShadowTwin: Boolean(this.level.shadowStartTile),
      hasDimensions: Boolean(this.level.tiles.some((t) => t.dim === 'alt')),
      activeDimension: this.state.activeDimension,
      activeIllusionCount: this.state.activeIllusions.length,
      hasIllusions: Boolean(this.level.illusionLinks?.length),
      hasTeleporters: Boolean(this.level.tiles.some((t) => t.style === 'teleporter')),
      snapAngles: this.level.snapAngles ?? [],
      yaw: Math.atan2(Math.sin(this.targetYaw), Math.cos(this.targetYaw)),
      pitch: this.targetPitch,
      allowUnderTilt: this.hasWallOrCeilingTiles(),
      elapsedSeconds: this.state.elapsedSeconds,
      moves: this.state.moves,
      completed: this.state.completed,
      whisper: this.whisper,
    });
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(0.05, this.clock.getDelta());
      const elapsed = this.clock.getElapsedTime();

      this.update(dt, elapsed);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        const gl = this.renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (this.disposed) return;
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            this.frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            this.frameId = window.setTimeout(tick, 80);
          }
        };
        this.frameId = window.setTimeout(poll, 5);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    this.frameId = requestAnimationFrame(tick);
  }

  private update(dt: number, elapsed: number): void {
    if (!this.isMenuPreview && !this.state.completed) {
      this.state.elapsedSeconds += dt;
    }
    if (this.dragSnapCooldown > 0) this.dragSnapCooldown -= dt;
    if (this.shadowBumpT > 0) this.shadowBumpT -= dt;

    // Gentle orbital breathing while on the title screen
    if (this.isMenuPreview) {
      this.targetYaw = this.level.initialCamera.yaw + Math.sin(elapsed * 0.22) * 0.24;
    }

    // Gently bias camera pivot slightly toward the hero so world rotation focuses around them!
    _vecA.copy(this.worldBaseCenter).lerp(this.heroPos, this.isMenuPreview ? 0 : 0.24);
    this.camCenter.lerp(_vecA, 1 - Math.exp(-3.2 * dt));

    // Smooth camera damping
    this.camYaw = THREE.MathUtils.damp(this.camYaw, this.targetYaw, 8.5, dt);
    this.camPitch = THREE.MathUtils.damp(this.camPitch, this.targetPitch, 8.5, dt);
    const prevZoom = this.camZoom;
    this.camZoom = THREE.MathUtils.damp(this.camZoom, this.targetZoom, 8.5, dt);
    if (Math.abs(this.camZoom - prevZoom) > 0.001) {
      this.updateFrustum();
    }
    this.updateCameraTransform();

    // Evaluate ALL live optical surface-edge alignments as the world rotates!
    const nextMatches = computeDynamicEdgeMatches(
      this.level,
      this.state,
      this.camYaw,
      this.camPitch
    );
    const nextIds = nextMatches.map((m) => m.id);
    const prevSet = new Set(this.state.activeIllusions);
    const gainedCurated = nextMatches.find((m) => m.isCurated && !prevSet.has(m.id));
    const gainedDyn = nextMatches.find((m) => !m.isCurated && !prevSet.has(m.id));
    const changed =
      nextIds.length !== this.state.activeIllusions.length ||
      nextIds.some((id) => !prevSet.has(id));

    if (changed) {
      this.edgeMatches = nextMatches;
      this.state.activeIllusions = nextIds;
      if (!this.isMenuPreview && gainedCurated) {
        const def = this.level.illusionLinks?.find((l) => l.id === gainedCurated.id);
        this.sound.playIllusionLock();
        if (def?.label) this.showWhisper(def.label);
      } else if (!this.isMenuPreview && gainedDyn && !this.isDragging) {
        this.sound.playIllusionLock();
      }
      this.syncWorldTargets(false);
    }

    // Smooth tile, rotator & box kinematics
    for (const vis of this.tileVisuals.values()) {
      vis.currentPos.lerp(vis.targetPos, 1 - Math.exp(-9 * dt));
      vis.currentNormal.lerp(vis.targetNormal, 1 - Math.exp(-9 * dt)).normalize();
      vis.currentScaleY = THREE.MathUtils.damp(vis.currentScaleY, vis.targetScaleY, 8, dt);

      vis.group.position.copy(vis.currentPos);
      vis.group.quaternion.setFromUnitVectors(_upY, vis.currentNormal);
      vis.group.scale.set(1, Math.max(0.001, vis.currentScaleY), 1);
      vis.group.visible = vis.currentScaleY > 0.02;

      if (vis.tpDiamonds) {
        vis.tpDiamonds.rotation.y += dt * 1.4;
        vis.tpDiamonds.position.y = 0.34 + Math.sin(elapsed * 2.6) * 0.05;
      }
      if (vis.portalHalo && this.state.portalOpen) {
        vis.portalHalo.rotation.z -= dt * 0.7;
        const pulse = 0.96 + Math.sin(elapsed * 3.0) * 0.06;
        vis.portalHalo.scale.setScalar(pulse);
      }
    }

    for (const rv of this.rotatorVisuals.values()) {
      rv.currentAngle = THREE.MathUtils.damp(rv.currentAngle, rv.targetAngle, 9, dt);
      rv.handleGroup.rotation.y = rv.currentAngle;
    }

    for (const bv of this.boxVisuals.values()) {
      bv.currentPos.lerp(bv.targetPos, 1 - Math.exp(-10 * dt));
      bv.group.position.copy(bv.currentPos);
      bv.group.quaternion.setFromUnitVectors(_upY, bv.currentNormal);
    }

    // Spin & float jewels and golden trophy (trophy rotates gracefully upright)
    const animateGem = (jv: JewelVisual, phase: number) => {
      if (!jv.group.visible) return;
      if (jv.isTrophy && jv.trophyBody) {
        jv.trophyBody.rotation.y += dt * 0.72;
        jv.trophyBody.position.y = 0.04 + Math.sin(elapsed * 1.6 + phase) * 0.028;
        if (jv.trophyCrest) {
          jv.trophyCrest.rotation.y -= dt * 1.4;
          jv.trophyCrest.position.y = 0.77 + Math.sin(elapsed * 2.4 + phase) * 0.022;
        }
        if (jv.baseGlow) {
          // Only softly shimmer when the hero or shadow is close to the hidden trophy
          const distHero = this.heroPos.distanceTo(jv.group.position);
          const distSh = this.state.shadowTile ? this.shadowPos.distanceTo(jv.group.position) : 99;
          const closest = Math.min(distHero, distSh);
          const proximity = THREE.MathUtils.clamp((3.2 - closest) / 2.2, 0, 1);
          const s = 0.94 + Math.sin(elapsed * 2.2 + phase) * 0.06;
          jv.baseGlow.scale.setScalar(s);
          const gm = jv.baseGlow.material as THREE.MeshBasicMaterial;
          gm.opacity = proximity * (0.35 + Math.sin(elapsed * 2.2 + phase) * 0.16);
        }
        return;
      }
      jv.crystal.rotation.y += dt * 1.1;
      jv.crystal.position.y = 0.56 + Math.sin(elapsed * 2.2 + phase) * 0.07;
      jv.ringA.rotation.x += dt * 0.9;
      jv.ringA.position.y = jv.crystal.position.y;
      jv.ringB.rotation.z -= dt * 0.75;
      jv.ringB.position.y = jv.crystal.position.y;
    };
    let idx = 0;
    for (const jv of this.jewelVisuals.values()) animateGem(jv, idx++ * 1.3);
    if (this.eggVisual) animateGem(this.eggVisual, 4.2);

    // Subtle hero drop-in gravity bounce on level start
    if (this.heroDropping) {
      this.heroDropVel -= 22 * dt;
      this.heroDropY += this.heroDropVel * dt;
      if (this.heroDropY <= 0) {
        this.heroDropY = 0;
        this.heroDropping = false;
        this.heroSquash = 0.68;
        this.sound.playLand();
        this.spawnDustRing(this.heroPos, this.heroNormal);
        if (this.state.shadowTile) {
          this.spawnDustRing(this.shadowPos, _upY, 0x8ea2db);
        }
      }
    } else if (this.activeWalk) {
      this.advanceWalk(dt);
    } else {
      // Follow tile smoothly if hero is riding a blue rotator or yellow slider!
      const pVis = this.tileVisuals.get(this.state.playerTile);
      if (pVis) {
        this.heroPos.copy(pVis.currentPos);
        this.heroNormal.copy(pVis.currentNormal);
      }
    }

    this.heroSquash = THREE.MathUtils.damp(this.heroSquash, 1, 10, dt);
    const invSquash = 1 / Math.sqrt(Math.max(0.4, this.heroSquash));
    this.heroGroup.position.copy(this.heroPos).addScaledVector(this.heroNormal, this.heroDropY);
    _quatA.setFromUnitVectors(_upY, this.heroNormal);
    this.heroGroup.quaternion.copy(_quatA);
    this.heroGroup.scale.set(invSquash, this.heroSquash, invSquash);
    this.heroBody.rotation.y = this.heroFacing;

    if (this.state.shadowTile) {
      this.shadowGroup.position
        .copy(this.shadowPos)
        .add(this.shadowBumpOffset)
        .addScaledVector(_upY, this.heroDropY * 0.92);
      this.shadowGroup.scale.set(invSquash, this.heroSquash, invSquash);
    }

    // Update voxel pixelation & sparkle particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      const k = Math.min(1, p.life / p.maxLife);
      if (p.isConverge !== undefined && p.startPos && p.targetPos) {
        const ease = k * k * (3 - 2 * k);
        p.mesh.position.lerpVectors(p.startPos, p.targetPos, ease);
        const s = p.isConverge ? Math.sin(k * Math.PI) * p.baseScale : (1 - k) * p.baseScale;
        p.mesh.scale.setScalar(Math.max(0.01, s));
      } else {
        p.vel.y -= 4.5 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += dt * 4;
        p.mesh.rotation.y += dt * 3;
        p.mesh.scale.setScalar(Math.max(0.01, (1 - k) * p.baseScale));
      }
      if (k >= 1) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }

    // Update landing dust rings
    for (let i = this.dustRings.length - 1; i >= 0; i--) {
      const r = this.dustRings[i];
      r.life += dt;
      const k = Math.min(1, r.life / r.maxLife);
      r.mesh.scale.setScalar(1 + k * 2.1);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.6;
      if (k >= 1) {
        this.scene.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
        this.dustRings.splice(i, 1);
      }
    }

    // Drift subtle ambient motes upward
    const mAttr = this.ambientMotes.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < mAttr.count; i++) {
      let y = mAttr.getY(i) + dt * 0.14;
      if (y > 9) y = -7;
      mAttr.setY(i, y);
    }
    mAttr.needsUpdate = true;

    // Gentle periodic HUD timer sync
    if (!this.isMenuPreview && !this.state.completed) {
      this.emitHud(false);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    if (this.whisperTimer !== null) clearTimeout(this.whisperTimer);
    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('pointercancel', this.onPointerUp);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.clearLevelVisuals();
    this.contactShadowTex.dispose();
    this.pixelGeo.dispose();
    this.ringGeo.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
