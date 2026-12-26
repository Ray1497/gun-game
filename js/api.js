import { FIREBASE_URL } from './config.js?v=1';

export function safeGetStorage(key, fallback = '') {
  try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
}
export function safeSetStorage(key, val) {
  try { localStorage.setItem(key, val); } catch {}
}

export async function fbGet(path) {
  const res = await fetch(`${FIREBASE_URL}/${path}.json`);
  return res.json();
}
export async function fbPut(path, body) {
  await fetch(`${FIREBASE_URL}/${path}.json`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
}
export async function fbDelete(path) {
  await fetch(`${FIREBASE_URL}/${path}.json`, { method: 'DELETE' });
}

// 同步玩家在總站的「正在玩什麼」狀態
export async function pingCurrentGame(user, game = 'gun') {
  if (!user) return;
  try {
    await Promise.all([
      fbPut(`hub_users/${user}/lastSeen`, Date.now()),
      fbPut(`hub_users/${user}/currentGame`, game)
    ]);
  } catch {}
}

// 回寫槍戰擊殺數到 Game Hub 總站
export async function addHubKill(user) {
  if (!user) return;
  try {
    const cur = Number((await fbGet(`hub_users/${user}/gun/kills`)) || 0);
    await fbPut(`hub_users/${user}/gun/kills`, cur + 1);
  } catch {}
}