// Tick sync for tyger.com/aikido. Cloudflare Worker + one D1 database (binding DB, tables in schema.sql).
//
//   POST /login   {name, password} -> {token, name, created}
//                 A new name creates the account with that password; an existing name needs the same password.
//   GET  /ticks   (Authorization: Bearer <token>) -> {ticks: {key: [value, updatedMs]}}
//   PUT  /ticks   (Bearer) {ticks: {...}} -> merged ticks; for each key the newer timestamp wins.
//                 Keys: aikido-chk-* ('0' not started, 'a' aware, '1' learnt, '2' practised, '3' confident) and
//                 aikido-vid-<YouTube id> ('0'/'w'/'s'/'x', video status) and aikido-seen-<YouTube id> ('v', opened;
//                 its time is the latest view).
//                 Also the diary: {events: [[key, level, previous, ms, confirm]], seq} adds new entries (each once:
//                 name + key + ms + confirm) and returns entries added since seq, with the new seq.
//   POST /logout  (Bearer) -> ends that device's session
//
// D1 is strongly consistent and each tick is its own row, so two devices syncing at once can't overwrite each other.
// No secrets in this file. Reset a forgotten password by deleting the users row; the next sign-in recreates it
// and the ticks are kept (see CLAUDE.md).

const ORIGINS = ['https://tyger.com', 'https://www.tyger.com', 'http://localhost:8000', 'http://127.0.0.1:8000'];
const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

async function hashPassword(password, salt) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 100000 }, key, 256);
  return hex(bits);
}

