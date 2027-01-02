# tyger.com

Barrie Hadfield's personal site. GitHub Pages serves this repo (`barriehadfield/tyger`, branch `main`, root folder). `CNAME` points it at tyger.com.

| Path | What it is |
|---|---|
| `index.html` | Home page: dark #333, orange #FFA500, Poppins, "Tyger Tyger, burning bright." Don't change it unless asked. |
| `aikido/index.html` | The aikido video library, served at tyger.com/aikido and open to search engines. It's generated, so never hand-edit it (see below). |
| `aikido/xref.html` | Written by the build (`sitegen/xref.py`): the secondary sections at the end of About, which the page fetches after it has loaded (see "Secondary sections live in About"). Never hand-edit; not in the sitemap. |
| `aikido/llms-full.txt`, `llms.txt`, `robots.txt`, `sitemap.xml` | Written by the build (`sitegen/llms.py`): the techniques as Markdown for language models, and the root files crawlers look for. Never hand-edit. |
| `aikido/<technique>/index.html`, `aikido/videos.json` | Written by the build (`sitegen/seo.py`): one small page per technique for search engines (names, meaning, notes with sources, videos by style, a link into the library), and every filed video as data. Never hand-edit. |
| `aikido/share.png` | The link-preview picture (og:image), made by `node share_image.mjs` in `tools/aikido`. Pages link it as `share.png?v=<hash>` (`SHARE_PNG` in `sitegen/config.py`), so a new picture gets a new address and sites that cached the old one fetch it again; rebuild after remaking it. |
| `tools/aikido/build.py` | Builds `aikido/index.html`, then runs `check.py`. A failed check exits 1: don't push. |
| `tools/aikido/data/*.xml` | The latest exports of the three doc tabs. Content, from the doc. |
| `tools/aikido/data/*.json` | Hand-kept content tables (see "Where to change what"). |
| `tools/aikido/page/page.css` | The page's CSS, inlined at build time. |
| `tools/aikido/page/*.html` | Fixed markup included as is: `top.html` (top bar, sign-in box), `video-dialog.html`, `help.html` (About), `welcome.html`. |
| `tools/aikido/page/js/*.js` | The page's script, one file per feature (store, view, ticks, video marks, sync, menu, jumps, tabs and syllabus, search, popups, nav, video dialog). The build joins them in name order inside one function, so they share variables and order matters (`page_js()` in `sitegen/config.py`). Format with `npx prettier --write "page/js/*.js"` from `tools/aikido`. |
| `tools/aikido/sitegen/` | The generator code; module map under "How the site is built" and in `sitegen/__init__.py`. |
| `tools/aikido/check.py` | Page, data and privacy checks; `--browser` adds Playwright checks at 390px and 1400px. |
| `tools/aikido/check_channels.py` | Checks every video's label against its real YouTube channel (oEmbed, cached in `.cache/`). |
| `tools/aikido/refresh.py` | Legacy: imports Claude Doc `read` results into `data/<tab>.xml`. Not used now (see Source of truth). |
| `_config.yml` | Stops Pages from serving `CLAUDE.md` and `tools/`. |

## Deploy

Commit to `main` and push. Pages rebuilds in about a minute. There's no build step on GitHub: the generated HTML is committed.

```
python3 -I tools/aikido/build.py              # build + checks; must say "checks passed"
python3 -I tools/aikido/check.py --browser    # before pushing layout or JS changes (one-time: npm install in tools/aikido)
# The browser check (browser_check.mjs) serves the page over http on a spare port (so xref.html loads) and covers: layout at 390/1400px, nav landing, view switch, search, ticks mirroring,
# the video dialog (both sizes, no extra YouTube tab), the Syllabus tab (stages, cards, technique clicks, Back across
# tabs), levels and the Progress tab, the Help page, and sign-in/sync (levels and diary) against a fake service.
# YouTube is blocked during it. Add a check there for any new behaviour.
python3 -I tools/aikido/check_channels.py     # after adding videos
git add -A && git commit -m "aikido: <what changed>" && git push
```

### Where to change what

| To change | Edit |
|---|---|
| Page text, tables, videos | `data/path.xml`, `data/grades.xml`, `data/ref.xml` directly |
| Video source labels, their style, channel names, people for search | `data/sources.json` |
| Techniques index: techniques, names, title regex, Howcast numbers | `data/techniques.json` |
| Notes per technique | `data/technique_notes.json` |
| Index by attack: attacks, groups, what each club does, search aliases | `data/attacks.json` |
| Search ideas ("footwork" also finds tai sabaki) | `data/search.json` |
| Extra glossary terms, words never linked | `data/glossary.json` |
| Howcast playlist | `data/howcast.json` |
| Look and behaviour | `page/page.css`, `page/js/<feature>.js`, fixed markup in `page/*.html` |
| Markup of generated sections | `sitegen/` (see "How the site is built"); shared HTML pieces in `sitegen/markup.py` |
| Attack icons | `sitegen/attack_icons.py` |

Run any Python here with `python3 -I`. The scripts put their own folder on the path, so the `sitegen` package still loads.

## Search engines, sharing and language models

Since 27 Dec 2026 (Barrie) the library is meant to be found, shared and read by language models. It used to be private (noindex, no robots.txt naming it); that's over.
- **Head** (`sitegen/page.py`): a title and description (`SITE_DESC`, starting "Around 1,000 free aikido videos"); the top bar's name is the page's h1 (`h1.brand-h` in `page/top.html`, styled to look as before), `canonical` https://tyger.com/aikido/, Open Graph and Twitter card tags with `share.png`, schema.org `CollectionPage` JSON-LD, and a `<link rel="alternate" type="text/markdown">` to `llms-full.txt`. No `noindex` anywhere; `referrer no-referrer` stays. `check.py` checks these.
- **Root files** (crawlers look only at the domain root, so they sit there although the site is in `/aikido/`): `robots.txt` (allow all, names the sitemap), `sitemap.xml` (lists /aikido/), `llms.txt` (points at the library and `llms-full.txt`). All written by `sitegen/llms.py` on every build.
- **Technique pages** (`sitegen/seo.py`, Dec 2026): the library is one big page, so each technique also gets `tyger.com/aikido/<key>/` with its own title, searched name and count first ("Tanto dori (tanken dori): 12 aikido videos | Takemusu video library": the name matching its address, then one other name; `search_names()`), a description that ends "Part of a free library of around 1,000 aikido videos." (`LIB_SIZE`; ", with sourced notes" dropped when it would run past 155 characters), a visible line "One of 49 techniques in a free library of around 1,000 aikido videos…" under the meaning (Barrie, 31 Dec 2026: a searcher should see it is a whole library), canonical, breadcrumb JSON-LD and one h1, read back from the finished page like llms-full.txt. "Watch in the library" links to `#tech-<key>`. A technique with no videos gets a page with `noindex`, left out of the sitemap. The library's footer links every page. The sitemap, llms.txt and llms-full.txt (`Page:` lines) list them; `videos.json` holds every filed video. `check.py` checks each one.
- **Information pages** (`sitegen/seo.py`, Dec 2026; `STATIC` lists them): `/aikido/about/` (what the library is, the two syllabuses, the tags, how videos are chosen, how notes are sourced, Sources and credits, the files for language models), `/aikido/principles/` (every principle with its statement, technique links, Watch videos and folded sources, from `principles.json`), `/aikido/techniques/` (every technique with its meaning and video count), `/aikido/attacks/` (the Index by attack, read back from the page, technique names linking to their pages), `/aikido/syllabus/` (the grade map and both syllabuses' grade checklists from `doc.SYL`, items linked to technique pages; the Kai syllabus itself is never linked) and `/aikido/channels/` (the Video channels section, read back from the finished page). Principles, By attack and Syllabus were added on 2 Jan 2027 so Google has clear pages to offer as sitelinks (Barrie). `check.py` fails if one is missing from the sitemap or a link between pages leads nowhere. Each static page has a breadcrumb line to all six; they come first in the sitemap and llms.txt, and the library's footer links them. Keep About's text true and within the sourcing rules, as for the page's own About.
- **Dates** (`sitegen/lastmod.py`, Dec 2026): each public page keeps its date until its content changes (a hash of the page without dates, in `data/lastmod.json`, committed). It feeds the sitemap's `lastmod`, the static pages' `dateModified` and their "Updated" line. Pages write `{{MOD}}` / `{{MODISO}}` where the date goes.
- **Licence:** the site's own text and data are CC BY 4.0 (Barrie, 29 Dec 2026), crediting the Takemusu video library; videos and cited sources stay with their owners. Stated in the footers, JSON-LD `license`, About › Terms, the static About page, llms.txt, llms-full.txt and videos.json.
- **For language models:** `robots.txt` names the AI and search crawlers (`BOTS` in `llms.py`), each allowed in full; llms.txt gives each technique's meaning and a "Citing and licence" section (`CITE`). Technique pages give each video its style tag, the teacher its title names (`title_people`) and its channel by name linked to its card, plus "Attacks" (from the Index by attack) and "More in <group>" links. videos.json adds the real YouTube title and length from the local caches, the teacher, channel links and pages. No hidden text for search engines (Barrie, 29 Dec 2026: Google can count it as spam); the description, Open Graph and JSON-LD say what the page is.
- **Brand:** "Takemusu video library" everywhere (top bar, og:site_name, JSON-LD, llms files, licence credit; Barrie, 30 Dec 2026, after a day as "Aikido video library"; before that "Takemusu aikido video library"). Keep the word "aikido" in the main page title and descriptions, since the name no longer has it.
- **llms-full.txt** is read back from the finished page: every technique's names, meaning, notes with numbered sources, and videos by style with channel and link. It follows the page, so change content in `data/` as usual.
- **Still don't link the library from `index.html`** (Barrie's choice: discovery is by sitemap and Search Console). `check.py` fails if the home page mentions aikido.
- **Sharing:** a Share button in the top bar (`#sharebtn`, an arrow on phones) opens `#sharebox` (`page/top.html`, `page/js/16-share.js`): Copy link first, then Email, WhatsApp, Facebook, X and LinkedIn share links. Not the system share sheet: on a Mac it offers AirDrop, Notes and the like (Barrie, Dec 2026). Always the public address, never the current #anchor. Also a line in About › Feedback; not in the welcome (Barrie: too loud there).
- **Google Search Console:** the property is the URL prefix `https://tyger.com/` under Barrie's tyger.com Google account, verified by `googlea73c5824f0cd73d0.html` at the repo root (Dec 2026). Never remove that file, or the site loses verification. The sitemap was submitted there on 27 Dec 2026.
- **Bing Webmaster Tools** (feeds Bing, ChatGPT search and Copilot): tyger.com imported from Search Console under the same Google account, sitemap submitted, 27 Dec 2026.

## The aikido site

Barrie trains at two clubs and the site compares them side by side, grade by grade up to (not including) Shodan.

