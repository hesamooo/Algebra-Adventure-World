import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const overlayCanvas = document.getElementById('heroCanvas');
const gameCanvas = document.getElementById('gameCanvas');
const modelUrl = new URL('./assets/hero/Algebra_Hero.glb', import.meta.url).href;

const state = {
  ready: false,
  initializing: null,
  error: null,
  renderer: null,
  scene: null,
  camera: null,
  root: null,
  mixer: null,
  clips: new Map(),
  activeAction: null,
  lastFrame: 0,
  airborne: false,
  notifiedMissing: false
};

function notify(message) {
  const api = window.AlgebraGameAPI;
  if (api && typeof api.notify === 'function') api.notify(message);
}

function createRenderer() {
  if (!overlayCanvas || !gameCanvas) {
    throw new Error('Canvas شخصیت یا بازی پیدا نشد.');
  }

  const renderer = new THREE.WebGLRenderer({
    canvas: overlayCanvas,
    alpha: true,
    antialias: true,
    premultipliedAlpha: false,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xeaf4ff, 0x554435, 2.0));

  const key = new THREE.DirectionalLight(0xffffff, 2.6);
  key.position.set(-4, 8, 6);
  scene.add(key);

  const fill = new THREE.DirectionalLight(0xb8e8ff, 0.8);
  fill.position.set(4, 3, -5);
  scene.add(fill);

  const camera = new THREE.Camera();
  camera.matrixAutoUpdate = false;
  camera.matrixWorldAutoUpdate = false;

  state.renderer = renderer;
  state.scene = scene;
  state.camera = camera;
}

function setAction(name, fade = 0.18) {
  const next = state.clips.get(name);
  if (!next || next === state.activeAction) return;

  next.reset();
  next.enabled = true;
  next.setEffectiveTimeScale(1);
  next.setEffectiveWeight(1);
  if (state.activeAction) {
    next.fadeIn(fade).play();
    state.activeAction.fadeOut(fade);
  } else {
    next.play();
  }

  state.activeAction = next;
}

function addPiMark(root) {
  const badgeCanvas = document.createElement('canvas');
  badgeCanvas.width = 256;
  badgeCanvas.height = 192;
  const context = badgeCanvas.getContext('2d');
  if (!context) return;

  context.clearRect(0, 0, badgeCanvas.width, badgeCanvas.height);
  context.fillStyle = '#202a31';
  context.font = 'bold 154px Georgia, serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('π', 128, 99);

  const texture = new THREE.CanvasTexture(badgeCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const badge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.2, 0.15),
    new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  badge.name = 'AlgebraPiShirtMark';
  badge.position.set(0, 1.62, 0.245);
  badge.renderOrder = 5;
  root.add(badge);
}

function findClip(animations, key) {
  const exact = animations.find(clip => clip.name.toLowerCase() === key);
  return exact || animations.find(clip => clip.name.toLowerCase().includes(key));
}

