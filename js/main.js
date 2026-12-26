import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';
import { GAME_CONFIG, WEAPONS, WEAPON_LIST } from './config.js?v=1';
import { safeGetStorage, fbGet, fbPut, pingCurrentGame, addHubKill } from './api.js?v=1';
import { sound } from './audio.js?v=1';
import { createWeaponModel, createCharacterModel } from './models.js?v=1';
import { buildArena, isBlocked, getGroundHeight } from './map.js?v=1';

// 解析網址參數（來自 Game Hub 總站）
const params = new URLSearchParams(window.location.search);
const currentUser = params.get('user') || safeGetStorage('hub_user', '') || '';
const userBadge = document.getElementById('userBadge');
if (currentUser) userBadge.textContent = `🟢 已連結帳號：${currentUser}（擊殺數自動同步至總站）`;
if (params.get('room')) document.getElementById('roomInput').value = params.get('room');

// 🎒 選 3 把槍軍械庫
let selectedLoadout = ['m4a1', 'shotgun', 'awp'];
const weaponPickerEl = document.getElementById('weaponPicker');
const loadoutCountEl = document.getElementById('loadoutCount');

function renderWeaponPicker() {
  loadoutCountEl.textContent = `已選 ${selectedLoadout.length} / 3`;
  weaponPickerEl.innerHTML = WEAPON_LIST.map(w => {
    const idx = selectedLoadout.indexOf(w.id);
    const selected = idx !== -1;
    return `
      <div class="w-card ${selected ? 'selected' : ''}" data-wid="${w.id}">
        ${selected ? `<div class="w-order">${idx + 1}</div>` : ''}
        <div class="w-name">${w.name}</div>
        <div class="w-type">${w.type}</div>
        <div class="w-stats">
          傷害：${w.damage}${w.pellets > 1 ? `×${w.pellets}` : ''}<br>
          彈匣：${w.magSize} 發 · 射速：${Math.round(60000 / w.fireRate)} RPM
        </div>
      </div>
    `;
  }).join('');

  weaponPickerEl.querySelectorAll('.w-card').forEach(card => {
    card.addEventListener('click', () => {
      const id = card.dataset.wid;
      const idx = selectedLoadout.indexOf(id);
      if (idx !== -1) {
        if (selectedLoadout.length > 1) selectedLoadout.splice(idx, 1);
      } else {
        if (selectedLoadout.length >= 3) selectedLoadout.shift();
        selectedLoadout.push(id);
      }
      renderWeaponPicker();
    });
  });
}
renderWeaponPicker();

// Three.js 場景初始化
const canvas = document.getElementById('gameCanvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070a14);
scene.fog = new THREE.FogExp2(0x070a14, 0.014);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 220);
scene.add(camera);

const { colliders } = buildArena(scene);

// 遊戲狀態
let inGame = false;
let roomCode = '';
let kills = 0;
let hp = GAME_CONFIG.maxHp;
let isDead = false;
let yaw = 0, pitch = 0;
let pos = new THREE.Vector3(0, 0, 22);
let velY = 0;
let onGround = true;

let activeSlot = 0;
let weaponModels = {};
let ammoMap = {};
let lastShotAt = 0;
let isReloading = false;
let reloadTimer = null;
let isFiring = false;
let isScoped = false;
let recoilKick = 0;
let walkPhase = 0;

// 敵人 (AI)
const aiEnemies = [];
const AI_NAMES = ['BOT_雷電', 'BOT_夜梟', 'BOT_蒼龍', 'BOT_幻影'];

function spawnPoint(idx = 0) {
  const pts = [
    new THREE.Vector3(-24, 0, -24),
    new THREE.Vector3(24, 0, -24),
    new THREE.Vector3(-24, 0, 24),
    new THREE.Vector3(24, 0, 24),
    new THREE.Vector3(0, 0, -26)
  ];
  return pts[idx % pts.length].clone();
}

