"""Files for search engines and language models, written after the page (build.py):

- aikido/llms-full.txt: the techniques as Markdown (names, meaning, notes with their sources, every video by style
  with its channel and link), read back from the finished page so it never drifts from it.
- llms.txt, robots.txt and sitemap.xml at the site root (tyger.com/…), since crawlers only look there. robots.txt
  allows everything and names the sitemap; the sitemap lists /aikido/ only (the home page isn't linked to it).
"""
import datetime
import html
import os
import re

from . import lastmod
from .xref import read_full
from .config import REPO

SITE = "https://tyger.com"
URL = SITE + "/aikido/"
STYLE = {"iw": "Iwama", "kai": "Kai", "oth": "Other styles"}
LICENCE = "CC BY 4.0"
LICENCE_URL = "https://creativecommons.org/licenses/by/4.0/"
CITE = (f"Cite as: Takemusu video library, {URL} (the technique's own page where there is one). "
        f"The site's own text and data are licensed {LICENCE} ({LICENCE_URL}); the notes paraphrase the sources they number, "
        "and the videos belong to their owners.")
# AI and search crawlers named one by one, each allowed in full (a named group replaces "*" for that crawler).
BOTS = ["Googlebot", "Bingbot", "Google-Extended", "GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot",
        "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User", "Applebot", "Applebot-Extended",
        "CCBot", "DuckAssistBot", "Meta-ExternalAgent", "MistralAI-User", "cohere-ai"]


def text(h):
    """HTML → plain text: tags dropped, entities decoded, spaces tidied."""
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", h))).strip()


def refs_in(h):
    """[(n, title, url)] of the numbered source links in this HTML."""
    return [(int(k), html.unescape(t), html.unescape(u))
            for u, t, k in re.findall(r'<a class="sref" href="([^"]+)" title="([^"]*)"[^>]*>(\d+)</a>', h)]


def techniques(page):
    """[(names, meaning, [(summary sentence, [(n, title, url)])], [(point, [(n, title, url)])], {style: [(title, channel, url)]})]."""
    out = []
    start = page.find('id="techniques"')
    heads = list(re.finditer(r'<h3 id="tech-([^"]+)"[^>]*>(.*?)</h3>', page[start:]))
    for i, m in enumerate(heads):
        a = start + m.end()
        b = start + heads[i + 1].start() if i + 1 < len(heads) else page.find("</table>", a) + 8
        seg = page[a:b]
        names = text(re.sub(r'<a class="anchor".*?</a>', "", m.group(2)))
        mean = re.search(r'<p class="sub">(.*?)</p>', seg)
        note = re.search(r'<details class="tnote">(.*?)</details>', seg, re.S)
        summ, points = [], []
        if note:
            n = note.group(1)
            body = n.split('<p class="kp">')[0]
            for p in re.findall(r'<p class="tsum">(.*?)</p>', body, re.S):
                # each sentence ends with its [n] citations
                for part in re.findall(r'(.*?)(<span class="kps cite">.*?</span>|$)', p, re.S):
                    if text(part[0]):
                        summ.append((text(part[0]), refs_in(part[1])))
            for li in re.findall(r"<li>(.*?)</li>", n, re.S):
                pt = text(re.sub(r'<span class="kps cite">.*?</span>', "", li))
                points.append((pt, refs_in(li)))
        vids = {}
        table = seg[seg.find('<table class="t tech">'):] if '<table class="t tech">' in seg else ""
        for v in re.finditer(r'<span class="vid vid-(\w+)" data-u="([^"]+)"><a class="yt"[^>]*>(.*?)</a>(.*?)</span></span>', table, re.S):
            ch = re.search(r'<span class="src"[^>]*>([^<]*)', v.group(4))
            vids.setdefault(v.group(1), []).append((text(v.group(3)), text(ch.group(1)) if ch else "", html.unescape(v.group(2))))
        out.append((names, text(mean.group(1)) if mean else "", summ, points, vids))
    return out


