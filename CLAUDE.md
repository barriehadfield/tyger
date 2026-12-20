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

There's an old preview copy as a Claude artifact ("Aikido: Iwama and Kai", https://claude.ai/artifact/2qZrZVUuETEFR3KpwvpHLK). Barrie doesn't need it kept up to date, so don't update it.

To preview locally: `python3 -m http.server 8000 --bind 127.0.0.1` from the repo root, then open http://localhost:8000/aikido/. Rebuild with `build.py` and refresh after each change.

### Doc layout and cell conventions

- **Grades tab:** the stage tables (Stage 1–6) have columns Technique | Iwama | Kai. A cell reads `**grade.** notes ▸ LABEL: [video] · [video] · LABEL2: [video]`.
- **Other topic tables:** "More videos by topic" uses `LABEL: [video] · …` with no `▸`.
- **My path tab:** the tables use `[video] (LABEL)` or `[video] (Source name)` after each link.
- The "Video labels" table on the grades tab lists every label. Add a row there when you add a new source.

### Video labels and the three tags

Every video is tagged on the site as **Iwama** (orange), **Kai** (teal) or **Aikido** (purple, other styles). The short source label shows in brackets after the tag.

- **Iwama:** TAOD (Takemusu Aikido Online Dojo), TAE (Traditional Aikido Europe), TAKN (TakemusuAikidoNL, mostly Lewis), AVD (Aikido Virtual Dojo), HK (Hara Kai), PV (Philippe Voarino), NR (Nick Regnier), TS, TIA, MK, CV (Chet Valley Aikido), WCA (West Cumbria Aikido), AW (aikiweesp), WMAA (West Midlands Aikido Association, archive footage of Morihiro Saito)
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
- A search box with three result groups:
  - **Names**: Japanese and English names from `name_index`.
  - **On the page**: full text of every table row, list item and paragraph. It's indexed in the browser from the page itself, so it never drifts from the content.
  - **Videos**: title, tag and source label, plus the people in `LAB_PEOPLE` (by label) and `TITLE_PEOPLE` (a name in the title). A search for a person or channel puts videos first.
  - `CONCEPTS` maps English ideas to page words, so "footwork" also finds tai sabaki and tenkan. Add to it when a search comes up empty.
  - Only add public teachers to `LAB_PEOPLE` and `TITLE_PEOPLE`.
- An "Index by attack" section built from the hand-curated `ATTACK_ITEMS` list. Update it when grades or rows change.
  - Attacks are grouped by type (strikes, wrist grabs, shoulder grabs, from behind, weapons) in `ATTACK_GROUPS`. A new attack must be added there, or the build stops. Names are coloured Iwama orange and Kai teal, as in Techniques.
  - Each attack has an icon from `tools/aikido/attack_icons.py` (`ATTACK_ICONS`, inline SVG keyed like `ATTACKS`). It's shown on the heading and the chip; the nav is text only.
- A "Techniques" index built from the hand-curated `TECHNIQUES` list in `build.py`, grouped into foundations, pins, throws and weapon taking.
  - Each technique lists all its names, coloured by origin: Iwama orange (also used when both clubs share the name), Kai teal, other styles purple.
  - Its videos are collected automatically from the rest of the page by `fill_techniques()`. A video goes to a technique when the technique's `rx` matches the video title. If the title names no technique, it goes by the grade-table row name, but only when that row names exactly one technique. Seminar rows are skipped. Add or tighten `rx` when a video lands in the wrong place.
  - The Howcast "How to Do Aikido" video for each technique is added from `HOWCAST`. Howcast's attack videos go on the matching attack (`ATTACK_HOWCAST`).
- A glossary harvested from the Reference tab tables (`harvest`): the first mention of a term links to its definition, and each definition lists where it appears.
- Videos are rendered one per line by `videos()`, with the tag and the (source).

Other behaviour:
- Columns are classed by header text: a header starting "Iwama" or "For Iwama" is Iwama, and "Kai" or "For Kai" is Kai.
- On phones (under 900px), wide tables become cards. Tables with 3 columns or fewer, or short 4–5 column tables, stay tables and scroll sideways.
- In-page jumps (links and search results) go through `jump()`. It pushes a history entry and saves the scroll position, so Back returns you to where you were. `pushState` throws a SecurityError in the Claude artifact sandbox, so it's wrapped in try/catch, and the artifact falls back to a plain `scrollIntoView` without history.
- External links always open in a new tab, through `target="_blank"` at build time and a click handler as a backstop.
- Keep the `claude:search` meta and the reduced-motion rule.

Before pushing, check that:
- there are no broken `#` links and no duplicate ids;
- no `\x01`–`\x04` sentinel characters are left in the output;
- the page has no console errors at 390px and 1400px wide (for example with Playwright).

## Where the content came from

All of this is also listed in the doc's Reference tab under "Sources and credits".

### Syllabuses and teaching