function initAiEnemies() {
  aiEnemies.forEach(a => scene.remove(a.model.root));
  aiEnemies.length = 0;
  for (let i = 0; i < GAME_CONFIG.aiCount; i++) {
    const model = createCharacterModel(true);
    const p = spawnPoint(i);
    model.root.position.copy(p);
    scene.add(model.root);
    aiEnemies.push({
      id: `ai_${i}`,
      name: AI_NAMES[i % AI_NAMES.length],
      model,
      hp: 100,
      maxHp: 100,
      alive: true,
      respawnAt: 0,       // 🔥 AI 重生時間戳
      lastShoot: 0,
      dirTimer: 0,
      moveDir: new THREE.Vector3(1, 0, 0)
    });
  }
}

// 武器管理
function clearWeapons() {
  Object.values(weaponModels).forEach(m => camera.remove(m.group));
  weaponModels = {};
}

function equipSlot(slotIdx) {
  if (slotIdx < 0 || slotIdx >= selectedLoadout.length) return;
  activeSlot = slotIdx;
  isReloading = false;
  clearTimeout(reloadTimer);
  setScope(false);
  document.getElementById('reloadHint').textContent = '';

  const wid = selectedLoadout[activeSlot];
  Object.entries(weaponModels).forEach(([id, m]) => { m.group.visible = (id === wid); });
  updateHud();
}

function renderWeaponSlots() {
  const el = document.getElementById('weaponSlots');
  el.innerHTML = selectedLoadout.map((wid, i) => `
    <button type="button" class="slot-btn ${i === activeSlot ? 'active' : ''}" data-slot="${i}">
      ${i + 1}. ${WEAPONS[wid].name.split(' ')[0]}
    </button>
  `).join('');
  el.querySelectorAll('.slot-btn').forEach(btn => {
    btn.addEventListener('click', () => equipSlot(Number(btn.dataset.slot)));
  });
}

function updateHud() {
  const wid = selectedLoadout[activeSlot];
  const w = WEAPONS[wid];
  document.getElementById('hudKills').textContent = kills;
  document.getElementById('hudAlive').textContent = aiEnemies.filter(a => a.alive).length + (isDead ? 0 : 1);
  document.getElementById('hpVal').textContent = Math.max(0, Math.round(hp));
  document.getElementById('hpFill').style.width = `${Math.max(0, hp)}%`;
  document.getElementById('weaponName').textContent = w.name;
  document.getElementById('ammoCur').textContent = ammoMap[wid] ?? w.magSize;
  document.getElementById('ammoMax').textContent = w.magSize;
  renderWeaponSlots();
}

function addKillFeed(text) {
  const feed = document.getElementById('killFeed');
  const div = document.createElement('div');
  div.className = 'feed-item';
  div.textContent = text;
  feed.prepend(div);
  setTimeout(() => div.remove(), 4500);
}

function showBanner(text, ms = 1800) {
  const el = document.getElementById('centerBanner');
  el.textContent = text;
  el.style.opacity = '1';
  setTimeout(() => { el.style.opacity = '0'; }, ms);
}

function setScope(on) {
  const wid = selectedLoadout[activeSlot];
  if (on && !WEAPONS[wid].scope) on = false;
  isScoped = on;
  camera.fov = on ? 26 : 75;
  camera.updateProjectionMatrix();
  document.getElementById('scopeOverlay').style.display = on ? 'flex' : 'none';
  document.getElementById('crosshair').style.display = (inGame && !on) ? 'block' : 'none';
  const curModel = weaponModels[wid];
  if (curModel) curModel.group.visible = !on;
}

function reloadWeapon() {
  if (isReloading || isDead) return;
  const wid = selectedLoadout[activeSlot];
  const w = WEAPONS[wid];
  if (ammoMap[wid] >= w.magSize) return;
  isReloading = true;
  sound.playReload();
  document.getElementById('reloadHint').textContent = '🔄 換彈中...';
  reloadTimer = setTimeout(() => {
    ammoMap[wid] = w.magSize;
    isReloading = false;
    document.getElementById('reloadHint').textContent = '';
    updateHud();
  }, w.reloadMs);
}

