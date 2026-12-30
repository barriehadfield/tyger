// Makes aikido/share.png, the 1200×630 picture shown when the site's link is shared (og:image in sitegen/page.py).
// Run from tools/aikido when the wording changes: node share_image.mjs
import { chromium } from 'playwright';
const html = `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700&display=swap" rel="stylesheet">
<style>
body{margin:0;width:1200px;height:630px;background:#333;color:#ececec;font-family:Poppins,sans-serif;display:flex;flex-direction:column;justify-content:center;padding:0 90px;box-sizing:border-box;position:relative;overflow:hidden}
.dot{position:absolute;right:-230px;top:-230px;width:500px;height:500px;border-radius:50%;background:#FFA500;opacity:.12}
.k{color:#FFA500;font-weight:600;font-size:26px;letter-spacing:.12em;text-transform:uppercase}
h1{font-size:78px;line-height:1.05;margin:14px 0 22px;font-weight:700}
p{font-size:30px;line-height:1.4;margin:0;color:#cfcfcf;max-width:900px}
.tags{margin-top:34px;display:flex;gap:14px;font-size:24px;font-weight:600}
.t{border:2px solid;border-radius:999px;padding:6px 20px}
.iw{color:#FFA500}.kai{color:#5ec4b6}.oth{color:#b39ddb}
.u{position:absolute;left:90px;bottom:40px;font-size:24px;color:#a8a8a8}
</style></head><body><div class="dot"></div>
<div class="k">Free · nearly 1,000 videos</div>
<h1>Aikido video library</h1>
<p>Sorted by technique and by grade, for the Traditional Aikido Europe (Iwama) and Takemusu Aikido Kai syllabuses.</p>
<div class="tags"><span class="t iw">Iwama</span><span class="t kai">Kai</span><span class="t oth">Aikido</span></div>
<div class="u">tyger.com/aikido</div>
</body></html>`;
const b = await chromium.launch({ channel: 'chrome' });
const pg = await b.newPage({ viewport: { width: 1200, height: 630 } });
await pg.setContent(html, { waitUntil: 'networkidle' });
await pg.screenshot({ path: '../../aikido/share.png' });
await b.close();
