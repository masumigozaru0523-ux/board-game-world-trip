
window.__WG = true;
/* 新しく始める人：名前とアバターはゲーム内で作るので、アカウント画面は自動で通過させる */
try { if (!localStorage.getItem('yk-accounts-v2')) localStorage.setItem('yk-accounts-v2', JSON.stringify({ list: [{ id: 'local', n: '旅人', a: '🧳', hash: 'wgt-local', pl: 'wood', s: { w: 0, l: 0, st: 0 } }], cur: 'local' })); } catch (e) {}