const raycaster = new THREE.Raycaster();
function shoot() {
  if (!inGame || isDead || isReloading) return;
  const wid = selectedLoadout[activeSlot];
  const w = WEAPONS[wid];
  const now = performance.now();
  if (now - lastShotAt < w.fireRate) return;
  if ((ammoMap[wid] ?? 0) <= 0) { reloadWeapon(); return; }

  lastShotAt = now;
  ammoMap[wid]--;
  recoilKick = Math.min(0.14, recoilKick + w.recoil * 2.4);
  pitch = Math.min(Math.PI / 2 - 0.05, pitch + w.recoil);
  sound.playShot(wid);

  // 槍口火焰
  const wm = weaponModels[wid];
  if (wm && wm.flash) {
    wm.flash.visible = true;
    setTimeout(() => { wm.flash.visible = false; }, 55);
  }

  // 子彈射線判定
  let hitAny = false;
  for (let p = 0; p < w.pellets; p++) {
    const spread = isScoped ? w.spread * 0.25 : w.spread;
    const sx = (Math.random() - 0.5) * spread;
    const sy = (Math.random() - 0.5) * spread;
    raycaster.setFromCamera(new THREE.Vector2(sx, sy), camera);

    const targets = aiEnemies.filter(a => a.alive).map(a => a.model.root);
    const hits = raycaster.intersectObjects(targets, true);
    if (hits.length > 0 && hits[0].distance <= w.range) {
      let hitObj = hits[0].object;
      while (hitObj.parent && hitObj.parent !== scene) hitObj = hitObj.parent;
      const enemy = aiEnemies.find(a => a.model.root === hitObj);
      if (enemy && enemy.alive) {
        hitAny = true;
        enemy.hp -= w.damage;
        enemy.model.hpBar.scale.x = Math.max(0.01, enemy.hp / enemy.maxHp);
        if (enemy.hp <= 0) {
          enemy.alive = false;
          enemy.model.root.visible = false;
          enemy.respawnAt = Date.now() + GAME_CONFIG.aiRespawnMs; // 🔥 4 秒後重生
          kills++;
          addKillFeed(`你 使用 ${w.name} 擊倒了 ${enemy.name}（${GAME_CONFIG.aiRespawnMs / 1000}秒後重生）`);
          addHubKill(currentUser);
        }
      }
    }
  }

  if (hitAny) {
    sound.playHit();
    const hm = document.getElementById('hitMarker');
    hm.classList.add('show');
    setTimeout(() => hm.classList.remove('show'), 120);
  }
  updateHud();
}

function takeDamage(dmg, fromName) {
  if (isDead || !inGame) return;
  hp -= dmg;
  const flash = document.getElementById('damageFlash');
  flash.style.opacity = '1';
  setTimeout(() => { flash.style.opacity = '0'; }, 180);

  if (hp <= 0) {
    hp = 0;
    isDead = true;
    isFiring = false;
    setScope(false);
    document.getElementById('respawnOverlay').style.display = 'flex';
    addKillFeed(`${fromName} 擊倒了你`);
    let sec = GAME_CONFIG.playerRespawnMs / 1000;
    document.getElementById('respawnTimer').textContent = sec;
    const iv = setInterval(() => {
      sec--;
      document.getElementById('respawnTimer').textContent = Math.max(0, sec);
      if (sec <= 0) {
        clearInterval(iv);
        hp = GAME_CONFIG.maxHp;
        isDead = false;
        pos.set((Math.random() - 0.5) * 16, 0, 22);
        document.getElementById('respawnOverlay').style.display = 'none';
        updateHud();
      }
    }, 1000);
  }
  updateHud();
}