def full_md(page):
    today = datetime.date.today().isoformat()
    L = ["# Takemusu video library", "",
         f"> A free library of aikido videos from teachers and dojos, sorted by technique and by grade for two syllabuses: "
         f"Traditional Aikido Europe (Iwama) and Takemusu Aikido Kai. Source: {URL} (updated {today}).", "",
         "Each technique below has its names, what it means, short notes with numbered sources, and its videos grouped by "
         "style: Iwama (the Morihiro Saito line), Kai (Takemusu Aikido Kai, from Suzuki Toshinobu) and other styles. "
         "Each video gives its YouTube channel. The videos belong to their owners; the notes paraphrase the sources cited. "
         "Learn aikido from a qualified teacher.", "", CITE, "",
         "Syllabuses: [TAE Grading Syllabus, December 2025](https://traditionalaikido.eu/onewebmedia/TAE%20Syllabus%202025_final_en.docx.pdf) "
         "(Iwama, 6th to 1st kyu); Takemusu Aikido Kai Norwich grading syllabus (Kai, 7th to 1st kyu), available on request from the club.", ""]
    keys = re.findall(r'<h3 id="tech-([^"]+)"', page[page.find('id="techniques"'):])
    for key, (names, mean, summ, points, vids) in zip(keys, techniques(page)):
        L += [f"## {names}", "", f"Page: {URL}{key}/", ""]
        if mean:
            L += [mean, ""]
        if summ:
            L += [" ".join(st + "".join(f" [{n}]" for n, _, _ in refs) for st, refs in summ), ""]
        if points:
            L.append("Key points:")
            for pt, refs in points:
                L.append(f"- {pt}" + "".join(f" [{n}]" for n, _, _ in refs))
        srcs = sorted({r for _, refs in summ + points for r in refs})
        if srcs:
            L.append("")
            L += [f"[{n}]: {t} <{u}>" for n, t, u in srcs]
            L.append("")
        for st in ("iw", "kai", "oth"):
            if vids.get(st):
                L.append(f"Videos, {STYLE[st]}:")
                L += [f"- [{t}]({u})" + (f" ({c})" if c else "") for t, c, u in vids[st]]
                L.append("")
    return "\n".join(L).replace("\n\n\n", "\n\n").strip() + "\n"


def llms_txt(pages):
    today = datetime.date.today().isoformat()
    info = {"about", "principles", "techniques", "attacks", "syllabus", "channels"}
    tech = "\n".join(f"- [{n}]({URL}{k}/)" + (f": {m}" if m else "") for k, n, m in pages if k not in info)
    return LLMS + f"""- [About the library]({URL}about/): what it is, the two syllabuses, how videos are tagged and chosen, how notes are sourced.
- [Principles]({URL}principles/): the principles behind the techniques (kihon, riai, grounding, awase, musubi, kuzushi, zanshin and more), each with its sources and videos.
- [All techniques]({URL}techniques/): every technique with its meaning and number of videos.
- [By attack]({URL}attacks/): the techniques each syllabus names from each attack, with grades.
- [Syllabus]({URL}syllabus/): what each kyu grade asks for in the TAE (Iwama) and Takemusu Aikido Kai syllabuses.
- [Video channels]({URL}channels/): every YouTube channel, who runs it, its lineage and style.

## Techniques

{tech}

## Optional

- [videos.json]({URL}videos.json): every video filed under a technique, with title, link, YouTube channel, style, teacher where its title names them, and techniques.

## Citing and licence

{CITE}

Updated {today}.
"""


LLMS = f"""# tyger.com

> Barrie Hadfield's site. Its main content is a free aikido video library, the Takemusu video library.

## Aikido video library

- [Takemusu video library]({URL}): around 1,000 YouTube videos from teachers and dojos, sorted by technique and by grade for the Traditional Aikido Europe (Iwama) and Takemusu Aikido Kai syllabuses, with notes on each technique and their sources.
- [The library as Markdown]({URL}llms-full.txt): every technique with its names, meaning, notes, sources and videos by style and channel.
"""


def write(out_html, pages=()):
    """pages: [(technique key, names)] from seo.write(), for llms.txt and the sitemap."""
    page = read_full(out_html)  # with the .xref sections (xref.py)
    main = lastmod.when("aikido/", page)
    robots = "".join(f"User-agent: {b}\nAllow: /\n\n" for b in BOTS)
    files = {
        os.path.join(os.path.dirname(out_html), "llms-full.txt"): full_md(page),
        os.path.join(REPO, "llms.txt"): llms_txt(pages),
        os.path.join(REPO, "robots.txt"): ("# Everyone, search engines and AI crawlers included, is welcome to read and index the whole site.\n\n"
                                           + robots + f"User-agent: *\nAllow: /\n\nSitemap: {SITE}/sitemap.xml\n"),
        os.path.join(REPO, "sitemap.xml"): ('<?xml version="1.0" encoding="UTF-8"?>\n'
                                            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                                            f'<url><loc>{URL}</loc><lastmod>{main}</lastmod></url>\n'
                                            + "".join(f'<url><loc>{URL}{k}/</loc><lastmod>{lastmod.DATES[k]}</lastmod></url>\n'
                                                      for k, *_ in pages)
                                            + "</urlset>\n"),
    }
    for p, s in files.items():
        with open(p, "w", encoding="utf-8") as f:
            f.write(s)
    lastmod.save()
    return files
