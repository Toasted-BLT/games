// The online leaderboard, kept in a Supabase database. source/leaderboard.sql is the other half.
// The key below is meant to be public: it only lets the game read a board, send a flight and change its own name.
{
const URL = 'https://sqptzcjtiavnvickupdq.supabase.co/rest/v1/rpc/sundown_', PUBLIC = 'sb_publishable_-EOgDIHUYwyCMxOA0d6Jdg_9YltMPiZ';
// A random secret that marks this browser as the owner of its name. Clearing the browser's storage loses it.
let mine = ''; try { mine = localStorage.getItem('sds-key') || ''; } catch { /* storage is off */ }
if (!mine) { mine = [...crypto.getRandomValues(new Uint8Array(24))].map((n) => n.toString(16).padStart(2, '0')).join(''); try { localStorage.setItem('sds-key', mine); } catch { /* same */ } }
const ask = async (what, body) => { const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 10000); try { const r = await fetch(URL + what, { method: 'POST', headers: { apikey: PUBLIC, 'content-type': 'application/json' }, body: JSON.stringify({ p_key: mine, ...body }), signal: stop.signal }); if (!r.ok) throw new Error('leaderboard ' + r.status); return await r.json(); } finally { clearTimeout(timer); } };
window.sundownBoard = {
  load: (route) => ask('board', { p_route: route }),
  send: (run, name) => ask('send', { p_name: name, p_route: run.route, p_bird: run.bird, p_seconds: run.time, p_track: run.track }),
  rename: (name) => ask('rename', { p_name: name }),
};
}