// 開始遊戲
function startGame(room = '') {
  if (selectedLoadout.length !== 3) {
    document.getElementById('lobbyTip').textContent = '⚠️ 請先選滿 3 把武器再入場！';
    return;
  }
  roomCode = room;
  inGame = true;
  kills = 0;
  hp = GAME_CONFIG.maxHp;
  isDead = false;
  pos.set(0, 0, 22);
  yaw = 0; pitch = 0;

  clearWeapons();
  ammoMap = {};
  selectedLoadout.forEach(wid => {
    weaponModels[wid] = createWeaponModel(wid);
    weaponModels[wid].group.visible = false;
    camera.add(weaponModels[wid].group);
    ammoMap[wid] = WEAPONS[wid].magSize;
  });
  equipSlot(0);
  initAiEnemies();

  document.getElementById('lobbyOverlay').style.display = 'none';
  document.getElementById('hud').style.display = 'block';
  document.getElementById('crosshair').style.display = 'block';
  document.getElementById('hudRoom').textContent = roomCode ? `#${roomCode}` : '單人 AI';
  if ('ontouchstart' in window || window.innerWidth < 820) {
    document.getElementById('mobileControls').style.display = 'flex';
  }
  canvas.requestPointerLock?.();
  pingCurrentGame(currentUser, 'gun');
  showBanner('戰鬥開始！AI 陣亡後將於 4 秒後重生');
}

document.getElementById('startAiBtn').addEventListener('click', () => startGame(''));
document.getElementById('joinRoomBtn').addEventListener('click', () => {
  const code = document.getElementById('roomInput').value.trim() || '1001';
  startGame(code);
});
document.getElementById('leaveBtn').addEventListener('click', () => {
  inGame = false;
  document.exitPointerLock?.();
  setScope(false);
  document.getElementById('hud').style.display = 'none';
  document.getElementById('crosshair').style.display = 'none';
  document.getElementById('mobileControls').style.display = 'none';
  document.getElementById('lobbyOverlay').style.display = 'flex';
});
document.getElementById('muteBtn').addEventListener('click', (e) => {
  e.target.textContent = sound.toggleMute() ? '🔇' : '🔊';
});

// 鍵盤與滑鼠控制
const keys = {};
window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (!inGame) return;
  if (e.code === 'Digit1') equipSlot(0);
  if (e.code === 'Digit2') equipSlot(1);
  if (e.code === 'Digit3') equipSlot(2);
  if (e.code === 'KeyR') reloadWeapon();
  if (e.code === 'Space' && onGround && !isDead) { velY = GAME_CONFIG.jumpSpeed; onGround = false; }
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

canvas.addEventListener('click', () => {
  if (inGame && document.pointerLockElement !== canvas) canvas.requestPointerLock?.();
});
window.addEventListener('mousemove', e => {
  if (!inGame || isDead || document.pointerLockElement !== canvas) return;
  const sens = isScoped ? 0.0008 : 0.0022;
  yaw -= e.movementX * sens;
  pitch = Math.max(-Math.PI / 2 + 0.08, Math.min(Math.PI / 2 - 0.08, pitch - e.movementY * sens));
});
window.addEventListener('mousedown', e => {
  if (!inGame || isDead) return;
  if (e.button === 0) { isFiring = true; shoot(); }
  if (e.button === 2) setScope(!isScoped);
});
window.addEventListener('mouseup', e => { if (e.button === 0) isFiring = false; });
window.addEventListener('contextmenu', e => e.preventDefault());