async function initialize() {
  if (state.ready) return true;
  if (state.initializing) return state.initializing;

  state.initializing = (async () => {
    createRenderer();
    notify('در حال دریافت مدل سه‌بعدی قهرمان…');

    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(modelUrl);
    if (!gltf.scene) throw new Error('فایل GLB صحنه سه‌بعدی ندارد.');

    gltf.scene.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(gltf.scene);
    const size = bounds.getSize(new THREE.Vector3());
    const modelHeight = size.y;
    if (!Number.isFinite(modelHeight) || modelHeight < 0.5) {
      throw new Error('ابعاد مدل GLB نامعتبر است.');
    }

    const targetHeight = 2.58;
    const scale = targetHeight / modelHeight;
    const root = new THREE.Group();
    gltf.scene.scale.setScalar(scale);
    gltf.scene.position.set(
      -((bounds.min.x + bounds.max.x) * 0.5) * scale,
      -bounds.min.y * scale,
      -((bounds.min.z + bounds.max.z) * 0.5) * scale
    );
    root.add(gltf.scene);
    addPiMark(root);
    state.scene.add(root);

    state.root = root;
    state.mixer = new THREE.AnimationMixer(root);

    const map = {
      idle: findClip(gltf.animations, 'idle'),
      walk: findClip(gltf.animations, 'walk'),
      run: findClip(gltf.animations, 'run'),
      jump: findClip(gltf.animations, 'jump')
    };

    for (const [name, clip] of Object.entries(map)) {
      if (!clip) continue;
      const action = state.mixer.clipAction(clip);
      if (name === 'jump') {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      } else {
        action.setLoop(THREE.LoopRepeat, Infinity);
      }
      state.clips.set(name, action);
    }

    if (!state.clips.size) {
      throw new Error('هیچ انیمیشنی داخل فایل GLB پیدا نشد.');
    }

    if (!state.clips.has('idle') && gltf.animations[0]) {
      const idle = state.mixer.clipAction(gltf.animations[0]);
      idle.setLoop(THREE.LoopRepeat, Infinity);
      state.clips.set('idle', idle);
    }

    setAction('idle', 0);
    state.ready = true;
    state.error = null;
    notify('مدل سه‌بعدی واقعی قهرمان بارگذاری شد.');
    return true;
  })().catch(error => {
    state.error = error;
    state.ready = false;
    state.initializing = null;
    console.error('Hero GLB loading failed:', error);
    notify('مدل سه‌بعدی بارگذاری نشد: ' + String(error?.message || error).slice(0, 120));
    return false;
  });

  return state.initializing;
}

function resizeRenderer(sourceCanvas) {
  const width = Math.max(1, sourceCanvas.width || window.innerWidth);
  const height = Math.max(1, sourceCanvas.height || window.innerHeight);
  if (overlayCanvas.width !== width || overlayCanvas.height !== height) {
    state.renderer.setSize(width, height, false);
  }
}

function render({ player, viewMatrix, projectionMatrix, canvas = gameCanvas }) {
  if (!state.ready || !state.renderer || !player) return;

  resizeRenderer(canvas);
  const now = performance.now();
  const delta = state.lastFrame
    ? Math.min(0.05, Math.max(0, (now - state.lastFrame) / 1000))
    : 0;
  state.lastFrame = now;

  state.root.position.set(player.x || 0, player.y || 0, player.z || 0);
  state.root.rotation.set(0, player.yaw || 0, 0);

  const cameraWorld = new THREE.Matrix4().fromArray(viewMatrix).invert();
  state.camera.matrix.copy(cameraWorld);
  state.camera.matrixWorld.copy(cameraWorld);
  state.camera.matrixWorldInverse.fromArray(viewMatrix);
  state.camera.projectionMatrix.fromArray(projectionMatrix);
  state.camera.projectionMatrixInverse.copy(state.camera.projectionMatrix).invert();

  const airborne = (Number.isFinite(player.y) && player.y > 0.05)
    || (Number.isFinite(player.vy) && player.vy > 0.05);

  if (airborne && !state.airborne) {
    if (state.clips.has('jump')) setAction('jump', 0.08);
  } else if (!airborne) {
    const wanted = player.isMoving
      ? (player.isRunning ? 'run' : 'walk')
      : 'idle';
    if (wanted !== state.activeName) {
      setAction(wanted);
      state.activeName = wanted;
    }
  }

  if (!airborne && state.airborne) {
    state.activeName = '';
    const wanted = player.isMoving
      ? (player.isRunning ? 'run' : 'walk')
      : 'idle';
    setAction(wanted, 0.12);
    state.activeName = wanted;
  }

  state.airborne = airborne;
  state.mixer.update(delta);
  state.root.updateMatrixWorld(true);
  state.renderer.render(state.scene, state.camera);
}

window.AlgebraRealHero = {
  get ready() { return state.ready; },
  get error() { return state.error; },
  initialize,
  render
};

if (window.AlgebraGameAPI && window.AlgebraGameAPI.isStarted()) {
  initialize();
}
