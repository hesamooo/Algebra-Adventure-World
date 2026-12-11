import * as THREE from 'three';
import { createCharacter } from 'https://esm.sh/ara3d@0.28.0?external=three';

const overlayCanvas = document.getElementById('heroCanvas');
const gameCanvas = document.getElementById('gameCanvas');

const state = {
  ready: false,
  initializing: null,
  error: null,
  renderer: null,
  scene: null,
  camera: null,
  hero: null,
  mixer: null,
  locomotion: null,
  jumpAction: null,
  airborne: false,
  lastFrame: 0
};

const heroDefinition = {
  kind: 'ara-character',
  version: 1,
  preset: 'The Adventurer',
  params: {
    name: 'قهرمان جبر',
    ageYears: 24,
    outfit: 'none',
    gender: 1,
    muscle: 0.46,
    weight: 0.48,
    proportions: 0.55,
    top: 'oversized_tee',
    jacket: 'racing_jacket',
    bottom: 'cargo_pants',
    shoes: 'sneakers',
    hair: 'short02',
    hairTint: '#30241b',
    hairColor: '#30241b',
    carry: 'backpack',
    accessories: ['watch'],
    garmentStyles: {
      oversized_tee: { pattern: 'jersey', color: '#f2efe8' },
      racing_jacket: { pattern: 'solid', color: '#c52e33', color2: '#8f2026' },
      cargo_pants: { pattern: 'solid', color: '#263b52' },
      sneakers: { pattern: 'nappa', color: '#ecece7', color2: '#c83b37' },
      backpack: { pattern: 'solid', color: '#26394b' },
      watch: { pattern: 'solid', color: '#31b9c7' }
    },
    rig: 'game',
    restPose: 'A',
    detail: 'low',
    animations: true,
    faceShapes: true,
    expression: 'determined'
  }
};

function notify(message) {
  const api = window.AlgebraGameAPI;
  if (api && typeof api.notify === 'function') api.notify(message);
}

function createRenderer() {
  if (!overlayCanvas || !gameCanvas) throw new Error('لایه تصویر شخصیت در صفحه پیدا نشد.');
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
  renderer.toneMappingExposure = 1.05;
  renderer.autoClear = true;
  overlayCanvas.style.pointerEvents = 'none';

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xeaf4ff, 0x5c4938, 2.0));

  const key = new THREE.DirectionalLight(0xffffff, 3.0);
  key.position.set(-4, 8, 6);
  scene.add(key);

  const fill = new THREE.DirectionalLight(0xb8e8ff, 0.85);
  fill.position.set(4, 3, -5);
  scene.add(fill);

  const camera = new THREE.Camera();
  camera.matrixAutoUpdate = false;

  state.renderer = renderer;
  state.scene = scene;
  state.camera = camera;
}

function addPiMark(hero) {
  const markCanvas = document.createElement('canvas');
  markCanvas.width = 256;
  markCanvas.height = 192;
  const context = markCanvas.getContext('2d');
  if (!context) return;

  context.clearRect(0, 0, markCanvas.width, markCanvas.height);
  context.fillStyle = '#202a31';
  context.font = 'bold 154px Georgia, serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('π', 128, 99);

  const texture = new THREE.CanvasTexture(markCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const badge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.19, 0.145),
    new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  badge.name = 'AlgebraPiShirtMark';
  badge.position.set(0, (hero.height || 1.75) * 0.57, 0.155);
  badge.renderOrder = 5;
  hero.scene.add(badge);
}

async function initialize() {
  if (state.ready) return true;
  if (state.initializing) return state.initializing;

  state.initializing = (async () => {
    createRenderer();
    notify('در حال ساخت شخصیت سه‌بعدی واقعی…');

    const hero = await createCharacter(heroDefinition, {
      animations: ['idle', 'walk', 'run', 'jump'],
      detail: 'low',
      rootMotion: false,
      colors: {
        top: '#f2efe8',
        jacket: '#c52e33',
        bottom: '#263b52',
        shoes: '#ecece7',
        carry: '#26394b'
      },
      onProgress(label, fraction) {
        if (fraction >= 1) {
          const loadingText = document.getElementById('loadText');
          if (loadingText && !document.getElementById('loading')?.classList.contains('hidden')) {
            loadingText.textContent = 'آماده‌سازی شخصیت سه‌بعدی';
          }
        }
      }
    });

    state.hero = hero;
    hero.scene.scale.setScalar(2.62 / (hero.height || 1.75));
    state.scene.add(hero.scene);
    addPiMark(hero);

    state.mixer = new THREE.AnimationMixer(hero.scene);
    state.locomotion = hero.locomotion(state.mixer);
    state.locomotion.speed = 0;
    state.jumpAction = state.mixer.clipAction(hero.clip('jump'));
    state.ready = true;

    notify('شخصیت سه‌بعدی واقعی آماده شد.');
    return true;
  })().catch(error => {
    state.error = error;
    state.ready = false;
    console.error('Ara 3D hero could not be initialized:', error);
    state.initializing = null;
    notify('بارگذاری مدل سه‌بعدی ناموفق بود: ' + String(error?.message || error).slice(0, 110));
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
  const delta = state.lastFrame ? Math.min(0.05, Math.max(0, (now - state.lastFrame) / 1000)) : 0;
  state.lastFrame = now;

  const hero = state.hero;
  hero.scene.position.set(player.x || 0, player.y || 0, player.z || 0);
  hero.scene.rotation.set(0, player.yaw || 0, 0);

  const cameraWorld = new THREE.Matrix4().fromArray(viewMatrix).invert();
  state.camera.matrix.copy(cameraWorld);
  state.camera.matrixWorld.copy(cameraWorld);
  state.camera.matrixWorldInverse.fromArray(viewMatrix);
  state.camera.projectionMatrix.fromArray(projectionMatrix);
  state.camera.projectionMatrixInverse.copy(state.camera.projectionMatrix).invert();

  const airborne = (Number.isFinite(player.y) && player.y > 0.05)
    || (Number.isFinite(player.vy) && player.vy > 0.05);

  if (airborne && !state.airborne) {
    state.locomotion.stop();
    state.jumpAction.reset();
    state.jumpAction.setLoop(THREE.LoopOnce, 1);
    state.jumpAction.clampWhenFinished = true;
    state.jumpAction.fadeIn(0.1).play();
  } else if (!airborne && state.airborne) {
    state.jumpAction.fadeOut(0.1);
    state.locomotion = hero.locomotion(state.mixer);
  }

  if (!airborne) {
    if (player.isMoving) {
      state.locomotion.speed = player.isRunning
        ? state.locomotion.runSpeed * 1.05
        : state.locomotion.walkSpeed * 0.9;
    } else {
      state.locomotion.speed = 0;
    }
  }
  state.airborne = airborne;

  state.mixer.update(delta);
  hero.update(delta);
  hero.scene.updateMatrixWorld(true);
  state.renderer.render(state.scene, state.camera);
}

window.AlgebraRealHero = {
  get ready() { return state.ready; },
  get error() { return state.error; },
  initialize,
  render
};

if (window.AlgebraGameAPI && window.AlgebraGameAPI.isStarted()) initialize();
