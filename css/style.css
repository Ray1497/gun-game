* { box-sizing: border-box; margin: 0; padding: 0; user-select: none; }
html, body { width: 100%; height: 100%; overflow: hidden; background: #050811; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #fff; }
#gameCanvas { display: block; width: 100vw; height: 100vh; }

/* 準心 */
#crosshair {
  position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%);
  width: 24px; height: 24px; pointer-events: none; z-index: 10; display: none;
}
.ch-line { position: absolute; background: rgba(0, 255, 255, 0.9); box-shadow: 0 0 4px #000; transition: transform 0.08s; }
.ch-top { width: 2px; height: 7px; left: 11px; top: 0; }
.ch-bottom { width: 2px; height: 7px; left: 11px; bottom: 0; }
.ch-left { width: 7px; height: 2px; top: 11px; left: 0; }
.ch-right { width: 7px; height: 2px; top: 11px; right: 0; }
.ch-dot { position: absolute; width: 3px; height: 3px; border-radius: 50%; background: #ff2e63; left: 10.5px; top: 10.5px; }

#hitMarker {
  position: fixed; left: 50%; top: 50%; width: 26px; height: 26px;
  transform: translate(-50%, -50%) rotate(45deg);
  border: 2px solid #ff2e63; opacity: 0; pointer-events: none; z-index: 11;
  transition: opacity 0.1s;
}
#hitMarker.show { opacity: 1; }

#scopeOverlay {
  position: fixed; inset: 0; background: rgba(0, 0, 0, 0.88);
  display: none; align-items: center; justify-content: center; pointer-events: none; z-index: 9;
}
.scope-circle {
  width: min(76vmin, 560px); height: min(76vmin, 560px);
  border-radius: 50%; border: 3px solid #00ffff; position: relative;
  background: radial-gradient(circle, transparent 62%, rgba(0,0,0,0.95) 100%);
  box-shadow: 0 0 0 200vmax rgba(0,0,0,0.92);
}
.scope-h { position: absolute; left: 0; right: 0; top: 50%; height: 1px; background: rgba(0,255,255,0.75); }
.scope-v { position: absolute; top: 0; bottom: 0; left: 50%; width: 1px; background: rgba(0,255,255,0.75); }

#damageFlash {
  position: fixed; inset: 0; pointer-events: none; z-index: 8;
  background: radial-gradient(circle, transparent 45%, rgba(255, 46, 99, 0.55) 100%);
  opacity: 0; transition: opacity 0.15s;
}

/* HUD */
#hud { position: fixed; inset: 0; pointer-events: none; z-index: 12; }
.hud-top-left { position: absolute; top: 14px; left: 14px; display: flex; gap: 8px; flex-wrap: wrap; }
.stat-pill {
  background: rgba(10, 15, 28, 0.78); border: 1px solid rgba(0, 255, 255, 0.35);
  border-radius: 8px; padding: 6px 12px; font-size: 13px;
}
.stat-pill b { color: #00ffff; }
.hud-top-right { position: absolute; top: 14px; right: 14px; display: flex; gap: 8px; pointer-events: auto; }
.hud-btn {
  padding: 7px 12px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.25);
  background: rgba(15, 23, 42, 0.85); color: #fff; font-weight: bold; cursor: pointer;
}
.hud-btn.danger { border-color: #ff5252; color: #ff7979; }

#killFeed {
  position: absolute; top: 60px; right: 14px; width: 260px;
  display: flex; flex-direction: column; gap: 6px; align-items: flex-end;
}
.feed-item {
  background: rgba(10, 15, 28, 0.82); border-right: 3px solid #00e676;
  padding: 5px 10px; border-radius: 6px; font-size: 12px;
}
#centerBanner {
  position: absolute; top: 22%; left: 50%; transform: translateX(-50%);
  font-size: 20px; font-weight: bold; color: #ffeb3b;
  text-shadow: 0 2px 10px #000; opacity: 0; transition: opacity 0.2s;
}

