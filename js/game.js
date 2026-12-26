function safeGet(key, fallback) {
  try { const v = localStorage.getItem(key); return v !== null ? v : fallback; } catch (e) { return fallback; }
}
function safeSet(key, val) {
  try { localStorage.setItem(key, val); } catch (e) {}
}

// ========= 戰前選槍 Loadout =========
let selectedLoadout = DEFAULT_LOADOUT.slice();
try {
  const savedLo = JSON.parse(safeGet('fps_loadout', 'null'));
  if (Array.isArray(savedLo) && savedLo.length === 3 && savedLo.every(id => WEAPONS[id])) {
    selectedLoadout = savedLo;
  }
} catch (e) {}

const loadoutModal = document.getElementById('loadoutModal');
const loadoutGrid = document.getElementById('loadoutGrid');
const loadoutHint = document.getElementById('loadoutHint');
const openLoadoutBtn = document.getElementById('openLoadoutBtn');

function renderLoadoutModal() {
  loadoutHint.textContent = `已選：${selectedLoadout.length} / 3（點擊卡片切換，剛好選 3 把入場）`;
  openLoadoutBtn.textContent = `🎒 選槍 (${selectedLoadout.length}/3)`;
  loadoutGrid.innerHTML = ALL_WEAPON_IDS.map(id => {
    const w = WEAPONS[id];
    const idx = selectedLoadout.indexOf(id);
    const selected = idx !== -1;
    return `<div class="lo-card ${selected ? 'selected' : ''}" data-wid="${id}">
      <div class="lo-name">
        <span>${w.name}</span>
        ${selected ? `<span class="lo-badge">[${idx + 1}]</span>` : ''}
      </div>
      <div class="lo-role">${w.role}${w.canScope ? ' · 可開鏡' : ''}</div>
      <div class="lo-stat">傷害 ${w.damage} / 爆頭 ${w.headDamage}<br>彈匣 ${w.maxAmmo} · ${w.auto ? '連發' : '單發'}</div>
    </div>`;
  }).join('');

  loadoutGrid.querySelectorAll('.lo-card').forEach(card => {
    card.addEventListener('click', () => {
      const id = card.dataset.wid;
      const idx = selectedLoadout.indexOf(id);
      if (idx !== -1) {
        if (selectedLoadout.length > 1) selectedLoadout.splice(idx, 1);
      } else {
        if (selectedLoadout.length >= 3) selectedLoadout.shift();
        selectedLoadout.push(id);
      }
      safeSet('fps_loadout', JSON.stringify(selectedLoadout));
      renderLoadoutModal();
      renderWeaponBar();
    });
  });
}

openLoadoutBtn.addEventListener('click', () => { renderLoadoutModal(); loadoutModal.style.display = 'flex'; });
document.getElementById('closeLoadoutBtn').addEventListener('click', () => {
  if (selectedLoadout.length !== 3) {
    for (const id of ALL_WEAPON_IDS) {
      if (selectedLoadout.length >= 3) break;
      if (!selectedLoadout.includes(id)) selectedLoadout.push(id);
    }
    safeSet('fps_loadout', JSON.stringify(selectedLoadout));
  }
  loadoutModal.style.display = 'none';
  renderLoadoutModal();
  renderWeaponBar();
});

// ========= Game Hub 雲端帳號與戰績連動 =========
const hubParams = new URLSearchParams(window.location.search);
const hubCleanUser = (s) => (s || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
const cloudUser = hubCleanUser(hubParams.get('user') || safeGet('hub_user', ''));
if (cloudUser) safeSet('hub_user', cloudUser);

const hubBadgeWidget = document.getElementById('hubBadgeWidget');
const hubBadgeText = document.getElementById('hubBadgeText');

async function refreshHubBadge() {
  if (!cloudUser) {
    hubBadgeText.innerHTML = '☁ 訪客模式（從總站登入可同步戰績）';
    return;
  }
  try {
    const res = await fetch(`${FIREBASE_URL}/hub_users/${cloudUser}.json`);
    const data = (await res.json()) || {};
    const g = data.gun || { kills: 0, wins: 0, matches: 0 };
    const d = data.drift || {};
    const totalXp = Number(data.xp || 0)
      + (d.achievements ? Object.keys(d.achievements).length * 40 : 0)
      + (Number(g.kills || 0) * 5)
      + (Number(g.wins || 0) * 30);
    const lv = Math.floor(totalXp / 100) + 1;
    hubBadgeText.innerHTML = `☁ <b>${cloudUser}</b> · <span class="hub-xp">Lv.${lv}</span><br>💀 擊殺 ${g.kills || 0} ｜ 🏆 勝場 ${g.wins || 0}`;
  } catch {
    hubBadgeText.innerHTML = `☁ <b>${cloudUser}</b>（連線中...）`;
  }
}

async function syncGunStats(roundKills = 0, isWin = false) {
  const noteEl = document.getElementById('matchSyncNote');
  if (!cloudUser) { if (noteEl) noteEl.textContent = ''; return false; }
  try {
    const gunUrl = `${FIREBASE_URL}/hub_users/${cloudUser}/gun.json`;
    const cur = (await (await fetch(gunUrl)).json()) || { kills: 0, wins: 0, matches: 0 };
    const killsAdded = Math.max(0, Number(roundKills) || 0);
    const next = {
      kills: Number(cur.kills || 0) + killsAdded,
      wins: Number(cur.wins || 0) + (isWin ? 1 : 0),
      matches: Number(cur.matches || 0) + 1,
      updatedAt: Date.now()
    };
    await fetch(gunUrl, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(next) });
    const earnedXp = killsAdded * 5 + (isWin ? 30 : 0);
    if (noteEl) noteEl.textContent = `☁ 戰績已同步至總站！+${earnedXp} XP`;
    refreshHubBadge();
    return true;
  } catch {
    if (noteEl) noteEl.textContent = '⚠ 雲端同步失敗（請稍後再試）';
    return false;
  }
}

refreshHubBadge();

let sensitivity = parseFloat(safeGet('fps_sensitivity', '1.0')) || 1.0;
let masterVolume = parseFloat(safeGet('fps_volume', '1.0'));
if (isNaN(masterVolume)) masterVolume = 1.0;

const settingsModal = document.getElementById('settingsModal');
const matchOverModal = document.getElementById('matchOverModal');
const pauseOverlay = document.getElementById('pauseOverlay');
const sensSlider = document.getElementById('sensSlider');
const sensValue = document.getElementById('sensValue');
const volSlider = document.getElementById('volSlider');
const volValue = document.getElementById('volValue');
const enterHostBtn = document.getElementById('enterHostBtn');
const nickInput = document.getElementById('nicknameInput');
const mapSelect = document.getElementById('mapSelect');

const savedNick = safeGet('fps_nickname', '');
if (savedNick) nickInput.value = savedNick;
else if (cloudUser) nickInput.value = cloudUser;
nickInput.addEventListener('input', () => safeSet('fps_nickname', nickInput.value.trim()));

sensSlider.value = sensitivity; sensValue.textContent = sensitivity.toFixed(1);
volSlider.value = Math.round(masterVolume * 100); volValue.textContent = `${Math.round(masterVolume * 100)}%`;

sensSlider.addEventListener('input', () => {
  sensitivity = parseFloat(sensSlider.value); sensValue.textContent = sensitivity.toFixed(1);
  safeSet('fps_sensitivity', sensitivity);
});
volSlider.addEventListener('input', () => {
  const pct = parseInt(volSlider.value, 10); masterVolume = pct / 100; volValue.textContent = `${pct}%`;
  safeSet('fps_volume', masterVolume);
});

function openSettings() { settingsModal.style.display = 'flex'; }
function closeSettings() {
  settingsModal.style.display = 'none';
  if (isPlaying && !isMobile && !matchEnded && document.pointerLockElement !== renderer.domElement) {
    pauseOverlay.style.display = 'flex';
  }
}
document.getElementById('openSettingsBtn').addEventListener('click', openSettings);
document.getElementById('hudSettingsBtn').addEventListener('click', openSettings);
document.getElementById('closeSettingsBtn').addEventListener('click', closeSettings);

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    const el = document.documentElement;
    if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
  } else {
    if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
    else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
  }
}
document.getElementById('fullscreenBtn').addEventListener('click', (e) => { e.stopPropagation(); toggleFullscreen(); });
document.getElementById('pauseFullscreenBtn').addEventListener('click', toggleFullscreen);

// ========= 1. Three.js 場景 =========
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090d16);
scene.fog = new THREE.Fog(0x090d16, 12, 68);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 160);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.65));
const dirLight = new THREE.DirectionalLight(0x00ffff, 0.95); dirLight.position.set(14, 26, 12); scene.add(dirLight);
const rimLight = new THREE.DirectionalLight(0xff2e63, 0.48); rimLight.position.set(-18, 12, -14); scene.add(rimLight);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(80, 80),
  new THREE.MeshStandardMaterial({ color: 0x131b2f, roughness: 0.75, metalness: 0.2 })
);
floor.rotation.x = -Math.PI / 2; scene.add(floor);
const gridHelper = new THREE.GridHelper(80, 40, 0x00d2ff, 0x1f2d4a); scene.add(gridHelper);

const wallMat = new THREE.MeshStandardMaterial({ color: 0x222c44, roughness: 0.6, metalness: 0.3 });
const pillarMat = new THREE.MeshStandardMaterial({ color: 0x2d3a56, roughness: 0.5, metalness: 0.4 });
const crateMat = new THREE.MeshStandardMaterial({ color: 0x3b4863, roughness: 0.7 });
const neonCyanMat = new THREE.MeshStandardMaterial({ color: 0x00ffff, emissive: 0x00a8cc, emissiveIntensity: 0.9 });
const neonPinkMat = new THREE.MeshStandardMaterial({ color: 0xff2e63, emissive: 0xb81d45, emissiveIntensity: 0.85 });

const overheadRing = new THREE.Mesh(new THREE.TorusGeometry(10, 0.14, 12, 64), neonCyanMat);
overheadRing.rotation.x = Math.PI / 2; overheadRing.position.y = 9.5; scene.add(overheadRing);

// ========= 雙地圖與造景 =========
const mapGroup = new THREE.Group(); scene.add(mapGroup);
const obstacles = [], colliders = [], ramps = [], jumpPads = [];
let currentMapId = 'arena';

function clearMap() {
  while (mapGroup.children.length > 0) mapGroup.remove(mapGroup.children[0]);
  obstacles.length = 0; colliders.length = 0; ramps.length = 0; jumpPads.length = 0;
}

function applyTheme(isDay) {
  if (isDay) {
    scene.background = new THREE.Color(0x87ceeb);
    scene.fog = new THREE.Fog(0x87ceeb, 30, 120);
    floor.material.color.setHex(0xd8e2dc);
    dirLight.color.setHex(0xfff5e4); dirLight.intensity = 1.25;
    rimLight.color.setHex(0x90caf9); rimLight.intensity = 0.5;
    overheadRing.visible = false; gridHelper.visible = false;
  } else {
    scene.background = new THREE.Color(0x090d16);
    scene.fog = new THREE.Fog(0x090d16, 12, 68);
    floor.material.color.setHex(0x131b2f);
    dirLight.color.setHex(0x00ffff); dirLight.intensity = 0.95;
    rimLight.color.setHex(0xff2e63); rimLight.intensity = 0.48;
    overheadRing.visible = true; gridHelper.visible = true;
  }
}

function addBox(w, h, d, x, z, yBottom = 0, mat = wallMat, trimMat = null) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, yBottom + h / 2, z);
  mapGroup.add(mesh); obstacles.push(mesh);
  colliders.push({ x, z, hx: w / 2, hz: d / 2, minY: yBottom, maxY: yBottom + h });
  if (trimMat) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.14, d + 0.08), trimMat);
    trim.position.set(x, yBottom + h - 0.1, z); mapGroup.add(trim);
  }
  return mesh;
}
function addObstacle(w, h, d, x, z, mat = wallMat, trimMat = null) { return addBox(w, h, d, x, z, 0, mat, trimMat); }

// 【斜坡】包含：斜坡板 + 護欄 + 兩側三角形實心側牆 + 背面薄擋牆 + 兩側防穿牆碰撞體
function addRamp(w, d, x, z, yLow, yHigh, dir, mat = pillarMat, railMat = null) {
  const rise = yHigh - yLow, isX = dir === '+x' || dir === '-x';
  const len = isX ? w : d, slopeLen = Math.hypot(len, rise), angle = Math.atan2(rise, len), thick = 0.25;
  const group = new THREE.Group();

  // 1. 斜坡板本體
  const geo = isX ? new THREE.BoxGeometry(slopeLen, thick, d) : new THREE.BoxGeometry(w, thick, slopeLen);
  const mesh = new THREE.Mesh(geo, mat); group.add(mesh);

  // 2. 兩側護欄
  if (railMat) {
    const rGeo = isX ? new THREE.BoxGeometry(slopeLen, 0.35, 0.16) : new THREE.BoxGeometry(0.16, 0.35, slopeLen);
    const r1 = new THREE.Mesh(rGeo, railMat), r2 = new THREE.Mesh(rGeo, railMat);
    if (isX) { r1.position.set(0, 0.2, d / 2 - 0.08); r2.position.set(0, 0.2, -d / 2 + 0.08); }
    else { r1.position.set(w / 2 - 0.08, 0.2, 0); r2.position.set(-w / 2 + 0.08, 0.2, 0); }
    group.add(r1, r2);
  }
  group.position.set(x, (yLow + yHigh) / 2 - thick / 2, z);
  if (dir === '+x') group.rotation.z = angle; else if (dir === '-x') group.rotation.z = -angle;
  else if (dir === '+z') group.rotation.x = -angle; else if (dir === '-z') group.rotation.x = angle;
  mapGroup.add(group); obstacles.push(mesh);
  ramps.push({ x, z, hx: w / 2, hz: d / 2, yLow, yHigh, dir });

  // 3. 兩側三角形實心側牆（貼合斜坡底部，封住側邊空洞）
  const sideThick = 0.2;
  const triShape = new THREE.Shape();
  triShape.moveTo(-len / 2, 0);
  triShape.lineTo(len / 2, 0);
  if (dir === '+x' || dir === '-z') {
    triShape.lineTo(len / 2, rise);
  } else {
    triShape.lineTo(-len / 2, rise);
  }
  triShape.closePath();

  const triGeo = new THREE.ExtrudeGeometry(triShape, { depth: sideThick, bevelEnabled: false });
  triGeo.translate(0, 0, -sideThick / 2);

  const sideWallMat = wallMat;
  const side1 = new THREE.Mesh(triGeo, sideWallMat);
  const side2 = new THREE.Mesh(triGeo, sideWallMat);

  if (isX) {
    side1.position.set(x, yLow, z + d / 2 - sideThick / 2);
    side2.position.set(x, yLow, z - d / 2 + sideThick / 2);
  } else {
    side1.rotation.y = Math.PI / 2;
    side2.rotation.y = Math.PI / 2;
    side1.position.set(x + w / 2 - sideThick / 2, yLow, z);
    side2.position.set(x - w / 2 + sideThick / 2, yLow, z);
  }
  mapGroup.add(side1, side2);
  obstacles.push(side1, side2);

  // 4. 斜坡最高端背面薄擋牆（不影響正面走上斜坡）
  const wallThick = 0.35;
  const wallH = Math.max(0.5, rise - 0.4);
  if (dir === '+x') {
    colliders.push({ x: x + w / 2 - wallThick / 2, z, hx: wallThick / 2, hz: d / 2, minY: yLow, maxY: yLow + wallH, isRampBack: true });
  } else if (dir === '-x') {
    colliders.push({ x: x - w / 2 + wallThick / 2, z, hx: wallThick / 2, hz: d / 2, minY: yLow, maxY: yLow + wallH, isRampBack: true });
  } else if (dir === '+z') {
    colliders.push({ x, z: z + d / 2 - wallThick / 2, hx: w / 2, hz: wallThick / 2, minY: yLow, maxY: yLow + wallH, isRampBack: true });
  } else if (dir === '-z') {
    colliders.push({ x, z: z - d / 2 + wallThick / 2, hx: w / 2, hz: wallThick / 2, minY: yLow, maxY: yLow + wallH, isRampBack: true });
  }

  // 5. 兩側隱形碰撞牆（防止從側面穿進斜坡底下）
  const sideColThick = 0.28;
  const sideLen = Math.max(0.5, len - 0.35);
  if (isX) {
    colliders.push({ x, z: z + d / 2 - sideColThick / 2, hx: sideLen / 2, hz: sideColThick / 2, minY: yLow, maxY: yHigh, isRampSide: true });
    colliders.push({ x, z: z - d / 2 + sideColThick / 2, hx: sideLen / 2, hz: sideColThick / 2, minY: yLow, maxY: yHigh, isRampSide: true });
  } else {
    colliders.push({ x: x + w / 2 - sideColThick / 2, z, hx: sideColThick / 2, hz: sideLen / 2, minY: yLow, maxY: yHigh, isRampSide: true });
    colliders.push({ x: x - w / 2 + sideColThick / 2, z, hx: sideColThick / 2, hz: sideLen / 2, minY: yLow, maxY: yHigh, isRampSide: true });
  }

  return group;
}

