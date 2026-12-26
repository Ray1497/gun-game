const WIN_SCORE = 10;
const PLAYER_EYE_HEIGHT = 1.7;
const STEP_HEIGHT = 0.65;
const ENEMY_COLORS = [0xff3f34, 0xff9f43, 0xa55eea, 0x2ecc71, 0xf1c40f];
const ENEMY_CSS = ['#ff3f34', '#ff9f43', '#a55eea', '#2ecc71', '#f1c40f'];
const FIREBASE_URL = 'https://gun-game-ff6a6-default-rtdb.firebaseio.com';
const ROOM_PREFIX = 'neonfps-';

const WEAPON_ORDER = ['rifle', 'shotgun', 'sniper'];
const WEAPONS = {
  rifle:   { name: '步槍',   maxAmmo: 20, damage: 25, headDamage: 50,  pellets: 1, spread: 0,    cooldown: 115, reloadMs: 1200, auto: true,  recoilPitch: 0.012, color: 0x00ffff },
  shotgun: { name: '霰彈槍', maxAmmo: 6,  damage: 18, headDamage: 30,  pellets: 6, spread: 0.11, cooldown: 520, reloadMs: 1500, auto: false, recoilPitch: 0.04,  color: 0xff9f43 },
  sniper:  { name: '狙擊槍', maxAmmo: 5,  damage: 75, headDamage: 100, pellets: 1, spread: 0,    cooldown: 800, reloadMs: 1600, auto: false, recoilPitch: 0.055, color: 0xff2e63 }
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