.hud-bottom-left { position: absolute; bottom: 18px; left: 18px; width: 220px; }
.hp-bar-wrap {
  background: rgba(10, 15, 28, 0.82); border: 1px solid rgba(0,255,255,0.3);
  border-radius: 10px; padding: 8px 12px;
}
.hp-label { font-size: 13px; color: #cbd5e1; display: block; margin-bottom: 5px; }
.hp-label b { color: #00e676; font-size: 17px; }
.hp-track { width: 100%; height: 10px; background: rgba(255,255,255,0.12); border-radius: 999px; overflow: hidden; }
.hp-fill { height: 100%; width: 100%; background: linear-gradient(90deg, #00e676, #00d2ff); transition: width 0.15s; }

.hud-bottom-right { position: absolute; bottom: 18px; right: 18px; text-align: right; pointer-events: auto; }
.weapon-slots { display: flex; gap: 6px; justify-content: flex-end; margin-bottom: 8px; }
.slot-btn {
  padding: 5px 10px; border-radius: 7px; font-size: 11px; font-weight: bold;
  background: rgba(15, 23, 42, 0.8); border: 1px solid rgba(255,255,255,0.2);
  color: #94a3b8; cursor: pointer;
}
.slot-btn.active { border-color: #00ffff; color: #00ffff; background: rgba(0,255,255,0.15); }
.ammo-box {
  background: rgba(10, 15, 28, 0.85); border: 1px solid rgba(0,255,255,0.35);
  border-radius: 10px; padding: 8px 14px; display: inline-flex; align-items: baseline; gap: 12px;
}
#weaponName { font-size: 13px; color: #ffeb3b; font-weight: bold; }
.ammo-count b { font-size: 26px; color: #00ffff; }
.ammo-count { font-size: 14px; color: #94a3b8; }
.reload-hint { font-size: 12px; color: #ff9f43; min-height: 16px; margin-top: 4px; }

/* 大廳 & 選槍軍械庫 */
#lobbyOverlay {
  position: fixed; inset: 0; z-index: 30;
  background: radial-gradient(circle at 50% 25%, #1e1b4b 0%, #070a14 68%);
  display: flex; align-items: center; justify-content: center; padding: 16px; overflow-y: auto;
}
.lobby-card {
  width: 100%; max-width: 720px; background: rgba(15, 23, 42, 0.94);
  border: 1px solid rgba(0, 255, 255, 0.4); border-radius: 18px;
  padding: 26px 22px; text-align: center; box-shadow: 0 0 40px rgba(0,255,255,0.16);
}
.lobby-badge {
  display: inline-block; font-size: 11px; font-weight: bold; color: #00ffff;
  border: 1px solid #00ffff; padding: 3px 12px; border-radius: 999px; margin-bottom: 8px; letter-spacing: 1px;
}
.lobby-card h1 { font-size: 28px; margin-bottom: 6px; text-shadow: 0 0 14px rgba(0,255,255,0.5); }
.lobby-sub { font-size: 13px; color: #94a3b8; margin-bottom: 18px; }

.loadout-section { text-align: left; margin-bottom: 18px; }
.loadout-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; font-size: 14px; }
.count-pill { background: rgba(0, 230, 118, 0.18); color: #00e676; border: 1px solid #00e676; padding: 2px 10px; border-radius: 999px; font-size: 12px; font-weight: bold; }
.weapon-picker { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; }
.w-card {
  background: rgba(255,255,255,0.04); border: 2px solid rgba(255,255,255,0.14);
  border-radius: 12px; padding: 12px; cursor: pointer; transition: 0.18s; position: relative;
}
.w-card:hover { border-color: rgba(0,255,255,0.5); }
.w-card.selected { border-color: #00ffff; background: rgba(0,255,255,0.12); box-shadow: 0 0 16px rgba(0,255,255,0.2); }
.w-order {
  position: absolute; top: 8px; right: 8px; width: 22px; height: 22px;
  border-radius: 50%; background: #00e676; color: #070a14; font-weight: bold; font-size: 12px;
  display: flex; align-items: center; justify-content: center;
}
.w-name { font-size: 15px; font-weight: bold; color: #fff; margin-bottom: 4px; }
.w-type { font-size: 11px; color: #ffeb3b; margin-bottom: 6px; }
.w-stats { font-size: 11px; color: #cbd5e1; line-height: 1.5; }

.room-controls { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; margin-bottom: 12px; }
.room-controls input {
  flex: 1; min-width: 210px; padding: 11px 14px; border-radius: 10px;
  border: 1px solid rgba(255,255,255,0.2); background: rgba(0,0,0,0.45); color: #fff; font-size: 14px;
}
.btn-primary, .btn-secondary {
  padding: 11px 20px; border-radius: 10px; border: none; font-size: 14px; font-weight: bold; cursor: pointer;
}
.btn-primary { background: linear-gradient(90deg, #00d2ff, #00e676); color: #070a14; }
.btn-secondary { background: linear-gradient(90deg, #ff5252, #ff9f43); color: #070a14; }
.lobby-tip { font-size: 12px; color: #94a3b8; }

/* 陣亡重生 */
#respawnOverlay {
  position: fixed; inset: 0; z-index: 25; background: rgba(0,0,0,0.58);
  display: flex; align-items: center; justify-content: center;
}
.respawn-box {
  background: rgba(15,23,42,0.95); border: 1px solid #ff5252; border-radius: 14px;
  padding: 22px 34px; text-align: center;
}
.respawn-box h2 { color: #ff5252; margin-bottom: 6px; }
.respawn-box b { color: #ffeb3b; font-size: 22px; }

/* 手機控制 */
#mobileControls { position: fixed; inset: auto 12px 92px 12px; z-index: 15; justify-content: space-between; pointer-events: none; }
.mob-left, .mob-right { display: flex; flex-direction: column; gap: 6px; pointer-events: auto; }
.mob-row { display: flex; gap: 6px; }
#mobileControls button {
  width: 48px; height: 48px; border-radius: 12px; border: 1px solid rgba(0,255,255,0.4);
  background: rgba(15,23,42,0.65); color: #fff; font-weight: bold; font-size: 14px;
}
#mobileControls .mob-fire { width: 76px; height: 54px; background: rgba(255, 82, 82, 0.75); border-color: #ff5252; }