function addJumpPad(x, z, y = 0, power = 17.5) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.5, 0.18, 24), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.6 }));
  const core = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.22, 24), new THREE.MeshStandardMaterial({ color: 0x00ffaa, emissive: 0x00cc88, emissiveIntensity: 0.9 }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.08, 10, 32), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.2;
  g.add(base, core, ring); g.position.set(x, y + 0.09, z);
  mapGroup.add(g); jumpPads.push({ x, z, y, power, ring, cooldown: 0 });
}

function addTree(x, z, y = 0, scale = 1.0) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.45 * scale, 1.8 * scale, 0.45 * scale), new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.9 }));
  trunk.position.y = 0.9 * scale;
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x4caf50, roughness: 0.8 });
  const l1 = new THREE.Mesh(new THREE.BoxGeometry(2.0 * scale, 1.2 * scale, 2.0 * scale), leafMat); l1.position.y = 2.1 * scale;
  const l2 = new THREE.Mesh(new THREE.BoxGeometry(1.4 * scale, 1.0 * scale, 1.4 * scale), leafMat); l2.position.y = 3.0 * scale;
  g.add(trunk, l1, l2); g.position.set(x, y, z); mapGroup.add(g);
}
function addCloud(x, y, z, scale = 1.0) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
  const g = new THREE.Group();
  const c1 = new THREE.Mesh(new THREE.BoxGeometry(5 * scale, 1.4 * scale, 3 * scale), mat);
  const c2 = new THREE.Mesh(new THREE.BoxGeometry(3.2 * scale, 1.8 * scale, 2.6 * scale), mat); c2.position.set(1.2 * scale, 1.0 * scale, 0);
  g.add(c1, c2); g.position.set(x, y, z); mapGroup.add(g);
}
function addPlanter(x, z, y = 0) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xb0bec5, roughness: 0.7 });
  addBox(3.2, 0.7, 3.2, x, z, y, mat);
  const grass = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 2.8), new THREE.MeshStandardMaterial({ color: 0x66bb6a }));
  grass.position.set(x, y + 0.71, z); mapGroup.add(grass); addTree(x, z, y + 0.75, 0.9);
}
function addBench(x, z, rotY = 0) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.85 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x37474f, metalness: 0.6 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.7), wood); seat.position.y = 0.52;
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 0.12), wood); back.position.set(0, 0.85, -0.32);
  const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.6), iron); leg1.position.set(-1.0, 0.26, 0);
  const leg2 = leg1.clone(); leg2.position.x = 1.0;
  g.add(seat, back, leg1, leg2); g.position.set(x, 0, z); g.rotation.y = rotY; mapGroup.add(g);
}
function addStreetLamp(x, z) {
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.3 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff8e1 });
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 5.2, 0.18), poleMat); pole.position.set(x, 2.6, z);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.18, 0.5), lampMat); head.position.set(x, 5.25, z);
  mapGroup.add(pole, head);
}
function addCitySkyline() {
  const colors = [0xb0bec5, 0x90a4ae, 0xcfd8dc, 0xaec6cf];
  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2, dist = 54 + (i % 3) * 8;
    const w = 8 + (i % 4) * 3, d = 8 + ((i + 1) % 3) * 3, h = 18 + (i % 5) * 9;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.8 }));
    b.position.set(Math.cos(angle) * dist, h / 2, Math.sin(angle) * dist); mapGroup.add(b);
  }
}

// 跳過 isRampBack 與 isRampSide，並放寬斜坡上下吸附範圍至 1.2m
function getGroundHeight(x, z, footY) {
  let maxGround = 0;
  for (const c of colliders) {
    if (c.isRampBack || c.isRampSide) continue;
    if (x > c.x - c.hx - 0.35 && x < c.x + c.hx + 0.35 && z > c.z - c.hz - 0.35 && z < c.z + c.hz + 0.35) {
      if (footY >= c.maxY - STEP_HEIGHT && c.maxY > maxGround) maxGround = c.maxY;
    }
  }
  for (const r of ramps) {
    if (x >= r.x - r.hx - 0.15 && x <= r.x + r.hx + 0.15 && z >= r.z - r.hz - 0.15 && z <= r.z + r.hz + 0.15) {
      let t = 0;
      if (r.dir === '+x') t = (x - (r.x - r.hx)) / (r.hx * 2);
      else if (r.dir === '-x') t = ((r.x + r.hx) - x) / (r.hx * 2);
      else if (r.dir === '+z') t = (z - (r.z - r.hz)) / (r.hz * 2);
      else if (r.dir === '-z') t = ((r.z + r.hz) - z) / (r.hz * 2);
      t = Math.max(0, Math.min(1, t));
      const ry = r.yLow + (r.yHigh - r.yLow) * t;
      if (footY >= ry - 1.2 && footY <= ry + 1.2 && ry > maxGround) maxGround = ry;
    }
  }
  return maxGround;
}

function loadMap(mapId) {
  currentMapId = mapId; clearMap();
  if (mapId === 'skydeck') {
    applyTheme(true);
    const dayWall = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 });
    const dayPillar = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.5 });
    const dayWood = new THREE.MeshStandardMaterial({ color: 0xb08968, roughness: 0.8 });
    const dayAccent = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.4 });
    const dayRamp = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55 });
    const dayRail = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 });

    addBox(80, 9, 1.5, 0, -39.5, 0, dayWall, dayAccent);
    addBox(80, 9, 1.5, 0, 39.5, 0, dayWall, dayAccent);
    addBox(1.5, 9, 80, -39.5, 0, 0, dayWall, dayAccent);
    addBox(1.5, 9, 80, 39.5, 0, 0, dayWall, dayAccent);

    addBox(12, 0.5, 12, 0, 0, 3.1, dayPillar, dayAccent);
    for (const [px, pz] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) addBox(1.2, 3.1, 1.2, px, pz, 0, dayWall);
    addBox(4, 1.2, 0.8, 0, -3.5, 3.6, dayWood); addBox(4, 1.2, 0.8, 0, 3.5, 3.6, dayWood);

    addRamp(4.5, 10, 0, 11, 0, 3.6, '-z', dayRamp, dayRail);
    addRamp(4.5, 10, 0, -11, 0, 3.6, '+z', dayRamp, dayRail);
    addRamp(4.5, 10, -20, 13, 0, 3.6, '-z', dayRamp, dayRail);
    addRamp(4.5, 10, 20, -13, 0, 3.6, '+z', dayRamp, dayRail);

    addBox(10, 0.5, 16, -20, 0, 3.1, dayWall, dayAccent); addBox(10, 0.5, 16, 20, 0, 3.1, dayWall, dayAccent);
    addBox(9, 0.4, 4, -10.5, 0, 3.2, dayPillar, dayWood); addBox(9, 0.4, 4, 10.5, 0, 3.2, dayPillar, dayWood);

    for (const [cx, cz] of [[-20, -18], [20, 18]]) {
      addBox(8, 0.5, 8, cx, cz, 4.9, dayPillar, dayAccent);
      addBox(2.2, 1.6, 2.2, cx + (cx > 0 ? -5 : 5), cz, 0, dayWood);
      addBox(2.2, 3.2, 2.2, cx + (cx > 0 ? -2.5 : 2.5), cz + (cz > 0 ? -5 : 5), 0, dayWall);
    }

    addJumpPad(-10, 12, 0, 17.5); addJumpPad(10, -12, 0, 17.5);
    addJumpPad(-28, 0, 0, 18.5); addJumpPad(28, 0, 0, 18.5);

    const cargoBlue = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.6 });
    const cargoRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 });
    const cargoGreen = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 });
    addBox(6.5, 2.4, 2.6, -2, -31, 0, cargoBlue); addBox(6.5, 2.4, 2.6, 2, 31, 0, cargoRed);
    addBox(2.6, 2.4, 6.5, -33, -12, 0, cargoGreen); addBox(2.6, 2.4, 6.5, 33, 12, 0, cargoBlue);
    addBox(2.4, 1.4, 2.4, -14, 28, 0, dayWood); addBox(2.4, 1.4, 2.4, 14, -28, 0, dayWood);

    addPlanter(-12, -22, 0); addPlanter(12, 22, 0);
    addPlanter(-30, -28, 0); addPlanter(30, 28, 0);
    addPlanter(-30, 28, 0); addPlanter(30, -28, 0);
    addTree(-4.8, -4.8, 3.6, 0.55); addTree(4.8, 4.8, 3.6, 0.55);
    addBench(-12, 24, 0); addBench(12, -24, Math.PI);
    addBench(-30, 14, Math.PI / 2); addBench(30, -14, -Math.PI / 2);
    addStreetLamp(-10, -14); addStreetLamp(10, 14);
    addStreetLamp(-26, -12); addStreetLamp(26, 12);
    addCloud(-22, 18, -28, 1.4); addCloud(18, 22, -22, 1.8);
    addCloud(0, 20, 26, 1.6); addCloud(30, 19, 10, 1.3);
    addCitySkyline();
  } else {
    applyTheme(false);
    addObstacle(80, 6, 1.5, 0, -39.5, wallMat, neonCyanMat);
    addObstacle(80, 6, 1.5, 0, 39.5, wallMat, neonPinkMat);
    addObstacle(1.5, 6, 80, -39.5, 0, wallMat, neonPinkMat);
    addObstacle(1.5, 6, 80, 39.5, 0, wallMat, neonCyanMat);

    addObstacle(3.2, 4.8, 3.2, 0, 0, pillarMat, neonPinkMat);
    addObstacle(5.0, 2.2, 1.4, 0, -7.5, wallMat, neonCyanMat);
    addObstacle(5.0, 2.2, 1.4, 0, 7.5, wallMat, neonCyanMat);
    addObstacle(1.4, 2.2, 5.0, -7.5, 0, wallMat, neonCyanMat);
    addObstacle(1.4, 2.2, 5.0, 7.5, 0, wallMat, neonCyanMat);

    for (const [cx, cz] of [[-16, -16], [16, -16], [-16, 16], [16, 16]]) {
      const sx = cx > 0 ? 1 : -1, sz = cz > 0 ? 1 : -1;
      addObstacle(7, 3.4, 1.4, cx, cz + sz * 3.5, wallMat, neonPinkMat);
      addObstacle(1.4, 3.4, 7, cx + sx * 3.5, cz, wallMat, neonCyanMat);
      addObstacle(1.8, 1.5, 1.8, cx - sx * 2.2, cz - sz * 2.2, crateMat, neonCyanMat);
    }
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + Math.PI / 8, radius = 26, h = (i % 2 === 0) ? 5.2 : 3.6;
      addObstacle(2.2, h, 2.2, Math.cos(angle) * radius, Math.sin(angle) * radius, pillarMat, i % 2 === 0 ? neonCyanMat : neonPinkMat);
    }
    for (const [x, z] of [[-11, -4], [11, 4], [-11, 4], [11, -4], [-4, -18], [4, 18], [22, -2], [-22, 2], [0, -24], [0, 24]]) {
      addObstacle(1.8, 1.4, 1.8, x, z, crateMat, neonPinkMat);
    }
  }
}

const savedMap = safeGet('fps_map', 'arena');
mapSelect.value = savedMap; loadMap(savedMap);
mapSelect.addEventListener('change', (e) => {
  const newMapId = e.target.value; safeSet('fps_map', newMapId); loadMap(newMapId);
  if (isHost && gameMode === 'mp') sendNet({ type: 'map', mapId: newMapId });
});

// ========= 場地道具 =========
const pickups = [];
function createPickupMesh(type) {
  const g = new THREE.Group();
  if (type === 'heal') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.55, 0.75), new THREE.MeshStandardMaterial({ color: 0x00e676, emissive: 0x008844, emissiveIntensity: 0.7 }));
    const crossMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    g.add(box, new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.78), crossMat), new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.78), crossMat));
  } else {
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), new THREE.MeshStandardMaterial({ color: 0xffeb3b, emissive: 0xaa8800, emissiveIntensity: 0.9 }));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.05, 8, 24), new THREE.MeshBasicMaterial({ color: 0xffeb3b }));
    ring.rotation.x = Math.PI / 2; g.add(core, ring);
  }
  return g;
}
for (const sp of PICKUP_SPAWNS) {
  const mesh = createPickupMesh(sp.type); mesh.position.set(sp.x, 1.0, sp.z);
  scene.add(mesh); pickups.push({ ...sp, mesh, active: true, respawnAt: 0 });
}

let speedBoostUntil = 0;
const speedBadgeEl = document.getElementById('speedBadge');

// ========= 粒子火花 & 彈孔 =========
const sparks = [], sparkGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
function spawnSparks(pos, color = 0x00ffff, count = 8) {
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(sparkGeo, mat.clone()); m.position.copy(pos);
    const vel = new THREE.Vector3((Math.random() - 0.5) * 8, Math.random() * 5 + 1, (Math.random() - 0.5) * 8);
    scene.add(m); sparks.push({ mesh: m, vel, life: 0.32 + Math.random() * 0.2, maxLife: 0.52 });
  }
}

