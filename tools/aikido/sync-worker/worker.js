// Tick sync for tyger.com/aikido. Cloudflare Worker + one KV namespace (binding SYNC).
//
//   POST /login   {name, password} -> {token, name, created}
//                 A new name creates the account with that password; an existing name needs the same password.
//   GET  /ticks   (Authorization: Bearer <token>) -> {ticks: {key: [value, updatedMs]}}
//   PUT  /ticks   (Bearer) {ticks: {...}} -> merged ticks; for each key the newer timestamp wins
//   POST /logout  (Bearer) -> ends that device's session
//
// KV keys:  user:<name> -> {salt, hash, created}   session:<token> -> name   ticks:<name> -> {key: [value, ms]}
// No secrets in this file. Reset a forgotten password by deleting user:<name>; the next sign-in recreates it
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

function merge(stored, incoming) {
  const out = { ...stored };
  for (const [k, v] of Object.entries(incoming || {})) {
    if (!/^aikido-chk-[\w-]{1,120}$/.test(k) || !Array.isArray(v) || (v[0] !== '0' && v[0] !== '1') || typeof v[1] !== 'number') continue;
    if (!out[k] || v[1] > out[k][1]) out[k] = [v[0], v[1]];
  }
  return out;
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
      if (Number(req.headers.get('Content-Length') || 0) > 200000) return json({ error: 'too large' }, 413);
      try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
    }

    if (path === '/login' && req.method === 'POST') {
      const name = String(body.name || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (!/^[a-z0-9][a-z0-9 ._-]{0,39}$/.test(name)) return json({ error: 'Use a name of letters and numbers (up to 40).' }, 400);
      if (password.length < 4 || password.length > 200) return json({ error: 'Use a password of at least 4 characters.' }, 400);
      const user = await env.SYNC.get('user:' + name, 'json');
      let created = false;
      if (!user) {
        const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
        await env.SYNC.put('user:' + name, JSON.stringify({ salt, hash: await hashPassword(password, salt), created: Date.now() }));
        created = true;
      } else if (!sameText(await hashPassword(password, user.salt), user.hash)) {
        return json({ error: 'That name is taken, or the password is wrong.' }, 401);
      }
      const token = hex(crypto.getRandomValues(new Uint8Array(32)));
      await env.SYNC.put('session:' + token, name);
      return json({ token, name, created });
    }

    const auth = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const name = /^[0-9a-f]{64}$/.test(auth) ? await env.SYNC.get('session:' + auth) : null;
    if (!name) return json({ error: 'not signed in' }, 401);

    if (path === '/ticks' && req.method === 'GET') {
      return json({ name, ticks: (await env.SYNC.get('ticks:' + name, 'json')) || {} });
    }
    if (path === '/ticks' && req.method === 'PUT') {
      const merged = merge((await env.SYNC.get('ticks:' + name, 'json')) || {}, body.ticks);
      await env.SYNC.put('ticks:' + name, JSON.stringify(merged));
      return json({ name, ticks: merged });
    }
    if (path === '/logout' && req.method === 'POST') {
      await env.SYNC.delete('session:' + auth);
      return json({ ok: true });
    }
    return json({ error: 'not found' }, 404);
  },
};
