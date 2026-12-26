(() => {
  const CURRENT_GAME = 'gun';
  const FB = FIREBASE_URL;
  const GAME_URLS = {
    gun: 'https://ray1497.github.io/gun-game/',
    drift: 'https://ray1497.github.io/Drift/'
  };

  const p = new URLSearchParams(window.location.search);
  const me = (p.get('user') || localStorage.getItem('hub_user') || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
  if (!me) return;
  localStorage.setItem('hub_user', me);

  // 1. 偵測 ?room=XXXX 自動填入房號並協助加入連線
  const autoRoom = (p.get('room') || '').trim();
  if (autoRoom) {
    window.addEventListener('load', () => {
      const joinInput = document.getElementById('joinId');
      const joinBtn = document.getElementById('joinBtn');
      if (joinInput) {
        joinInput.value = autoRoom;
        setTimeout(() => { if (joinBtn) joinBtn.click(); }, 600);
      }
    });
  }

  // 2. 抓取目前房間的 4 位數房號
  function getActiveRoomCode() {
    const myIdTxt = (document.getElementById('myId')?.textContent || '');
    const statusTxt = (document.getElementById('statusMsg')?.textContent || '');
    const m = (myIdTxt + ' ' + statusTxt).match(/\b(\d{4})\b/);
    return m ? m[1] : '';
  }

  const invBtn = document.getElementById('hubInvBtn');
  const invPanel = document.getElementById('hubInvPanel');
  const toastBox = document.getElementById('hubInvToastBox');

  invBtn.style.display = 'inline-block';
  invBtn.addEventListener('click', async () => {
    const show = invPanel.style.display !== 'block';
    invPanel.style.display = show ? 'block' : 'none';
    if (!show) return;
    const room = getActiveRoomCode();
    if (!room) {
      invPanel.innerHTML = '<div style="color:#ffeb3b;">請先按「建立連線房間」取得 4 位數房號後，再來邀請好友喔！</div>';
      return;
    }
    invPanel.innerHTML = '<div style="color:#94a3b8;">讀取好友列表中...</div>';
    try {
      const fObj = await (await fetch(`${FB}/hub_users/${me}/friends.json`)).json();
      const names = fObj ? Object.keys(fObj) : [];
      if (names.length === 0) { invPanel.innerHTML = '<div style="color:#94a3b8;">還沒有好友，請先回總站新增好友。</div>'; return; }
      invPanel.innerHTML = `<div style="color:#00ffff; font-weight:bold; margin-bottom:6px;">邀請加入房號 #${room}</div>` +
        names.map(n => `<div class="hi-row"><span>${n}</span><button onclick="window.__sendGameInv('${n}','${room}',this)">邀請</button></div>`).join('');
    } catch { invPanel.innerHTML = '<div style="color:#ff5252;">讀取失敗</div>'; }
  });

  window.__sendGameInv = async (target, room, btn) => {
    try {
      const id = `${CURRENT_GAME}_${Date.now()}`;
      await fetch(`${FB}/hub_users/${target}/invites/${id}.json`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: me, game: CURRENT_GAME, room, at: Date.now() })
      });
      btn.textContent = '已邀請'; btn.disabled = true; btn.style.background = '#64748b';
    } catch {}
  };

  // 3. 在遊戲內即時收到好友邀請
  window.__dismissGameInv = async (id) => {
    try { await fetch(`${FB}/hub_users/${me}/invites/${id}.json`, { method: 'DELETE' }); poll(); } catch {}
  };

  async function poll() {
    try {
      await fetch(`${FB}/hub_users/${me}/lastSeen.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Date.now()) });
      const invs = await (await fetch(`${FB}/hub_users/${me}/invites.json`)).json();
      if (!invs) { toastBox.innerHTML = ''; return; }
      const now = Date.now();
      const valid = Object.entries(invs).filter(([, v]) => v && (now - (v.at || 0) < 120000));
      toastBox.innerHTML = valid.map(([id, v]) => {
        const url = `${GAME_URLS[v.game] || GAME_URLS.gun}?user=${encodeURIComponent(me)}&room=${encodeURIComponent(v.room)}`;
        return `<div class="hit-card">
          <div>🎮 好友 <b style="color:#ffeb3b;">${v.from}</b> 邀請你加入<br><b>${v.game === 'gun' ? '多人槍戰' : '霓虹漂移賽車'}</b> 房間 <b>#${v.room}</b></div>
          <div class="hit-actions">
            <a class="hit-join" href="${url}" onclick="window.__dismissGameInv('${id}')">接受並加入</a>
            <button class="hit-dismiss" onclick="window.__dismissGameInv('${id}')">忽略</button>
          </div>
        </div>`;
      }).join('');
    } catch {}
  }

  poll();
  setInterval(poll, 6000);
})();