const bulletMarks = [], markGeo = new THREE.CircleGeometry(0.11, 10);
const markMatBase = new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
function spawnBulletMark(hit) {
  if (!hit || !hit.face || !hit.object || (hit.object.userData && hit.object.userData.ownerId)) return;
  const mesh = new THREE.Mesh(markGeo, markMatBase.clone());
  mesh.position.copy(hit.point);
  const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
  mesh.position.addScaledVector(normal, 0.015);
  mesh.lookAt(mesh.position.clone().add(normal));
  scene.add(mesh); bulletMarks.push({ mesh, life: 4.0, maxLife: 4.0 });
  if (bulletMarks.length > 40) scene.remove(bulletMarks.shift().mesh);
}

// ========= 音效 =========
let audioCtx = null;
function getAudioCtx() {
  if (!audioCtx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) audioCtx = new AC(); }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}
function playTone(freqStart, freqEnd, duration, type = 'sawtooth', vol = 0.12) {
  if (masterVolume <= 0) return;
  const ctx = getAudioCtx(); if (!ctx) return;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freqStart, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(freqEnd, ctx.currentTime + duration);
  gain.gain.setValueAtTime(Math.max(0.001, vol * masterVolume), ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
  osc.connect(gain); gain.connect(ctx.destination);
  osc.start(); osc.stop(ctx.currentTime + duration);
}
function playWeaponShoot(weaponType = 'rifle', volScale = 1.0) {
  const v = Math.max(0, Math.min(1, volScale)); if (v <= 0.02) return;
  if (weaponType === 'shotgun') { playTone(220, 55, 0.16, 'sawtooth', 0.18 * v); setTimeout(() => playTone(620, 420, 0.06, 'square', 0.08 * v), 180); }
  else if (weaponType === 'sniper') { playTone(480, 65, 0.28, 'sawtooth', 0.2 * v); setTimeout(() => playTone(200, 50, 0.22, 'triangle', 0.09 * v), 90); }
  else if (weaponType === 'smg') { playTone(1050, 260, 0.06, 'square', 0.08 * v); }
  else if (weaponType === 'dmr') { playTone(620, 120, 0.14, 'sawtooth', 0.15 * v); }
  else if (weaponType === 'lmg') { playTone(420, 110, 0.11, 'sawtooth', 0.13 * v); }
  else { playTone(880, 180, 0.09, 'sawtooth', 0.1 * v); }
}
function playRemoteShootSfx(originArr, weaponType = 'rifle') {
  const dist = playerPos.distanceTo(new THREE.Vector3().fromArray(originArr));
  if (dist < 42) playWeaponShoot(weaponType, Math.pow(1 - dist / 42, 1.4) * 0.85);
}
const sfx = {
  shoot: (wType = 'rifle') => playWeaponShoot(wType, 1.0),
  hit: () => playTone(520, 900, 0.08, 'triangle', 0.12),
  hurt: () => playTone(160, 70, 0.18, 'square', 0.15),
  reload: () => playTone(300, 480, 0.15, 'sine', 0.1),
  pickup: () => playTone(440, 880, 0.18, 'sine', 0.14),
  jumpPad: () => playTone(260, 860, 0.24, 'sine', 0.18),
  ko: () => playTone(660, 220, 0.35, 'sawtooth', 0.15),
  finish: () => playTone(440, 880, 0.4, 'triangle', 0.16),
};

const killFeedEl = document.getElementById('killFeed');
function addKillFeed(killerName, victimName, weaponType = 'rifle', isHeadshot = false, isMyKill = true) {
  const wName = (WEAPONS[weaponType] && WEAPONS[weaponType].name) || '步槍';
  const item = document.createElement('div');
  item.className = 'kf-item' + (isMyKill ? '' : ' enemy-kill');
  item.innerHTML =
    `<span style="color:${isMyKill ? '#00ffff' : '#ff5252'}; font-weight:bold;">${killerName}</span>` +
    `<span class="kf-weapon">[${wName}]</span>` +
    (isHeadshot ? `<span class="kf-hs">爆頭</span> ` : '') +
    `淘汰了 <span style="color:${isMyKill ? '#ff5252' : '#00ffff'}; font-weight:bold;">${victimName}</span>`;
  killFeedEl.prepend(item);
  while (killFeedEl.children.length > 4) killFeedEl.removeChild(killFeedEl.lastChild);
  setTimeout(() => { item.style.opacity = '0'; setTimeout(() => item.remove(), 400); }, 4500);
}

const toastEl = document.getElementById('toast'), hitFlashEl = document.getElementById('hitFlash');
const hitmarkerEl = document.getElementById('hitmarker'), crosshairEl = document.getElementById('crosshair'), timerBoxEl = document.getElementById('timerBox');
let toastTimer = null, hmTimer = null;

function showToast(msg, color = '#ffeb3b', duration = 1400) {
  toastEl.textContent = msg; toastEl.style.color = color; toastEl.style.opacity = '1';
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.style.opacity = '0'; }, duration);
}
function flashHit() { hitFlashEl.style.opacity = '1'; setTimeout(() => { hitFlashEl.style.opacity = '0'; }, 120); }
function showHitmarker(color = '#ffffff', isHeadshot = false) {
  hitmarkerEl.style.setProperty('--hm-color', color);
  hitmarkerEl.classList.remove('show', 'headshot'); void hitmarkerEl.offsetWidth;
  hitmarkerEl.classList.add('show'); if (isHeadshot) hitmarkerEl.classList.add('headshot');
  clearTimeout(hmTimer); hmTimer = setTimeout(() => hitmarkerEl.classList.remove('show', 'headshot'), 150);
}

let killStreak = 0, lastKillAt = 0;
function registerKillStreak() {
  const now = performance.now();
  killStreak = (now - lastKillAt < 6500) ? killStreak + 1 : 1; lastKillAt = now;
  const labels = { 2: '🔥 雙殺！', 3: '⚡ 三殺！', 4: '💥 四殺！' };
  if (killStreak >= 2) {
    showToast(labels[killStreak] || `👑 大殺特殺 x${killStreak}！`, '#ffeb3b', 1600);
    playTone(440 + killStreak * 90, 880 + killStreak * 110, 0.25, 'triangle', 0.16);
  }
}

let myNickname = '匿名特工';
function getCleanNickname() { return (nickInput.value.trim() || cloudUser || '匿名特工').replace(/[.#$[\]/]/g, ''); }

async function loadLeaderboard() {
  const listEl = document.getElementById('leaderboardList');
  try {
    const data = await (await fetch(`${FIREBASE_URL}/range_leaderboard.json`)).json();
    if (!data) { listEl.textContent = '目前還沒有紀錄，快來當第一名！'; return; }
    const sorted = Object.entries(data).map(([name, info]) => ({ name, targets: info.targets || 0 })).sort((a, b) => b.targets - a.targets).slice(0, 10);
    listEl.innerHTML = sorted.map((p, i) => `<div class="lb-row"><span>#${i + 1} ${p.name}</span><b style="color:#ffeb3b;">${p.targets} 分</b></div>`).join('');
  } catch { listEl.textContent = '排行榜讀取失敗'; }
}
async function saveTargetRecord(targetsHit) {
  try {
    const url = `${FIREBASE_URL}/range_leaderboard/${encodeURIComponent(myNickname)}.json`;
    const current = (await (await fetch(url)).json()) || { targets: 0 };
    if (targetsHit > (current.targets || 0)) {
      await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ targets: targetsHit }) });
    }
  } catch {}
}
loadLeaderboard();

// ========= 2. 玩家狀態 =========
let hp = 100, score = 0, yaw = 0, pitch = 0, vy = 0, isGrounded = true;
let wasGrounded = true, prevVy = 0, landBob = 0;
const playerPos = new THREE.Vector3(0, PLAYER_EYE_HEIGHT, 20);
const keys = {};
let isPlaying = false, isFiring = false, matchEnded = false;
let isSpectating = false, spectateEndAt = 0, spectateTargetId = null;
let crosshairSpread = 1.0, walkBobPhase = 0, gameMode = 'lobby';
let isMouseDragging = false, lastMouseX = 0, lastMouseY = 0;

const spectateBanner = document.getElementById('spectateBanner');
const spectateTargetEl = document.getElementById('spectateTarget');
const respawnTimerEl = document.getElementById('respawnTimer');

function startSpectate(killerId, killerName) {
  isSpectating = true; isFiring = false; setScope(false);
  gunHolder.visible = false;
  spectateTargetId = killerId; spectateEndAt = performance.now() + 2200;
  spectateTargetEl.textContent = killerName || '對手';
  spectateBanner.style.display = 'block'; sfx.ko();
  if (gameMode === 'mp') sendNet({ type: 'state', x: playerPos.x, y: playerPos.y, z: playerPos.z, yaw, hp: 0, name: myNickname });
}

function finishRespawn() {
  isSpectating = false; spectateBanner.style.display = 'none';
  gunHolder.visible = !isScoped; hp = 100; updateHpUI();
  const sp = findSafeSpawn(); playerPos.set(sp.x, PLAYER_EYE_HEIGHT, sp.z);
  showToast('已重新進場！', '#00ffff', 900);
}

const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
const mobileControls = document.getElementById('mobileControls'), pauseActions = document.getElementById('pauseActions');
let mobMoveX = 0, mobMoveY = 0;
if (isMobile) mobileControls.style.display = 'block';

const hpEl = document.getElementById('hp'), hpBarFill = document.getElementById('hpBarFill');
const lowHpVignette = document.getElementById('lowHpVignette'), scoreEl = document.getElementById('score');
const sbListEl = document.getElementById('sbList'), statusMsg = document.getElementById('statusMsg');

function updateHpUI() {
  hp = Math.max(0, Math.min(100, hp)); hpEl.textContent = hp; hpBarFill.style.width = `${hp}%`;
  hpBarFill.style.background = hp > 60 ? 'linear-gradient(90deg, #00e676, #69f0ae)' : (hp > 30 ? 'linear-gradient(90deg, #ffca28, #ffeb3b)' : 'linear-gradient(90deg, #ff1744, #ff5252)');
  lowHpVignette.classList.toggle('active', hp <= 35 && isPlaying && gameMode !== 'range' && !isSpectating);
}

function updateScoreboard() {
  scoreEl.textContent = score; if (gameMode === 'range') return;
  const entries = [{ name: `${myNickname} (我)`, score, color: '#00ffff' }];
  if (gameMode === 'bot1v1' || gameMode === 'botffa') {
    for (const b of bots) entries.push({ name: b.isDead ? `${b.name} (重生中)` : b.name, score: b.score, color: b.cssColor });
  } else if (gameMode === 'mp') {
    for (const rp of remotePlayers.values()) entries.push({ name: rp.name, score: rp.score, color: rp.cssColor });
  }
  entries.sort((a, b) => b.score - a.score);
  sbListEl.innerHTML = entries.map(e =>
    `<div class="sb-row"><span style="color:${e.color}; max-width:105px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${e.name}</span><b>${e.score}</b></div>`
  ).join('');
}

function checkMatchWinner(winnerName = null) {
  if (gameMode === 'range' || matchEnded) return;
  let winName = winnerName;
  if (!winName) {
    if (score >= WIN_SCORE) winName = myNickname;
    else if (gameMode === 'bot1v1' || gameMode === 'botffa') { const wBot = bots.find(b => b.score >= WIN_SCORE); if (wBot) winName = wBot.name; }
    else if (gameMode === 'mp') { for (const rp of remotePlayers.values()) if (rp.score >= WIN_SCORE) { winName = rp.name; break; } }
  }
  if (!winName) return;
  matchEnded = true; isPlaying = false; isFiring = false; isSpectating = false;
  spectateBanner.style.display = 'none'; gunHolder.visible = true; setScope(false);
  lowHpVignette.classList.remove('active'); pauseOverlay.style.display = 'none';
  hubBadgeWidget.style.display = 'block'; if (document.pointerLockElement) document.exitPointerLock();
  const iWon = (winName === myNickname);
  document.getElementById('matchResultTitle').textContent = iWon ? '🏆 恭喜奪冠！' : `💀 ${winName} 獲勝！`;
  document.getElementById('matchResultTitle').style.color = iWon ? '#00ffcc' : '#ff5252';
  document.getElementById('matchResultScore').textContent = `你的得分：${score} 分`;
  document.getElementById('matchSyncNote').textContent = cloudUser ? '☁ 戰績同步中...' : '';
  matchOverModal.style.display = 'flex'; sfx.finish(); syncGunStats(score, iWon);
}

function resetMatchState() {
  matchEnded = false; isSpectating = false; killStreak = 0;
  spectateBanner.style.display = 'none'; gunHolder.visible = true;
  matchOverModal.style.display = 'none'; pauseOverlay.style.display = 'none';
  hubBadgeWidget.style.display = 'none'; score = 0; hp = 100; killFeedEl.innerHTML = '';
  ALL_WEAPON_IDS.forEach(id => { weaponAmmo[id] = WEAPONS[id].maxAmmo; });
  updateAmmoUI(); updateHpUI(); playerPos.set(0, PLAYER_EYE_HEIGHT, 20);
  for (const b of bots) { b.score = 0; respawnBotEntity(b); }
  for (const rp of remotePlayers.values()) { rp.score = 0; rp.hp = 100; rp.mesh.visible = true; }
  updateScoreboard(); isPlaying = true;
  if (!isMobile && renderer.domElement.requestPointerLock) { try { const r = renderer.domElement.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {} }
  showToast('新對局開始！', '#00ffff', 1200);
}

document.getElementById('rematchBtn').addEventListener('click', () => { if (gameMode === 'mp') sendNet({ type: 'rematch' }); resetMatchState(); });
document.getElementById('matchExitBtn').addEventListener('click', () => { matchOverModal.style.display = 'none'; exitToLobby(); });

// 判斷目前腳的位置是否已經在某個斜坡表面附近（放寬範圍確保入口與頂端都算）
function isOnRampSurface(x, z, footY) {
  for (const r of ramps) {
    if (x >= r.x - r.hx - 0.65 && x <= r.x + r.hx + 0.65 && z >= r.z - r.hz - 0.65 && z <= r.z + r.hz + 0.65) {
      let t = 0;
      if (r.dir === '+x') t = (x - (r.x - r.hx)) / (r.hx * 2);
      else if (r.dir === '-x') t = ((r.x + r.hx) - x) / (r.hx * 2);
      else if (r.dir === '+z') t = (z - (r.z - r.hz)) / (r.hz * 2);
      else if (r.dir === '-z') t = ((r.z + r.hz) - z) / (r.hz * 2);
      t = Math.max(0, Math.min(1, t));
      const ry = r.yLow + (r.yHigh - r.yLow) * t;
      if (footY >= ry - 1.2 && footY <= ry + 1.2) return true;
    }
  }
  return false;
}

const PLAYER_RADIUS = 0.55;
function resolveCollisions(pos, footY = 0) {
  const onRamp = isOnRampSurface(pos.x, pos.z, footY);
  for (const c of colliders) {
    // 只要正在斜坡表面走，完全無視斜坡背牆、側牆與低於腳底+0.9m 的平台邊緣
    if (onRamp && (c.isRampBack || c.isRampSide || c.maxY <= footY + 0.9)) continue;
    if (footY >= c.maxY - STEP_HEIGHT || footY + 1.65 <= c.minY) continue;

    const closestX = Math.max(c.x - c.hx, Math.min(pos.x, c.x + c.hx));
    const closestZ = Math.max(c.z - c.hz, Math.min(pos.z, c.z + c.hz));
    const dx = pos.x - closestX, dz = pos.z - closestZ, distSq = dx * dx + dz * dz;
    if (distSq < PLAYER_RADIUS * PLAYER_RADIUS) {
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) { const ov = PLAYER_RADIUS - dist; pos.x += (dx / dist) * ov; pos.z += (dz / dist) * ov; }
      else {
        const diffX = c.hx - Math.abs(pos.x - c.x), diffZ = c.hz - Math.abs(pos.z - c.z);
        if (diffX < diffZ) pos.x += (pos.x >= c.x ? 1 : -1) * (diffX + PLAYER_RADIUS);
        else pos.z += (pos.z >= c.z ? 1 : -1) * (diffZ + PLAYER_RADIUS);
      }
    }
  }
}

