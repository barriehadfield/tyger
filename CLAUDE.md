# tyger.com

Barrie Hadfield's personal site. GitHub Pages serves this repo (`barriehadfield/tyger`, branch `main`, root folder). `CNAME` points it at tyger.com.

| Path | What it is |
|---|---|
| `index.html` | Home page: dark #333, orange #FFA500, Poppins, "Tyger Tyger, burning bright." Don't change it unless asked. |
| `aikido/index.html` | **Private** aikido reference site, served at tyger.com/aikido. It's generated, so never hand-edit it (see below). |
| `tools/aikido/build.py` | Generator for `aikido/index.html`. |
| `tools/aikido/data/*.xml` | The latest exports of the three doc tabs that the generator reads. |
| `_config.yml` | Stops Pages from serving `CLAUDE.md` and `tools/`. |

## Deploy

Commit to `main` and push. Pages rebuilds in about a minute. There's no build step on GitHub: the generated HTML is committed.

```
python3 tools/aikido/build.py tools/aikido/data/path.xml tools/aikido/data/grades.xml tools/aikido/data/ref.xml aikido/index.html
git add -A && git commit -m "aikido: <what changed>" && git push
```

## Keep /aikido private

- Never link to it from `index.html` or anywhere else on the site.
- The page has robots `noindex, nofollow, noarchive, nosnippet`, a googlebot noindex and `referrer no-referrer`. Keep them.
- Don't add a sitemap or a robots.txt that names the path.

## The aikido site

Barrie trains at two clubs and the site compares them side by side, grade by grade up to (not including) Shodan.

- **Iwama**: the Takemusu Aikido Online Dojo line (Lewis Bernaldo de Quiros, TAE). Graded on the TAE Grading Syllabus (Dec 2025), 6th to 1st kyu. Barrie's main path.
- **Kai**: the Norwich club, Takemusu Aikido Kai Norwich (from Suzuki Toshinobu's Takemusu Aikido Kai, Japan). Graded 7th to 1st kyu.

### Naming rules (Barrie's instructions)

- Call the two styles **Iwama** and **Kai**, everywhere. Both clubs are "Takemusu", so only "Kai" marks the Norwich side.
- Never name the two teachers (no Michael or Peter). Use "Iwama teacher" and "Kai teacher".
- Lewis Bernaldo de Quiros, Saito, Nemoto and other public teachers are fine to name.
- Write in plain English and put the Japanese term first. Keep it a personal reference, not over-instructional.

### Source of truth: the Claude Doc

The content lives in a Claude Doc, "My aikido path: training at two clubs":
- Slug: `84838172-2ca0-49da-8fd5-336aacc715b2`
- URL: https://claude.ai/artifact/HN5L6BQBtBXARf8X5wdP1T

| Tab | Tab id | Body node | XML file |
|---|---|---|---|
| My path | `787d1c35-e5dd` | `5d271d1d-bc1e` | `path.xml` |
| Grade by grade: Iwama and Kai | `ed9d0a0e-6269` | `caa1d545-8dfe` | `grades.xml` |
| Reference | `cc662aa2-6ff0` | `49999e7c-d182` | `ref.xml` |

The Docs tools, if you have them:
- **Export a tab:** `read(ref={"object":"node","id":<body>}, container={"kind":"project","id":<slug>}, engine="prose", payload={"kind":"view","sinceRev":0})`, then save `data.xml` from the result to `tools/aikido/data/<file>.xml`.
- **Make an edit:** use `update` with `payload.ops`. Full ids carry the prefix `mzbn0vq4x59.` (block ids print as `.123`).

Editing notes:
- Markdown `<br>` in table cells is not supported; use ` ▸ ` instead.
- `find` is case-insensitive; earlier ops can consume later finds.
- Whole-block replace and delete need `ifHash` and `ifRev`.
- To append links to a cell, `insert` with `"as":"inline"` and `"side":"end"` on the cell's paragraph id.

If you can't reach the doc, edit `tools/aikido/data/*.xml` directly; it's the same XML. Then rebuild.

Related docs, which are background only:
- Iwama guide: Claude Doc `8e5048dd-74fe-449c-9d06-7e83f891a257`
- Norwich (Kai) guide: Google Doc `1rV5utrkXjhAOzTbjYHb6EBdBc7Dy9qGO5oOPFsMGaG4`

Barrie also keeps a preview copy as a Claude artifact:
- "Aikido: Iwama and Kai", slug `0ee11640-274c-46ae-a627-2419a564dcc8`
- URL: https://claude.ai/artifact/2qZrZVUuETEFR3KpwvpHLK

Update the artifact with the same `aikido/index.html` when you change the site.

### Doc layout and cell conventions

- **Grades tab:** the stage tables (Stage 1–6) have columns Technique | Iwama | Kai. A cell reads `**grade.** notes ▸ LABEL: [video] · [video] · LABEL2: [video]`.
- **Other topic tables:** "More videos by topic" uses `LABEL: [video] · …` with no `▸`.
- **My path tab:** the tables use `[video] (LABEL)` or `[video] (Source name)` after each link.
- The "Video labels" table on the grades tab lists every label. Add a row there when you add a new source.

### Video labels and the three tags

Every video is tagged on the site as **Iwama** (orange), **Kai** (teal) or **Aikido** (purple, other styles). The short source label shows in brackets after the tag.

- **Iwama:** TAOD (Takemusu Aikido Online Dojo), TAE (Traditional Aikido Europe), TAKN (TakemusuAikidoNL, mostly Lewis), AVD (Aikido Virtual Dojo), HK (Hara Kai), PV (Philippe Voarino), NR (Nick Regnier), TS, TIA, MK, CV (Chet Valley Aikido), WCA (West Cumbria Aikido), AW (aikiweesp)
- **Kai:** TAN (Takemusu Aikido Norwich), TAK (Takemusu Aikido Kai, Japan), UK (UK Takemusu Aikido Kai), BR
- **Aikido:** AR (lineage not confirmed), Howcast (Aikikai)

In `build.py`:
- The `IWAMA`, `KAI` and `OTHER` sets drive the tags.
- `NAME_LAB` maps bracket credits like "(Nick Regnier)" to labels.

Add new labels to both the sets and the doc's labels table.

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

### How the site is built (`build.py`)

The generator writes one self-contained HTML page with no external JS. Layout:
- Left nav, top bar and a "Both / Iwama / Kai" switch.
- The switch hides `.c-iw` / `.c-kai` columns and `.vid-iw` / `.vid-kai` video lines. The choice is saved in localStorage, inside try/catch.
- A typeahead search over Japanese and English names (`name_index`).
- An "Index by attack" section built from the hand-curated `ATTACK_ITEMS` list. Update it when grades or rows change.
- A glossary harvested from the Reference tab tables (`harvest`): the first mention of a term links to its definition, and each definition lists where it appears.
- Videos are rendered one per line by `videos()`, with the tag and the (source).

Other behaviour:
- Columns are classed by header text: a header starting "Iwama" or "For Iwama" is Iwama, and "Kai" or "For Kai" is Kai.
- On phones (under 900px), wide tables become cards. Tables with 3 columns or fewer, or short 4–5 column tables, stay tables and scroll sideways.
- Don't use `history.pushState` or `replaceState`. The Claude artifact sandbox throws a SecurityError. In-page jumps use `scrollIntoView` only.
- Keep the `claude:search` meta and the reduced-motion rule.

Before pushing, check that:
- there are no broken `#` links and no duplicate ids;
- no `\x01`–`\x04` sentinel characters are left in the output;
- the page has no console errors at 390px and 1400px wide (for example with Playwright).
