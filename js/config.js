const WIN_SCORE = 10;
const PLAYER_EYE_HEIGHT = 1.7;
const STEP_HEIGHT = 0.65;
const BOT_RESPAWN_MS = 2500; // AI 重生等待時間（2.5 秒）
const ENEMY_COLORS = [0xff3f34, 0xff9f43, 0xa55eea, 0x2ecc71, 0xf1c40f];
const ENEMY_CSS = ['#ff3f34', '#ff9f43', '#a55eea', '#2ecc71', '#f1c40f'];
const FIREBASE_URL = 'https://gun-game-ff6a6-default-rtdb.firebaseio.com';
const ROOM_PREFIX = 'neonfps-';

const ALL_WEAPON_IDS = ['rifle', 'smg', 'shotgun', 'sniper', 'dmr', 'lmg'];
const DEFAULT_LOADOUT = ['rifle', 'shotgun', 'sniper'];

const WEAPONS = {
  rifle:   { name: '突擊步槍', role: '均衡連發',     maxAmmo: 24, damage: 25, headDamage: 50,  pellets: 1, spread: 0.005, cooldown: 115, reloadMs: 1200, auto: true,  recoilPitch: 0.012, canScope: false, color: 0x00ffff },
  smg:     { name: '衝鋒槍',   role: '極速近戰',     maxAmmo: 32, damage: 16, headDamage: 30,  pellets: 1, spread: 0.022, cooldown: 72,  reloadMs: 1000, auto: true,  recoilPitch: 0.008, canScope: false, color: 0x00ffaa },
  shotgun: { name: '霰彈槍',   role: '貼臉爆發',     maxAmmo: 6,  damage: 18, headDamage: 30,  pellets: 6, spread: 0.11,  cooldown: 520, reloadMs: 1500, auto: false, recoilPitch: 0.04,  canScope: false, color: 0xff9f43 },
  sniper:  { name: '狙擊槍',   role: '一擊必殺',     maxAmmo: 5,  damage: 78, headDamage: 100, pellets: 1, spread: 0,     cooldown: 820, reloadMs: 1600, auto: false, recoilPitch: 0.055, canScope: true,  color: 0xff2e63 },
  dmr:     { name: '射手步槍', role: '中遠精準',     maxAmmo: 12, damage: 42, headDamage: 78,  pellets: 1, spread: 0.002, cooldown: 260, reloadMs: 1350, auto: false, recoilPitch: 0.022, canScope: true,  color: 0xa55eea },
  lmg:     { name: '輕機槍',   role: '超大彈匣壓制', maxAmmo: 60, damage: 22, headDamage: 40,  pellets: 1, spread: 0.018, cooldown: 105, reloadMs: 2100, auto: true,  recoilPitch: 0.015, canScope: false, color: 0xffeb3b }
};

const BOT_CONFIGS = {
  easy:   { speed: 4.5, fireRate: 1.35, accuracy: 0.25, damage: 12 },
  normal: { speed: 6.2, fireRate: 0.85, accuracy: 0.45, damage: 16 },
  hard:   { speed: 7.8, fireRate: 0.55, accuracy: 0.65, damage: 22 }
};

const PICKUP_SPAWNS = [
  { id: 0, type: 'heal',  x: -24, z: -24 },
  { id: 1, type: 'heal',  x:  24, z:  24 },
  { id: 2, type: 'speed', x:  24, z: -24 },
  { id: 3, type: 'speed', x: -24, z:  24 }
];