// 手機觸控綁定
const bindMob = (id, code) => {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener('touchstart', e => { e.preventDefault(); keys[code] = true; });
  el.addEventListener('touchend', e => { e.preventDefault(); keys[code] = false; });
};
bindMob('btnUp', 'KeyW'); bindMob('btnDown', 'KeyS'); bindMob('btnLeft', 'KeyA'); bindMob('btnRight', 'KeyD');
document.getElementById('btnFire')?.addEventListener('touchstart', e => { e.preventDefault(); isFiring = true; shoot(); });
document.getElementById('btnFire')?.addEventListener('touchend', e => { e.preventDefault(); isFiring = false; });
document.getElementById('btnReload')?.addEventListener('touchstart', e => { e.preventDefault(); reloadWeapon(); });
document.getElementById('btnJump')?.addEventListener('touchstart', e => {
  e.preventDefault(); if (onGround && !isDead) { velY = GAME_CONFIG.jumpSpeed; onGround = false; }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// 主迴圈
let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (inGame && !isDead) {
    // 移動
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const move = new THREE.Vector3();
    if (keys['KeyW']) move.add(forward);
    if (keys['KeyS']) move.sub(forward);
    if (keys['KeyA']) move.sub(right);
    if (keys['KeyD']) move.add(right);

    const moving = move.lengthSq() > 0;
    if (moving) {
      move.normalize().multiplyScalar(GAME_CONFIG.moveSpeed * dt);
      const nx = pos.x + move.x, nz = pos.z + move.z;
      if (!isBlocked(colliders, nx, pos.z, pos.y)) pos.x = nx;
      if (!isBlocked(colliders, pos.x, nz, pos.y)) pos.z = nz;
      walkPhase += dt * 11;
    }

    // 重力與地面
    velY -= GAME_CONFIG.gravity * dt;
    pos.y += velY * dt;
    const gY = getGroundHeight(colliders, pos.x, pos.z, pos.y);
    if (pos.y <= gY) { pos.y = gY; velY = 0; onGround = true; }

    camera.position.set(pos.x, pos.y + GAME_CONFIG.playerHeight, pos.z);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = yaw;
    camera.rotation.x = pitch;

    // 連發判定
    const wid = selectedLoadout[activeSlot];
    if (isFiring && WEAPONS[wid].auto) shoot();

    // 槍身晃動 + 後座力 + 換彈動畫
    recoilKick = Math.max(0, recoilKick - dt * 0.45);
    const wm = weaponModels[wid];
    if (wm && wm.group.visible) {
      const bobX = moving ? Math.cos(walkPhase) * 0.012 : 0;
      const bobY = moving ? Math.abs(Math.sin(walkPhase)) * 0.014 : 0;
      const reloadTilt = isReloading ? -0.45 : 0;
      wm.group.position.set(0.28 + bobX, -0.24 - bobY + reloadTilt * 0.16, -0.44 + recoilKick);
      wm.group.rotation.x = recoilKick * 1.6 + reloadTilt;
      if (wm.mag) wm.mag.position.y = wm.baseMagY + (isReloading ? -0.14 : 0);
    }
  }

  // 🤖 AI 邏輯與「陣亡 4 秒重生計時」
  if (inGame) {
    const nowMs = Date.now();
    let aliveChanged = false;
    aiEnemies.forEach((ai, i) => {
      if (!ai.alive) {
        if (nowMs >= ai.respawnAt) {
          ai.alive = true;
          ai.hp = ai.maxHp;
          ai.model.hpBar.scale.x = 1;
          ai.model.root.position.copy(spawnPoint(i));
          ai.model.root.visible = true;
          aliveChanged = true;
        }
        return;
      }

      // AI 血條面向玩家
      ai.model.hpBg.lookAt(camera.position);
      ai.model.hpBar.lookAt(camera.position);

      // AI 朝玩家方向移動與擺腿
      const toPlayer = new THREE.Vector3().subVectors(pos, ai.model.root.position);
      toPlayer.y = 0;
      const dist = toPlayer.length();
      ai.model.root.rotation.y = Math.atan2(-toPlayer.x, -toPlayer.z);

      if (dist > 9) {
        const dir = toPlayer.clone().normalize();
        const nx = ai.model.root.position.x + dir.x * 3.2 * dt;
        const nz = ai.model.root.position.z + dir.z * 3.2 * dt;
        if (!isBlocked(colliders, nx, ai.model.root.position.z, 0)) ai.model.root.position.x = nx;
        if (!isBlocked(colliders, ai.model.root.position.x, nz, 0)) ai.model.root.position.z = nz;
        const swing = Math.sin(now * 0.008 + i) * 0.45;
        ai.model.leftLeg.rotation.x = swing;
        ai.model.rightLeg.rotation.x = -swing;
      }

      // AI 開火
      if (dist < 26 && nowMs - ai.lastShoot > 1600 && !isDead) {
        ai.lastShoot = nowMs;
        if (Math.random() < 0.42) takeDamage(9, ai.name);
      }
    });
    if (aliveChanged) updateHud();
  }

  renderer.render(scene, camera);
}
animate(performance.now());