function findSafeSpawn() {
  for (let i = 0; i < 30; i++) {
    const x = (Math.random() - 0.5) * 52, z = (Math.random() - 0.5) * 52;
    if (!colliders.some(c => c.minY < 2.0 && Math.abs(x - c.x) < c.hx + 1.3 && Math.abs(z - c.z) < c.hz + 1.3)) return new THREE.Vector3(x, 0, z);
  }
  return new THREE.Vector3(0, 0, 20);
}

function createNameplate(name) {
  const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 64;
  const ctx = canvas.getContext('2d'), tex = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sprite.scale.set(2.0, 0.5, 1); sprite.position.set(0, 2.45, 0);
  sprite.userData = { canvas, ctx, tex, name }; updateNameplate(sprite, 100);
  return sprite;
}
function updateNameplate(sprite, curHp) {
  if (!sprite || !sprite.userData) return;
  const { canvas, ctx, tex, name } = sprite.userData;
  const ratio = Math.max(0, Math.min(1, curHp / 100));
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.lineWidth = 5; ctx.strokeText(name, 128, 28);
  ctx.fillStyle = '#ffffff'; ctx.fillText(name, 128, 28);
  ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(48, 38, 160, 14);
  ctx.fillStyle = ratio > 0.6 ? '#00e676' : (ratio > 0.3 ? '#ffeb3b' : '#ff5252');
  ctx.fillRect(50, 40, 156 * ratio, 10);
  tex.needsUpdate = true;
}