- **Iwama**: the Takemusu Aikido Online Dojo line (Lewis Bernaldo de Quiros, TAE). Graded on the TAE Grading Syllabus (Dec 2025), 6th to 1st kyu. Barrie's main path.
- **Kai**: the Norwich club, Takemusu Aikido Kai Norwich (from Suzuki Toshinobu's Takemusu Aikido Kai, Japan). Graded 7th to 1st kyu.

### Naming rules (Barrie's instructions)

- Call the two styles **Iwama** and **Kai**, everywhere. Both clubs are "Takemusu", so only "Kai" marks the Norwich side.
- Teachers can be named as teachers (in video titles and credits, e.g. "Lewis and Michael Ormerod, demonstration"). Never say or imply that one is Barrie's own teacher: no "my teacher", no linking a named teacher to Barrie. Where the site talks about the teaching at Barrie's clubs, say "Iwama teacher" and "Kai teacher".
- Lewis Bernaldo de Quiros, Saito, Nemoto and other public teachers are fine to name.
- Write **Lewis Bernaldo de Quiros** in full, never plain "Lewis", as TAE's own site does (Dec 2026). Never name students (gradings, demonstrations): describe the video instead.
- Credit a teacher or place in a link text only when the YouTube title or description confirms it.
- Write in plain English and put the Japanese term first. Keep it a personal reference, not over-instructional.

### Sources for claims (Barrie's rule, Dec 2026)

**No comparisons, no restating the syllabuses (Barrie, 25 Dec 2026):** "We don't need any comparison about the syllabuses, and as we have links to them we don't need to repeat what is said in them." Don't write text that compares the TAE and Kai syllabuses or styles ("Iwama does X, Kai does Y", "where they differ"), and don't paraphrase or summarise a syllabus PDF where a link to it is right there. The grade checklists, the stage → grade pairing, the Index by attack, the name colours and the links to the PDFs stay: they're functional. Removed on this rule: How the two styles differ, Names that differ, the grade map's What's new column, the stage leads, the checklist paraphrases, the Iwama/Kai lines in the technique notes, the grade columns in Reference (Pins and throws, Versions and levels, Sword, Staff), the TAE Dan-level table and principle prose, and the grading row of The two organisations.

No made-up or misleading content. Every statement of technique advice, style practice, history, lineage or meaning needs an accredited source **of the style it talks about**, shown on the page. If no source says it, delete it or cut it down to what a source does say. Don't keep unsupported text under a "general guidance" label, and never put a cue or saying in quotation marks unless it's verbatim from the cited source.
- **Never link the Kai club's members-only files (Barrie, 27 Dec 2026):** the Kai club syllabus PDF and the promotion process and Dan grading requirements pages sit in the club's members area. Cite them by name without a link, and where the syllabus is introduced say it is "available on request from the club" (the welcome, About's sources line, the Syllabus intro, Sources and credits). The club's public pages and blog posts can still be linked.
- **Syllabuses (the only two):** the TAE Grading Syllabus PDF (Iwama) and the Kai club syllabus PDF (Kai). Grade, attack and position facts come from these; one citation per stage or section is enough. Kai items not in the PDF come from the club's own promotion process page (posture, tai no henka, shikko, ukemi before 7th, 6th and 5th kyu, how grading and assessment work), cited "(Source: Kai club: promotion process)", and Dan grading requirements page (Dan grades, jiyu waza), cited "(Source: Kai club: Dan grading)" (Barrie accepted both, Dec 2026). Anything about Kai that none of these says is cut.
- **Describe syllabuses and sources, not what clubs do.** Write "in the TAE syllabus", "the Kai syllabus has", "not in any syllabus here", or cite the club page that says it; never "both clubs do", "neither club uses", "ask at the club". Prefer wording that still works if another syllabus is added. Barrie's own statements (he trains at two clubs, In the dojo) are fine.
- **Iwama:** Traditional Aikido Europe (traditionalaikido.eu, TAE Journal), the Online Dojo (aikidoonline.org), Lewis Bernaldo de Quiros's own articles and interviews, Morihiro Saito's writings and interviews (Aikido Journal), Hitohiro Saito, and established Iwama-line bodies (TIA Europe, Philippe Voarino, TAAI). Name the body: never present another body's syllabus as TAE's.
- **Kai:** Takemusu Aikido Kai Norwich (site and blog), Takemusu Aikido Kai Japan, UK Takemusu Aikido Kai, Bristol, Australia. A Kai explanation needs a Kai source; an Iwama source never stands in for Kai.
- **General** (Wikipedia, Aikikai, Stenudd and other styles): only for what a word means or general history, never for how Iwama or Kai practise.
- **YouTube:** a video's own title or description supports only what it literally says.
- **Markup:** in the XML, put ` (Source: <link>short name</link>)` right after the sentence, before any ` ▸ ` video part, never straight after video links (the build reads `(Name)` there as a channel credit). On the page every "(Source: …)" is wrapped in `<span class="cite">` by the last finish pass (`sitegen/cite.py`: text only, never attribute values such as the glossary's `data-d`), and the notes' [n] links and Sources line carry `.cite` too, so all citations show smaller and muted (`.cite` in `page.css`). Don't write the span by hand. In `technique_notes.json`, each key point is `[text, i, …]`, citing entries of that technique's `sources` by index (shown as [1], [2]), of the right style (`tech_note()` in `sitegen/techniques.py`).

### Source of truth: the files in `tools/aikido/data/`

**Since 21 Dec 2026 the site's own files are the source of truth.** Barrie no longer keeps the Claude Doc up to date and doesn't want it updated. Make every content change directly in `tools/aikido/data/*.xml` (and the JSON tables), then rebuild. Don't edit the Claude Doc, and don't run `refresh.py`, which would overwrite local edits with the stale doc.

The XML is the Claude Docs export format. The rules:
- A paragraph is `<paragraph id='…'>` holding `<text>` runs, with `<bold>`, `<italic>` and `<link href='…'>` nested inside.
- Table cells are `<cell>`s in `<row>`s.
- `<gone>` elements are deleted blocks; the build skips them.
- Keep ids unique, but new ones don't need to follow the doc's numbering.
- Put labels as `LABEL: ` text directly before video links.

Edit with a small Python script or a careful exact-string replace, then build. The checks catch broken markup, links and labels.

Background on the doc, kept for reference only:


The content lives in a Claude Doc, "My aikido path: training at two clubs":
- Slug: `84838172-2ca0-49da-8fd5-336aacc715b2`
- URL: https://claude.ai/artifact/HN5L6BQBtBXARf8X5wdP1T

| Tab | Tab id | Body node | XML file |
|---|---|---|---|
| My path | `787d1c35-e5dd` | `5d271d1d-bc1e` | `path.xml` |
| Grade by grade: Iwama and Kai | `ed9d0a0e-6269` | `caa1d545-8dfe` | `grades.xml` |
| Reference | `cc662aa2-6ff0` | `49999e7c-d182` | `ref.xml` |

The Docs tools, if you have them:
- **Export a tab:** `read(ref={"object":"node","id":<body>}, container={"kind":"project","id":<slug>}, engine="prose", payload={"kind":"view","sinceRev":0})`. Then run `python3 -I tools/aikido/refresh.py <saved result file> [...]`. It finds the XML in the result, works out the tab from `<doc node=…>`, refuses partial reads, writes `data/<tab>.xml`, and builds and checks.
- **Make an edit:** use `update` with `payload.ops`. Full ids carry the prefix `mzbn0vq4x59.` (block ids print as `.123`).

Editing notes:
- Markdown `<br>` in table cells is not supported; use ` ▸ ` instead.
- `find` is case-insensitive; earlier ops can consume later finds.
- Whole-block replace and delete need `ifHash` and `ifRev`.
- To append links to a cell, `insert` with `"as":"inline"` and `"side":"end"` on the cell's paragraph id.

(The doc is no longer maintained: edit `tools/aikido/data/*.xml` directly.)


There's an old preview copy as a Claude artifact ("Aikido: Iwama and Kai", https://claude.ai/artifact/2qZrZVUuETEFR3KpwvpHLK). Barrie doesn't need it kept up to date, so don't update it.

To preview locally: `python3 -m http.server 8000 --bind 127.0.0.1` from the repo root, then open http://localhost:8000/aikido/. Rebuild with `python3 -I tools/aikido/build.py` and refresh after each change.

### Doc layout and cell conventions

- **Grades tab:** the stage tables (Stage 1–6) have columns Technique | Iwama | Kai. A cell reads `**grade.** notes ▸ LABEL: [video] · [video] · LABEL2: [video]`.
- **Other topic tables:** "More videos by topic" uses `LABEL: [video] · …` with no `▸`.
- **My path tab:** the tables use `[video] (LABEL)` or `[video] (Source name)` after each link.
- **About page** (`page/help.html`, still `#help` and `help-*` ids; the top-bar button says About). It holds no sources or channels: its Sources and credits section is one line pointing at the two menu entries.
- **Sources and credits** (the end of `ref.xml`) and **Video channels** (`channels_section()`, from `channels.json`) are the last two of the secondary sections at the end of About (see below). `reference()` in `sitegen/page.py` cuts Sources and credits out of Reference. Their ids stay (`ref-sources-and-credits`, `ref-video-channels`, `chan-*`), so old links and citations still land, and search indexes them (a section's h1 names its results until the first h2). The browser check covers About's links landing on each and a search hit in Sources and credits.
- **Secondary sections live in About (Barrie, 30 Dec 2026):** the Techniques tab holds only Techniques and the Index by attack, and its side menu lists only those. More videos by topic, Reference (with Seminars), Links, Sources and credits and Video channels are in `<div class="xref">` at the end of `#help`, after About's own text (`page.py`: `main`, `xref`; the side menu is `nav`, while `NAMES` still gets the full list). About's contents have a second row, "Further down" (`.help-toc2`), linking each. Search indexes `.xref` like `<main>` (`50-search.js`); `flash()` opens About for a jump there, as for any About anchor.
  - **Loaded after the page (Jan 2027):** they're about 430 KB of the page, so after `finish()` the build moves `.xref`'s contents into `aikido/xref.html` (`sitegen/xref.py`) and leaves `<div class="xref" data-src="xref.html?v=<hash>"></div>`, a new address whenever they change. `page/js/05-xref.js` fetches it on the window's load event and fills `.xref`. Anything a feature sets up on the page's nodes at load goes through `onRoot(fn)` (run on `document` at once and on `.xref` when it arrives: stars, unsure ?, the no-embed marks, level controls, the search index), then `paint()` repaints marks, cards and Progress, and a `xref` event goes to the document (Progress forgets its video lookup). `xrefReady(fn)` waits for it: `jump()`, link clicks, Back, an address on load (`#ref-seminars`, `#chan-tae`, a glossary target), `#video-<id>` for a video only in there, and seminar moments (`playAt`) all wait, then land. Opened as a file or in a sandboxed frame (the Claude artifact), it isn't fetched: the page works without those sections, with no errors. `fill_techniques()`, the glossary, cites and channel counts run on the whole page before the split, and `seo.py`, `llms.py`, `check.py` and `check_channels.py` read `read_full()`, so nothing they write changed. `checkXref` in `browser_check.mjs` tests it (filled with stars, a search hit, addresses on load, a jump while it's held back, a topic-row video, the file:// page); every `goto`/`reload` in the browser check waits for it (`gotoRaw` doesn't). `.help-in` holds About's own text styles so they don't touch the moved tables. Barrie called these secondary: they took most of the Techniques scroll. To undo, put `xref` back into `main` and `nav = full` in `page.build()`.
- Shorts: `shorts` in `sources.json` lists the library's videos that are YouTube Shorts; the channel counts say "N videos, M shorts".
- A new source needs its YouTube `handle` in `sources.json` (as YouTube writes it, case and all). The Video channels table (its own section after Sources and credits) is built from `channels.json` and lists every channel by line, A–Z by handle, with its `why`.

### Video labels and the three tags

Every video is tagged on the site as **Iwama** (orange), **Kai** (teal) or **Aikido** (purple, other styles). After the tag, a video shows its channel as the YouTube handle (`@Name`, from `handle` in `sources.json`). The build writes every source as `<span class="src" data-l="LABEL">@handle</span>` (`src_span()` in `sitegen/markup.py`), so scripts read the label from `data-l`. The short labels below are internal: readers never see them.

- **Iwama:** TAOD (Takemusu Aikido Online Dojo), TAE (Traditional Aikido Europe), TAKN (TakemusuAikidoNL, mostly Lewis), AVD (Aikido Virtual Dojo), HK (Hara Kai), RL (Rokas Leonavičius, Aikido Šiauliai: a 2015–16 tutorial series, Patrick Cassidy's line; no `channel_id`, since the channel now posts MMA, so add its videos one by one), PV (Philippe Voarino), NR (Nick Regnier), TS, TIA, CV (Chet Valley Aikido), WCA (West Cumbria Aikido), AW (aikiweesp), WMAA (West Midlands Aikido Association, archive footage of Morihiro Saito), AJ (Aikido Journal: its Morihiro Saito clips only)
- **Kai:** TAN (Takemusu Aikido Norwich), TAK (Takemusu Aikido Kai, Japan), UK (UK Takemusu Aikido Kai), BR
- **Aikido:** AR (FFAB, André Nocquet's line, Aikikai-style), Howcast (Aikikai), ASD, MF, ACLA (Aikido Center of Los Angeles, Aikikai: its "Aiki Dojo 2 Minute Technique" series), AB and NGS (Hombu Dojo book and DVD clips, Mitsuteru Ueshiba), RFA (Roaring Fork Aikikai, Mike Jones; its "How to Do" uploads are Howcast copies, skipped)

In `data/sources.json`:
- `labels` gives each label's `style` (`iw`, `kai`, `oth`), which drives the tag. It also lists the label's YouTube channel names (`youtube`, used by `check_channels.py`) and the people a search should find (`people`).
- `credit_names` maps bracket credits like "(Nick Regnier)" to labels.

To add a new label, add it to `labels` and to the doc's labels table.

The build reads a label when it sits directly before the videos, as `LABEL: [video] · [video]` or `LABEL [video]`. It also reads a bracket credit straight after them, `[video] (LABEL)`. A video with no label of its own takes the last label before it, so write each label next to its videos.

### Video rules (Barrie's instructions)

- Link focused videos for a technique. Never link whole-class or seminar recordings in technique rows. Long seminar classes live only in the "Seminar classes with Lewis" row of "More videos by topic".
- Check a video's content before adding it. Thumbnail frames (`https://i.ytimg.com/vi/<id>/hqdefault.jpg`, `hq1`, `hq2`, `hq3`) are a quick check. Mark non-Iwama sources with their label.
- Barrie wants as much of Lewis Bernaldo de Quiros as possible. Good sources:
  - TAE channel: Dorset and Edinburgh seminars, plus short teaching clips.
  - TakemusuAikidoNL: the Weesp, Naarden and Hilversum technique series and Lund 2006.
  - Online Dojo shorts.
  - West Cumbria Aikido: 2023–2026 seminar clips.
- Not yet done: chapter links into the long seminar classes (`&t=` at each technique).
- YouTube rate-limits heavy scraping and then shows a CAPTCHA. Space out requests, and never try to get past the CAPTCHA. The oEmbed endpoint (`https://www.youtube.com/oembed?url=…`) still works for title and channel lookups.

### How the site is built (`build.py` and `sitegen/`)

Modules (`tools/aikido/sitegen/`):

| Module | What it does |
|---|---|
| `config` | Paths, every data file (loaded once) and lookups built from them: labels and styles (`lab_cat`, `handle`), techniques (`TECHNIQUES`, `tech_for()`, `techs_matching()`, `norm_title()`), attacks, glossary extras, `SYNC_URL`, `page_js()`. No HTML. |
| `markers` | The control-character markers (below), one place. |
| `markup` | Shared HTML pieces: `esc`, `attr`, `slug`, `strip_tags`, `heading()` (with its `#` anchor), `tab_open()`, `ext_link()` / `NEW_TAB` (every external link), `video_span()`, `src_span()`. Use these rather than writing the markup again. |
| `text` | Doc XML runs → HTML: bold, italic, links, mentions; glossary terms (`GLOSS`, `link_plain`); cross-links ("Stage 2"). Writes VID, LABEL markers. |
| `videos` | `videos()`: each video on its own line with its tag and source slot; labels and credits (`URLCAT`, `URLLAB`). |
| `doc` | `Builder`: the three XML tabs → HTML (headings, tables, lists, checklists), plus `harvest()` (glossary) and what the Syllabus tab and search need (`ROWS`, `SYL`, `STAGES`, `STAGE_ROWS`, `Builder.parts`). |
| `techniques` | The Techniques section (`technique_shell()`, notes, Howcast videos) and `fill_techniques()`. |
| `sections` | Index by attack, Links, Reference › Seminars, Video channels. |
| `syllabus` | The Syllabus tab. |
| `page` | `build()`: arranges everything, the side menu, the script data (`NAMES`, `TECHNAMES`, `SEMS`, `CHANNELS`…) and the shell, then `finish()`. |
| `finish` | The passes over the whole page, in order (`PASSES`). |
| `xref` | After `finish()`: splits `.xref` out into `aikido/xref.html` (`write()`), and `read_full()`, the page with it put back, for everything that reads the finished page (`seo`, `llms`, `check.py`, `check_channels.py`). |
| `attack_icons` | `ATTACK_ICONS`. |
| `youtube` | Headers and challenge test for `channels.py` and `seminars.py` (not the build). |

The build (`page.build`), in order:
1. `doc.harvest()` the glossary from Reference and the Steps; `text.set_glossary()`.
2. `Builder.tab()` each XML tab (path, grades, ref). Text runs go through `text`, then `videos`.
3. The generated sections: `attack_index()`, `technique_shell()`, `reference()` (adds Seminars, makes Sources and credits its own section after Links, then Video channels), `links_section()`, More videos by topic (from `Builder.parts`), `syllabus_section()`.
4. The shell around them, with `page/*.html`, `page.css`, the script data and `page_js()`.
5. `finish()`: label markers → coloured labels; untagged videos take their URL's style; VID → links; SRC → source spans; `fill_techniques()`; `video_styles`; the Grades tab dropped; channel counts; `moved_links()`.

The modules keep build state in module globals, so a build runs once per process. Build stages pass markers through the text (`sitegen/markers.py`): `\x00n\x00` (glossary term, inside `text` only), `\x01n\x01` (video), `\x02LAB\x02` (label), `\x03…\x03` (credit, inside `videos` only), `\x04url\x04` (source slot), `\x05key\x05` (technique video table), `\x06n\x06` (protected tag in a checklist cell), `\x07…\x07` (around the Grades tab) and `\x0eLAB\x0e` (channel video count). `check.py` fails if any are left.

The generator writes one self-contained HTML page with no external JS. Layout:
- Left nav and top bar. Which syllabuses the Syllabus tab shows is picked by checkboxes at the top of that tab (`syllabus.py` `picker()`, `page/js/10-view.js`, stored as `aikido-view`). It changes only the Syllabus tab: the Techniques tab, video window, search and Progress always show every style.
- A new visitor (`aikido-view` unset) sees the Syllabus tab's empty state, "Which syllabus do you follow?" (`.syl-empty`, `body.syl-unset`), with a button for each syllabus (not Both: Barrie doesn't advertise it). Unticking every box brings it back. The browser check sets Both for its tests (`fresh()`) and checks the default separately (`checkStyleDefault`).
- The dropdown hides `.c-iw` / `.c-kai` columns and `.vid-iw` / `.vid-kai` video lines. The choice is saved in localStorage, inside try/catch.
- A search box with three result groups:
  - **Names**: Japanese and English names from `name_index`.
  - **On the page**: full text of every table row, list item and paragraph. It's indexed in the browser from the page itself, so it never drifts from the content.
  - **Videos**: title, tag and source label, plus the people in `sources.json`: `labels.*.people` (by label) and `title_people` (a name in the title). A search for a person or channel puts videos first.
  - `data/search.json` maps English ideas to page words, so "footwork" also finds tai sabaki and tenkan. Add to it when a search comes up empty.
  - Only add public teachers to the people in `sources.json`.
  - A video result shows a teacher beside it only when its title names them (`title_people`, longest key first, so "hitohiro" wins over "saito"). A label's `people` only help it be found: a channel's usual teacher isn't in every video on it.
- An "Index by attack" section built from the hand-curated `techniques` list in `data/attacks.json`. Update it when grades or rows change.
  - An entry must rest on the syllabus wording itself: the TAE PDF (pages 12–14) or the Kai syllabus. Never infer an attack from a video, a row name or common practice. Where TAE leaves the attack free (most techniques from 3rd kyu; only nikkyo has a named strike) leave it out. Where Kai names "katate tori" without the side, file it under the mirror-side grab and say "side not named". A usual-but-unstated attack (tai no henko) says so in its grade text. Checked entry by entry against both sources on 25 Dec 2026.
  - Attacks are grouped by type (strikes, wrist grabs, shoulder grabs, from behind, weapons) in `groups` (same file). A new attack must be added there, or the build stops. Names are coloured Iwama orange and Kai teal, as in Techniques.
  - Each attack has an icon from `tools/aikido/sitegen/attack_icons.py` (`ATTACK_ICONS`, inline SVG keyed like the attacks). It's shown on the heading, the chip and the left nav (`svg.aicon.nav`).
- A "Techniques" index built from the hand-curated `data/techniques.json`, grouped into foundations, pins, throws, ways of practising, sword (ken), staff (jo) and taking weapons (weapons last, together; Barrie, Jan 2027). In this site "technique" means anything with videos.
  - **Weapons split (Jan 2027, Barrie accepted the sub-agent's proposal):** sword is bokken basics, ken suburi, happo giri, ken awase (migi and hidari, go and shichi no awase), kumitachi; staff is jo suburi, roku no jo, jo kata (now the 31 jo kata only, key kept), 13 jo kata, kumijo (the ten), 13 jo awase (13 kata no awase), 31 kumijo, ken tai jo. Names are TAE's own words too (31 jo no kata, jo roku no kata, kentai jo), so the syllabus's terms open the right window. Each new one starts at the level of the one it came out of, once (`SPLIT` and `inherit()` in `20-ticks.js`, at load and after each sync pull; it takes the old key's time so a newer level still wins). Kai's count kata (five-, ten-, thirteen-count) and the CV awase compilation stay in their topic rows.
  - **Bokken basics** follows the Online Dojo playlist of that name (`playlist` in techniques.json, linked after its meaning): its five videos in the playlist's order (`include` and `first`). Its first, s4mU__xiyeM, is a re-upload of a lesson already here, taken only for the playlist (not under ken suburi).
  - **Units** (`units` in techniques.json: `[label, regex, match order]`): a large technique's videos in parts ("suburi 1–5", "kumitachi 2 and 3", "1–20 joined"). A video goes to the first unit in match order whose regex finds its title; units show in list order. The build sorts each style column by unit and writes `data-unit` on each video and `data-units` on the table (`unit_of()`, `video_table()` in `techniques.py`). The card shows a row of marks per unit (`.tc-units`, `unitMarks()` in `28-techcards.js`), the video window a small heading where each unit starts (`.vd-uh`), and a syllabus card puts the videos of the units that best fit the numbers it names first ("jo suburi 6–10"; `byUnits()` in `48-syllabus.js`; a stage-table pick stays first unless its unit is for other numbers, and a pick filed only under another technique is left to that one's card). Put numbers in a unit's label ("1–7 together") so it can be matched to a syllabus line. `checkUnits` tests it.
  - **Kubi shime is an attack, not a technique** (Barrie, Jan 2027): in the Index by attack under From behind, with its Howcast video and no syllabus rows (neither syllabus names a technique from it; `attack_index()` shows such an attack, and the level filter shows it under All only). Its old page `/aikido/kubi-shime/` is a noindex page pointing there (`MOVED` in `seo.py`: add an entry whenever a technique page goes).
  - A technique marked `"form": true` is a way of practising (suwari waza, jiyu waza, buki dori, aiki taiso…). It collects its videos like any technique, but `tech_for()` drops it when a real technique also matches, so "suwari waza kata tori nikkyo" is nikkyo's tick, not suwari waza's. `fill_techniques()` files a video by its row only when the row names one technique (plus at most one form).
  - The side menu shows a short form (`tech_names(short=True)`): the first name in each colour, and purple names only when there is no other ("rokkyo / hiji shime"). Headings and chips show them all.
  - The Techniques intro is only the name-colour key (Iwama · Kai · other). The colours' sources are cited in About › Techniques. The level count sits on the heading's line ("Your progress: 12 of 49 · 9 Aware …", empty "Your progress: none yet"; `.tally-n`, `.tally-lv`, filled by `paint()` in `20-ticks.js`; `beside` in `tab_open()`).
  - Each technique lists all its names, coloured by source (Barrie's rule, Dec 2026): `iw` (orange) if the TAE Grading Syllabus or an Iwama source uses the name; `kai` (teal) if the Kai club syllabus PDF or the club's promotion process or Dan grading page does; `both` (orange) only if both do; `oth` (purple) if neither does. Check a new name against the sources before colouring it.
  - Other styles shows at most 10 videos per technique (`OTH_MAX` in `sitegen/techniques.py`, Barrie, Dec 2026); the rest stay in their topic rows. Standard aikido series (ACLA, AB/NGS, RFA) sit in their own rows of More videos by topic, which has an Other styles column, and file under techniques by title.
  - Its videos are collected automatically from the rest of the page by `fill_techniques()`. A video goes to a technique when the technique's `match` regex matches the video title. If the title names no technique, it goes by the grade-table row name, but only when that row names exactly one technique. Seminar rows are skipped. Add or tighten `match` when a video lands in the wrong place. To keep one particular video out of a technique, add its id to that technique's `exclude` list. To put particular videos at the top of their style's column, list their ids in that technique's `first` (in order). After those come TAE's videos, then the Aikido Šiauliai tutorials (RL; Barrie, 28 Dec 2026), then the rest in page order (`rank` in `fill_techniques()`). RL always comes before AVD (Aikido Virtual Dojo), even when a pick or a `first` id would put AVD ahead (`rl_before_avd()`; Barrie, Jan 2027: RL is always better). To file one under a technique whatever its title or row says (titles like "full" or "in sections"), add its id to that technique's `include` list.
  - Each technique has researched notes in `tools/aikido/data/technique_notes.json`: a summary, key points and source links. They were written in December 2026 from web sources, with Iwama/TAE sources preferred. Keep the text paraphrased and link the sources. There is no Iwama/Kai comparison line any more (removed 25 Dec 2026), and no key point that only says which grade a syllabus puts the technique at; drop a source once nothing cites it.
  - The Howcast "How to Do Aikido" video for each technique is added from `howcast` in `techniques.json` (videos in `data/howcast.json`). Howcast's attack videos go on the matching attack (`howcast` in `attacks.json`).
- In Reference tables headed "Technique", each name that matches one technique (`tech_for`) links with `data-tech`, so it opens the video window; "aiki nage, aiki otoshi" links each name (`Builder.link_technique_names` in `sitegen/doc.py`).
- A glossary harvested from the Reference tab tables (`harvest`), plus `extra` in `data/glossary.json`. The first mention of each definition in a paragraph or cell gets a dashed underline, (The "Appears in" back-link lists under definitions were removed, 25 Dec 2026: search finds where a term is used.)
  - Hovering (desktop) or tapping (phone) a term shows a popup with the term and its short definition only. The links naming where it's defined ("In Reference", "Stage 1"…, `target_label()`, `data-to`) were removed (Dec 2026, less complexity). On a touch screen a term naming a technique adds "Videos and notes", which opens the video window (phones need it to open a technique). The term itself still links to its definition (`href`): a desktop click, or a second tap on a phone, follows it. Point glossary entries at the most specific place (a Reference row, the Footwork section, or a grade-table row), never at a bare stage heading. The popup is `#tip` in `page/js/60-popups.js`, and terms carry the text in `data-d`.
  - An `extra` term with an empty id gets a popup with no link.
  - The technique notes are linked the same way (`link_plain`), plus the `notes_only` words (hanmi, uke, nage, tori…). These are too common to underline in the grade tables.
- Videos are rendered one per line by `videos()`, with the tag and the (source).

Other behaviour:
- Columns are classed by header text: a header starting "Iwama" or "For Iwama" is Iwama, and "Kai" or "For Kai" is Kai.
- On phones (under 900px), wide tables become cards. Tables with 3 columns or fewer, or short 4–5 column tables, stay tables and scroll sideways.
- Levels (Aware, Learning, Practising, Confident), stored in localStorage, per browser (`page/js/20-ticks.js`):
  - Each technique has one level (`aikido-chk-tech-<key>` = `'0'` not started, `'a'` Aware, `'1'` Learning, `'2'` Practising, `'3'` Confident; `LVCODE`, read by `lvk()` as 0–4). Aware was added later as `'a'` so stored values kept their meaning. A tick from before levels (`'1'`) reads as Learning. Diary entries written before Aware hold 0–3; since, 10 + level (10–14); `logLv()` reads both.
  - The build still writes a checkbox for every item (`input[data-techs]` / `input[data-key]`). At load `lvlize()` hides it (`.lvl-in`) and puts the four-level control (`.lvl`) after it: four dots, or the same dots each with its level name (`.big`) on technique headings and in the dialog. Click a level to set it; click the current level to step back one.
  - A Steps checklist item about techniques is matched by the `match` regexes (`tech_for()`), gets `data-techs`, and shares those levels. It shows the lowest. Going up raises the techniques below the new level; stepping back lowers only those at the lowest level.
  - Anything with class `tk` and `data-techs` gets `data-lv` and the technique card's four dots (`.tkd`, filled to the level in its colour; Barrie, Dec 2026: the same everywhere a technique is named), added by `paint()` in `20-ticks.js`: table rows, chips, the side menu (smaller). Technique headings use their card's own dots (`.tc-lv`). No ✓ marks for levels.
  - Checklist items not about a technique keep their own key; they get an id `item-<key>` so the Progress tab can jump to them.
  - Ticks saved under an item's old key (`data-old`) carry over once.
  - Every change goes through `setLevel()`: it calls `tick()` (which dates the key in `aikido-sync-ts`) and adds a diary entry to `aikido-log` (`{k, v, p, t, c}`: key, level, previous, ms, and `c` 0; older versions wrote `c: 1` confirmations, which the history still reads as "confirmed" and `reached()` skips). The big controls show when (`Practising 6 weeks ago`). The site never lowers a level by itself, and there are no revisit reminders (removed Dec 2026: Barrie wanted less).
  - The first time a browser runs this code, every existing tick goes into the diary as Learning, on its `aikido-sync-ts` date.
  - Colours: `--l1` #e8d66b Aware (yellow), `--l2` #8fb3ff Learning, `--l3` #f48fb1 Practising (pink: orange means Iwama), `--l4` #8fd694 Confident.
  - Video marks are separate and not in the diary.
- In-page jumps (links and search results) go through `jump()`. It pushes a history entry and saves the scroll position, so Back returns you to where you were. `pushState` throws a SecurityError in the Claude artifact sandbox, so it's wrapped in try/catch, and the artifact falls back to a plain `scrollIntoView` without history.
- External links always open in a new tab, through `target="_blank"` at build time and a click handler as a backstop.
- Keep the `claude:search` meta, the head tags under "Search engines, sharing and language models", and the reduced-motion rule.

Before pushing, `build.py` must end with "checks passed". It checks for broken `#` links, duplicate ids, leftover markers, the head tags for search and sharing, the root files (robots.txt, sitemap, llms.txt), external links without a new tab, untagged videos, data-file consistency, whether the root `index.html` mentions aikido, and that `xref.html` is there and matches the hash in the page's `data-src` (the other checks run over the page and `xref.html` together). For layout or JS changes, also run `check.py --browser`: it checks for console errors and sideways scroll at 390px and 1400px, nav link landing, the view switch, and that search doesn't scroll the page.

## Where the content came from

All of this is also listed in the doc's Reference tab under "Sources and credits".

### Syllabuses and teaching

- **Iwama grades:** the [TAE Grading Syllabus, December 2025](https://traditionalaikido.eu/onewebmedia/TAE%20Syllabus%202025_final_en.docx.pdf), from the Traditional Aikido Europe examination committee. It's summarised in plain English, not quoted. See also [traditionalaikido.eu](https://traditionalaikido.eu/) and its [seminars page](https://traditionalaikido.eu/seminars.html).
- **Kai grades:** the Kai club syllabus (Takemusu Aikido Kai Norwich grading syllabus, 7th to 1st kyu, PDF supplied by Barrie), plus the promotion guidance on the [club website](https://www.takemusu-aikido-kai-norwich.com/). This PDF and the TAE Grading Syllabus are the site's only two syllabuses. The club's promotion process and Dan grading requirements pages are accepted Kai sources too (Barrie, Dec 2026).
  - The Kai philosophy sections draw on the club blog. Posts used:
    - [correct grip](https://www.takemusu-aikido-kai-norwich.com/post/correct-grip)
    - [the dilemma at the heart of aikido](https://www.takemusu-aikido-kai-norwich.com/post/the-dilemma-at-the-heart-of-aikido)
    - [the unbendable arm](https://www.takemusu-aikido-kai-norwich.com/post/the-unbendable-arm)
    - [why strength is inefficient](https://www.takemusu-aikido-kai-norwich.com/post/why-using-strength-against-an-opponent-is-inefficient)
    - [principles of effective self defence](https://www.takemusu-aikido-kai-norwich.com/post/the-principles-of-effective-self-defence)
    - [revisiting traditional training methods](https://www.takemusu-aikido-kai-norwich.com/post/is-it-time-to-revisit-the-traditional-aikido-training-methods)
    - [benefits and requirements of training](https://www.takemusu-aikido-kai-norwich.com/post/the-benefits-and-requirements-of-training)
    - [finding the spiritual in aikido](https://www.takemusu-aikido-kai-norwich.com/post/finding-the-spiritual-in-aikido)
- The post "Tom's stream of consciousness" is a student's 1st Dan essay: listed in Sources and credits as that, never cited for a claim (Jan 2027).
- **Never cite** the Norwich blog post "The challenge of relaxation in aikido mastery": it says it was largely AI generated (removed 27 Dec 2026). Check any new blog post for the same note.
- **Kai lineage:** [Takemusu Aikido Kai, Japan](https://takemusuaikidokai.org/) ([history](https://takemusuaikidokai.org/history/), and Suzuki Shigeyuki's 2019 article on Morihei Ueshiba and Toshinobu Suzuki, listed in Sources and credits), [UK Takemusu Aikido Kai](https://www.takemusukai.co.uk/), [Bristol](https://www.atk-bristol.co.uk/) and [Australia](https://tak.org.au/).
- **Online Dojo:** [aikidoonline.org](https://aikidoonline.org/).
- **Background:** Wikipedia on [Iwama style](https://en.wikipedia.org/wiki/Iwama_style) and [Morihiro Saito](https://en.wikipedia.org/wiki/Morihiro_Saito).

### The old learning guides: never a source

The site began from two AI-written learning guides (an Iwama one and a Kai/Norwich one). Barrie's rule (25 Dec 2026): never use them, never link or mention them on the site, and treat any claim that came from them as suspect until an accredited source of that style confirms it.

### Video channels (YouTube)

Who runs each channel, its lineage and style, and why it's included: researched Dec 2026 in `tools/aikido/research/channels.md` (with sources, verdicts and a list of labels to check). The reader-facing version, without the working notes, is `data/channels.json` (each card kept short: who runs it, lineage, style, why it's here in a line or two, sources; no dossier detail), shown in the Video channels section (`channels_section()` in `sitegen/sections.py`; each channel's video count is worked out at the end of the build, `channel_counts()` in `finish.py`). Add a channel there when you add a label.

**Styles of single videos.** A video's tag comes from its label, except for the YouTube ids in `video_styles` in `data/sources.json` (applied by `video_styles()` in `sitegen/finish.py`, wherever the video appears). Use it for a guest teacher from another line on an Iwama or Kai channel. If a teacher's Iwama lineage can't be confirmed, tag the video `oth` (shown as Aikido). Current entries: the Aikikai California sessions and the "Around the World" sessions with unconfirmed lineage on TAE. (The Saito and Hikitsuchi side-by-side 31 jo kata stays Iwama: Barrie's call, Dec 2026.)

**Video count.** The library has 1,007 distinct videos (1 Jan 2027, after the principles' Watch videos; 953 on 30 Dec 2026, after Aikido Auckland Seishinkan, Aikidojo Zaragoza and the Aikido Šiauliai ukemi playlist; 776 on 29 Dec; 747 on 28 Dec 2026, after the whole Aikido Šiauliai series; 743 on 27 Dec; 727 before it: 506 Iwama, 92 Kai, 129 other styles; 1,450 links, since many videos appear in several places). Say "around 1,000" (Barrie, 1 Jan 2027, when the count passed 1,000; before that "nearly 1,000"), not "over 1,000" or "nearly 1,000". Recount from the page: distinct `data-u` ids on `.vid` spans.

| Label | Tag | Channel |
|---|---|---|
| TAOD | Iwama | https://www.youtube.com/@TAKEMUSUAIKIDO (Takemusu Aikido Online Dojo) |
| TAE | Iwama | https://www.youtube.com/@TraditionalAikidoEurope (Lewis's organisation: seminars, short teaching clips) |
| TAKN | Iwama | https://www.youtube.com/@TakemusuAikidoNL (Netherlands; most of it is Lewis, check the description) |
| AVD | Iwama | https://www.youtube.com/@AikidoVirtualDojo (Aikido Vevey, Switzerland: Durward Burrell, Marcin Hernik; Patrick Cassidy's line. Not Miles Kessler) |
| HK | Iwama | https://www.youtube.com/@HaraKai (Marco Rubatto) |
| PV | Iwama | https://www.youtube.com/@AikidoTakemusu (Philippe Voarino) |
| NR, TS, TIA | Iwama | https://www.youtube.com/@nickregnier1 (Nick Regnier, Tony Sargeant, Takemusu Iwama Aikido Europe) |
| CV | Iwama | https://www.youtube.com/@chetvalleyaikido (Lewis solo tutorials) |
| WCA | Iwama | https://www.youtube.com/@WestCumbriaAikido (Lewis seminar clips, 2023–2026) |
| AW | Iwama | https://www.youtube.com/@aikiweesp (Weesp, Netherlands) |
| WMAA | Iwama | https://www.youtube.com/@westmidlandsaikidoassociat7856 (West Midlands Aikido Association, UK; archive footage of Morihiro Saito) |
| AJ | Iwama | https://www.youtube.com/@AikidoJournalOnline (Aikido Journal, Stanley Pranin's archive; added Jan 2027 at Barrie's request for its subtitled Morihiro Saito clips, used in the principles' Watch lists only. Its other videos are of many styles, and Pranin's own Zone Theory videos aren't Iwama teaching: take Saito clips only) |
| TAN | Kai | https://www.youtube.com/@takemusuaikidonorwich9874 (Norwich dojo) |
| TAK | Kai | https://www.youtube.com/@takemusuaikidokai7328 (Japan HQ and Australia) |
| UK | Kai | https://www.youtube.com/@uktakemusuaikidokai4488 |
| BR | Kai | https://www.youtube.com/@jnr9870 (Bristol) |
| AR | Aikido | Aikido Ryu (Talant), France; FFAB, André Nocquet's line |
| Howcast | Aikido | https://www.youtube.com/playlist?list=PL970B7BDB368DB950 (New York Aikikai, neutral overview) |

### How videos were found and checked

- Videos come from:
  - full channel listings: TAE, TAKN, TAN, TAK, UK, BR, AVD, HK and WCA;
  - Online Dojo channel search for "Lewis Bernaldo";
  - YouTube searches such as "Lewis Bernaldo de Quiros" with seminar, Netherlands, Almere, jo, ken tai jo, kokyu nage, suwari waza or ushiro waza.
- TAKN video descriptions name who performs. Descriptions saying "executed by Lewis Bernaldo de Quiros" were taken as his. Arjan de Haan-only videos are tagged TAKN but aren't credited to Lewis.
- Each video was checked from its thumbnail frames before it was added.
- Videos longer than about 15 minutes that cover a whole class or seminar are not used in technique rows.

To list every video the guide links:

    grep -oh 'watch?v=[A-Za-z0-9_-]\{11\}' tools/aikido/data/*.xml | sort -u

Use this before adding a video, so you don't add duplicates.

## Backlog

- Link the long Lewis seminar classes (Dorset 2022–2024, Edinburgh 2023) at the chapter where each technique starts, with `&t=<seconds>`, and add those links to the matching technique rows. Get the chapter times from each video page's chapter list. Do this slowly to avoid YouTube's robot check.
- Keep `techniques` in `data/attacks.json` in step with any new technique rows.
- When the doc changes, re-export all three tabs, rebuild, commit and push.

## Data model

Diagram: "Aikido Sync Schema", a private Claude artifact, https://claude.ai/artifact/Cy3PnrF5fNqc8LoMpgUPZn (Dec 2026; source in the session scratchpad, so read it back from the artifact before editing). Update that artifact (read it, then publish to its URL) when the model changes, rather than making a new one.

Two halves: the **library** (content, built from `tools/aikido/data/` into static pages, no database) and **yours** (each person's progress, in localStorage, synced to D1 when signed in). Yours only ever points at the library by its identifiers, so renaming an identifier orphans everyone's stored progress.

| Entity | Identifier | Lives in | Links |
|---|---|---|---|
| Technique | `key` (`kote-gaeshi`), also its page `/aikido/<key>/` and anchor `#tech-<key>` | `techniques.json` (8 groups, 49), notes in `technique_notes.json` | filed videos (many to many, by `match` on titles, else the row name; `include`/`exclude`/`first`) |
| Video | 11-character YouTube id | links in `data/*.xml`, `seminars.json`, `howcast.json` | one label (channel); style from the label unless `video_styles`; flags from `picks.json`, `unsure.json`, `shorts`, noembed cache |
| Channel | label (`TAE`, never shown) | `sources.json` `labels` (style, handle, channel_id, people); card in `channels.json` (one card can cover several labels) | its videos |
| Attack | `key` (`shomen-uchi`) | `attacks.json` | techniques each syllabus lists from it, with grades and a stage row |
| Syllabus · grade · checklist item | style (`iw`/`kai`) · grade heading · item key | `grades.xml` checklists (`SYL` in `doc.py`); Steps in `path.xml` | an item about a technique takes its tick (`data-techs`); others have their own key |
| Stage · stage row | 0 (Getting started), 1–6, Dan · row id | grade map (`STAGES`), stage tables (`STAGE_ROWS`) in `grades.xml` | a stage pairs one Iwama and one Kai grade; a row's note and picked videos join the card for the same technique |

Yours, as localStorage keys (the D1 `ticks` table stores the same keys, one row each):
- Level: `aikido-chk-tech-<technique key>`, or `aikido-chk-<item key>` for any other checklist item or Steps row: `'0'` Not started, `'a'` Aware, `'1'` Learning, `'2'` Practising, `'3'` Confident. The codes are permanent; only the names may change (Learnt and Practised became Learning and Practising on 31 Dec 2026 with no data change).
- Video mark `aikido-vid-<id>` (`'0'`/`'w'`/`'s'`/`'x'`) and view `aikido-seen-<id>` (`'v'`, its time the latest view).
- Times for all of these in `aikido-sync-ts`; the diary in `aikido-log` (D1 `events`), levels coded 10 + level since Aware (older entries 0–3).
- Preferences (`aikido-view`, `-tab`, `-stage`, `-tech-filter`, `-prog-view`, `-cc`, `-welcome`) never sync. Anonymous usage (`aikido-usage-*`, D1 `usage`) is separate and never linked to an account.

State flow: every change goes `setLevel()`/`setVid()` → `tick()` (writes the key and its time) → `paint()` (repaints every view from storage; there is no other copy of state). Signed in, a change is sent 0.3s later and changes are fetched on open and on tab return; per key the newest time wins in D1 and on the page. A few things live only in memory for the visit (current tab, folded chapters `chapShut`, hand-cleared marks `NOAUTO`).

## Tick sync (sign in)


Optional sign-in so a person's ticks follow them across devices. Signed out, ticks stay in that browser as before.

- **Levels on the wire:** the Worker accepts `'0'`, `'a'`, `'1'`–`'3'` for `aikido-chk-*`, `'0'`/`'w'`/`'s'`/`'x'` for `aikido-vid-*`, `'v'` for `aikido-seen-*` (up to 6000 keys a request), and diary levels 0–3 and 10–14.
- **Service:** a Cloudflare Worker (`tools/aikido/sync-worker/worker.js`) at `https://aikido-sync.tyger.workers.dev`, on the free plan. It uses one D1 database, `aikido-sync` (binding `DB`), with tables in `schema.sql`.
  - D1 rather than KV because KV can serve copies up to a minute old, which let one device overwrite another's ticks.
  - Deploy from that folder: `npx wrangler deploy`.
  - Apply schema changes with `npx wrangler d1 execute aikido-sync --remote --file schema.sql`.
- **Local preview:** it uses the live service like tyger.com, so the same account works in both.
- **Test copy of the service:** run `npx wrangler d1 execute aikido-sync --local --file schema.sql` once, then `npx wrangler dev --local --port 8787`. Open the preview with `?localsync` to use it (`SYNC_LOCAL` in `sitegen/config.py`).
- **When ticks move:** a tick saves 0.3s after the click. A page fetches changes when it opens and when its tab becomes visible again. There's no polling and no manual sync button.
- **Page side:** `SYNC_URL` in `sitegen/config.py`; when it's empty the Sign in button is hidden. The code is `page/js/30-sync.js`.
- **Accounts:** name and password. A new name creates the account; an existing name needs the same password. Names are stored in lower case. There's no email and no invite code.
- **Merging:** every tick change goes through `tick()`, which records a timestamp in `aikido-sync-ts`. Each device sends all its ticks. Per tick, the newest timestamp wins, both in the database (`ON CONFLICT ... WHERE excluded.ts > ticks.ts`) and on the page. Ticks from before sync count as oldest.
- **Diary:** the PUT also carries `events` (diary entries the device hasn't sent; marked `s: 1` once sent) and `seq`. The Worker stores each once in the `events` table (unique on name, key, ms, confirm) and returns entries added since `seq` with the new `seq` (`aikido-log-seq`). A request without `events` (an older page) gets the old reply.
- **Secrets:** none in the repo or the page.
  - Passwords are stored only as salted PBKDF2 hashes.
  - Session tokens live in the `sessions` table and each browser (`aikido-sync-session`).
  - The ids in `wrangler.toml` are not secrets.
  - Wrangler's login is in `~/Library/Preferences/.wrangler`, outside the repo.
- **Allowed origins:** tyger.com and localhost:8000 (`ORIGINS` in `worker.js`).
- **Forgotten password:** from the sync-worker folder, run `npx wrangler d1 execute aikido-sync --remote --command "DELETE FROM users WHERE name='<name>'"`. The person's next sign-in sets a new password, and their ticks are kept.
- **Removing someone completely:** also delete their rows from `ticks` and `sessions`.

## Anonymous usage

To learn which videos people find useful, the page sends video opens and marks to the sync Worker's `POST /usage` (no sign-in): `{a: <random 22-character id for this browser>, ev: [[kind, YouTube id, value, ms]]}`, kind `o` (viewed: played 10 seconds in the video window, or opened on YouTube) or `m` (marked `w`/`s`/`x`/`0`). Nothing else: no name, no IP stored, not linked to accounts. Stored in the D1 table `usage`.
- Page: `page/js/27-usage.js`, called from `markSeen()` and `setVid()` in `25-video-marks.js`. Events queue in `aikido-usage-q` and go 4s after the last one (or when the tab is hidden), as `text/plain` so there's no CORS preflight. It sends nothing while signed in (`aikido-sync-session` set; anything queued is dropped), since that browser's marks and views are kept under its account (Barrie, 28 Dec 2026): the anonymous counts are signed-out visitors only. It sends only from tyger.com, or to the local test service with `?localsync`, so previews and the browser checks send nothing (`checkUsage` tests it against a fake service).
- Off switch: Help › Usage and privacy (`#help-privacy`, `#usage-on`). Off sets `aikido-usage-off` = `'1'` and forgets the id and the queue. Global Privacy Control in the browser also turns it off. The welcome's last term mentions it in one sentence; keep the full explanation in About.
- Signed-in browsers also record a last-seen time on their session (`sessions.seen`, at most once an hour), so the report can show browsers per account.
- **Report:** `python3 -I tools/aikido/usage_report.py` (`--videos` for every video, `--local [--persist-to=DIR]` for the test copy): accounts with browsers, last use, videos opened and marked, levels set; anonymous browsers, opens, marks; favourite / not useful / watched / most opened videos with titles. Read-only. Keep its output private.
- Set up once on the live database (done by Barrie): `npx wrangler d1 execute aikido-sync --remote --file migrate-usage.sql`, then `npx wrangler deploy`, both in `tools/aikido/sync-worker`.

## Welcome dialog

One plain screen: `page/welcome.html` (markup and the terms), `page/js/15-welcome.js` (accepting). Styles are the short `.wz-*` block in `page.css`. No steps, demos, links or animation (Barrie: keep it subtle). The wording: a title, two sentences on what the site is, "Terms of use" (five terms, the first that the site is free, offered for anyone's benefit), and "I understand" + Start.
- **No syllabus choice here** (Barrie, 27 Dec 2026): it's made on the Syllabus tab's empty state, its picker, or About › Choosing a syllabus (`.help-syl`, which also has No syllabus: `aikido-view` = `'none'`, `body.no-syl`, hides the tab).
- A first visit must tick "I understand" before Start is enabled; Esc can't skip it. Reopened from About it can be closed (✕ or Esc). The page behind doesn't scroll while it's open (`html:has(#welcome[open])`).
- The last term says the counting can be switched off in About, as plain text (no link: Barrie's choice).
- Don't reuse a `.wz-` class name for two things (`.wz-x` is the close button), and never use the site's own classes inside the welcome.
- `aikido-welcome` in localStorage holds the version accepted (now 2). To show it to everyone again (changed terms, or a "what's new"), raise `WELCOME` in 15-welcome.js, and the `'2'` the browser checks set. About › Terms of use (`.wl-again`) reopens it. Not synced. `checkWelcome` covers: opens on a first visit, Esc can't close it, only the tick in it, Start needs the tick and leaves the syllabus unchosen, reopening and closing with ✕ or Esc, an old acceptance sees the new version, the page behind doesn't scroll, no sideways scroll at 390px.

## Watching the channels for new videos

`python3 -I tools/aikido/channels.py --refetch` lists everything on every channel we take videos from (Videos and Shorts tabs, through YouTube's browse API, one request every 2.5s, cached in `tools/aikido/.cache/channels/`), then writes every video not yet on the site to `tools/aikido/.cache/channels/new.md`. Without `--refetch` it reuses the cached lists; `--refetch TAE NR` refreshes just those labels. It stops at a challenge page.
- The channels watched are the labels in `data/sources.json` with a `channel_id` (all of them except Howcast, which we use as one playlist). Get a channel's id from the canonical link on its page (`<link rel="canonical" href="https://www.youtube.com/channel/UC…">`), never the first `UC…` id the page mentions: that can be a recommended channel. To check the lists are right, every site video from a channel should be in its cached list.
- "On the site" means its id appears anywhere in `data/*.xml` or `data/*.json`.
- Videos looked at and turned down go in `data/skipped_videos.json` (id → why), so they aren't offered again.
- Then pick what's worth adding by the rules under "Video rules" (focused, checked, not whole classes; seminar classes go in `data/seminars.json`), add them, run `check_channels.py`, and rebuild.
- Added Dec 2026, from a web search for popular channels in our line: AAUK Aikido Alive UK (Björn Säw), IAH Iwama Aikido (Hitohiro Saito), TAAI Takemusu Aikido Association Italy (Corallini; the best source of archive Saito footage), AMS Aikido Media (Said Sebbagh), CVP Carlo Van Parys (Daniel Toutain archive), WIA Wanomichi (Daniel Toutain; mostly compilations), AUS Australia Aikido (hundreds of short technique clips; owner and lineage not confirmed, so tagged Aikido, `oth`), ATG Atago Aikido (Giorgio Oscari, archive Saito), IALG Iwama Aikido Legacy (Daniel Brasse, archive Saito). Added 27 Dec 2026: TAS Takemusu Aikido Society, Dublin (@aikidublin; skip its koryu demonstrations, class highlights and promos). Added 30 Dec 2026, both Iwama because the TAE channel lists them on its Channels tab (Barrie): AKL Aikido Auckland Seishinkan (@AikidoAuckland, Alan Roberts, a student of Saito) and ZAR Aikidojo Zaragoza (@ZaragozaAikidojo, Arturo Navarro; nearly every Iwama weapon form). Each has its own row in More videos by topic. Left out: classes, courses, embukai and competition kata, promos, the students' own lockdown videos, and AKL's 1990 Saito embu (its timeline names Miles Kessler). Looked at and turned down: Yoshinkan channels (Barrie, 28 Dec 2026: none any good; checked @martialartsksk, @ShoSetsuKan, @aikidoyoshinkai, @southsidedojoYoshinkan, @yoshinkanukraine2748, @RoninkanKansas, @taddycool, @JapanDojoVideos), IwamaRyuAcademy (DVD trailers only), Aikido Blog .net (mostly demonstrations and promos; single Saito clips such as -77deEJyQJM and f36kmAge0tE could be taken one at a time), Aikido San Leandro (no uploads). Removed at Barrie's request (27 Dec 2026): the Israeli and Russian clubs, MK The Integral Dojo (Miles Kessler, Tel Aviv) and AikidoIwamaRu (Moscow); don't add channels or videos from them.

## Links section

The Links section (in About's secondary sections, linked from its "Further down" row) is built from `tools/aikido/data/links.json`: links sit in `groups` (each group becomes a heading and a menu entry); each link has `title`, `by`, `url` and an optional `note`. It's made by `links_section()` in `sitegen/sections.py`.

## Seminars

Reference > Seminars (`#ref-seminars`, built by `seminars_section()` in `sitegen/sections.py`, at the end of Reference) lists the seminars in `data/seminars.json`: each seminar, its classes (whole videos, tagged and labelled like any other, with `data-sem` so `fill_techniques()` doesn't file whole classes under techniques), and each class's chapters folded under it.
- Chapters (`[seconds, name]`) come from the video's YouTube description. Obvious typos in them were corrected by hand in `seminars.json` (Dec 2026): rerunning `seminars.py --refetch` would bring them back. Run `python3 -I tools/aikido/seminars.py` after adding classes: it fetches only descriptions not yet cached (`.cache/desc/`, one request every 3 seconds) and stops at a challenge page. `--refetch` fetches all again. A description without times leaves the class with no chapters.
- Each chapter name goes through `tech_for()` (Intro/End/Rei skipped). In a jo context (tsuki, gaeshi, chudan, gedan in the chapter, or a jo-only class), "suburi"/"awase" go to jo suburi rather than ken suburi. The result is `SEMS` ({technique: [[id, seconds, chapter, seminar · class]]}) in the page.
- In the video dialog (`80-video-dialog.js`): a technique lists its seminar moments under "In seminars" (`semMoments`), in the list after its videos; clicking one plays that class from that time (`playAt`, a `&t=Ns` URL, which the player turns into `start=`). A class that is playing shows its chapters (`semChapters`, `details.vd-chap`) always in the list, in a column, folded open under that class's button, or, played from a technique's "In seminars", under that moment (`placeChap()`, `momentAt`; at the top of the list if neither is there; there is no chapter row under the video any more): the current chapter in the summary (followed during playback in `upd()`), previous/next, and every chapter in a column; clicking one seeks. Folding it shut holds for the visit (`chapShut`). A chapter time in Reference opens the dialog at that moment.
- To add a seminar: add it (name, source label, classes with id and title) to `data/seminars.json`, run `seminars.py`, rebuild, and check the "In seminars" matches the build produces.

## Help page

**Whenever the site's behaviour changes (a feature added, changed or removed, new wording on a control, a new tab or shortcut), update the About page in the same change so what it says stays true.** Check it before every push.

- The text is `tools/aikido/page/help.html`, included by `sitegen/page.py` as `<section id="help">`. It's short on purpose (under 1,000 words, Dec 2026): one or two plain sentences per feature, for someone who has never seen the site. Leave out what a user finds by using the site. Plain words, the real names of buttons and tabs, nothing the site doesn't do.
- Sections, in order: The videos (`#help-videos`: the library, channels, tags, YouTube's player, marks and viewed), Techniques (`#help-techniques`: cards and Watch, name colours, source references), Choosing a syllabus (`#help-syllabus`, with the `.help-syl` controls), Your progress (`#help-levels`), Search (`#help-search`), Signing in (`#help-sync`), Usage and privacy (`#help-privacy`, with `#usage-on` and the Global Privacy Control note `#usage-gpc`), Feedback (`#help-feedback`), Sources and credits (`#help-sources`: one line pointing at the Sources and credits and Video channels menu entries), Terms (`#help-about`, with the "Terms of use" button that reopens the welcome).
- `#help-feedback`, `#help-levels` and `#help-privacy` are linked from the code and the browser checks: search `page/js`, `sitegen` and `browser_check.mjs` for `help-` before renaming or removing an id.
- It opens from the **About** button next to Sign in (an "i" on phones), at the address `#help`. It is shown like a tab (`showTab('help')` in `48-syllabus.js`) but isn't one of the three, and isn't remembered as the last tab. Contents links (`#help-*`) stay on it; Back returns to where you were.
- **Feedback** has a mailto link to barrie@tyger.com (Barrie asked for this address on the page). The lead paragraph points to it.
- About's own text isn't in the search index; the secondary sections after it (`.xref`) are. The browser check covers opening it, its contents links, Back and `#help`.

## Principles

The Techniques tab opens with **Principles** (Barrie, Jan 2027: option C of the mockups, cards and a reading panel; principles as video cards with Watch "didn't feel right"). `data/principles.json` holds four `themes` (each `keys`: How the practice is built, Body use, With the partner, Mind and purpose, after Lewis Bernaldo de Quiros's body use, relational and mind principles in TAE Journal 9) and 18 `principles`: `name`, `sub` (the card's short line), `statement` (the site's own words), `techniques` (keys, shown as chips), `talks` (`[id, label, title]`, checked videos only, shown under **Watch**; Barrie: "videos", not "talks", as some have no talking) and `sources` (`{style, text, url}`, under **Further reading**: the quote and where it is from, tagged `iw`/`kai`).
- Built by `sitegen/principles.py` (`principles_section()`, first in `main` and the side menu): per theme an h2 `pr-<theme>` and `.pcards`; each principle is `.pcard#pr-<key>` with a button and its hidden entry `.prx`. `page/js/44-principles.js` opens the panel (`dialog#prd`, a modal, so it also opens over the video window) with a copy of the entry; a video clicked there clicks its hidden original, so the video window sees the page's own span (`data-sem="principle"` keeps `fill_techniques()` from filing them). `flash()` opens the panel for a jump into a `.prx`.
- **Writing rule (Barrie):** plain statements, never "X says…", each followed by small footnote numbers (`sup.fn a.fnr`, `fn_group()` in `techniques.py`) leading to the numbered sources under **Further reading** (`ol.fnl`, `source_list()`); a click scrolls to and lights the note, the href is the source itself. Sources follow "Sources for claims": a source of the style, no made-up content. The research behind them is `tools/aikido/research/principles.md`; Michael Ormerod's posts were read for ideas only: never his words, his A–Z framing or his posts as a source.
- **Technique notes with footnotes** (tai sabaki and tai no henko so far; Barrie, Jan 2027: don't rewrite the others this way unasked): a plain, readable description of the technique first (`summary`, then `key_points`, each `[text, source indexes…]`), never broken up by principle labels (Barrie: that read as garbled); then a **Principles** line, `principles` (keys), each opening its panel (`.ptag`); `sources` are `{text, url, style}` under Further reading; optional `gap`. A note with `principles` is rendered by `tech_note_fn()`. The short description (`english` in `techniques.json`) stays something to recognise the technique by; the long one says how the principles apply. Older notes keep the `[text, i…]` form.
- **Reviewed 2 Jan 2027** against the TAE syllabus (p. 5 body use and relational principles, p. 9 isshin, zanshin, mushin), TAE Journal 9 p. 46 and TAE Journal 11 p. 9 (reigi, shoshin, makoto). Hanmi went into Tai sabaki, Irimi into Maai, Relaxation into Grounding, balance and centre; Mushin was added, Ukemi widened to uke and nage, Makoto and reigi to include shoshin. Old addresses (`#pr-hanmi`, `#pr-irimi`, `#pr-relaxation`) open the principle that took them in (`PR_MOVED` in `44-principles.js`). Savalli and David Alexander were dropped as sources (outside the accepted list). A principle stated only in one style's sources carries `style` (`kai`): a line in its panel saying so, and no tag on the card (Barrie: the sources already show it) (`style_lbl()` in `principles.py`). The one so far is Not imposing yourself (letting go of the ego), from the Norwich club's blog and FAQ (Barrie asked for Kai-only principles, Jan 2027). No Kai source says technique should become so natural it disappears; the nearest is "Technique is a vehicle…" (The principles of effective self defence), cited under Takemusu aiki.
- **Never say what happens in every class or session** (Barrie, 2 Jan 2027): sessions differ with the teacher and the dojo. Write "practised regularly" or "often", not "in every session" or "practice starts with", even where a source says so; a quote in Further reading can keep its own words.
- Search skips the footnote lists (`.fnl`).
- **Principles per technique** (Barrie, Jan 2027: "not the same principles or all the principles every time"): `principles` in each technique's entry in `technique_notes.json`, two to four keys chosen for that technique, most important first. Every note shows them as a **Principles** line after its key points (`principles_line()` in `techniques.py`), and each technique page (`seo.py` `related()`) lists them with links to `https://tyger.com/aikido/#pr-<key>`, which opens the panel on load. Each principle's `techniques` (its chips, "Techniques that exemplify it") is derived from these lists: change a technique's list, then rewrite `techniques` in `principles.json` to match.
- **Layers** (`44-principles.js`, Barrie, Jan 2027): the video window, the panel over it, and a Watch video's player over the panel. The player is `#vd` itself in its list-free mode (a `.prx` video gets no tabs), so it keeps every control, the marks and the viewing rule; the video window under the panel steps aside while it plays (`PV.under`) and comes back when it closes (`pvClosed()`). Each layer is a history entry (state `vd`, `pr`, `pv`); ✕, Esc or Back closes only the top one; Back/Forward go through `prLayers()` (from `45-jumps.js`). A technique chip in the panel closes it and switches the video window; Back brings the panel back. `#vd`'s close handler does nothing if the dialog was reopened meanwhile (the close event is async). `checkLayers` in `browser_check.mjs` walks every path.

## Technique cards

On the Techniques tab each technique is one card (`page/js/28-techcards.js`, styles under `/* technique cards */`): its name (`h3.tc-top`) and meaning (`p.tc-mid`) on top, then `.tcard` with the level (dots in the level colours, name, when), one mark per video in the dialog's order (▸ not marked, ✓ watched, ★ favourite, ✗ not useful), "N to watch" with what's watched and not useful, the count per style, when one was last watched, and **▶ Watch**, which opens the video window at the first unmarked video that plays here (then the first unmarked, then a favourite).
- The detail stays in the page but hidden (`main .tcx`: the "happy with it" level control, About, the video table), because the video window, search, Progress and the syllabus read their lists, notes and levels from it. Levels are set in the video window. A technique with no videos gets a `.tcard.tc-none`: "No videos yet" with a link to Feedback, and its level control and About moved into the card (nothing hidden).
- Repainted from `paintVids()` and `markSeen()`, so any level, mark or view updates the cards.
- **Viewed is the main measure.** A video counts as viewed after 10 seconds of play in the video window, or when it plays to the end (player state 0, for clips under 10 seconds) (`viewing()` in `80-video-dialog.js`, fed by the player poll), or when it's opened on YouTube (unembeddable ones). Opening alone doesn't count. At 10 seconds it is also marked Watched, unless it already has a mark or its mark was cleared by hand during this visit (`NOAUTO`, in memory). Card marks: dim ▸ to watch, bright ▸ viewed, ✓ ★ ✗ marks. "N to watch" counts videos neither viewed nor marked. Watch opens the first of those; with none left it reads **Watch again** and opens a favourite, else the one viewed longest ago.
- The syllabus cards (B, chosen Dec 2026) keep their clickable level dots and the stage's three picked videos (each marked; unviewed ones show a dim ▸), and add the technique card's row (`.syl-row`: marks for every video in that style, "N to watch", Watch / Watch again via `pickVid` and `openVid(video, card)`, so the dialog keeps the stage notes). Each grade heading adds "N videos to watch" (`.syl-gv`). `pickVid`, `paintMarks` and `viewedLine` in `28-techcards.js` are shared by both.
- The browser checks stand in for YouTube's iframe API with an always-playing player (`FAKE_YT`, `fakeYT(ctx)`), so the 10-second rule is tested.
- A jump into hidden detail (`flash()` in `45-jumps.js`): a video opens in the video window; anything else lands on the technique's card.
- The browser checks reveal `.tcx` in `fresh()` pages so the older checks can drive the page's own controls; `checkCards` tests the cards as visitors see them.

## Tabs: Techniques, Syllabus and Progress

Three tabs, each with one job, switched in the top bar. Nothing is in two of them.
- **Progress** (`<section id="progress">`, address `#progress`, code `page/js/49-progress.js`): first tiles, one per level; clicking a tile filters to that level. Then every marked thing grouped by level, Aware first (tiles in the same order), each with the date it reached that level (`reached()`: its latest non-confirm diary entry at that level, else its sync date), newest first. A **Techniques | Videos** switch (`viewSwitch()`, `pview`, remembered as `aikido-prog-view`) at the top shows one half at a time; every list shows 10 rows then "Show N more" (`addRows()`). **Videos** (`videosPart()`): tiles Favourite / Watched / Not useful / Viewed, each a filter, listing those videos newest first with the mark's date (from `aikido-sync-ts`); Viewed is every video opened in the dialog (`markSeen()` in `play()`: key `aikido-seen-<id>` = `'v'` through `tick()`, so its timestamp is the latest view and it syncs like the marks). A title opens the video window by clicking its first link on the page (Techniques first). The full diary (every change, by day) is folded at the bottom (`history()`). A technique name opens its dialog (or jumps to it when it has no videos); other items jump to their place. The side menu is hidden on this tab, as on Syllabus; on phones the ☰ still shows on every tab and switches to Techniques before opening the menu (`40-menu.js`).
- Each stage pill has four lines under it (share of the stage at Aware or above, Learning or above, Practising or above, Confident). A grade's count shows four numbers in those colours. A stage gets its ✓ only when everything in it is Confident.
- **Techniques** (`.wrap`: side menu and `<main>`): everything laid out by what it is. A row of level buttons under the name-colour key (All, Not started, Aware, Learning, Practising, Confident, with counts; `page/js/29-techfilter.js`, Barrie, 30 Dec 2026) shows only the techniques at that level, with their chips, and hides groups left empty; the Index by attack follows it (`attackFilter()`: rows by their `.tk` `data-lv`, attacks left with no rows, their chips, and empty attack groups hidden); remembered as `aikido-tech-filter`; a jump to a hidden technique shows All again (`lvfReveal` in `flash()`). Chosen over a filter by syllabus stage: most techniques sit in several stages and some in none. Techniques and the Index by attack (the rest is at the end of About).
- **Syllabus** (`<section id="syllabus">`, outside `<main>`): everything about grades and progress, laid out by grade. A folded "About the two syllabuses" (`#syllabus-intro`: one line naming the two syllabuses with their PDFs and grade ranges, the Grade map as a plain Stage | Iwama | Kai table with "the pairing is mine", and where the Kai checklists' extra rows come from), then pills: Getting started (the Steps, `#syllabus-0`), Stages 1–6 (`#syllabus-1`…`6`), Dan (`#syllabus-7`, for reference, nothing to tick).
- A stage shows Iwama and Kai side by side, with no lead text (the "What's new" line and "Where they differ" paragraphs were removed, 25 Dec 2026). Each grade's items are cards. An item about one technique shows its meaning, the stage table's note for it ("At this stage") and that style's videos, first the ones the stage table picked, then the rest from the technique. Three show, and "+ N more" opens the dialog. A stage-table note joins the card sharing its technique, found from the row name or, failing that, the cell's bold lead ("7th kyu: jo suburi 1–3"). One that fits no card goes under "Also at this stage" in its column, with its own "happy with it" box: the technique's tick if it names one (its name then opens the dialog), else its own `syl-<stage>-<style>-<row>` key. Bare "Not on the syllabus" notes with no videos are left out.
- Any technique opens the video dialog instead of jumping: technique chips, attack-index technique links and syllabus names (`data-tech`), glossary terms that name a technique (`TECHNAMES`), and the popup's "Videos and notes" link on touch screens. Opened from a syllabus card, the dialog also shows that card's stage notes. The side menu still jumps.
- How it's built: `sitegen/doc.py` still builds the Grades and Steps tabs, collecting `SYL` (checklist items, with `data-old` so ticks saved under an item's own key carry over), `SYL_REF`, `STAGES` (grade map), `STAGE_ROWS` (each stage row's cells) and `Builder.parts` (every block with its h2). `sitegen/syllabus.py` builds the tab from those. `page.py` keeps the Grades tab in the page only until `fill_techniques()` has filed its videos (between `\x07` markers); `finish.py` then removes it, and `moved_links()` points old links at their new place (a stage row → its stage, other Grade by grade ids → the intro, `#grades` → Stage 1). Change content in `data/grades.xml` and `data/path.xml` as before; the Syllabus tab follows.
- Code: `page/js/48-syllabus.js`. `flash()` calls `showTab()` and `showStage()`, so any jump (a link, search, Back) into the other tab switches tab and stage. Tab switches go into history with the scroll position. Without an address, the page opens the tab and stage last used (`aikido-tab`, `aikido-stage`). Search indexes the Syllabus tab's headings, items and paragraphs, but its videos only through Techniques.
- Reading text is folded (`details.fold`): in Getting started, any h2 section with nothing to tick (`fold_sections()` in `syllabus.py`: Start here, Sources). Sections with checkboxes stay open. Jumps and search open a fold they land in (`flash()`).
- Getting started opens with "In the dojo": how class starts and ends (the `When | Called out | …` table, Iwama and Kai) and "Words you'll hear" (`Japanese | In English`). Both live in `data/path.xml` (moved from Reference). Every row has its own "happy with it" box (`row_check(plain=True)`, never a technique's tick). The words table still feeds the glossary: `harvest()` reads Reference and, for `Japanese` tables only, the Steps, and popups say "in Getting started". "In the dojo" is Barrie's own account of his two clubs, said once in its first-person lead line, so it needs no external source; keep it free of generalisations about Iwama or Kai dojos. The "Same thing, different name" table (Getting started), "After your first grading: the route to 1st kyu" (Step 5, now one line linking to the Grade map) and "What to watch for in each style" (Grade by grade) were removed in Dec 2026; don't bring them back.
- Steps practice rows (Steps 1–4 tables) have a level control at the start of the row (`row_check()` in `doc.py`): a technique row shares that technique's tick, others have their own `path-row-*` key.

## Video status

Each video can be marked **watched** (green ✓), **favourite** (gold ★) or **not useful** (red ✗). The mark is set only in the video dialog, on the "Now playing" line under the controls (`.vd-np`: the playing video's title, its ? if unsure, and three labelled buttons `.vd-marks`; clicking the one that's on clears it). It then shows before the name in every listing of that video (on the page it replaces the ▸ play triangle): the page's video links (`.vid[data-vs]`) and the dialog's list (`.vd-g button[data-vs]`).
- **Removing what Barrie marked Not useful:** read the marks from the sync database (from `tools/aikido/sync-worker`: `npx wrangler d1 execute aikido-sync --remote --json --command "SELECT key, ts FROM ticks WHERE name='barrie' AND key LIKE 'aikido-vid-%' AND value='x'"`), remove each video's links from the XML (with the separator or label beside it, so no stray "·" or "TAK:" is left; keep any text that still says something), and add the id to `data/skipped_videos.json` so `channels.py` doesn't offer it again.
- Code: `page/js/25-video-marks.js` (`vstatus`, `setVid`, `paintVids`); styles under `/* video status marks */` in `page/page.css`.
- Storage: `aikido-vid-<YouTube id>` = `'0'`/`'w'`/`'s'`/`'x'`, written through `tick()`, so it is timestamped and syncs like the ticks. The Worker accepts these keys (an 11-character id and one of those values only); a Worker change needs `npx wrangler deploy` in `tools/aikido/sync-worker`.

## Recommended videos

Barrie's favourites (his ★ marks) are the site's recommended videos (Barrie, 30 Dec 2026), kept as a list in `tools/aikido/data/picks.json` so the build never reads his account. They lead their style's column in every technique, after any `first` ids and ahead of TAE (`rank` in `fill_techniques()`); ▶ Watch opens the first one not yet viewed or marked (`pickVid` in `28-techcards.js`); and every listing shows a muted ☆ after the title (`page/js/26-picks.js`, `span.pick`; the visitor's own favourite is the gold ★ before it). About › The videos explains it. `checkPicks` tests it.
- **Refreshing** when he has marked more: from `tools/aikido/sync-worker`, `npx wrangler d1 execute aikido-sync --remote --json --command "SELECT key, ts FROM ticks WHERE name='barrie' AND key LIKE 'aikido-vid-%' AND value='s' ORDER BY ts"`, then write the ids into `picks.json` (oldest first) and rebuild. A favourite he later clears drops out on the next refresh.

## Unsure videos

Videos whose filing isn't certain are listed in `tools/aikido/data/unsure.json` (YouTube id → a note on the doubt). Each shows an amber **?** after its title wherever it's listed, including the dialog title. Clicking it copies the YouTube link, and Barrie pastes it back with where the video belongs. Then move it (`include`/`exclude` in `techniques.json`, or the XML) and remove its entry. Mark anything not certain this way rather than guessing. To settle them, read each video's real YouTube title and description (the watch page's `videoDetails.title` and `shortDescription`, one request every 3 seconds; results kept in `tools/aikido/.cache/meta/<id>.json`): our link texts are often shortened ("2", "front"), so give a video a full name when it would read badly in a technique's list ("jo suburi 2", "suwari waza sankyo, front"). Paired sword work (ken awase, kumitachi) files under kumitachi, solo cuts under ken suburi. Code: `page/js/26-unsure.js`; ids reach the page in `<body data-unsure>`.

## Video dialog

Clicking a video link opens it in a dialog (`<dialog id="vd">`) instead of going to YouTube. The markup is `page/video-dialog.html`, the code `page/js/80-video-dialog.js`; the styles are under `/* video dialog */` in `page/page.css`.
- **Layout E (Barrie's choice, Dec 2026), one switch:** the class `layout-e` on `<dialog id="vd">` in `page/video-dialog.html`. All its CSS is the `#vd.layout-e` block at the end of `page.css`; the class also makes `80-video-dialog.js` move each part into its column once (`LAYE`, `toLv()`). Remove the class and the old layout is back exactly (video on the left with the list in three columns beneath it, heading, tabs and notes on the right). `browser_check.mjs` reads the same class, so it passes either way.
  - Desktop, two columns (1.75fr | 1fr), each scrolling as a whole (no inner scroll boxes); ✕ fixed at the top right of the window. Left: the heading (the technique's names in their colours, then its meaning, muted, `.vd-mean`; a seminar's name), the tabs if there are several, the player, controls, Now playing, and "About this technique" (`details.tnote`, open). Right: the level control first, headed "Your progress" (`.vd-lv`, `.vd-lvh`, above everything else in the column), a muted count ("8 videos", `.vd-n`), then the list grouped Iwama / Kai / Other styles and In seminars, the group headings sticky with a solid background. The "All videos for …" line (`.vd-lh`) and the jump buttons (`.vd-jump`) are hidden.
  - A video with no list (`.vd-nolist`): the left column alone, no right panel, and no heading (its title is on the Now playing line; Barrie, Jan 2027: the heading took the video's room). The ✕ sits on the player's corner, and the window's width comes from the screen height so the player, controls and Now playing always fit.
  - Phones (under 900px), one column, video and controls pinned: heading (one line), player, controls, Now playing with marks, tabs, level, list, About folded shut.
- **History:** an open dialog is its own history entry with the address `#video-<YouTube id>`. Back closes it. Closing it by hand (✕, Escape, a click outside) adds an entry for the page without the dialog, so Back reopens it with the video last played, the tab and the syllabus card it came from. The entry's state `vd` holds those (`v` = position of the clicked `.vid`, `si` = the `.syl-item`, `u`, `t`, `back` = the address before). A link inside the dialog (a glossary term) adds no closing entry: its jump is the next entry, and `jump()` keeps `vd` on the entry it leaves, so Back from there reopens the dialog. Switching video or tab replaces the entry rather than adding one. A `#video-<id>` address opens that video on load. Code: `vdSave`, `leave`, `vdState` (called from the popstate handler in `45-jumps.js`).
- **Player:** `youtube-nocookie.com`, with the link's `t=` as the start time. The iframe sends `referrerpolicy="strict-origin-when-cross-origin"`, so YouTube sees only `https://tyger.com`, never the `/aikido` path. The page itself stays no-referrer. YouTube's player refuses to play with no referrer at all.
- **Tabs:** one per technique the video is filed under, listing all of that technique's videos from the Techniques section, and "This seminar" for a seminar class (its seminar's other classes). The "This row" and "This section" tabs were removed (Dec 2026, less complexity).
- **A video with no tab** (filed under no technique and in no seminar, most of the ~150 such videos): the dialog shows just the video, its heading (the video's title), Now playing line and marks, and the level control of the Steps row or checklist item it came from, if any; no list (`.vd-nolist` on the dialog, `.vd-list` hidden). With `layout-e` it is the left column alone.
- **The list:** grouped Iwama / Kai / Other, with jump buttons. Clicking one swaps the player without closing the dialog.
- **Heading:** what the window is about (`heading()`): the technique's names in their style colours, else the seminar, or the video's title when it has no tab. The video's title is also on the Now playing line (`.vd-npa`), as a link to it on YouTube; an unsure video's ? sits after it (`.vd-q`).
- **Notes:** for a technique, the notes area clones its meaning, researched notes and the level control with its date.
- **Opening on YouTube instead:** the title on the Now playing line is a plain link to the watch URL (with its `t=`, new tab, `noopener noreferrer`; clicking it pauses the player here). Cmd/Ctrl/Shift-click on a page link still goes to YouTube. The old ↗ button is gone. Videos whose owners block embedding are listed in `<body data-noembed>`, from `check_channels.py`'s cache (status 401/403), and always open on YouTube. Run `check_channels.py` after adding videos so new ones are checked.
- **Controls bar (`.vd-ctl`):** under the player there's a seek bar, back 5s, play/pause, one speed button that cycles 1× → ½× → ¼×, mute, **CC** and fullscreen (always last). Full screen takes the left column (`.vd-left:fullscreen`), showing only the player and this bar, so the controls stay, with the three marks at the bar's right end (`.vd-np` without its title), and the full screen button moved after them as a ✕ that leaves full screen (`fsMove()`, back in the bar as ⛶ afterwards; Jan 2027). YouTube's own controls are hidden (`controls=0`). Shorts still show YouTube's overlay, which embeds can't turn off. Space and ←/→ work while the dialog is open. They drive YouTube's iframe API, loaded once from `youtube.com/iframe_api`; the embed URL carries `enablejsapi=1` and `origin`. They're needed because embedded Shorts have no usable seek bar or speed setting. Automated headless Chrome won't stream YouTube video after a seek, so test playback in a real browser.
- **CC (captions):** every video starts with captions off, whatever YouTube or the video would do by itself, unless the viewer has turned CC on (`aikido-cc` = `'1'`; `'0'` off). The stored choice is what the button shows (`aria-pressed`) and what is applied, never assumed: the embed URL carries `cc_load_policy=0` (off) or `cc_load_policy=1&cc_lang_pref=en` (on); when the player is ready, again 1.5 and 4 seconds later, and each time the captions module appears (`onApiChange`, at most 6 times a video), off calls `unloadModule('captions')` and `setOption('captions','track',{})`, on calls `loadModule('captions')` and picks an English track if there is one, else asks for YouTube's English translation of the video's track (`ccEn`, `ccTranslate`: `translationLanguage`, Jan 2027), unless a track is already showing (an English one stays; another language is switched to its translation) (`ccApply`, `ccReady`, `ccApi`). With `controls=0` the embed's `tracklist` is usually empty even when a video has tracks, and `cc_lang_pref=en` alone shows nothing for a French track: so with no list, `ccTrack()` asks for `{translationLanguage: EN}` without a language code, which shows an English track or YouTube's translation of the video's own (tested in real Chrome, Jan 2027: EOH-QRBwt9Q French, Vn81WrJKcY4 English). The list of videos whose captions aren't English is `data/caption_langs.json`, written by `python3 -I tools/aikido/captions.py` (reads each video's caption tracks from its watch page, one request every 3s, cached in `.cache/captions/`; with no arguments it fetches only new videos): run it after adding videos, like `check_channels.py`. YouTube sometimes labels French speech as English auto-captions (PV's X2zV7wgG7Mg: the only track is "English (auto-generated)"); nothing can translate those. Automated Chrome gets no captions from YouTube at all, so test captions in a real browser. Every click flips, saves and applies. The button never disables itself (with captions off YouTube doesn't say whether a video has any); when the viewer switches CC on and no track turns up within 2.5 seconds, it is struck through for that video (`.vd-cc.none`, "This video has no captions"). Shorts may ignore it. The browser checks' fake player (`FAKE_YT`) has stubs for these calls, so only the toggle and storage are tested there: check real captions in a real browser.
- **Email invitations (`.vd-ask`, `askMail()`):** the end of a technique's or seminar's list says "Know a YouTube video or channel that belongs here? Email the link.", and after a technique's notes "Spotted a mistake, or something that could be better? Let me know by email." Both are `mailto:barrie@tyger.com` links with a subject naming the technique; the address itself isn't shown (Barrie's choice).
- **Glossary popup (`#tip`):** moves into the dialog while it's open, because a modal dialog sits above everything else.
