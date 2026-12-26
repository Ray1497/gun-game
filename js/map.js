import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';
import { GAME_CONFIG } from './config.js?v=1';

export function buildArena(scene) {
  const half = GAME_CONFIG.arenaSize / 2;
  const colliders = []; // { minX, maxX, minZ, maxZ, maxY }

  // 燈光系統
  scene.add(new THREE.AmbientLight(0x8aa4ff, 0.65));
  const dirLight = new THREE.DirectionalLight(0xffffff, 0.95);
  dirLight.position.set(22, 42, 18);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  scene.add(dirLight);

  const cyanLight = new THREE.PointLight(0x00ffff, 2.2, 45);
  cyanLight.position.set(-16, 6, -16);
  scene.add(cyanLight);
  const pinkLight = new THREE.PointLight(0xff2e63, 2.2, 45);
  pinkLight.position.set(16, 6, 16);
  scene.add(pinkLight);

  // 地板
  const floorGeo = new THREE.PlaneGeometry(GAME_CONFIG.arenaSize, GAME_CONFIG.arenaSize);
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72, metalness: 0.25 });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // 霓虹戰術格線
  const grid = new THREE.GridHelper(GAME_CONFIG.arenaSize, 32, 0x00ffff, 0x1e293b);
  grid.position.y = 0.01;
  scene.add(grid);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.45 });
  const neonCyan = new THREE.MeshBasicMaterial({ color: 0x00ffff });
  const neonPink = new THREE.MeshBasicMaterial({ color: 0xff2e63 });

  function addBox(x, y, z, w, h, d, mat = wallMat, neonMat = null) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    if (neonMat) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.1, d + 0.06), neonMat);
      strip.position.set(x, y + h / 2 - 0.12, z);
      scene.add(strip);
    }

    colliders.push({
      minX: x - w / 2, maxX: x + w / 2,
      minZ: z - d / 2, maxZ: z + d / 2,
      maxY: y + h / 2
    });
  }

  // 四週邊界牆
  addBox(0, 3, -half, GAME_CONFIG.arenaSize + 2, 6, 1.5, wallMat, neonCyan);
  addBox(0, 3, half, GAME_CONFIG.arenaSize + 2, 6, 1.5, wallMat, neonPink);
  addBox(-half, 3, 0, 1.5, 6, GAME_CONFIG.arenaSize, wallMat, neonCyan);
  addBox(half, 3, 0, 1.5, 6, GAME_CONFIG.arenaSize, wallMat, neonPink);

  // 戰術貨櫃與掩體
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x263248, roughness: 0.5, metalness: 0.55 });
  const redCrate = new THREE.MeshStandardMaterial({ color: 0x4c1d2f, roughness: 0.5, metalness: 0.45 });

  // 中央堡壘
  addBox(0, 1.3, 0, 7, 2.6, 2.2, crateMat, neonCyan);
  addBox(0, 1.3, 0, 2.2, 2.6, 7, crateMat, neonPink);

  // 四角戰術貨櫃
  addBox(-14, 1.6, -12, 6, 3.2, 3, redCrate, neonPink);
  addBox(14, 1.6, -12, 6, 3.2, 3, crateMat, neonCyan);
  addBox(-14, 1.6, 12, 6, 3.2, 3, crateMat, neonCyan);
  addBox(14, 1.6, 12, 6, 3.2, 3, redCrate, neonPink);

  // 兩側掩體矮箱
  addBox(-8, 0.9, -20, 4, 1.8, 2.2, crateMat);
  addBox(8, 0.9, 20, 4, 1.8, 2.2, crateMat);
  addBox(-22, 0.9, 0, 2.4, 1.8, 6, crateMat, neonCyan);
  addBox(22, 0.9, 0, 2.4, 1.8, 6, crateMat, neonPink);

  return { colliders };
}

export function getGroundHeight(colliders, x, z, curY) {
  let maxH = 0;
  for (const c of colliders) {
    if (x >= c.minX - 0.35 && x <= c.maxX + 0.35 && z >= c.minZ - 0.35 && z <= c.maxZ + 0.35) {
      if (c.maxY <= curY + 0.45 && c.maxY > maxH) maxH = c.maxY;
    }
  }
  return maxH;
}

export function isBlocked(colliders, x, z, y) {
  const r = 0.45;
  for (const c of colliders) {
    if (y + 0.5 < c.maxY && x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
      return true;
    }
  }
  return false;
}