// ========= 程序化高精細材質紋理（免外部圖片） =========
function makeMetalTexture(baseHex = '#2a3342', stripeHex = '#3a4659', noise = 18) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.045})`;
    ctx.fillRect(0, y, 128, 1);
  }
  ctx.strokeStyle = stripeHex;
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, 120, 120);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  for (const [rx, ry] of [[10, 10], [118, 10], [10, 118], [118, 118]]) {
    ctx.beginPath(); ctx.arc(rx, ry, 2.5, 0, Math.PI * 2); ctx.fill();
  }
  const img = ctx.getImageData(0, 0, 128, 128);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * noise;
    img.data[i] = Math.max(0, Math.min(255, img.data[i] + n));
    img.data[i + 1] = Math.max(0, Math.min(255, img.data[i + 1] + n));
    img.data[i + 2] = Math.max(0, Math.min(255, img.data[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeGripTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#141821';
  ctx.fillRect(0, 0, 64, 64);
  ctx.strokeStyle = '#2b3344';
  ctx.lineWidth = 1.5;
  for (let i = -64; i < 128; i += 8) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 64, 64); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i + 64, 0); ctx.lineTo(i, 64); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

const TEX_GUN_METAL = makeMetalTexture('#2a3446', '#18202c', 16);
const TEX_GUN_DARK = makeMetalTexture('#151a24', '#0b0e14', 12);
const TEX_GRIP = makeGripTexture();

function addBevelBox(parent, w, h, d, mat, x = 0, y = 0, z = 0, bevel = 0.008) {
  const shape = new THREE.Shape();
  const hw = w / 2 - bevel, hh = h / 2 - bevel;
  shape.moveTo(-hw, -hh); shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh); shape.lineTo(-hw, hh); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.002, d - bevel * 2),
    bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: bevel, bevelThickness: bevel
  });
  geo.center();
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function addRail(parent, length, y, zStart, mat) {
  const teeth = Math.max(3, Math.floor(length / 0.032));
  const step = length / teeth;
  for (let i = 0; i < teeth; i++) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.012, step * 0.55), mat);
    t.position.set(0, y, zStart - i * step);
    parent.add(t);
  }
}

function addOpticScope(parent, y, z, radius, length, darkMat, metalMat, neonMat) {
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.92, length, 20), darkMat);
  tube.rotation.x = Math.PI / 2; tube.position.set(0, y, z); parent.add(tube);

  const frontBell = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.28, radius, length * 0.28, 20), metalMat);
  frontBell.rotation.x = Math.PI / 2; frontBell.position.set(0, y, z - length * 0.52); parent.add(frontBell);

  const rearBell = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.12, radius, length * 0.2, 20), metalMat);
  rearBell.rotation.x = Math.PI / 2; rearBell.position.set(0, y, z + length * 0.48); parent.add(rearBell);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.2, 0.004, 8, 20), neonMat);
  ring.position.set(0, y, z - length * 0.65); parent.add(ring);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(radius * 1.14, 18), new THREE.MeshBasicMaterial({ color: neonMat.color, transparent: true, opacity: 0.7 }));
  lens.position.set(0, y, z - length * 0.645); lens.rotation.y = Math.PI; parent.add(lens);

  const knobTop = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.35, radius * 0.35, 0.028, 12), metalMat);
  knobTop.position.set(0, y + radius + 0.01, z); parent.add(knobTop);
  const knobSide = knobTop.clone(); knobSide.rotation.z = Math.PI / 2; knobSide.position.set(radius + 0.01, y, z); parent.add(knobSide);

  for (const offset of [-length * 0.24, length * 0.24]) {
    const mount = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.055, 0.028), metalMat);
    mount.position.set(0, y - radius - 0.018, z + offset); parent.add(mount);
  }
}

function addFirstPersonArm(g, darkMat, armorMat) {
  const forearm = addBevelBox(g, 0.09, 0.09, 0.38, darkMat, 0.09, -0.17, 0.28, 0.015);
  forearm.rotation.set(0.28, -0.25, 0);
  const wrist = addBevelBox(g, 0.098, 0.098, 0.07, armorMat, 0.05, -0.125, 0.14, 0.01);
  wrist.rotation.set(0.28, -0.25, 0);
  const glove = addBevelBox(g, 0.085, 0.09, 0.11, new THREE.MeshStandardMaterial({ map: TEX_GRIP, roughness: 0.9 }), 0.015, -0.11, 0.09, 0.015);
  glove.rotation.x = 0.2;
}

// ========= 細化 3D 槍械建模（6 把獨立槍模 + 導角 + 導軌 + 貼圖） =========
function buildWeaponModel(type = 'rifle', withArm = false) {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ map: TEX_GUN_METAL, roughness: 0.32, metalness: 0.78 });
  const dark = new THREE.MeshStandardMaterial({ map: TEX_GUN_DARK, roughness: 0.5, metalness: 0.6 });
  const gripMat = new THREE.MeshStandardMaterial({ map: TEX_GRIP, roughness: 0.88, metalness: 0.15 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b442d, roughness: 0.78, metalness: 0.08 });
  const accentHex = (WEAPONS[type] && WEAPONS[type].color) || 0x00ffff;
  const neon = new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 1.0 });

  const grip = addBevelBox(g, 0.054, 0.155, 0.07, gripMat, 0, -0.115, 0.11, 0.008);
  grip.rotation.x = 0.28;
  const guardBottom = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.012, 0.09), metal);
  guardBottom.position.set(0, -0.098, 0.035); g.add(guardBottom);
  const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.032, 0.014), neon);
  trigger.position.set(0, -0.072, 0.045); trigger.rotation.x = -0.3; g.add(trigger);

  if (type === 'smg') {
    addBevelBox(g, 0.092, 0.105, 0.30, metal, 0, 0, -0.01, 0.012);
    addRail(g, 0.24, 0.06, 0.10, dark);
    for (const sx of [-0.048, 0.048]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.018, 0.2), neon);
      strip.position.set(sx, 0.016, -0.02); g.add(strip);
    }
    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.19, 18), dark);
    suppressor.rotation.x = Math.PI / 2; suppressor.position.set(0, 0.02, -0.25); g.add(suppressor);
    const supRing = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.004, 8, 18), neon);
    supRing.position.set(0, 0.02, -0.33); g.add(supRing);
    addBevelBox(g, 0.042, 0.24, 0.052, dark, 0, -0.15, -0.065, 0.005).rotation.x = 0.08;
    for (const sx of [-0.026, 0.026]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.22, 10), metal);
      rod.rotation.x = Math.PI / 2; rod.position.set(sx, 0.01, 0.23); g.add(rod);
    }
    addBevelBox(g, 0.072, 0.095, 0.028, gripMat, 0, -0.005, 0.34, 0.006);
    addBevelBox(g, 0.048, 0.018, 0.065, dark, 0, 0.078, 0.03, 0.004);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 10), neon); dot.position.set(0, 0.105, 0.03); g.add(dot);
  } else if (type === 'shotgun') {
    addBevelBox(g, 0.122, 0.125, 0.36, metal, 0, 0, 0, 0.014);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.029, 0.48, 18), dark);
    barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.032, -0.38); g.add(barrel);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.42, 16), metal);
    tube.rotation.x = Math.PI / 2; tube.position.set(0, -0.02, -0.35); g.add(tube);
    for (let i = 0; i < 4; i++) {
      addBevelBox(g, 0.114, 0.088, 0.036, wood, 0, -0.025, -0.21 - i * 0.042, 0.008);
    }
    const stock = addBevelBox(g, 0.084, 0.11, 0.24, wood, 0, -0.03, 0.28, 0.012);
    stock.rotation.x = -0.1;
    addBevelBox(g, 0.086, 0.12, 0.03, gripMat, 0, -0.04, 0.4, 0.008);
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 });
    for (let i = 0; i < 4; i++) {
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.06, 10), shellMat);
      sh.position.set(-0.068, 0.01, 0.04 - i * 0.03); g.add(sh);
    }
    const muzzle = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.006, 8, 18), neon);
    muzzle.position.set(0, 0.032, -0.62); g.add(muzzle);
  } else if (type === 'sniper') {
    addBevelBox(g, 0.098, 0.115, 0.50, metal, 0, 0, 0.01, 0.012);
    addRail(g, 0.34, 0.064, 0.15, dark);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.021, 0.68, 18), dark);
    barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.026, -0.58); g.add(barrel);
    addBevelBox(g, 0.048, 0.046, 0.11, metal, 0, 0.026, -0.92, 0.006);
    for (const sx of [-0.025, 0.025]) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.024, 0.065), neon);
      slot.position.set(sx, 0.026, -0.92); g.add(slot);
    }
    addOpticScope(g, 0.145, 0.0, 0.032, 0.36, dark, metal, neon);
    for (const sx of [-0.038, 0.038]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 0.22, 10), metal);
      leg.rotation.x = Math.PI / 2 + 0.15; leg.position.set(sx, -0.055, -0.45); g.add(leg);
    }
    addBevelBox(g, 0.05, 0.14, 0.09, dark, 0, -0.10, -0.11, 0.006);
    addBevelBox(g, 0.072, 0.115, 0.28, metal, 0, -0.01, 0.36, 0.01);
    addBevelBox(g, 0.078, 0.032, 0.14, gripMat, 0, 0.058, 0.34, 0.008);
  } else if (type === 'dmr') {
    addBevelBox(g, 0.102, 0.118, 0.44, metal, 0, 0, 0, 0.012);
    addRail(g, 0.36, 0.066, 0.14, dark);
    addBevelBox(g, 0.082, 0.082, 0.28, dark, 0, 0.01, -0.34, 0.01);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.018, 0.32, 16), metal);
    barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.025, -0.58); g.add(barrel);
    addOpticScope(g, 0.132, 0.02, 0.026, 0.24, dark, metal, neon);
    for (const sx of [-0.054, 0.054]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.018, 0.28), neon);
      strip.position.set(sx, 0.02, -0.08); g.add(strip);
    }
    addBevelBox(g, 0.05, 0.155, 0.075, dark, 0, -0.11, -0.12, 0.006).rotation.x = 0.14;
    addBevelBox(g, 0.076, 0.11, 0.24, dark, 0, -0.015, 0.32, 0.01);
  } else if (type === 'lmg') {
    addBevelBox(g, 0.14, 0.14, 0.46, metal, 0, 0, 0, 0.014);
    addRail(g, 0.34, 0.078, 0.12, dark);
    addBevelBox(g, 0.112, 0.102, 0.34, dark, 0, 0.01, -0.38, 0.012);
    for (let i = 0; i < 4; i++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.024, 0.032), neon);
      vent.position.set(0, 0.022, -0.26 - i * 0.068); g.add(vent);
    }
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.28, 18), metal);
    barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.025, -0.64); g.add(barrel);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.11, 24), dark);
    drum.rotation.x = Math.PI / 2; drum.position.set(0, -0.13, -0.12); g.add(drum);
    const drumGlow = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.008, 10, 24), neon);
    drumGlow.position.set(0, -0.13, -0.175); g.add(drumGlow);
    addBevelBox(g, 0.036, 0.028, 0.18, metal, 0, 0.12, -0.04, 0.006);
    addBevelBox(g, 0.09, 0.12, 0.24, metal, 0, -0.01, 0.34, 0.012);
  } else {
    addBevelBox(g, 0.108, 0.125, 0.42, metal, 0, 0, 0, 0.012);
    addRail(g, 0.36, 0.072, 0.14, dark);
    for (const sx of [-0.056, 0.056]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.02, 0.30), neon);
      strip.position.set(sx, 0.015, -0.05); g.add(strip);
    }
    addBevelBox(g, 0.086, 0.09, 0.24, dark, 0, 0.005, -0.32, 0.01);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.019, 0.22, 16), metal);
    barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.025, -0.5); g.add(barrel);
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.026, 0.1, 16), dark);
    muzzle.rotation.x = Math.PI / 2; muzzle.position.set(0, 0.025, -0.62); g.add(muzzle);
    const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.005, 8, 18), neon);
    muzzleRing.position.set(0, 0.025, -0.65); g.add(muzzleRing);
    addBevelBox(g, 0.058, 0.018, 0.09, dark, 0, 0.095, 0.04, 0.004);
    addBevelBox(g, 0.056, 0.008, 0.06, dark, 0, 0.145, 0.04, 0.003);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.007, 10, 10), new THREE.MeshBasicMaterial({ color: 0xff2e63 }));
    dot.position.set(0, 0.12, 0.04); g.add(dot);
    addBevelBox(g, 0.054, 0.18, 0.078, dark, 0, -0.12, -0.12, 0.006).rotation.x = 0.22;
    addBevelBox(g, 0.074, 0.11, 0.20, metal, 0, -0.015, 0.28, 0.01);
  }

  if (withArm) addFirstPersonArm(g, dark, metal);
  return g;
}

// ========= 細化人物建模（頭盔/耳機/天線/胸甲/彈匣袋/護肘/腿包/護膝/戰術靴） =========
function createCharacterMesh(colorHex, ownerId, displayName = '對手') {
  const group = new THREE.Group();
  const armorMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.32, metalness: 0.5 });
  const darkMat = new THREE.MeshStandardMaterial({ map: TEX_GUN_DARK, roughness: 0.65, metalness: 0.3 });
  const trimMat = new THREE.MeshStandardMaterial({ map: TEX_GUN_METAL, roughness: 0.4, metalness: 0.68 });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x00ffff, emissive: 0x00d2ff, emissiveIntensity: 1.0 });

  addBevelBox(group, 0.56, 0.68, 0.32, darkMat, 0, 1.1, 0, 0.03);
  addBevelBox(group, 0.64, 0.44, 0.40, armorMat, 0, 1.2, 0, 0.03);
  addBevelBox(group, 0.18, 0.18, 0.06, visorMat, 0, 1.22, -0.21, 0.012);
  for (const px of [-0.19, 0, 0.19]) {
    addBevelBox(group, 0.13, 0.14, 0.07, trimMat, px, 0.96, -0.21, 0.012);
  }
  addBevelBox(group, 0.62, 0.12, 0.38, trimMat, 0, 0.78, 0, 0.015);
  addBevelBox(group, 0.10, 0.14, 0.16, darkMat, -0.34, 0.78, 0.02, 0.012);
  addBevelBox(group, 0.10, 0.14, 0.16, darkMat, 0.34, 0.78, 0.02, 0.012);
  addBevelBox(group, 0.42, 0.44, 0.22, trimMat, 0, 1.18, 0.24, 0.025);
  addBevelBox(group, 0.26, 0.06, 0.04, visorMat, 0, 1.32, 0.36, 0.008);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.48, 8), trimMat);
  antenna.position.set(-0.16, 1.62, 0.26); group.add(antenna);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.12, 12), darkMat);
  neck.position.y = 1.46; group.add(neck);
  const head = addBevelBox(group, 0.34, 0.34, 0.34, darkMat, 0, 1.66, 0, 0.03); head.userData.isHead = true;
  const helmet = addBevelBox(group, 0.42, 0.24, 0.42, armorMat, 0, 1.77, 0.01, 0.035); helmet.userData.isHead = true;
  const visor = addBevelBox(group, 0.36, 0.11, 0.08, visorMat, 0, 1.68, -0.18, 0.015); visor.userData.isHead = true;
  for (const ex of [-0.21, 0.21]) {
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.07, 14), trimMat);
    ear.rotation.z = Math.PI / 2; ear.position.set(ex, 1.68, 0.02); ear.userData.isHead = true; group.add(ear);
  }

  const leftArm = new THREE.Group(); leftArm.position.set(-0.44, 1.12, 0);
  addBevelBox(leftArm, 0.19, 0.58, 0.19, darkMat, 0, 0, 0, 0.022);
  addBevelBox(leftArm, 0.27, 0.22, 0.27, armorMat, 0, 0.22, 0, 0.028);
  addBevelBox(leftArm, 0.22, 0.20, 0.22, trimMat, 0, -0.16, 0, 0.02);
  group.add(leftArm);

  const rightArm = new THREE.Group(); rightArm.position.set(0.44, 1.12, 0);
  addBevelBox(rightArm, 0.19, 0.58, 0.19, darkMat, 0, 0, 0, 0.022);
  addBevelBox(rightArm, 0.27, 0.22, 0.27, armorMat, 0, 0.22, 0, 0.028);
  const enemyGun = buildWeaponModel('rifle', false);
  enemyGun.scale.set(0.72, 0.72, 0.72); enemyGun.position.set(0, -0.18, -0.26); rightArm.add(enemyGun);
  group.add(rightArm);

  const leftLeg = new THREE.Group(); leftLeg.position.set(-0.18, 0.36, 0);
  addBevelBox(leftLeg, 0.21, 0.70, 0.23, darkMat, 0, 0, 0, 0.022);
  addBevelBox(leftLeg, 0.24, 0.14, 0.28, armorMat, 0, 0.05, -0.02, 0.018);
  addBevelBox(leftLeg, 0.08, 0.16, 0.14, trimMat, -0.13, 0.18, 0, 0.012);
  addBevelBox(leftLeg, 0.25, 0.18, 0.34, trimMat, 0, -0.28, -0.04, 0.022);
  group.add(leftLeg);

  const rightLeg = new THREE.Group(); rightLeg.position.set(0.18, 0.36, 0);
  addBevelBox(rightLeg, 0.21, 0.70, 0.23, darkMat, 0, 0, 0, 0.022);
  addBevelBox(rightLeg, 0.24, 0.14, 0.28, armorMat, 0, 0.05, -0.02, 0.018);
  addBevelBox(rightLeg, 0.25, 0.18, 0.34, trimMat, 0, -0.28, -0.04, 0.022);
  group.add(rightLeg);

  const nameplate = createNameplate(displayName);
  group.add(nameplate);
  group.userData = { ownerId, leftArm, leftLeg, rightLeg, nameplate, walkPhase: 0 };
  group.traverse(child => { if (child.isMesh) child.userData.ownerId = ownerId; });
  return group;
}

function animateCharacterLimbs(mesh, prevPos, dt) {
  const moved = mesh.position.distanceTo(prevPos), d = mesh.userData;
  if (moved > 0.008) {
    d.walkPhase += dt * 12;
    d.leftLeg.rotation.x = Math.sin(d.walkPhase) * 0.5;
    d.rightLeg.rotation.x = -Math.sin(d.walkPhase) * 0.5;
    d.leftArm.rotation.x = -Math.sin(d.walkPhase) * 0.4;
  } else {
    d.leftLeg.rotation.x = THREE.MathUtils.lerp(d.leftLeg.rotation.x, 0, dt * 10);
    d.rightLeg.rotation.x = THREE.MathUtils.lerp(d.rightLeg.rotation.x, 0, dt * 10);
    d.leftArm.rotation.x = THREE.MathUtils.lerp(d.leftArm.rotation.x, 0, dt * 10);
  }
  prevPos.copy(mesh.position);
}

// ========= 第一人稱武器掛載 =========
scene.add(camera);
const gunHolder = new THREE.Group();
const GUN_BASE_POS = new THREE.Vector3(0.28, -0.25, -0.46);
gunHolder.position.copy(GUN_BASE_POS);
camera.add(gunHolder);

const muzzleFlash = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), new THREE.MeshBasicMaterial({ color: 0x00ffff }));
muzzleFlash.position.set(0, 0.025, -0.78); muzzleFlash.visible = false;
gunHolder.add(muzzleFlash);

const weaponMeshes = {};
ALL_WEAPON_IDS.forEach(id => {
  const m = buildWeaponModel(id, true);
  m.visible = false;
  gunHolder.add(m);
  weaponMeshes[id] = m;
});

let currentWeapon = selectedLoadout[0] || 'rifle';
const weaponAmmo = {};
ALL_WEAPON_IDS.forEach(id => { weaponAmmo[id] = WEAPONS[id].maxAmmo; });
let isScoped = false, lastShotAt = 0, isReloading = false, gunRecoil = 0;

const ammoEl = document.getElementById('ammo'), maxAmmoEl = document.getElementById('maxAmmo');
const reloadTipEl = document.getElementById('reloadTip'), scopeOverlay = document.getElementById('scopeOverlay');
const weaponBarEl = document.getElementById('weaponBar');

function renderWeaponBar() {
  weaponBarEl.innerHTML = selectedLoadout.map((id, idx) =>
    `<div class="w-slot ${id === currentWeapon ? 'active' : ''}" data-w="${id}">[${idx + 1}] ${WEAPONS[id].name}</div>`
  ).join('');
  weaponBarEl.querySelectorAll('.w-slot').forEach(el => {
    el.addEventListener('click', (e) => { e.stopPropagation(); if (isPlaying) switchWeapon(el.dataset.w); });
  });
}

function setScope(on) {
  isScoped = !!(WEAPONS[currentWeapon] && WEAPONS[currentWeapon].canScope) && on && isPlaying && !isSpectating;
  camera.fov = isScoped ? 28 : 75; camera.updateProjectionMatrix();
  scopeOverlay.style.display = isScoped ? 'block' : 'none';
  crosshairEl.style.display = isScoped ? 'none' : 'block';
  gunHolder.visible = !isScoped && !isSpectating;
}

function updateAmmoUI() {
  ammoEl.textContent = weaponAmmo[currentWeapon];
  maxAmmoEl.textContent = WEAPONS[currentWeapon].maxAmmo;
}

function switchWeapon(type) {
  if (!WEAPONS[type] || !selectedLoadout.includes(type) || isReloading || isSpectating) return;
  currentWeapon = type; setScope(false);
  ALL_WEAPON_IDS.forEach(id => { weaponMeshes[id].visible = (id === type); });
  muzzleFlash.material.color.setHex(WEAPONS[type].color);
  muzzleFlash.position.z = (type === 'sniper') ? -0.96 : (type === 'smg' ? -0.35 : -0.74);
  renderWeaponBar(); updateAmmoUI();
  const mobScopeBtn = document.getElementById('mobScope');
  if (mobScopeBtn) mobScopeBtn.style.display = WEAPONS[type].canScope ? 'flex' : 'none';
  showToast(`切換：${WEAPONS[type].name}`, '#00ffff', 700);
}

function reload() {
  const w = WEAPONS[currentWeapon];
  if (isReloading || isSpectating || weaponAmmo[currentWeapon] === w.maxAmmo) return;
  setScope(false); isReloading = true; sfx.reload(); reloadTipEl.textContent = '(換彈中...)';
  setTimeout(() => {
    weaponAmmo[currentWeapon] = w.maxAmmo;
    updateAmmoUI(); reloadTipEl.textContent = ''; isReloading = false;
  }, w.reloadMs);
}

renderLoadoutModal();
renderWeaponBar();
switchWeapon(selectedLoadout[0]);

function startGame() {
  myNickname = getCleanNickname();
  hp = 100; matchEnded = false; isSpectating = false; killStreak = 0; killFeedEl.innerHTML = '';
  spectateBanner.style.display = 'none'; hubBadgeWidget.style.display = 'none';
  currentWeapon = selectedLoadout[0];
  ALL_WEAPON_IDS.forEach(id => { weaponAmmo[id] = WEAPONS[id].maxAmmo; weaponMeshes[id].visible = (id === currentWeapon); });
  gunHolder.visible = true; enterHostBtn.style.display = 'none'; pauseOverlay.style.display = 'none';
  renderWeaponBar(); updateHpUI(); updateAmmoUI(); updateScoreboard();
  document.getElementById('ui').style.display = 'none';
  document.getElementById('hud').style.display = 'block';
  isPlaying = true;
  if (isMobile) {
    pauseActions.style.display = 'flex';
    pauseActions.style.bottom = 'auto'; pauseActions.style.top = '16px';
    pauseActions.style.left = 'auto'; pauseActions.style.right = '16px';
    pauseActions.style.transform = 'none';
  } else if (renderer.domElement.requestPointerLock) {
    try { const r = renderer.domElement.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {}
  }
}

enterHostBtn.addEventListener('click', () => { if (gameMode === 'mp' && !isPlaying) startGame(); });

window.addEventListener('contextmenu', (e) => e.preventDefault());
renderer.domElement.addEventListener('mousedown', (e) => {
  if (settingsModal.style.display === 'flex' || loadoutModal.style.display === 'flex' || matchOverModal.style.display === 'flex' || pauseOverlay.style.display === 'flex') return;
  if (e.button === 2 && isPlaying && WEAPONS[currentWeapon].canScope && !isSpectating) {
    setScope(!isScoped);
  } else if (e.button === 0 && isPlaying) {
    isMouseDragging = true; lastMouseX = e.clientX; lastMouseY = e.clientY;
    if (document.pointerLockElement !== renderer.domElement && renderer.domElement.requestPointerLock) {
      try { const r = renderer.domElement.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {}
    }
    if (!isSpectating) { isFiring = true; shoot(); }
  }
});
window.addEventListener('mouseup', (e) => { if (e.button === 0) { isFiring = false; isMouseDragging = false; } });
document.addEventListener('mousemove', (e) => {
  if (!isPlaying || isSpectating) return;
  const z = isScoped ? 0.35 : 1.0;
  if (document.pointerLockElement === renderer.domElement) {
    yaw -= e.movementX * 0.0025 * sensitivity * z;
    pitch = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, pitch - e.movementY * 0.0025 * sensitivity * z));
  } else if (isMouseDragging) {
    yaw -= (e.clientX - lastMouseX) * 0.004 * sensitivity * z;
    pitch = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, pitch - (e.clientY - lastMouseY) * 0.004 * sensitivity * z));
    lastMouseX = e.clientX; lastMouseY = e.clientY;
  }
});
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Space' && isGrounded && isPlaying && !isSpectating) { vy = 7.5; isGrounded = false; }
  if (e.code === 'KeyR' && isPlaying) reload();
  if (isPlaying && e.code === 'Digit1' && selectedLoadout[0]) switchWeapon(selectedLoadout[0]);
  if (isPlaying && e.code === 'Digit2' && selectedLoadout[1]) switchWeapon(selectedLoadout[1]);
  if (isPlaying && e.code === 'Digit3' && selectedLoadout[2]) switchWeapon(selectedLoadout[2]);
});
window.addEventListener('keyup', (e) => keys[e.code] = false);

document.addEventListener('pointerlockchange', () => {
  const locked = (document.pointerLockElement === renderer.domElement);
  if (!locked) isFiring = false;
  if (isMobile) return;
  if (isPlaying && !matchEnded && settingsModal.style.display !== 'flex') {
    pauseOverlay.style.display = locked ? 'none' : 'flex';
  }
});

document.getElementById('resumeBtn').addEventListener('click', () => {
  pauseOverlay.style.display = 'none';
  if (isPlaying && !isMobile && renderer.domElement.requestPointerLock) {
    try { const r = renderer.domElement.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {}
  }
});
document.getElementById('pauseSettingsBtn').addEventListener('click', () => { pauseOverlay.style.display = 'none'; openSettings(); });
document.getElementById('pauseExitBtn').addEventListener('click', () => { pauseOverlay.style.display = 'none'; exitToLobby(); });

// ========= AI 系統（含重生倒數） =========
const bots = [];
function clearBots() { while (bots.length > 0) scene.remove(bots.pop().mesh); }
function respawnBotEntity(bot) {
  bot.hp = 100; bot.isDead = false; bot.respawnAt = 0; bot.weapon = 'rifle';
  bot.mesh.visible = true;
  updateNameplate(bot.mesh.userData.nameplate, bot.hp);
  const sp = findSafeSpawn(); bot.mesh.position.set(sp.x, 0, sp.z); bot.prevPos.copy(bot.mesh.position);
  updateScoreboard();
}
function killBotEntity(bot) {
  bot.isDead = true; bot.hp = 0; bot.mesh.visible = false;
  bot.respawnAt = performance.now() + BOT_RESPAWN_MS;
  updateScoreboard();
}

function startBotMode(count) {
  clearBots(); clearTargets();
  gameMode = count === 1 ? 'bot1v1' : 'botffa';
  const cfg = BOT_CONFIGS[document.getElementById('botDiff').value] || BOT_CONFIGS.normal;
  const botNames = count === 1 ? ['AI 特工'] : ['AI 紅蜂', 'AI 橘影', 'AI 紫電'];
  for (let i = 0; i < count; i++) {
    const id = `bot_${i}`, mesh = createCharacterMesh(ENEMY_COLORS[i % ENEMY_COLORS.length], id, botNames[i]);
    scene.add(mesh);
    const bot = {
      id, name: botNames[i], cssColor: ENEMY_CSS[i % ENEMY_CSS.length],
      mesh, prevPos: new THREE.Vector3(), hp: 100, score: 0, isDead: false, respawnAt: 0,
      weapon: 'rifle', shootCd: 0.5 + Math.random() * 0.6,
      strafeDir: Math.random() < 0.5 ? -1 : 1, strafeTimer: 0.8, cfg
    };
    respawnBotEntity(bot); bots.push(bot);
  }
  score = 0; hp = 100;
  timerBoxEl.style.display = 'none';
  document.getElementById('scoreboard').style.display = 'block';
  document.getElementById('roomInfo').style.display = 'block';
  document.getElementById('myId').textContent = count === 1 ? '1v1 AI' : '4人 AI 混戰';
  playerPos.set(0, PLAYER_EYE_HEIGHT, 20);
  startGame();
  showToast(count === 1 ? '1v1 AI 對戰開始！' : '🔥 4 人大混戰開始！', '#ff9f43', 1500);
}

function updateBotsAI(dt, now) {
  if ((gameMode !== 'bot1v1' && gameMode !== 'botffa') || !isPlaying || matchEnded) return;
  for (const bot of bots) {
    if (bot.isDead) {
      if (now >= bot.respawnAt) respawnBotEntity(bot);
      continue;
    }
    const pos = bot.mesh.position;
    let target = { kind: 'player', pos: playerPos, dist: isSpectating ? 999 : Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z) };
    if (gameMode === 'botffa') {
      for (const other of bots) {
        if (other === bot || other.isDead) continue;
        const d = Math.hypot(other.mesh.position.x - pos.x, other.mesh.position.z - pos.z);
        if (d < target.dist) target = { kind: 'bot', ref: other, pos: other.mesh.position, dist: d };
      }
    }
    if (target.dist > 500) continue;

    const dist = target.dist;
    const toTarget = new THREE.Vector3(target.pos.x - pos.x, 0, target.pos.z - pos.z);
    if (dist < 10) bot.weapon = 'shotgun';
    else if (dist > 24) bot.weapon = 'sniper';
    else bot.weapon = 'rifle';

    let targetHeal = null;
    if (bot.hp <= 45) {
      let bestDist = Infinity;
      for (const p of pickups) {
        if (p.type === 'heal' && p.active) {
          const d = Math.hypot(p.x - pos.x, p.z - pos.z);
          if (d < bestDist) { bestDist = d; targetHeal = p; }
        }
      }
    }

    const move = new THREE.Vector3();
    if (targetHeal) {
      const toHeal = new THREE.Vector3(targetHeal.x - pos.x, 0, targetHeal.z - pos.z);
      bot.mesh.rotation.y = Math.atan2(-toHeal.x, -toHeal.z); move.copy(toHeal).normalize();
      if (Math.hypot(pos.x - targetHeal.x, pos.z - targetHeal.z) < 1.6) {
        targetHeal.active = false; targetHeal.mesh.visible = false; targetHeal.respawnAt = now + 12000;
        bot.hp = Math.min(100, bot.hp + 30); updateNameplate(bot.mesh.userData.nameplate, bot.hp); sfx.pickup();
      }
    } else {
      bot.mesh.rotation.y = Math.atan2(-toTarget.x, -toTarget.z);
      bot.strafeTimer -= dt;
      if (bot.strafeTimer <= 0) { bot.strafeDir = Math.random() < 0.5 ? -1 : 1; bot.strafeTimer = 0.8 + Math.random() * 1.2; }
      if (bot.weapon === 'shotgun' && dist > 6) move.copy(toTarget).normalize();
      else if (dist > 14 && bot.weapon !== 'sniper') move.copy(toTarget).normalize();
      else if (dist < 6 && bot.weapon !== 'shotgun') move.copy(toTarget).normalize().multiplyScalar(-0.7);
      const rightVec = new THREE.Vector3(-toTarget.z, 0, toTarget.x).normalize();
      move.addScaledVector(rightVec, bot.strafeDir * 0.65);
    }

    if (move.lengthSq() > 0.001) {
      move.normalize().multiplyScalar(bot.cfg.speed * (targetHeal ? 1.15 : 1.0) * dt);
      pos.add(move); resolveCollisions(pos, pos.y);
      pos.x = Math.max(-38, Math.min(38, pos.x)); pos.z = Math.max(-38, Math.min(38, pos.z));
    }
    pos.y = THREE.MathUtils.lerp(pos.y, getGroundHeight(pos.x, pos.z, pos.y), Math.min(1, dt * 12));
    animateCharacterLimbs(bot.mesh, bot.prevPos, dt);

    bot.shootCd -= dt;
    if (bot.shootCd <= 0 && dist < 38 && !targetHeal) {
      const origin = new THREE.Vector3(pos.x, pos.y + 1.35, pos.z);
      const aimPos = target.kind === 'player' ? playerPos : new THREE.Vector3(target.pos.x, target.pos.y + 1.35, target.pos.z);
      const dir = aimPos.clone().sub(origin).normalize();
      const wallHits = new THREE.Raycaster(origin, dir, 0, dist).intersectObjects(obstacles, false);

      if (wallHits.length === 0) {
        let cdMult = 1.0, dmgMult = 1.0, accBonus = 0, pellets = 1, spread = 1.8, laserColor = 0xff3f34;
        if (bot.weapon === 'shotgun') { cdMult = 1.45; dmgMult = 0.55; accBonus = 0.1; pellets = 4; spread = 2.6; laserColor = 0xff9f43; }
        else if (bot.weapon === 'sniper') { cdMult = 1.9; dmgMult = 2.1; accBonus = 0.12; pellets = 1; spread = 1.2; laserColor = 0xff2e63; }
        bot.shootCd = bot.cfg.fireRate * cdMult * (0.85 + Math.random() * 0.4);
        playRemoteShootSfx(origin.toArray(), bot.weapon);

        let totalDmg = 0;
        for (let i = 0; i < pellets; i++) {
          const hit = Math.random() < Math.min(0.85, bot.cfg.accuracy + accBonus);
          const endPos = hit ? aimPos.clone() : aimPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * spread, (Math.random() - 0.5) * 1.1, (Math.random() - 0.5) * spread));
          spawnLaser(origin, endPos, laserColor); spawnSparks(endPos, laserColor, pellets > 1 ? 2 : 5);
          if (hit) totalDmg += Math.round(bot.cfg.damage * dmgMult);
        }

        if (totalDmg > 0) {
          if (target.kind === 'player' && !isSpectating) {
            sfx.hurt(); flashHit(); hp -= totalDmg;
            if (hp <= 0) {
              bot.score += 1; updateScoreboard(); addKillFeed(bot.name, myNickname, bot.weapon, false, false);
              if (bot.score >= WIN_SCORE) checkMatchWinner(bot.name); else startSpectate(bot.id, bot.name);
            } else updateHpUI();
          } else if (target.kind === 'bot') {
            const other = target.ref; other.hp -= totalDmg; updateNameplate(other.mesh.userData.nameplate, other.hp);
            if (other.hp <= 0) {
              bot.score += 1; addKillFeed(bot.name, other.name, bot.weapon, false, false);
              if (bot.score >= WIN_SCORE) checkMatchWinner(bot.name); else killBotEntity(other);
            }
          }
        }
      } else { bot.shootCd = 0.25; }
    }
  }
}

document.getElementById('botBtn').addEventListener('click', () => startBotMode(1));
document.getElementById('ffaBotBtn').addEventListener('click', () => startBotMode(3));

// ========= 多人連線 =========
let peer = null, isHost = false, hostConn = null;
const clientConns = new Map(), remotePlayers = new Map(), lobbyPlayers = new Map();
let myPeerId = '';

function renderLobbyPlayers() {
  const el = document.getElementById('lobbyPlayerList'); if (!el || !isHost) return;
  const names = [myNickname + ' (房主)', ...Array.from(lobbyPlayers.values())];
  el.style.display = 'block'; el.textContent = `房內玩家 (${names.length})：${names.join('、')}`;
}
function getOrCreateRemotePlayer(id, name = '玩家') {
  if (remotePlayers.has(id)) {
    const rp = remotePlayers.get(id);
    if (name && rp.name !== name) { rp.name = name; rp.mesh.userData.nameplate.userData.name = name; updateNameplate(rp.mesh.userData.nameplate, rp.hp); }
    return rp;
  }
  const idx = remotePlayers.size % ENEMY_COLORS.length, mesh = createCharacterMesh(ENEMY_COLORS[idx], id, name);
  scene.add(mesh);
  const rp = { id, name, mesh, targetPos: new THREE.Vector3(0, 0, -13), targetYaw: 0, prevPos: new THREE.Vector3(0, 0, -13), score: 0, hp: 100, cssColor: ENEMY_CSS[idx] };
  remotePlayers.set(id, rp); updateScoreboard(); return rp;
}
function removeRemotePlayer(id) { const rp = remotePlayers.get(id); if (rp) { scene.remove(rp.mesh); remotePlayers.delete(id); } updateScoreboard(); }
function clearRemotePlayers() { for (const rp of remotePlayers.values()) scene.remove(rp.mesh); remotePlayers.clear(); }

function sendNet(msg) {
  const payload = { ...msg, from: myPeerId };
  if (isHost) { for (const c of clientConns.values()) if (c.open) c.send(payload); }
  else if (hostConn && hostConn.open) hostConn.send(payload);
}

function handleNetData(data) {
  const from = data.from; if (!from || from === myPeerId) return;
  if (isHost) { for (const [cid, c] of clientConns.entries()) if (cid !== from && c.open) c.send(data); }
  if (data.type === 'state') {
    const rp = getOrCreateRemotePlayer(from, data.name);
    rp.targetPos.set(data.x, data.y - PLAYER_EYE_HEIGHT, data.z); rp.targetYaw = data.yaw;
    rp.hp = data.hp ?? 100; rp.mesh.visible = (rp.hp > 0);
    updateNameplate(rp.mesh.userData.nameplate, rp.hp);
    if (isHost && data.name && lobbyPlayers.get(from) !== data.name) { lobbyPlayers.set(from, data.name); renderLobbyPlayers(); }
  } else if (data.type === 'shoot') {
    spawnLaser(new THREE.Vector3().fromArray(data.start), new THREE.Vector3().fromArray(data.end), 0xff3f34);
    spawnSparks(new THREE.Vector3().fromArray(data.end), 0xff3f34, 6);
    playRemoteShootSfx(data.start, data.weapon || 'rifle');
    if (data.targetId === myPeerId && data.damage > 0 && !matchEnded && !isSpectating) {
      sfx.hurt(); flashHit(); hp -= data.damage;
      if (hp <= 0) {
        const killerName = data.shooter || '對手', wType = data.weapon || 'rifle';
        addKillFeed(killerName, myNickname, wType, !!data.headshot, false);
        const killerRp = remotePlayers.get(from); if (killerRp) killerRp.score += 1;
        updateScoreboard();
        sendNet({ type: 'kill', killerId: from, killer: killerName, victimId: myPeerId, victim: myNickname, weapon: wType, headshot: !!data.headshot });
        if (killerRp && killerRp.score >= WIN_SCORE) checkMatchWinner(killerName); else startSpectate(from, killerName);
      } else updateHpUI();
    }
  } else if (data.type === 'kill') {
    const isMyKill = (data.killerId === myPeerId);
    if (isMyKill) { score += 1; sfx.hit(); registerKillStreak(); showToast(`淘汰 ${data.victim}！ +1 分`, '#00ffcc', 1200); }
    else { const rp = remotePlayers.get(data.killerId); if (rp) rp.score += 1; }
    if (data.victimId && data.victimId !== myPeerId) { const vRp = remotePlayers.get(data.victimId); if (vRp) { vRp.hp = 0; vRp.mesh.visible = false; } }
    updateScoreboard(); addKillFeed(data.killer, data.victim, data.weapon || 'rifle', !!data.headshot, isMyKill); checkMatchWinner();
  } else if (data.type === 'pickup') {
    const p = pickups.find(item => item.id === data.id);
    if (p) { p.active = false; p.mesh.visible = false; p.respawnAt = performance.now() + 12000; }
  } else if (data.type === 'map') {
    if (data.mapId && data.mapId !== currentMapId) {
      loadMap(data.mapId); mapSelect.value = data.mapId;
      if (isPlaying) showToast(`房主已切換地圖：${data.mapId === 'skydeck' ? '立體天台 (白天)' : '霓虹競技場 (黑夜)'}`, '#00ffff', 1200);
    }
  } else if (data.type === 'rematch') resetMatchState();
  else if (data.type === 'leave') { removeRemotePlayer(from); lobbyPlayers.delete(from); renderLobbyPlayers(); }
}

document.getElementById('hostBtn').addEventListener('click', () => {
  myNickname = getCleanNickname(); statusMsg.textContent = '建立混戰房間中...';
  const shortCode = Math.floor(1000 + Math.random() * 9000).toString();
  isHost = true; peer = new Peer(ROOM_PREFIX + shortCode);
  peer.on('open', (id) => {
    myPeerId = id; gameMode = 'mp';
    document.getElementById('myId').textContent = `${shortCode} (混戰)`;
    statusMsg.innerHTML = `混戰房號：<b style="font-size:22px; color:#0ff;">${shortCode}</b><br>把房號告訴朋友後，點下方按鈕進入遊戲！`;
    enterHostBtn.style.display = 'inline-block'; timerBoxEl.style.display = 'none';
    document.getElementById('scoreboard').style.display = 'block';
    document.getElementById('roomInfo').style.display = 'block'; renderLobbyPlayers();
  });
  peer.on('error', () => { statusMsg.textContent = '房號重複或連線錯誤，請再試一次！'; });
  peer.on('connection', (conn) => {
    conn.on('open', () => {
      clientConns.set(conn.peer, conn); lobbyPlayers.set(conn.peer, '新玩家'); renderLobbyPlayers();
      conn.send({ type: 'map', mapId: currentMapId, from: myPeerId });
      if (isPlaying) showToast('有新玩家加入混戰！', '#00ffcc', 1200);
      else statusMsg.innerHTML = `混戰房號：<b style="font-size:22px; color:#0ff;">${shortCode}</b><br>目前已有 <b style="color:#00e676;">${clientConns.size}</b> 位朋友連線！`;
    });
    conn.on('data', (data) => handleNetData(data));
    conn.on('close', () => {
      clientConns.delete(conn.peer); lobbyPlayers.delete(conn.peer); renderLobbyPlayers();
      removeRemotePlayer(conn.peer); sendNet({ type: 'leave', from: conn.peer });
    });
  });
});

document.getElementById('joinBtn').addEventListener('click', () => {
  const shortCode = document.getElementById('joinId').value.trim(); if (!shortCode) return;
  myNickname = getCleanNickname(); statusMsg.textContent = '加入混戰中...';
  isHost = false; peer = new Peer();
  peer.on('open', (id) => {
    myPeerId = id; hostConn = peer.connect(ROOM_PREFIX + shortCode);
    hostConn.on('open', () => {
      gameMode = 'mp'; mapSelect.disabled = true;
      document.getElementById('myId').textContent = `${shortCode} (混戰)`;
      timerBoxEl.style.display = 'none';
      document.getElementById('scoreboard').style.display = 'block';
      document.getElementById('roomInfo').style.display = 'block'; startGame();
    });
    hostConn.on('data', (data) => handleNetData(data));
    hostConn.on('close', () => { if (isPlaying && gameMode === 'mp') { showToast('房主已關閉房間！', '#ff5252', 2000); setTimeout(exitToLobby, 1600); } });
  });
});

// ========= 靶場 =========
let rangeTimeLeft = 60, rangeTimerInterval = null;
const targets = [];
function createTargetMesh(isMoving = false) {
  const group = new THREE.Group();
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.12, 24), new THREE.MeshStandardMaterial({ color: isMoving ? 0x00d2ff : 0xff3f34, emissive: isMoving ? 0x005577 : 0x550000 }));
  outer.rotation.x = Math.PI / 2;
  const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 24), new THREE.MeshStandardMaterial({ color: 0xffffff })); mid.rotation.x = Math.PI / 2;
  const bullseye = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 24), new THREE.MeshStandardMaterial({ color: 0xffeb3b, emissive: 0xaa8800 })); bullseye.rotation.x = Math.PI / 2;
  group.add(outer, mid, bullseye); group.userData.isMoving = isMoving; return group;
}
function placeTargetRandomly(target) {
  let x = 0, z = 0;
  for (let i = 0; i < 30; i++) {
    x = (Math.random() - 0.5) * 60; z = (Math.random() - 0.5) * 60;
    if (!colliders.some(c => Math.abs(x - c.x) < c.hx + 1.5 && Math.abs(z - c.z) < c.hz + 1.5) && Math.hypot(playerPos.x - x, playerPos.z - z) >= 5) break;
  }
  const y = 1.6 + Math.random() * 2.2; target.position.set(x, y, z); target.lookAt(playerPos.x, y, playerPos.z);
  if (target.userData.isMoving) {
    target.userData.baseX = x; target.userData.baseY = y; target.userData.baseZ = z;
    target.userData.moveAxis = Math.random() < 0.7 ? (Math.random() < 0.5 ? 'x' : 'z') : 'y';
    target.userData.moveSpeed = 1.8 + Math.random() * 1.4;
    target.userData.moveRange = target.userData.moveAxis === 'y' ? 1.1 : 3.2;
    target.userData.phase = Math.random() * Math.PI * 2;
  }
}
function clearTargets() { while (targets.length > 0) scene.remove(targets.pop()); }

document.getElementById('rangeBtn').addEventListener('click', () => {
  clearBots(); clearRemotePlayers(); clearTargets(); gameMode = 'range'; score = 0;
  rangeTimeLeft = 60; timerBoxEl.style.display = 'block'; timerBoxEl.textContent = `${rangeTimeLeft}s`;
  document.getElementById('scoreboard').style.display = 'none';
  document.getElementById('roomInfo').style.display = 'none';
  for (let i = 0; i < 8; i++) { const t = createTargetMesh(false); placeTargetRandomly(t); scene.add(t); targets.push(t); }
  for (let i = 0; i < 4; i++) { const t = createTargetMesh(true); placeTargetRandomly(t); scene.add(t); targets.push(t); }
  startGame(); showToast('靶場開始！藍靶移動中 +2 分', '#00ffcc', 1600);
  clearInterval(rangeTimerInterval);
  rangeTimerInterval = setInterval(async () => {
    rangeTimeLeft -= 1; timerBoxEl.textContent = `${rangeTimeLeft}s`;
    if (rangeTimeLeft <= 10) timerBoxEl.style.color = '#ff5252';
    if (rangeTimeLeft <= 0) {
      clearInterval(rangeTimerInterval); isPlaying = false; gameMode = 'lobby'; isFiring = false; setScope(false);
      clearTargets(); sfx.finish(); pauseOverlay.style.display = 'none'; hubBadgeWidget.style.display = 'block';
      if (document.pointerLockElement) document.exitPointerLock();
      pauseActions.style.display = 'none'; closeSettings();
      timerBoxEl.style.display = 'none'; timerBoxEl.style.color = '#ffeb3b';
      document.getElementById('hud').style.display = 'none';
      document.getElementById('ui').style.display = 'flex';
      statusMsg.innerHTML = `時間到！你的總得分是 <b style="color:#ffeb3b; font-size:18px;">${score}</b> 分！`;
      await saveTargetRecord(score); await loadLeaderboard();
    }
  }, 1000);
});

// ========= 射擊 =========
const raycaster = new THREE.Raycaster();
function spawnLaser(start, end, color = 0x00ffff) {
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([start, end]), new THREE.LineBasicMaterial({ color }));
  scene.add(line); setTimeout(() => scene.remove(line), 80);
}

function shoot() {
  if (isSpectating) return;
  const w = WEAPONS[currentWeapon], now = performance.now();
  if (isReloading || now - lastShotAt < w.cooldown) return;
  if (weaponAmmo[currentWeapon] <= 0) { reload(); return; }

  lastShotAt = now; weaponAmmo[currentWeapon] -= 1; updateAmmoUI();
  gunRecoil = currentWeapon === 'sniper' ? 0.14 : (currentWeapon === 'shotgun' ? 0.12 : 0.065);
  pitch = Math.min(Math.PI / 2.2, pitch + w.recoilPitch * (isScoped ? 0.45 : 1.0));
  crosshairSpread = Math.min(2.2, crosshairSpread + (w.auto ? 0.32 : 0.65));

  muzzleFlash.visible = !isScoped; muzzleFlash.rotation.z = Math.random() * Math.PI;
  setTimeout(() => { muzzleFlash.visible = false; }, 45); sfx.shoot(currentWeapon);

  const hitTargets = gameMode === 'range'
    ? [...targets, ...obstacles]
    : (gameMode === 'mp'
      ? [...Array.from(remotePlayers.values()).map(r => r.mesh), ...obstacles]
      : [...bots.filter(b => !b.isDead).map(b => b.mesh), ...obstacles]);

  camera.updateMatrixWorld();
  const start = new THREE.Vector3(0.18, -0.16, -0.55).applyMatrix4(camera.matrixWorld);
  const isMovingNow = !!(keys['KeyW'] || keys['KeyS'] || keys['KeyA'] || keys['KeyD'] || Math.abs(mobMoveX) > 0.1 || Math.abs(mobMoveY) > 0.1);
  const movePenalty = isMovingNow ? (w.canScope ? 0.08 : 0.04) : 0;
  const hipfirePenalty = (currentWeapon === 'sniper' && !isScoped) ? 0.16 : 0;
  const totalSpread = w.spread + movePenalty + hipfirePenalty;

  let anyHit = false, anyHead = false, anyMoving = false, lastEnd = start;
  const dmgByOwner = new Map();

  for (let i = 0; i < w.pellets; i++) {
    raycaster.setFromCamera(new THREE.Vector2((Math.random() - 0.5) * totalSpread * 2, (Math.random() - 0.5) * totalSpread * 2), camera);
    const hits = raycaster.intersectObjects(hitTargets, true);
    let end = raycaster.ray.origin.clone().add(raycaster.ray.direction.clone().multiplyScalar(80));
    let hitTarget = false, isHeadshot = false, sparkColor = w.color;
    if (hits.length > 0) {
      spawnBulletMark(hits[0]); end = hits[0].point; const hitObj = hits[0].object; let obj = hitObj;
      if (gameMode === 'range') {
        while (obj) {
          if (targets.includes(obj)) {
            hitTarget = true; anyHit = true;
            const isMoving = !!obj.userData.isMoving; if (isMoving) anyMoving = true;
            score += isMoving ? 2 : 1; updateScoreboard();
            sparkColor = isMoving ? 0x00d2ff : 0xffeb3b; placeTargetRandomly(obj); break;
          }
          obj = obj.parent;
        }
      } else if (hitObj.userData && hitObj.userData.ownerId) {
        const ownerId = hitObj.userData.ownerId; anyHit = true; isHeadshot = !!hitObj.userData.isHead;
        if (isHeadshot) anyHead = true;
        dmgByOwner.set(ownerId, (dmgByOwner.get(ownerId) || 0) + (isHeadshot ? w.headDamage : w.damage));
        sparkColor = isHeadshot ? 0xffeb3b : 0xff5252;
      }
      spawnSparks(end, sparkColor, (hitTarget || hitObj.userData?.ownerId) ? 9 : 4);
    }
    lastEnd = end;
    spawnLaser(start, end, hitTarget ? 0x00ff88 : (isHeadshot ? 0xff00ff : w.color));
  }

  if (anyHit) {
    sfx.hit(); showHitmarker(anyHead ? '#ffeb3b' : (anyMoving ? '#00d2ff' : '#ffffff'), anyHead || anyMoving);
    if (anyHead) showToast('爆頭！', '#ffeb3b', 600);
    else if (anyMoving) showToast('移動靶 +2！', '#00d2ff', 600);
  }

  if ((gameMode === 'bot1v1' || gameMode === 'botffa') && !matchEnded) {
    for (const [ownerId, dmg] of dmgByOwner.entries()) {
      const bot = bots.find(b => b.id === ownerId && !b.isDead); if (!bot) continue;
      bot.hp -= dmg; updateNameplate(bot.mesh.userData.nameplate, bot.hp);
      if (bot.hp <= 0) {
        score += 1; addKillFeed(myNickname, bot.name, currentWeapon, anyHead, true);
        registerKillStreak();
        showToast(`淘汰 ${bot.name}！(${(BOT_RESPAWN_MS / 1000).toFixed(1)}s 後重生)`, '#00ffcc', 1200);
        if (score >= WIN_SCORE) { updateScoreboard(); checkMatchWinner(myNickname); }
        else killBotEntity(bot);
      }
    }
  } else if (gameMode === 'mp') {
    if (dmgByOwner.size === 0) sendNet({ type: 'shoot', start: start.toArray(), end: lastEnd.toArray(), weapon: currentWeapon, shooter: myNickname });
    else for (const [targetId, dmg] of dmgByOwner.entries()) {
      sendNet({ type: 'shoot', start: start.toArray(), end: lastEnd.toArray(), targetId, damage: dmg, headshot: anyHead, weapon: currentWeapon, shooter: myNickname });
    }
  }
}

function exitToLobby() {
  if (gameMode === 'mp') sendNet({ type: 'leave' });
  isPlaying = false; gameMode = 'lobby'; isFiring = false; matchEnded = false; isSpectating = false;
  spectateBanner.style.display = 'none'; hubBadgeWidget.style.display = 'block'; gunHolder.visible = true;
  setScope(false); mobMoveX = 0; mobMoveY = 0; speedBoostUntil = 0;
  speedBadgeEl.style.display = 'none'; lowHpVignette.classList.remove('active');
  matchOverModal.style.display = 'none'; pauseOverlay.style.display = 'none';
  killFeedEl.innerHTML = ''; enterHostBtn.style.display = 'none'; mapSelect.disabled = false;
  document.getElementById('lobbyPlayerList').style.display = 'none'; lobbyPlayers.clear();
  clearInterval(rangeTimerInterval); clearTargets(); clearBots(); clearRemotePlayers();
  if (hostConn) { hostConn.close(); hostConn = null; }
  for (const c of clientConns.values()) c.close(); clientConns.clear();
  if (peer) { peer.destroy(); peer = null; }
  if (document.pointerLockElement) document.exitPointerLock();
  pauseActions.style.display = 'none'; closeSettings();
  timerBoxEl.style.display = 'none'; timerBoxEl.style.color = '#ffeb3b';
  document.getElementById('hud').style.display = 'none';
  document.getElementById('ui').style.display = 'flex';
  document.getElementById('scoreboard').style.display = 'block';
  document.getElementById('roomInfo').style.display = 'block';
  document.getElementById('myId').textContent = '無'; statusMsg.textContent = '已退出遊戲';
  loadLeaderboard(); refreshHubBadge();
}
document.getElementById('exitBtn').addEventListener('click', (e) => { e.stopPropagation(); exitToLobby(); });

// ========= 手機觸控 =========
const joyArea = document.getElementById('joystickArea'), joyKnob = document.getElementById('joystickKnob');
let joyTouchId = null;
joyArea.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); if (joyTouchId === null) joyTouchId = e.changedTouches[0].identifier; }, { passive: false });
joyArea.addEventListener('touchmove', (e) => {
  e.preventDefault(); e.stopPropagation();
  for (const t of e.changedTouches) {
    if (t.identifier === joyTouchId) {
      const rect = joyArea.getBoundingClientRect(), cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2, maxR = rect.width / 2 - 20;
      let dx = t.clientX - cx, dy = t.clientY - cy; const dist = Math.hypot(dx, dy);
      if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
      joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      mobMoveX = dx / maxR; mobMoveY = -dy / maxR;
    }
  }
}, { passive: false });
const resetJoy = (e) => { for (const t of e.changedTouches) { if (t.identifier === joyTouchId) { joyTouchId = null; mobMoveX = 0; mobMoveY = 0; joyKnob.style.transform = 'translate(-50%, -50%)'; } } };
joyArea.addEventListener('touchend', resetJoy); joyArea.addEventListener('touchcancel', resetJoy);

let lookTouchId = null, lastLookX = 0, lastLookY = 0;
renderer.domElement.addEventListener('touchstart', (e) => {
  if (!isPlaying || settingsModal.style.display === 'flex' || matchOverModal.style.display === 'flex') return;
  for (const t of e.changedTouches) { if (t.clientX > window.innerWidth * 0.35 && lookTouchId === null) { lookTouchId = t.identifier; lastLookX = t.clientX; lastLookY = t.clientY; } }
}, { passive: false });
renderer.domElement.addEventListener('touchmove', (e) => {
  if (!isPlaying || settingsModal.style.display === 'flex' || matchOverModal.style.display === 'flex' || isSpectating) return;
  e.preventDefault();
  for (const t of e.changedTouches) {
    if (t.identifier === lookTouchId) {
      const z = isScoped ? 0.35 : 1.0;
      yaw -= (t.clientX - lastLookX) * 0.005 * sensitivity * z;
      pitch = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, pitch - (t.clientY - lastLookY) * 0.005 * sensitivity * z));
      lastLookX = t.clientX; lastLookY = t.clientY;
    }
  }
}, { passive: false });
const resetLook = (e) => { for (const t of e.changedTouches) { if (t.identifier === lookTouchId) lookTouchId = null; } };
renderer.domElement.addEventListener('touchend', resetLook); renderer.domElement.addEventListener('touchcancel', resetLook);

const mobShootBtn = document.getElementById('mobShoot');
mobShootBtn.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); if (isPlaying && !isSpectating) { isFiring = true; shoot(); } }, { passive: false });
mobShootBtn.addEventListener('touchend', (e) => { e.stopPropagation(); isFiring = false; });
mobShootBtn.addEventListener('touchcancel', () => { isFiring = false; });
document.getElementById('mobJump').addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); if (isPlaying && isGrounded && !isSpectating) { vy = 7.5; isGrounded = false; } }, { passive: false });
document.getElementById('mobReload').addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); if (isPlaying) reload(); }, { passive: false });
document.getElementById('mobCycle').addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); if (isPlaying) switchWeapon(selectedLoadout[(selectedLoadout.indexOf(currentWeapon) + 1) % selectedLoadout.length]); }, { passive: false });
document.getElementById('mobScope').addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); if (isPlaying && WEAPONS[currentWeapon].canScope && !isSpectating) setScope(!isScoped); }, { passive: false });

// ========= 雷達 =========
const radarCanvas = document.getElementById('radarCanvas'), radarCtx = radarCanvas.getContext('2d');
const RADAR_SIZE = radarCanvas.width, RADAR_CENTER = RADAR_SIZE / 2, RADAR_SCALE = RADAR_CENTER / 42;

function drawRadar() {
  radarCtx.clearRect(0, 0, RADAR_SIZE, RADAR_SIZE);
  radarCtx.save();
  radarCtx.beginPath(); radarCtx.arc(RADAR_CENTER, RADAR_CENTER, RADAR_CENTER - 2, 0, Math.PI * 2); radarCtx.clip();
  radarCtx.strokeStyle = 'rgba(0, 255, 255, 0.16)'; radarCtx.lineWidth = 1;
  radarCtx.beginPath(); radarCtx.arc(RADAR_CENTER, RADAR_CENTER, RADAR_CENTER * 0.5, 0, Math.PI * 2);
  radarCtx.moveTo(RADAR_CENTER, 0); radarCtx.lineTo(RADAR_CENTER, RADAR_SIZE);
  radarCtx.moveTo(0, RADAR_CENTER); radarCtx.lineTo(RADAR_SIZE, RADAR_CENTER); radarCtx.stroke();

  radarCtx.fillStyle = 'rgba(48, 65, 98, 0.75)';
  for (const c of colliders) {
    radarCtx.fillRect(RADAR_CENTER + c.x * RADAR_SCALE - c.hx * RADAR_SCALE, RADAR_CENTER + c.z * RADAR_SCALE - c.hz * RADAR_SCALE, Math.max(2, c.hx * 2 * RADAR_SCALE), Math.max(2, c.hz * 2 * RADAR_SCALE));
  }
  for (const jp of jumpPads) {
    radarCtx.fillStyle = '#00ffaa'; radarCtx.beginPath(); radarCtx.arc(RADAR_CENTER + jp.x * RADAR_SCALE, RADAR_CENTER + jp.z * RADAR_SCALE, 3, 0, Math.PI * 2); radarCtx.fill();
  }
  for (const p of pickups) {
    if (!p.active) continue;
    radarCtx.fillStyle = p.type === 'heal' ? '#00e676' : '#ffeb3b';
    radarCtx.fillRect(RADAR_CENTER + p.x * RADAR_SCALE - 2.5, RADAR_CENTER + p.z * RADAR_SCALE - 2.5, 5, 5);
  }
  if (gameMode === 'range') {
    for (const t of targets) {
      radarCtx.fillStyle = t.userData.isMoving ? '#00d2ff' : '#ff5252';
      radarCtx.beginPath(); radarCtx.arc(RADAR_CENTER + t.position.x * RADAR_SCALE, RADAR_CENTER + t.position.z * RADAR_SCALE, t.userData.isMoving ? 3.5 : 2.8, 0, Math.PI * 2); radarCtx.fill();
    }
  } else if (gameMode === 'bot1v1' || gameMode === 'botffa') {
    for (const b of bots) {
      if (b.isDead) continue;
      radarCtx.fillStyle = b.cssColor; radarCtx.beginPath(); radarCtx.arc(RADAR_CENTER + b.mesh.position.x * RADAR_SCALE, RADAR_CENTER + b.mesh.position.z * RADAR_SCALE, 3.8, 0, Math.PI * 2); radarCtx.fill();
    }
  } else if (gameMode === 'mp') {
    for (const rp of remotePlayers.values()) {
      if (!rp.mesh.visible) continue;
      radarCtx.fillStyle = rp.cssColor; radarCtx.beginPath(); radarCtx.arc(RADAR_CENTER + rp.mesh.position.x * RADAR_SCALE, RADAR_CENTER + rp.mesh.position.z * RADAR_SCALE, 3.8, 0, Math.PI * 2); radarCtx.fill();
    }
  }
  const px = RADAR_CENTER + playerPos.x * RADAR_SCALE, pz = RADAR_CENTER + playerPos.z * RADAR_SCALE;
  radarCtx.save(); radarCtx.translate(px, pz); radarCtx.rotate(-yaw);
  radarCtx.fillStyle = 'rgba(0, 255, 255, 0.18)'; radarCtx.beginPath(); radarCtx.moveTo(0, 0); radarCtx.arc(0, 0, 24, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55); radarCtx.closePath(); radarCtx.fill();
  radarCtx.fillStyle = '#00ffff'; radarCtx.beginPath(); radarCtx.moveTo(0, -6); radarCtx.lineTo(4.5, 4.5); radarCtx.lineTo(0, 2); radarCtx.lineTo(-4.5, 4.5); radarCtx.closePath(); radarCtx.fill();
  radarCtx.restore(); radarCtx.restore();
}

// ========= 主迴圈 =========
let lastTime = performance.now(), lastSync = 0;
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05); lastTime = now;
  overheadRing.rotation.z += dt * 0.25;

  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i]; s.life -= dt;
    if (s.life <= 0) { scene.remove(s.mesh); sparks.splice(i, 1); continue; }
    s.vel.y -= 14 * dt; s.mesh.position.addScaledVector(s.vel, dt);
    s.mesh.material.opacity = Math.max(0, s.life / s.maxLife);
  }
  for (let i = bulletMarks.length - 1; i >= 0; i--) {
    const m = bulletMarks[i]; m.life -= dt;
    if (m.life <= 0) { scene.remove(m.mesh); bulletMarks.splice(i, 1); continue; }
    m.mesh.material.opacity = Math.min(0.85, (m.life / m.maxLife) * 1.2);
  }
  for (const p of pickups) {
    if (!p.active) { if (now >= p.respawnAt) { p.active = true; p.mesh.visible = true; } continue; }
    p.mesh.rotation.y += dt * 1.8; p.mesh.position.y = 1.0 + Math.sin(now * 0.003 + p.id) * 0.22;
    if (isPlaying && !isSpectating && Math.hypot(playerPos.x - p.x, playerPos.z - p.z) < 1.5 && Math.abs(playerPos.y - PLAYER_EYE_HEIGHT) < 1.5) {
      if (p.type === 'heal' && hp < 100) {
        p.active = false; p.mesh.visible = false; p.respawnAt = now + 12000;
        hp = Math.min(100, hp + 30); updateHpUI(); sfx.pickup(); showToast('醫療包 +30 HP！', '#00e676', 1000);
        if (gameMode === 'mp') sendNet({ type: 'pickup', id: p.id });
      } else if (p.type === 'speed') {
        p.active = false; p.mesh.visible = false; p.respawnAt = now + 12000;
        speedBoostUntil = now + 5000; sfx.pickup(); showToast('疾跑加速 5 秒！', '#ffeb3b', 1000);
        if (gameMode === 'mp') sendNet({ type: 'pickup', id: p.id });
      }
    }
  }

  if (isPlaying) {
    if (isSpectating) {
      const leftMs = spectateEndAt - now;
      if (leftMs <= 0) finishRespawn();
      else {
        respawnTimerEl.textContent = (leftMs / 1000).toFixed(1);
        const bot = bots.find(b => b.id === spectateTargetId), rp = remotePlayers.get(spectateTargetId);
        const targetObj = (bot && !bot.isDead) ? bot.mesh : (rp ? rp.mesh : null);
        if (targetObj) {
          const camOffset = new THREE.Vector3(0, 2.2, 4.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), targetObj.rotation.y);
          camera.position.copy(targetObj.position).add(camOffset);
          camera.lookAt(targetObj.position.clone().add(new THREE.Vector3(0, 1.4, 0)));
        }
      }
    } else {
      if (isFiring && WEAPONS[currentWeapon].auto) shoot();
      crosshairSpread = THREE.MathUtils.lerp(crosshairSpread, 1.0, Math.min(1, dt * 10));
      crosshairEl.style.transform = `translate(-50%, -50%) scale(${crosshairSpread.toFixed(2)})`;
      const isBoosted = now < speedBoostUntil; speedBadgeEl.style.display = isBoosted ? 'block' : 'none';
      const moveSpeed = isBoosted ? 13.6 : 8.5;
      const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
      const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      const move = new THREE.Vector3();
      if (keys['KeyW']) move.add(forward); if (keys['KeyS']) move.sub(forward);
      if (keys['KeyD']) move.add(right); if (keys['KeyA']) move.sub(right);
      if (Math.abs(mobMoveY) > 0.1) move.addScaledVector(forward, mobMoveY);
      if (Math.abs(mobMoveX) > 0.1) move.addScaledVector(right, mobMoveX);
      const isMoving = move.lengthSq() > 0.001;
      if (isMoving) { move.normalize().multiplyScalar(moveSpeed * dt); playerPos.add(move); }

      const footY = playerPos.y - PLAYER_EYE_HEIGHT;
      resolveCollisions(playerPos, footY);
      const groundY = getGroundHeight(playerPos.x, playerPos.z, footY);
      prevVy = vy;
      const snapDiff = groundY - footY;
      if (wasGrounded && vy <= 0 && snapDiff >= -0.85 && snapDiff <= 0.85) {
        playerPos.y = groundY + PLAYER_EYE_HEIGHT; vy = 0; isGrounded = true;
      } else {
        vy -= 18 * dt; playerPos.y += vy * dt;
        if (playerPos.y <= groundY + PLAYER_EYE_HEIGHT) {
          if (!wasGrounded && prevVy < -5.5) landBob = Math.min(0.32, Math.abs(prevVy) * 0.016);
          playerPos.y = groundY + PLAYER_EYE_HEIGHT; vy = 0; isGrounded = true;
        } else isGrounded = false;
      }
      wasGrounded = isGrounded;

      for (const jp of jumpPads) {
        jp.ring.position.y = 0.22 + Math.sin(now * 0.008) * 0.14;
        if (jp.cooldown > 0) jp.cooldown -= dt;
        if (jp.cooldown <= 0 && Math.hypot(playerPos.x - jp.x, playerPos.z - jp.z) < 1.35 && Math.abs((playerPos.y - PLAYER_EYE_HEIGHT) - jp.y) < 0.7) {
          vy = jp.power; isGrounded = false; jp.cooldown = 0.45; sfx.jumpPad(); showToast('🚀 強力彈射！', '#00ffaa', 700);
        }
      }
      playerPos.x = Math.max(-38, Math.min(38, playerPos.x));
      playerPos.z = Math.max(-38, Math.min(38, playerPos.z));

      landBob = THREE.MathUtils.lerp(landBob, 0, Math.min(1, dt * 10));
      camera.position.set(playerPos.x, playerPos.y - landBob, playerPos.z);
      camera.rotation.order = 'YXZ'; camera.rotation.y = yaw; camera.rotation.x = pitch;

      let bobX = 0, bobY = 0;
      if (isMoving && isGrounded) { walkBobPhase += dt * (isBoosted ? 13 : 9); bobX = Math.cos(walkBobPhase * 0.5) * 0.015; bobY = Math.sin(walkBobPhase) * 0.015; }
      gunRecoil = THREE.MathUtils.lerp(gunRecoil, 0, Math.min(1, dt * 15));
      gunHolder.position.x = THREE.MathUtils.lerp(gunHolder.position.x, GUN_BASE_POS.x + bobX, Math.min(1, dt * 12));
      gunHolder.position.y = THREE.MathUtils.lerp(gunHolder.position.y, GUN_BASE_POS.y + bobY + (isReloading ? -0.1 : 0), Math.min(1, dt * 12));
      gunHolder.position.z = GUN_BASE_POS.z + gunRecoil;
      gunHolder.rotation.x = THREE.MathUtils.lerp(gunHolder.rotation.x, isReloading ? -0.6 : gunRecoil * 1.4, Math.min(1, dt * 12));
      gunHolder.rotation.z = THREE.MathUtils.lerp(gunHolder.rotation.z, isReloading ? 0.35 : 0, Math.min(1, dt * 10));
    }

    if (gameMode === 'range') {
      for (const t of targets) {
        if (t.userData.isMoving) {
          t.userData.phase += dt * t.userData.moveSpeed;
          const offset = Math.sin(t.userData.phase) * t.userData.moveRange;
          if (t.userData.moveAxis === 'x') t.position.x = t.userData.baseX + offset;
          else if (t.userData.moveAxis === 'z') t.position.z = t.userData.baseZ + offset;
          else t.position.y = Math.max(1.0, t.userData.baseY + offset);
        }
        t.lookAt(playerPos.x, t.position.y, playerPos.z);
      }
    } else if (gameMode === 'bot1v1' || gameMode === 'botffa') {
      updateBotsAI(dt, now);
    } else if (gameMode === 'mp') {
      for (const rp of remotePlayers.values()) {
        rp.mesh.position.lerp(rp.targetPos, Math.min(1, dt * 14));
        rp.mesh.rotation.y = rp.targetYaw;
        animateCharacterLimbs(rp.mesh, rp.prevPos, dt);
      }
      if (now - lastSync > 40) {
        sendNet({ type: 'state', x: playerPos.x, y: playerPos.y, z: playerPos.z, yaw, hp: isSpectating ? 0 : hp, name: myNickname });
        lastSync = now;
      }
    }
    drawRadar();
  }
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
animate(performance.now());