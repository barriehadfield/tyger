"""Usage report: accounts, what signed-in people did, and anonymous usage (Help > Usage and privacy).

    python3 -I tools/aikido/usage_report.py            # the live database
    python3 -I tools/aikido/usage_report.py --local    # the local test copy (wrangler dev --local)
    python3 -I tools/aikido/usage_report.py --videos   # also every video with a mark, not just the top 15

Read-only: it runs SELECTs through wrangler against the aikido-sync D1 database. Keep what it prints private.
"""
import json, re, subprocess, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
WORKER = HERE / "sync-worker"
LOCAL = "--local" in sys.argv
ALL = "--videos" in sys.argv
PERSIST = next((a.split("=", 1)[1] for a in sys.argv if a.startswith("--persist-to=")), None)
DAY = 86400000
MARK = {"w": "Watched", "s": "Favourite", "x": "Not useful"}


def q(sql):
    cmd = ["npx", "wrangler", "d1", "execute", "aikido-sync", "--json", "--command", sql]
    cmd += ["--local"] + (["--persist-to", PERSIST] if PERSIST else []) if LOCAL else ["--remote"]
    r = subprocess.run(cmd, cwd=WORKER, capture_output=True, text=True, env={**__import__("os").environ, "WRANGLER_SEND_METRICS": "false"})
    if r.returncode:
        sys.exit(f"wrangler failed:\n{r.stderr or r.stdout}")
    out = json.loads(r.stdout)
    return out[0]["results"] if isinstance(out, list) else out["results"]


def titles():
    t = {}
    for f in (HERE / "data").glob("*.xml"):
        for m in re.finditer(r"<link href='[^']*?v=([\w-]{11})[^']*'>(.*?)</link>", f.read_text()):
            t.setdefault(m.group(1), re.sub(r"<[^>]+>", "", m.group(2)).strip())
    try:
        for k, v in json.loads((HERE / ".cache" / "oembed.json").read_text()).items():
            if isinstance(v, dict) and v.get("title"):
                t[k] = v["title"]
    except (OSError, ValueError):
        pass
    return t


def day(ms):
    return time.strftime("%d %b %Y", time.localtime(ms / 1000)) if ms else "-"


def table(rows, heads):
    if not rows:
        print("  (none)")
        return
    w = [max(len(str(h)), *(len(str(r[i])) for r in rows)) for i, h in enumerate(heads)]
    print("  " + "  ".join(str(h).ljust(w[i]) for i, h in enumerate(heads)))
    for r in rows:
        print("  " + "  ".join(str(c).ljust(w[i]) for i, c in enumerate(r)))


def top(rows, n, title):
    rows = rows if ALL else rows[:n]
    return [(c, v, title.get(v, "?")[:70]) for v, c in rows]


T = titles()
now = int(time.time() * 1000)
print(f"Usage report, {'local test copy' if LOCAL else 'live database'}, {day(now)}\n")

# accounts
users = q("SELECT name, created FROM users ORDER BY created")
try:
    ses = {r["name"]: r for r in q("SELECT name, COUNT(*) n, MAX(COALESCE(seen, created)) last FROM sessions GROUP BY name")}
except SystemExit:
    ses = {r["name"]: r for r in q("SELECT name, COUNT(*) n, MAX(created) last FROM sessions GROUP BY name")}
per = {}
for r in q("SELECT name, SUBSTR(key, 1, 11) k, value, COUNT(*) n FROM ticks WHERE value != '0' AND (key LIKE 'aikido-vid-%' OR key LIKE 'aikido-see%' OR key LIKE 'aikido-chk-%') GROUP BY name, k, value"):
    d = per.setdefault(r["name"], {})
    kind = {"aikido-vid-": "mark", "aikido-seen": "seen", "aikido-chk-": "level"}[r["k"]]
    key = r["value"] if kind == "mark" else kind
    d[key] = d.get(key, 0) + r["n"]
print(f"ACCOUNTS: {len(users)}")
table([(u["name"], day(u["created"]), ses.get(u["name"], {}).get("n", 0), day(ses.get(u["name"], {}).get("last")),
        per.get(u["name"], {}).get("seen", 0), per.get(u["name"], {}).get("w", 0), per.get(u["name"], {}).get("s", 0),
        per.get(u["name"], {}).get("x", 0), per.get(u["name"], {}).get("level", 0)) for u in users],
      ["name", "joined", "browsers", "last used", "opened", "watched", "favourite", "not useful", "levels set"])
print("  browsers = sign-ins still active (each browser that signed in and hasn't signed out)\n")

# signed-in marks, by video
sm = {}
for r in q("SELECT SUBSTR(key, 12) v, value, COUNT(*) n FROM ticks WHERE key LIKE 'aikido-vid-%' AND value IN ('w','s','x') GROUP BY v, value"):
    sm.setdefault(r["v"], {})[r["value"]] = r["n"]

# anonymous
a = q("SELECT COUNT(DISTINCT aid) b, SUM(kind='o') o, COUNT(DISTINCT CASE WHEN kind='o' THEN vid END) vids, "
      f"COUNT(DISTINCT CASE WHEN ts > {now - 7 * DAY} THEN aid END) w7, COUNT(DISTINCT CASE WHEN ts > {now - 30 * DAY} THEN aid END) d30, MIN(ts) first FROM usage")[0]
print("ANONYMOUS USAGE (signed-out browsers that share it; signed-in browsers stopped sending on 28 Dec 2026)")
print(f"  browsers: {a['b'] or 0} (active in the last 7 days: {a['w7'] or 0}, last 30 days: {a['d30'] or 0}); since {day(a['first'])}")
print(f"  video opens: {a['o'] or 0}, of {a['vids'] or 0} different videos; "
      f"{(a['o'] or 0) / max(a['b'] or 1, 1):.1f} opens per browser")
# each browser's latest mark per video
cur = q("SELECT u.vid v, u.value m FROM usage u JOIN (SELECT aid, vid, MAX(ts) t FROM usage WHERE kind='m' GROUP BY aid, vid) l "
        "ON u.aid = l.aid AND u.vid = l.vid AND u.ts = l.t AND u.kind = 'm' WHERE u.value IN ('w','s','x')")
am = {}
for r in cur:
    am.setdefault(r["v"], {}); am[r["v"]][r["m"]] = am[r["v"]].get(r["m"], 0) + 1
tot = {m: sum(d.get(m, 0) for d in am.values()) for m in MARK}
print("  marks now: " + ", ".join(f"{MARK[m]} {tot[m]}" for m in MARK) + "\n")

# videos: anonymous and signed-in together (a signed-in browser that shares usage can count in both)
both = {}
for src in (am, sm):
    for v, d in src.items():
        for m, n in d.items():
            both.setdefault(v, {}); both[v][m] = both[v].get(m, 0) + n
for m in ("s", "x", "w"):
    rows = sorted(((v, d[m]) for v, d in both.items() if d.get(m)), key=lambda x: -x[1])
    print(f"{MARK[m].upper()}: {len(rows)} videos" + ("" if ALL or len(rows) <= 15 else ", top 15"))
    table(top(rows, 15, T), ["count", "video", "title"])
    print()
opens = [(r["vid"], r["n"]) for r in q("SELECT vid, COUNT(DISTINCT aid) n FROM usage WHERE kind='o' GROUP BY vid ORDER BY n DESC" + ("" if ALL else " LIMIT 15"))]
print("MOST OPENED (browsers that opened each)")
table(top(opens, 15, T), ["browsers", "video", "title"])