function sameText(a, b) {  // compare without stopping at the first difference
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function valid(incoming) {
  return Object.entries(incoming || {}).filter(([k, v]) => Array.isArray(v) && Number.isFinite(v[1]) &&
    (/^aikido-chk-[\w-]{1,120}$/.test(k) ? ['0', 'a', '1', '2', '3'].includes(v[0])
      : /^aikido-vid-[\w-]{11}$/.test(k) ? ['0', 'w', 's', 'x'].includes(v[0])
      : /^aikido-seen-[\w-]{11}$/.test(k) && v[0] === 'v')).slice(0, 6000);
}

// diary levels: 0-3 as first written, 10-14 since Aware was added (10 + level)
const lvl = (v) => Number.isInteger(v) && ((v >= 0 && v <= 3) || (v >= 10 && v <= 14));
function validEvents(incoming) {
  return (Array.isArray(incoming) ? incoming : []).filter((e) => Array.isArray(e) && /^aikido-chk-[\w-]{1,120}$/.test(e[0]) &&
    lvl(e[1]) && lvl(e[2]) && Number.isFinite(e[3]) && e[3] >= 0 && (e[4] === 0 || e[4] === 1)).slice(0, 1500);
}

async function newEvents(env, name, seq) {
  const { results } = await env.DB.prepare('SELECT id, key, value, prev, ts, confirm FROM events WHERE name = ? AND id > ? ORDER BY id LIMIT 5000')
    .bind(name, Number.isFinite(seq) ? seq : 0).all();
  return { events: results.map((r) => [r.key, r.value, r.prev, r.ts, r.confirm]), seq: results.length ? results[results.length - 1].id : seq || 0 };
}

async function allTicks(env, name) {
  const { results } = await env.DB.prepare('SELECT key, value, ts FROM ticks WHERE name = ?').bind(name).all();
  return Object.fromEntries(results.map((r) => [r.key, [r.value, r.ts]]));
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0],
      'Access-Control-Allow-Methods': 'GET, PUT, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin',
    };
    const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (origin && !ORIGINS.includes(origin)) return json({ error: 'origin not allowed' }, 403);

    const path = new URL(req.url).pathname;
    let body = {};
    if (req.method === 'POST' || req.method === 'PUT') {
      if (Number(req.headers.get('Content-Length') || 0) > 600000) return json({ error: 'too large' }, 413);
      try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
    }

    if (path === '/login' && req.method === 'POST') {
      const name = String(body.name || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (!/^[a-z0-9][a-z0-9 ._-]{0,39}$/.test(name)) return json({ error: 'Use a name of letters and numbers (up to 40).' }, 400);
      if (password.length < 4 || password.length > 200) return json({ error: 'Use a password of at least 4 characters.' }, 400);
      let user = await env.DB.prepare('SELECT salt, hash FROM users WHERE name = ?').bind(name).first();
      let created = false;
      if (!user) {
        const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
        const hash = await hashPassword(password, salt);
        const r = await env.DB.prepare('INSERT OR IGNORE INTO users (name, salt, hash, created) VALUES (?, ?, ?, ?)').bind(name, salt, hash, Date.now()).run();
        created = r.meta.changes === 1;
        user = created ? { salt, hash } : await env.DB.prepare('SELECT salt, hash FROM users WHERE name = ?').bind(name).first();
      }
      if (!created && !sameText(await hashPassword(password, user.salt), user.hash)) {
        return json({ error: 'That name is taken, or the password is wrong.' }, 401);
      }
      const token = hex(crypto.getRandomValues(new Uint8Array(32)));
      await env.DB.prepare('INSERT INTO sessions (token, name, created) VALUES (?, ?, ?)').bind(token, name, Date.now()).run();
      return json({ token, name, created });
    }

    // anonymous usage: no sign-in, no name, no IP kept. Only video opens and marks from a random browser id.
    if (path === '/usage' && req.method === 'POST') {
      const aid = String(body.a || '');
      if (!/^[A-Za-z0-9_-]{22}$/.test(aid)) return json({ error: 'bad id' }, 400);
      const now = Date.now();
      const evs = (Array.isArray(body.ev) ? body.ev : []).slice(0, 200).filter((e) => Array.isArray(e) &&
        (e[0] === 'o' || (e[0] === 'm' && ['0', 'w', 's', 'x'].includes(e[2]))) &&
        /^[\w-]{11}$/.test(String(e[1])) && Number.isInteger(e[3]) && e[3] > now - 90 * 864e5 && e[3] < now + 864e5);
      const add = env.DB.prepare('INSERT OR IGNORE INTO usage (aid, kind, vid, value, ts, got) VALUES (?, ?, ?, ?, ?, ?)');
      for (let i = 0; i < evs.length; i += 50) await env.DB.batch(evs.slice(i, i + 50).map((e) => add.bind(aid, e[0], e[1], e[0] === 'm' ? e[2] : '', e[3], now)));
      return json({ ok: true, n: evs.length });
    }

    const auth = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const row = /^[0-9a-f]{64}$/.test(auth) ? await env.DB.prepare('SELECT name FROM sessions WHERE token = ?').bind(auth).first() : null;
    const name = row && row.name;
    if (!name) return json({ error: 'not signed in' }, 401);
    // when each signed-in browser was last used (at most one write an hour); never stops a sync
    try {
      const now = Date.now();
      await env.DB.prepare('UPDATE sessions SET seen = ? WHERE token = ? AND (seen IS NULL OR seen < ?)').bind(now, auth, now - 3600e3).run();
    } catch {}

    if (path === '/ticks' && req.method === 'GET') {
      return json({ name, ticks: await allTicks(env, name) });
    }
    if (path === '/ticks' && req.method === 'PUT') {
      // newer timestamp wins, per tick, inside the database
      const up = env.DB.prepare('INSERT INTO ticks (name, key, value, ts) VALUES (?, ?, ?, ?) ' +
        'ON CONFLICT (name, key) DO UPDATE SET value = excluded.value, ts = excluded.ts WHERE excluded.ts > ticks.ts');
      const rows = valid(body.ticks);
      for (let i = 0; i < rows.length; i += 50) await env.DB.batch(rows.slice(i, i + 50).map(([k, v]) => up.bind(name, k, v[0], v[1])));
      if (!('events' in body)) return json({ name, ticks: await allTicks(env, name) });
      // the diary: each entry stored once, then everything added since the device's last sync
      const add = env.DB.prepare('INSERT OR IGNORE INTO events (name, key, value, prev, ts, confirm) VALUES (?, ?, ?, ?, ?, ?)');
      const evs = validEvents(body.events);
      for (let i = 0; i < evs.length; i += 50) await env.DB.batch(evs.slice(i, i + 50).map((e) => add.bind(name, e[0], e[1], e[2], e[3], e[4])));
      return json({ name, ticks: await allTicks(env, name), ...(await newEvents(env, name, Number(body.seq))) });
    }
    if (path === '/logout' && req.method === 'POST') {
      await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(auth).run();
      return json({ ok: true });
    }
    return json({ error: 'not found' }, 404);
  },
};