- **Iwama grades:** the [TAE Grading Syllabus, December 2025](https://traditionalaikido.eu/onewebmedia/TAE%20Syllabus%202025_final_en.docx.pdf), from the Traditional Aikido Europe examination committee. It's summarised in plain English, not quoted. See also [traditionalaikido.eu](https://traditionalaikido.eu/) and its [seminars page](https://traditionalaikido.eu/seminars.html).
- **Kai grades:** the Takemusu Aikido Kai Norwich grading syllabus and promotion guidance, from the [club website](https://www.takemusu-aikido-kai-norwich.com/).
  - The Kai philosophy sections draw on the club blog. Posts used:
    - [correct grip](https://www.takemusu-aikido-kai-norwich.com/post/correct-grip)
    - [relaxation](https://www.takemusu-aikido-kai-norwich.com/post/the-challenge-of-relaxation-in-aikido-mastery)
    - [the dilemma at the heart of aikido](https://www.takemusu-aikido-kai-norwich.com/post/the-dilemma-at-the-heart-of-aikido)
    - [the unbendable arm](https://www.takemusu-aikido-kai-norwich.com/post/the-unbendable-arm)
    - [why strength is inefficient](https://www.takemusu-aikido-kai-norwich.com/post/why-using-strength-against-an-opponent-is-inefficient)
    - [principles of effective self defence](https://www.takemusu-aikido-kai-norwich.com/post/the-principles-of-effective-self-defence)
    - [revisiting traditional training methods](https://www.takemusu-aikido-kai-norwich.com/post/is-it-time-to-revisit-the-traditional-aikido-training-methods)
    - [benefits and requirements of training](https://www.takemusu-aikido-kai-norwich.com/post/the-benefits-and-requirements-of-training)
    - [finding the spiritual in aikido](https://www.takemusu-aikido-kai-norwich.com/post/finding-the-spiritual-in-aikido)
    - [Tom's stream of consciousness](https://www.takemusu-aikido-kai-norwich.com/post/tom-s-stream-of-consciousness)
- **Kai lineage:** [Takemusu Aikido Kai, Japan](https://takemusuaikidokai.org/) ([history](https://takemusuaikidokai.org/history/)), [UK Takemusu Aikido Kai](https://www.takemusukai.co.uk/), [Bristol](https://www.atk-bristol.co.uk/) and [Australia](https://tak.org.au/).
- **Online Dojo:** [aikidoonline.org](https://aikidoonline.org/).
- **Background:** Wikipedia on [Iwama style](https://en.wikipedia.org/wiki/Iwama_style) and [Morihiro Saito](https://en.wikipedia.org/wiki/Morihiro_Saito).

### Earlier guides this site merges

- "Takemusu Iwama Aikido Learning Guide": Claude Doc https://claude.ai/artifact/JaGE5KRyxEeHPzqVShQPxJ (slug `8e5048dd-74fe-449c-9d06-7e83f891a257`). A Google Doc copy is `1sxYY8Inu-TDkYtvRGFBBs34FJnrh6OuNEkG1V4aXbTk`.
- "Takemusu Aikido Kai Norwich: Learning Guide": Google Doc `1rV5utrkXjhAOzTbjYHb6EBdBc7Dy9qGO5oOPFsMGaG4`.

### Video channels (YouTube)

| Label | Tag | Channel |
|---|---|---|
| TAOD | Iwama | https://www.youtube.com/@TAKEMUSUAIKIDO (Takemusu Aikido Online Dojo) |
| TAE | Iwama | https://www.youtube.com/@TraditionalAikidoEurope (Lewis's organisation: seminars, short teaching clips) |
| TAKN | Iwama | https://www.youtube.com/@TakemusuAikidoNL (Netherlands; most of it is Lewis, check the description) |
| AVD | Iwama | https://www.youtube.com/@AikidoVirtualDojo (Miles Kessler) |
| HK | Iwama | https://www.youtube.com/@HaraKai (Marco Rubatto) |
| PV | Iwama | https://www.youtube.com/@AikidoTakemusu (Philippe Voarino) |
| NR, TS, TIA | Iwama | https://www.youtube.com/@nickregnier1 (Nick Regnier, Tony Sargeant, Takemusu Iwama Aikido Europe) |
| MK | Iwama | The Integral Dojo, Miles Kessler |
| CV | Iwama | https://www.youtube.com/@chetvalleyaikido (Lewis solo tutorials) |
| WCA | Iwama | https://www.youtube.com/@WestCumbriaAikido (Lewis seminar clips, 2023–2026) |
| AW | Iwama | https://www.youtube.com/@aikiweesp (Weesp, Netherlands) |
| WMAA | Iwama | https://www.youtube.com/@westmidlandsaikidoassociat7856 (West Midlands Aikido Association, UK; archive footage of Morihiro Saito) |
| TAN | Kai | https://www.youtube.com/@takemusuaikidonorwich9874 (Norwich dojo) |
| TAK | Kai | https://www.youtube.com/@takemusuaikidokai7328 (Japan HQ and Australia) |
| UK | Kai | https://www.youtube.com/@uktakemusuaikidokai4488 |
| BR | Kai | https://www.youtube.com/@jnr9870 (Bristol) |
| AR | Aikido | Aikido Ryu (Talant), France; lineage not confirmed |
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
- Keep `ATTACK_ITEMS` in `build.py` in step with any new technique rows.
- When the doc changes, re-export all three tabs, rebuild, commit and push.
