export function createWorld3D(THREE, scene, getSceneData) {
  'use strict';

  const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
  const materialCache = new Map();
  const geometryCache = new Map();
  const worldRoot = new THREE.Group();
  worldRoot.name = 'AlgebraAdventureThreeWorld';
  scene.add(worldRoot);

  let dynamicRoot = new THREE.Group();
  let npcRoot = new THREE.Group();
  let staticReady = false;
  let dynamicSignature = '';
  let npcSignature = '';
  let waterSurface = null;
  let npcActors = [];

  const asColor = value => /^#[0-9a-f]{6}$/i.test(String(value || ''))
    ? String(value).toLowerCase() : '#82918a';

  function getMaterial(hex, kind) {
    const key = kind + ':' + asColor(hex);
    if (!materialCache.has(key)) {
      const emissive = kind === 'glow';
      materialCache.set(key, new THREE.MeshStandardMaterial({
        color: asColor(hex),
        roughness: kind === 'glass' ? 0.28 : 0.86,
        metalness: kind === 'metal' ? 0.48 : 0.04,
        emissive: emissive ? asColor(hex) : 0x000000,
        emissiveIntensity: emissive ? 0.32 : 0,
        transparent: kind === 'glass',
        opacity: kind === 'glass' ? 0.88 : 1
      }));
    }
    return materialCache.get(key);
  }

  function objectType(object) {
    const color = asColor(object.c);
    if (color === '#397b49' || color === '#4b914e' || color === '#5d9d4c') return 'foliage';
    if (color === '#725238') return 'trunk';
    if (color === '#7b8077' || color === '#92968c') return 'rock';
    if (color === '#4e5a57' && Number(object.sy) > 2) return 'lamp';
    return 'box';
  }

  function getGeometry(type) {
    if (!geometryCache.has(type)) {
      let geometry = boxGeometry;
      if (type === 'foliage') geometry = new THREE.IcosahedronGeometry(0.5, 1);
      else if (type === 'trunk' || type === 'lamp') geometry = new THREE.CylinderGeometry(0.38, 0.48, 1, 8);
      else if (type === 'rock') geometry = new THREE.DodecahedronGeometry(0.5, 0);
      geometryCache.set(type, geometry);
    }
    return geometryCache.get(type);
  }

  function makeInstancedGroup(objects, label) {
    const group = new THREE.Group();
    group.name = label;
    const buckets = new Map();

    for (const object of Array.isArray(objects) ? objects : []) {
      const values = ['x', 'y', 'z', 'sx', 'sy', 'sz'].map(key => Number(object[key]));
      if (!values.every(Number.isFinite)) continue;
      const hex = asColor(object.c);
      const type = objectType(object);
      const key = type + ':' + hex;
      if (!buckets.has(key)) buckets.set(key, { type, hex, items: [] });
      buckets.get(key).items.push(object);
    }

    const dummy = new THREE.Object3D();
    for (const bucket of buckets.values()) {
      const mesh = new THREE.InstancedMesh(
        getGeometry(bucket.type),
        getMaterial(bucket.hex, bucket.hex === '#e4c978' ? 'glow' : 'surface'),
        bucket.items.length
      );
      mesh.name = label + '-' + bucket.type + '-' + bucket.hex.slice(1);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;

      bucket.items.forEach((item, index) => {
        const sx = Number(item.sx);
        const sy = Number(item.sy);
        const sz = Number(item.sz);
        dummy.position.set(Number(item.x), Number(item.y), Number(item.z));
        dummy.rotation.set(0, Number(item.rot) || 0, 0);
        if (bucket.type === 'foliage') {
          dummy.scale.set(sx * 0.62, sy * 0.58, sz * 0.62);
        } else if (bucket.type === 'trunk') {
          dummy.scale.set(Math.max(0.12, sx * 1.6), sy, Math.max(0.12, sz * 1.6));
        } else if (bucket.type === 'lamp') {
          dummy.scale.set(Math.max(0.12, sx * 2.1), sy, Math.max(0.12, sz * 2.1));
        } else {
          dummy.scale.set(sx, sy, sz);
        }
        dummy.updateMatrix();
        mesh.setMatrixAt(index, dummy.matrix);
      });

      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      group.add(mesh);
    }

    return group;
  }

  function addMesh(group, geometry, material, x, y, z, sx, sy, sz, rotationY) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.rotation.y = rotationY || 0;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  function createWindow(group, x, y, z, width, height, rotationY) {
    const frame = getMaterial('#e5d9bd', 'surface');
    const glass = getMaterial('#315b70', 'glass');
    addMesh(group, boxGeometry, frame, x, y, z, width + 0.18, height + 0.18, 0.13, rotationY);
    const offset = rotationY ? 0.08 : 0.08;
    addMesh(group, boxGeometry, glass,
      x + (rotationY ? offset : 0),
      y,
      z + (rotationY ? 0 : offset),
      width, height, 0.14, rotationY);
    addMesh(group, boxGeometry, frame, x, y, z + (rotationY ? 0 : 0.09),
      width + 0.06, 0.075, 0.16, rotationY);
    addMesh(group, boxGeometry, frame, x, y, z + (rotationY ? 0 : 0.09),
      0.065, height + 0.06, 0.16, rotationY);
  }

  function createBuildingDetails(buildings) {
    const group = new THREE.Group();
    group.name = 'ArchitecturalDetails';
    const trim = getMaterial('#e3d2ad', 'surface');
    const door = getMaterial('#674b38', 'surface');
    const knob = getMaterial('#e3bd69', 'metal');
    const vent = getMaterial('#64777b', 'metal');

    (Array.isArray(buildings) ? buildings : []).forEach((building, index) => {
      const x = Number(building.x), z = Number(building.z);
      const w = Number(building.w), d = Number(building.d), h = Number(building.h);
      if (![x, z, w, d, h].every(Number.isFinite)) return;

      addMesh(group, boxGeometry, trim, x, h + 1.04, z, w + 0.5, 0.13, d + 0.5, 0);
      const columns = Math.max(1, Math.min(5, Math.floor(w / 4.5)));
      const rows = Math.max(1, Math.min(3, Math.floor((h - 1.5) / 2.6)));

      [-1, 1].forEach(side => {
        for (let row = 0; row < rows; row += 1) {
          for (let col = 0; col < columns; col += 1) {
            const px = x - w * 0.34 + col * (w * 0.68 / Math.max(1, columns - 1));
            const py = 2.0 + row * 2.25;
            const pz = z + side * (d / 2 + 0.075);
            createWindow(group, px, py, pz, Math.min(1.15, w / (columns * 2.7)), 1.05, 0);
          }
        }
      });

      [-1, 1].forEach(side => {
        for (let row = 0; row < Math.max(1, rows - 1); row += 1) {
          const px = x + side * (w / 2 + 0.075);
          const pz = z - d * 0.25 + row * 2.2;
          createWindow(group, px, 2.0 + row * 2.25, pz, 0.95, 1.0, Math.PI / 2);
        }
      });

      addMesh(group, boxGeometry, door, x, 1.08, z + d / 2 + 0.09, 1.15, 2.12, 0.14, 0);
      addMesh(group, new THREE.SphereGeometry(0.07, 10, 8), knob,
        x + 0.34, 1.08, z + d / 2 + 0.19, 1, 1, 1, 0);

      if (index % 3 === 0) {
        addMesh(group, new THREE.CylinderGeometry(0.22, 0.27, 0.75, 8),
          vent, x + w * 0.28, h + 1.45, z - d * 0.2, 1, 1, 1, 0);
      }
    });

    return group;
  }

  function createStreetDetails() {
    const group = new THREE.Group();
    group.name = 'StreetAndPlazaDetails';
    const roadMark = getMaterial('#e2d8ae', 'surface');
    const gold = getMaterial('#e2bd70', 'glow');

    for (let p = -104; p <= 104; p += 10) {
      addMesh(group, boxGeometry, roadMark, 0, 0.012, p, 0.18, 0.025, 3.2, 0);
      addMesh(group, boxGeometry, roadMark, p, 0.012, 0, 3.2, 0.025, 0.18, 0);
    }

    const fountain = new THREE.Group();
    fountain.name = 'CentralFountain';
    fountain.position.set(0, 0.86, 0);
    const stone = getMaterial('#d6c39b', 'surface');
    const water = new THREE.MeshStandardMaterial({
      color: '#4d9eb3', roughness: 0.2, metalness: 0.28,
      transparent: true, opacity: 0.88
    });
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.35, 0.38, 32), stone);
    basin.position.y = -0.16;
    basin.castShadow = true;
    fountain.add(basin);
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.85, 0.12, 32), water);
    pool.position.y = 0.06;
    pool.receiveShadow = true;
    fountain.add(pool);
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 1.45, 12), gold);
    jet.position.y = 0.78;
    fountain.add(jet);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), water);
    crown.position.y = 1.55;
    fountain.add(crown);
    group.add(fountain);

    // A reflective water surface completes the existing reservoir district.
    waterSurface = new THREE.Mesh(
      new THREE.CircleGeometry(4.35, 40),
      new THREE.MeshStandardMaterial({
        color: '#58b5ca', roughness: 0.18, metalness: 0.32,
        transparent: true, opacity: 0.78
      })
    );
    waterSurface.name = 'ReservoirWaterSurface';
    waterSurface.rotation.x = -Math.PI / 2;
    waterSurface.position.set(66, 5.68, 0);
    waterSurface.receiveShadow = true;
    group.add(waterSurface);

    return group;
  }

  function makeLabelTexture(text, color) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.fillStyle = 'rgba(12,31,39,0.88)';
    context.fillRect(5, 5, 502, 118);
    context.strokeStyle = color;
    context.lineWidth = 7;
    context.strokeRect(8, 8, 496, 112);
    context.fillStyle = '#f4ead1';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = 'bold 42px Tahoma, sans-serif';
    context.fillText(String(text || 'استاد').slice(0, 20), 256, 64, 470);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  function makeNpc(npc, index) {
    const root = new THREE.Group();
    root.name = 'NPC-' + String(npc.id || index);
    const cloth = getMaterial(npc.color || '#5b9eaa', 'surface');
    const skin = getMaterial('#d5a27e', 'surface');
    const dark = getMaterial('#253944', 'surface');
    const boot = getMaterial('#202c31', 'surface');
    const accent = getMaterial(npc.color || '#e2bd70', 'glow');

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.72, 4, 8), cloth);
    torso.position.y = 1.36;
    torso.castShadow = true;
    root.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.4, 18, 14), skin);
    head.position.set(0, 2.28, 0.04);
    head.castShadow = true;
    root.add(head);

    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.415, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), dark);
    hair.position.set(0, 2.39, 0.01);
    root.add(hair);

    [-0.14, 0.14].forEach(x => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), dark);
      eye.position.set(x, 2.31, 0.395);
      root.add(eye);
    });

    const arms = [];
    [-1, 1].forEach(side => {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.54, 3, 7), cloth);
      arm.position.set(side * 0.49, 1.43, 0);
      arm.rotation.z = side * -0.13;
      arm.castShadow = true;
      root.add(arm);
      arms.push(arm);

      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.62, 3, 7), dark);
      leg.position.set(side * 0.19, 0.48, 0);
      leg.castShadow = true;
      root.add(leg);

      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.17, 0.49), boot);
      shoe.position.set(side * 0.19, 0.12, 0.12);
      root.add(shoe);
    });

    const marker = new THREE.Mesh(
      new THREE.TorusGeometry(0.66, 0.075, 8, 28),
      accent
    );
    marker.rotation.x = -Math.PI / 2;
    marker.position.y = 0.08;
    root.add(marker);

    const iconTexture = makeLabelTexture(npc.icon || '∑', npc.color || '#e2bd70');
    if (iconTexture) {
      const icon = new THREE.Sprite(new THREE.SpriteMaterial({
        map: iconTexture, transparent: true, depthWrite: false
      }));
      icon.scale.set(0.88, 0.88, 1);
      icon.position.set(0, 3.28, 0);
      root.add(icon);
    }

    const labelTexture = makeLabelTexture(npc.name || npc.district || 'استاد', npc.color || '#e2bd70');
    if (labelTexture) {
      const label = new THREE.Sprite(new THREE.SpriteMaterial({
        map: labelTexture, transparent: true, depthWrite: false
      }));
      label.scale.set(2.45, 0.62, 1);
      label.position.set(0, 3.82, 0);
      root.add(label);
    }

    root.position.set(Number(npc.x) || 0, 0, Number(npc.z) || 0);
    root.userData.phase = index * 0.77;
    root.userData.marker = marker;
    root.userData.arms = arms;
    return root;
  }

  function makeFallbackHero() {
    const root = new THREE.Group();
    root.name = 'ThreeJSFallbackHero';
    const red = getMaterial('#bf4e42', 'surface');
    const skin = getMaterial('#d6a17d', 'surface');
    const navy = getMaterial('#253a4d', 'surface');
    const dark = getMaterial('#1d2c35', 'surface');
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.78, 4, 9), red);
    torso.position.y = 1.36;
    root.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14), skin);
    head.position.set(0, 2.34, 0.04);
    root.add(head);
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), red);
    hood.position.set(0, 2.44, -0.02);
    root.add(hood);
    const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.8, 0.28), navy);
    backpack.position.set(0, 1.42, -0.38);
    root.add(backpack);
    const legs = [];
    [-1, 1].forEach(side => {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.68, 3, 7), navy);
      leg.position.set(side * 0.2, 0.48, 0);
      root.add(leg);
      legs.push(leg);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.48), dark);
      shoe.position.set(side * 0.2, 0.12, 0.13);
      root.add(shoe);
    });
    root.userData.legs = legs;
    return root;
  }

  function buildStatic(data) {
    worldRoot.add(makeInstancedGroup(data.staticObjects || [], 'StaticCity'));
    worldRoot.add(createBuildingDetails(data.buildings || []));
    worldRoot.add(createStreetDetails());
    staticReady = true;
  }

  function getSignature(objects) {
    return (Array.isArray(objects) ? objects : []).map(object => [
      object.x, object.y, object.z, object.sx, object.sy, object.sz,
      object.c, object.rot || 0
    ].join(',')).join(';');
  }

  function getNpcSignature(npcs) {
    return (Array.isArray(npcs) ? npcs : []).map(npc => [
      npc.id, npc.x, npc.z, npc.color, npc.name, npc.icon
    ].join('|')).join(';');
  }

  function sync() {
    const data = typeof getSceneData === 'function' ? (getSceneData() || {}) : {};
    if (!staticReady) buildStatic(data);

    const nextDynamic = getSignature(data.dynamicObjects || []);
    if (nextDynamic !== dynamicSignature) {
      worldRoot.remove(dynamicRoot);
      dynamicRoot = makeInstancedGroup(data.dynamicObjects || [], 'QuestAndWorkshopObjects');
      worldRoot.add(dynamicRoot);
      dynamicSignature = nextDynamic;
    }

    const nextNpcs = getNpcSignature(data.npcs || []);
    if (nextNpcs !== npcSignature) {
      worldRoot.remove(npcRoot);
      npcRoot = new THREE.Group();
      npcRoot.name = 'CityTeachersAndNPCs';
      npcActors = (data.npcs || []).map(makeNpc);
      npcActors.forEach(actor => npcRoot.add(actor));
      worldRoot.add(npcRoot);
      npcSignature = nextNpcs;
    }
  }

  function update(timeSeconds) {
    const t = Number(timeSeconds) || 0;
    if (waterSurface) {
      waterSurface.position.y = 5.68 + Math.sin(t * 1.3) * 0.035;
      waterSurface.rotation.z = Math.sin(t * 0.35) * 0.012;
    }
    npcActors.forEach(actor => {
      const phase = actor.userData.phase || 0;
      actor.position.y = Math.sin(t * 1.1 + phase) * 0.025;
      const marker = actor.userData.marker;
      if (marker) marker.rotation.z = t * 0.3 + phase;
      const arms = actor.userData.arms || [];
      arms.forEach((arm, index) => {
        arm.rotation.x = Math.sin(t * 1.5 + phase + index * Math.PI) * 0.035;
      });
    });
  }

  function updateFallback(fallback, player) {
    if (!fallback || !player) return;
    fallback.position.set(player.x || 0, player.y || 0, player.z || 0);
    fallback.rotation.y = player.yaw || 0;
    const legs = fallback.userData.legs || [];
    const swing = player.isMoving ? Math.sin(player.walk || 0) * (player.isRunning ? 0.42 : 0.25) : 0;
    if (legs[0]) legs[0].rotation.x = swing;
    if (legs[1]) legs[1].rotation.x = -swing;
  }

  function destroy() {
    scene.remove(worldRoot);
    materialCache.forEach(material => material.dispose());
    geometryCache.forEach(geometry => {
      if (geometry !== boxGeometry) geometry.dispose();
    });
    boxGeometry.dispose();
  }

  return { sync, update, updateFallback, makeFallbackHero, destroy };
}
