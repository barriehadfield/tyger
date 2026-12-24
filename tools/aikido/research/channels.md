# The library's YouTube channels: who runs them, their lineage and style

Researched December 2026. The labels, style tags and channel ids come from `tools/aikido/data/sources.json`.

**How the videos were counted.** Each count is the number of distinct videos the library links under that label. That covers the technique tables, Seminars (`seminars.json`), Howcast (`howcast.json`) and every XML file. The labels were read from the built page (`aikido/index.html`), which gives each video exactly one label, and the seminar classes were added from `seminars.json`. That makes 647 videos in all, the same total as a scan of every video id in the data files.

**How the uploaders were checked.** Every library video from a watched channel was matched against the cached channel listings in `tools/aikido/.cache/channels/`. None was filed under the wrong channel.

**Sources.** No YouTube pages were read for this research, because YouTube showed a consent wall on the first /about request. The channel listings are used only as "channel titles": the titles YouTube shows for each video.

**Marks.** Anything not backed by a source is marked **unconfirmed (?)**.

## Summary

| Label | Channel | Videos | Tag | Verdict |
|---|---|---:|---|---|
| TAOD | TAKEMUSU AIKIDO ONLINE DOJO | 72 | iw | **Correct** |
| TAE | Traditional Aikido Europe | 104 | iw | **Correct** |
| TAKN | TakemusuAikidoNL | 96 | iw | **Correct** |
| AVD | Aikido Virtual Dojo | 89 | iw | **Probably correct** (but it's Aikido Vevey, not Miles Kessler) |
| MK | The Integral Dojo | 1 | iw | **Probably correct** |
| HK | Hara Kai | 20 | iw | **Probably correct** |
| PV | Aikido Takemusu | 11 | iw | **Correct** |
| NR | Nick Regnier | 24 | iw | **Correct** |
| TS | Tony Sargeant | 2 | iw | **Correct** |
| TIA | TIA Europe | 4 | iw | **Correct** |
| CV | CHET VALLEY AIKIDO | 8 | iw | **Correct** |
| WCA | West Cumbria Aikido | 33 | iw | **Correct** |
| AW | aikiweesp | 1 | iw | **Probably correct** |
| WSA | Wellsprings Aikido | 5 | iw | **Correct** |
| WMAA | West Midlands Aikido Association | 0 | iw | **Correct** |
| AAUK | Aikido Alive U.K. 合気道 | 9 | iw | **Correct** |
| IAH | Iwama Aikido | 2 | iw | **Correct** |
| TAAI | Takemusu Aikido Association Italy | 21 | iw | **Correct** |
| AMS | Aikido Media - Said Sebbagh | 3 | iw | **Correct** |
| CVP | Carlo Van Parys - Sakura Aikido | 4 | iw | **Correct** |
| WIA | WANOMICHI IWAMA AIKI CHANNEL | 0 | iw | **Probably correct** (for archive Saito/Toutain footage only) |
| ATG | Atago Aikido | 5 | iw | **Correct** |
| IALG | Daniel Brasse | 4 | iw | **Correct** |
| AUS | Australia Aikido | 0 | iw | **Probably correct** |
| TAK | 武産合気道会 Takemusu Aikido Kai | 67 | kai | **Correct** |
| TAN | takemusu aikido Norwich | 9 | kai | **Correct** |
| UK | UK Takemusu Aikido Kai | 3 | kai | **Correct** |
| BR | Jnr | 13 | kai | **Probably correct** |
| AR | Aikido Ryu | 1 | oth | **Correct** |
| Howcast | Howcast (playlist) | 28 | oth | **Correct** |
| ASD | AIKIDO SILVERDALE | 2 | oth | **Correct** |
| MF | MARTIAL FUSION | 6 | oth | **Correct** |

No channel's style tag is wrong. The findings that matter:

- **AVD's owner is recorded wrongly.** `sources.json` and CLAUDE.md credit Aikido Virtual Dojo to Miles Kessler, but it is Aikido Vevey (Switzerland). The `iw` tag still holds.
- **Some TAE videos are by teachers from other lines.** A few seminar sessions on the TAE channel (Around the World in 24 Hours, 2020) are taught by guests from other lines, and one TAOD video compares Saito with Hikitsuchi. See "Labels to check".

## What the styles are

### Iwama, or Takemusu (Saito) aikido

- **What it is.** Iwama style (also called Iwama-ryū, "Traditional" or "Dentō" aikido) is the aikido Morihei Ueshiba taught at Iwama after the war, as handed down by Morihiro Saito. ([Wikipedia: Iwama style](https://en.wikipedia.org/wiki/Iwama_style))
  - Its mark is riai: aiki-ken and aiki-jō taught as one system with empty-hand technique.
  - Training goes from static kihon, to soft forms, to ki no nagare, towards "takemusu aiki".
- **Morihiro Saito** (31 March 1928 – 13 May 2002) trained with Ueshiba from 1946 to 1969. He was head of the Iwama dojo from 1964 to 2002 and 9th dan Shihan. ([Wikipedia](https://en.wikipedia.org/wiki/Morihiro_Saito))
  - He stayed in the Aikikai all his life and gave dan ranks through it.
  - At his European students' request he also issued Iwama-ryū ranks and weapons scrolls. ([Wikipedia: Iwama style](https://en.wikipedia.org/wiki/Iwama_style))
- **After 2002 the line split.**
  - **Hitohiro Saito left the Aikikai.** Sources give the date as November 2003 ([Wikipedia](https://en.wikipedia.org/wiki/Hitohiro_Saito); [Aikido Journal, Pranin](https://aikidojournal.com/?p=50063)), October 2003 ([aikidoblog](https://aikidoblog.net/?p=595)) or "2004" ([Aikido Journal](https://aikidojournal.com/?p=51611)). By February 2004 he had formed the **Iwama Shin Shin Aiki Shuren Kai**, which still issues Iwama-ryū certificates. ([Wikipedia](https://en.wikipedia.org/wiki/Hitohiro_Saito); [his 2004 public letter](https://aikidosouthflorida.com/pdf/Public%20address%20from%20Hitohiro%20Sensei.pdf))
  - **The original Iwama dojo stayed with the Aikikai** as its Ibaraki Branch Dojo. ([Wikipedia: Iwama Dōjō](https://en.wikipedia.org/wiki/Iwama_D%C5%8Dj%C5%8D))
  - **Many senior students stayed in the Aikikai too**, under "Takemusu" names. Examples are Takemusu Aikido Association Italy, the US Takemusu Aikido Association and Traditional Aikido Europe. ([Pranin on Corallini](https://aikidojournal.com/2015/12/18/paolo-corallini-following-in-morihiro-saito-senseis-footsteps-by-stanley-pranin/); [takemusu.org](https://takemusu.org/?p=142); [TAE gradings](https://traditionalaikido.eu/gradings.html))
  - **Other students went fully independent**, such as Philippe Voarino (ITAF) and Daniel Toutain (Wanomichi).
- **Traditional Aikido Europe (TAE)** is a non-profit umbrella for European dojos teaching "Aikido as taught by the late Morihiro Saito Sensei". ([TAE: About us](https://www.traditionalaikido.eu/aboutus.html))
  - Lewis Bernaldo de Quiros is its Chair and Technical Director.
  - Its gradings are registered with Aikikai Hombu. ([TAE gradings](https://traditionalaikido.eu/gradings.html))
  - A member club says TAE was "formed in 2018" ([Wellsprings](https://wellspringsaikido.co.uk/wellsprings-teachers/)). TAE's own site gives no date.
  - **Not Hitohiro's line.** TAE is Saito-line Iwama inside the Aikikai, not part of Hitohiro Saito's Shin Shin Aiki Shuren Kai. No source states Lewis Bernaldo de Quiros's position on the 2003–04 split. His Aikikai promotions by Doshu in 2009 and 2024 suggest he stayed with the Aikikai, but that is an inference, **unconfirmed (?)**.

### Kai: Takemusu Aikido Kai (武産合氣道会)

**Kai is a separate line from Iwama.** No source found links it to Morihiro Saito, the Iwama dojo, Hitohiro Saito, the Shin Shin Aiki Shuren Kai, TAE or "Iwama Ryu". Both lines use the word "Takemusu", which is O-Sensei's own term, and that is the only overlap. The line came straight from O-Sensei to its founder, Suzuki Toshinobu, and it has been independent of the Aikikai since 1975.

What the sources say:

- **Suzuki Toshinobu (鈴木利信)** was born on 2 March 1918 in Iwase, Ibaraki. ([Takemusu Aikido Kai history page](https://takemusuaikidokai.org/history/))
  - He began training under Morihei Ueshiba in 1958. He was a disciple of the "武産合気塾" (Takemusu Aiki-juku), which the history page describes as a group O-Sensei led directly, apart from the Aikikai. The Bristol branch site adds that he was introduced to aikido in Shinjuku, Tokyo. ([ATK Bristol](https://www.atk-bristol.co.uk/aikido))
  - In April 1970 he opened an Aikikai dojo in Kanamachi, Katsushika, Tokyo. He renamed it Seishōkan in 1974.
  - In 1975, after talks with Doshu Kisshomaru Ueshiba, he became independent as "Takemusu Aikido". ([history page](https://takemusuaikidokai.org/history/); [ATK Bristol](https://www.atk-bristol.co.uk/aikido); [Australian branch](https://tak.org.au/history/))
  - He was a Shinto priest and died on 30 December 2009, aged 91.
- **Suzuki Shigeyuki (鈴木重行)**, his son-in-law and also a Shinto priest, has led the organisation with Suzuki Yukiko since 2010. ([history page](https://takemusuaikidokai.org/history/); [tak.org.au](https://tak.org.au/history/))
  - Headquarters is now Ōhara and Ichikawa, Chiba. ([branch list](https://takemusuaikidokai.org/kyoshitsu/))
- **Branches abroad:** UK (Bristol, London, Norwich), Brisbane (Australia) and São Paulo (Brazil). ([branch list](https://takemusuaikidokai.org/kyoshitsu/))
  - **UK head:** Richard J. Simms (also spelled "Sims"). He was given permission to teach by Suzuki Toshinobu in 1989. ([ATK Bristol](https://www.atk-bristol.co.uk/aikido))
    - A 2015 newsletter is reported to say he received 8th dan from the Japan honbu in July 2014. That comes from a search summary of [Aikido Times, Feb 2015](https://kaishinkai.co.uk/news/aikido_times_feb_2015.pdf); the PDF couldn't be read, so it is **unconfirmed (?)**.
  - **Australia:** George Eaton founded the branch in 1986 with UK support and was appointed branch head in 1992. Michael Pyers took over in 2023. ([tak.org.au](https://tak.org.au/history/))
- **Not to be confused with** 合気道武産会 (Aikidō Takemusu-kai, founded by Higuchi Takanari in 1973), a different group. ([ja.wikipedia](https://ja.wikipedia.org/wiki/%E5%90%88%E6%B0%97%E9%81%93%E6%AD%A6%E7%94%A3%E4%BC%9A))
- **Weapons look different from Iwama's.** The Kai channels' weapon forms carry names like "five-count", "ten-count" and "thirteen-count" jo kata and "jo basic movements 1–6" (杖の基本動作). Iwama names its forms 6, 13 and 31 jo kata, kumijo and so on. This comes from channel titles only. No written Kai technical source was found.

### Other styles (`oth`)

- **Aikikai.** The original organisation and its Hombu Dōjō in Tokyo, under the Ueshiba family Doshu: Kisshomaru (1969–99), then Moriteru (from 1999). It issues ranks worldwide. ([Wikipedia: Aikikai](https://en.wikipedia.org/wiki/Aikikai))
  - Iwama-line groups that stayed in it are still Iwama in content. In this library, `oth` means non-Iwama Aikikai teaching, such as New York Aikikai or the French FFAB.
- **Yoshinkan.** Founded by Gozo Shioda in 1955. A hard, form-first style built on kihon dōsa. ([Wikipedia](https://en.wikipedia.org/wiki/Yoshinkan))
  - Yoshokai (Takashi Kushida, 1991) comes from Yoshinkan, not from Iwama. ([Wikipedia](https://en.wikipedia.org/wiki/Yoshokai))
- **Ki Society (Shin Shin Toitsu Aikido).** Koichi Tohei left the Aikikai in 1974. The style stresses mind-body coordination. ([Wikipedia](https://en.wikipedia.org/wiki/Koichi_Tohei); [Tohei's resignation letter](https://aikidojournal.com/?p=5058))
- **Tomiki / Shodokan.** Kenji Tomiki's competitive aikido, with tanto randori. ([Wikipedia](https://en.wikipedia.org/wiki/Shodokan_Aikido))
- **Independent and early British lines.** For example Kenshiro Abbe's line through the Institute of Aikido (see ASD), and fusion schools (see MF).

---

## The channels

### TAOD: Takemusu Aikido Online Dojo
- **Channel:** "TAKEMUSU AIKIDO ONLINE DOJO" (@TAKEMUSUAIKIDO). https://www.youtube.com/channel/UCE9i09fGZj0WEeToYUqG2UA
  - **Videos in the library:** 72 (68 clips, 4 seminar classes).
- **Who runs it:** the Takemusu Aikido Online Dojo, https://www.aikidoonline.org/. It was set up in early 2020; Michael Ormerod is Chief Instructor and Lewis Bernaldo de Quiros is Technical Director. ([about](https://www.aikidoonline.org/about/))
  - **Who appears:** Lewis, Michael Ormerod and Hoa Newens. There is also archive footage of Morihiro Saito and Hiroki Nemoto.
  - **Federation:** TAE, https://www.traditionalaikido.eu/
- **Lineage:** O-Sensei → Morihiro Saito → Lewis Bernaldo de Quiros → Michael Ormerod.
  - **Lewis Bernaldo de Quiros:**
    - Full-time under Saito at Iwama, 1986–93.
    - 5th dan Aikikai from Saito (1999), 6th dan from Doshu (2009), 7th dan from Doshu (January 2024).
    - Sources: [Wellsprings lineage](https://wellspringsaikido.co.uk/wellsprings-aikido-lineage/), [takemusuaikido.es](https://www.takemusuaikido.es/iwama.html), [TAE gradings](https://traditionalaikido.eu/gradings.html).
  - **Michael Ormerod:** started in 2005, trained intensively in Iwama under Nemoto, and has been Lewis's live-in apprentice since 2016. 4th dan Aikikai (2024). ([about](https://www.aikidoonline.org/about/))
  - **Hiroki Nemoto:** with Saito at Iwama, 1974–2002. 7th dan Aikikai (2018). ([nemotosensei.com](https://nemotosensei.com))
- **Style:** Saito-line Iwama/Takemusu aikido, the TAE way, inside the Aikikai. Tag `iw`: **Correct**.
- **Why it belongs:** the main home of current, focused teaching from TAE's technical director, plus well-labelled Saito and Nemoto archive footage. It is the core reference for the TAE syllabus.
- **Sources:** as linked above.

### TAE: Traditional Aikido Europe
- **Channel:** "Traditional Aikido Europe". https://www.youtube.com/channel/UC_XVewURJHxkl9TpT9LSWeA
  - **Videos in the library:** 104 (57 clips, 47 seminar classes).
- **Who runs it:** TAE's official channel, linked from https://www.traditionalaikido.eu/
  - **TAE board:** Lewis Bernaldo de Quiros (7th dan, Chair), Torben Bech Dyrberg (7th dan), Lars Landberg (6th dan), Andrea Pfisterer and Eleanor Denvir. ([About us](https://www.traditionalaikido.eu/aboutus.html))
  - **Content:**
    - Lewis's seminars: Dorset 2018–2024, Edinburgh 2023, Summer Camps.
    - Gradings.
    - The online "Around the World in 24 Hours" event of 27–28 June 2020. It raised donations through [Geef.nl](https://www.geef.nl/nl/actie/around-the-world-in-24-hours-aikido-challenge), and its sessions were taught by many teachers.
- **Lineage:** O-Sensei → Morihiro Saito → Lewis Bernaldo de Quiros (see TAOD).
- **Style:** Saito-line Iwama inside the Aikikai. Tag `iw`: **Correct** for the channel. Some 2020 guest sessions are by teachers from other lines (see "Labels to check").
- **Why it belongs:** the organisation whose grading syllabus the Iwama column follows. Its seminar classes are the longest and most complete record of current TAE teaching.
- **Sources:** [TAE](https://www.traditionalaikido.eu/), [TAE gradings](https://traditionalaikido.eu/gradings.html), [Wellsprings](https://wellspringsaikido.co.uk/wellsprings-teachers/).

### TAKN: TakemusuAikidoNL
- **Channel:** "TakemusuAikidoNL". https://www.youtube.com/channel/UCgf8tUJKItZlBGGaQlHTYkA
  - **Videos in the library:** 96.
- **Who runs it:** TAKN, the **Takemusu Aikido Kyokai Nederland**: the Dutch umbrella body for Takemusu aikido. ([takn.nl](https://www.takn.nl/), [over TAKN](https://www.takn.nl/over-takn))
  - **Affiliations:** recognised by the Aikikai, affiliated with TAE and a member of the Aikido Bond Nederland.
  - **Member dojos:** Den Haag, Haarlem (Paul Keessen, 5th dan), Oisterwijk, Weesp (Arjan de Haan, 5th dan) and Zutphen. ([dojos](https://www.takn.nl/dojo-s))
  - **Who appears:** mostly Lewis. Also Arjan de Haan, Paul Keessen, Jonas Palm (Lund, a TAE associate), and Saito at Cambridge in 1989 with Lewis as uke.
  - Older video titles start with "TAN". That probably meant "Takemusu Aikido Nederland", **unconfirmed (?)**. It has nothing to do with the library's TAN (Norwich) label.
- **Lineage:** O-Sensei → Morihiro Saito → Lewis Bernaldo de Quiros → Dutch teachers. That de Haan and Keessen are Lewis's students is **unconfirmed (?)**; it rests on their regular seminars with him ([TAKN seminars](https://www.takn.nl/seminars)).
- **Style:** Saito-line Iwama (TAE). Tag `iw`: **Correct**.
- **Why it belongs:** the most systematic set of short kihon videos by Lewis. It covers whole sequences: ken and jo suburi, kumitachi, kumijo and ken tai jo.
- **Sources:** as linked above.

### AVD: Aikido Virtual Dojo
- **Channel:** "Aikido Virtual Dojo" (@AikidoVirtualDojo). https://www.youtube.com/channel/UCq0_T8OpAbu0D1b0ZYCZBgA
  - **Videos in the library:** 89.
- **Who runs it:** **Aikido Vevey, Switzerland**, not Miles Kessler. The club's instructors page links @AikidoVirtualDojo. ([aikidovevey.ch/instructeurs](https://www.aikidovevey.ch/instructeurs), checked directly)
  - **Durward Burrell:** 5th dan Aikikai. A live-in student under Patrick Cassidy from 1999.
  - **Marcin Hernik:** 4th dan.
  - The club began in 2006 as an offshoot of Aikido Montreux. ([Burrell profile](https://ai-ki-do.squarespace.com/s/DBurrell.pdf))
  - That the @AikidoVirtualDojo handle is channel UCq0_… is taken from CLAUDE.md, **unconfirmed (?)** here.
- **Lineage:** O-Sensei → Morihiro Saito → Patrick Cassidy (6th dan Aikikai, "7 years in Japan (primarily with Morihiro Saito)") → Durward Burrell. ([Aikido Journal](https://aikidojournal.com/?p=73721))
- **Style:** Iwama kihon from the Saito line, through Cassidy's Aikido Montreux / "Evolutionary Aikido" group. It is not TAE. The library's videos are a full Iwama kihon catalogue: attacks × techniques, the 7 ken suburi, kumitachi 1–5, the jo suburi groups, 31 kumijo and ken tai jo. Tag `iw`: **Probably correct**.
- **Why it belongs:** clean, consistent kihon demonstrations of nearly every syllabus technique, with Japanese names. That is very useful for matching techniques even though the channel isn't TAE. Fix the `people` entry (see "Labels to check").
- **Sources:** as linked above.

### MK: The Integral Dojo (Miles Kessler)
- **Channel:** "The Integral Dojo". https://www.youtube.com/channel/UC6yDPN3dK_26B_-UzL-APYw
  - **Videos in the library:** 1 (YR1J20yZiI4, irimi nage variations).
- **Who runs it:** Miles Kessler, the Integral Dojo, Tel Aviv. https://www.theintegraldojo.com/
  - He has lived in Israel since 2006 and founded Aikido Without Borders. ([Embodiment Conference](https://www.theembodimentconference.org/presenters/miles-kessler-jc08f1))
- **Lineage:** O-Sensei → Morihiro Saito → Miles Kessler.
  - By his own account: 6th dan, "Aikikai Shihan", eight years full-time in Iwama under Saito, one of them as a live-in student. ([about](https://www.theintegraldojo.com/about))
  - A 2012 source gives 5th dan. ([Elephant Journal](https://elephantjournal.com/?p=275994))
  - Photo captions show him as a live-in student around 1990–92. ([saitosensei.com](https://www.saitosensei.com/?p=25))
  - No link to Hitohiro Saito was found.
- **Style:** Saito-line Iwama, with a strong meditation and "integral" focus. The channel is mostly talks, not technique. Tag `iw`: **Probably correct**.
- **Why it belongs:** one good henka waza video from a long-term Saito student. The channel is marginal for the syllabus otherwise.
- **Sources:** as linked above.

### HK: Hara Kai (Marco Rubatto)
- **Channel:** "Hara Kai". https://www.youtube.com/channel/UCdOoVGKNpgf-XMrerhTt6dA
  - **Videos in the library:** 20.
- **Who runs it:** A.S.D. Hara Kai, Turin, Italy, run by Marco Rubatto. https://harakai.it/ and his blog https://aikime.blogspot.com/p/marco-rubatto.html
  - **Founding date, sources disagree:** April 2009 (aikime) or 18 April 2012 ([chi siamo](https://harakai.it/chi-siamo/)).
  - **Rubatto's rank, sources disagree:** 5th or 6th dan FIJLKAM, and 4th or 5th dan Aikikai (harakai.it, aikime, [Ki to the City](https://kitothecity.substack.com/p/wmarco-rubatto-2)).
  - He has been president of the FIJLKAM national aikido technical commission since 2017.
- **Lineage:** O-Sensei → Morihiro Saito → Patrick Cassidy (6th dan Aikikai) → Marco Rubatto.
  - He also did uchi-deshi periods with Daniel Toutain and at the Aikikai's Ibaraki (Iwama) dojo. ([aikime](https://aikime.blogspot.com/p/marco-rubatto.html); [Aikido Journal on Cassidy](https://aikidojournal.com/?p=73721))
- **Style:** Iwama-based technique inside the Aikikai and FIJLKAM, coloured by Cassidy's "Evolutionary Aikido". The channel also has tai chi and qigong (channel titles). No link to Hitohiro Saito was found, **unconfirmed (?)**. Tag `iw`: **Probably correct**.
- **Why it belongs:** short, clear clips of Iwama technique that are hard to find elsewhere: dai rokkyo, gokyo, jo mochi nage, happo tsuki and 13 no jo awase.
- **Sources:** as linked above.

### PV: Aikido Takemusu (Philippe Voarino)
- **Channel:** "Aikido Takemusu". https://www.youtube.com/channel/UCp_YkHKmTcqp-6A-Yf8f3cA
  - **Videos in the library:** 11.
- **Who runs it:** Philippe Voarino (France), https://www.aikidotakemusu.net/
  - The site teaches "first with the method taught by Morihiro Saito at the Iwama dojo, then beyond this method". ([about](https://www.aikidotakemusu.net/about/))
  - The channel now advertises him as "8 Dan ITAF Shihan" (channel titles). ITAF is the International Takemusu Aikido Federation, https://itaf-international.org/. Who awarded that rank is **unconfirmed (?)**.
- **Lineage:** O-Sensei → Morihiro Saito → Philippe Voarino.
  - He began in 1977 under Nobuyoshi Tamura. He was uchi-deshi with Saito about 1986–93, and received 6th dan Iwama Ryu from Saito. He co-founded Takemusu Aiki Intercontinental in 1992.
  - These facts come from secondary sources only: [aikitube mirror](https://aikitube.blogspot.com/2007/04/) and a German Aikido Journal interview seen only as a snippet. **Partly unconfirmed (?)**.
- **Style:** Saito-method Iwama, independent of both the Aikikai and Hitohiro Saito. Tag `iw`: **Correct**.
- **Why it belongs:** precise, explanatory kihon from a long-term Saito uchi-deshi. Examples are the morote dori grip, and why shomen or yokomen, why omote or ura. It's good for understanding the reasons behind Iwama forms.
- **Sources:** as linked above.

### NR: Nick Regnier
- **Channel:** "Nick Regnier". https://www.youtube.com/channel/UC5t0M64Mu6GPXejkqj7vVIw
  - **Videos in the library:** 24.
- **Who runs it:** Nick Regnier, founder of Aspire Aikido London (Hendon). https://aspire-aikido-london.squarespace.com/about-aikido
  - **Ranks, by his own account:**
    - 5th dan Takemusu Iwama Aikido Europe under Tony Sargeant.
    - 5th dan in the "Iwama Ryu Budo International Association" under Said Sebbagh. The page is inconsistent and elsewhere says 6th.
    - BAB coach.
  - He is not on TIA's current club list ([TIA clubs](https://takemusu-iwama-aikido.org/tia-clubs-2/)), so his current affiliation is **unconfirmed (?)**.
- **Lineage:** O-Sensei → Morihiro Saito → Tony Sargeant → Nick Regnier. Also Saito → Daniel Toutain → Said Sebbagh → Regnier; the Toutain → Sebbagh step is **partly unconfirmed (?)**.
- **Style:** Saito-line Iwama (TIA and Toutain branches). Tag `iw`: **Correct**.
- **Why it belongs:** the only complete set of single-suburi, in-depth tutorials for all 20 jo suburi, plus beginner basics (ukemi, seiza, bowing, shikko).
- **Sources:** as linked above.

### TS: Tony Sargeant, and TIA: TIA Europe
- **Channels:**
  - "Tony Sargeant", https://www.youtube.com/channel/UCGluT7zb_w8YDGlLhsHPllw. **Videos in the library:** 2.
  - "TIA Europe", https://www.youtube.com/channel/UCFG89ZheQG-NEdc94E7f68g. **Videos in the library:** 4, all "Tony Sargeant Sensei w/ David Law" (channel titles).
- **Who runs them:** Tony Sargeant, Kaicho and Technical Director of Takemusu Iwama Aikido (TIA), Little Gransden, UK. https://takemusu-iwama-aikido.org/
  - TIA separated from the "Takemusu Aikido Association" in 2023. ([TIA news](https://takemusu-iwama-aikido.org/?p=650))
  - **Which "Takemusu Aikido Association" is unclear.** TIA says that TAA "was dissolved in 2023", but the US TAA at [takemusu.org](https://takemusu.org/?p=142) is still active. **Unconfirmed (?)**.
- **Lineage:** O-Sensei → Morihiro Saito → Tony Sargeant. By his own account ([about TIA](https://takemusu-iwama-aikido.org/about-takemusu-iwama-aikido/)):
  - **1973:** started in the Institute of Aikido.
  - **1983:** first trained with Saito.
  - **1991:** formed a school following Saito, with Saito's consent.
  - **1994:** 5th dan taijutsu and 4th dan weapons from Saito.
  - **November 2002:** 6th dan Aikikai.
  - **2023:** 7th dan and Shihan. Who awarded it is **unconfirmed (?)**.
  - A cross-check, [Aikido Journal encyclopedia](https://aikidojournal.com/?p=3947), gives his birth as 1950 and his weapons certification from Saito as 1989.
- **Style:** Saito-line Iwama. Not Hitohiro's organisation. Tag `iw`: **Correct** for both.
- **Why they belong:** a senior UK Saito student showing kihon and weapons detail, for example the 13 jo kata "finer details". It's a useful second Iwama voice.
- **Sources:** as linked above.

### CV: Chet Valley Aikido
- **Channel:** "CHET VALLEY AIKIDO". https://www.youtube.com/channel/UCDtewlr7IUuaVyjCxCE_d3A
  - **Videos in the library:** 8.
- **Who runs it:** Chet Valley Aikido, Norfolk, UK. https://chetvalleyaikido.mystrikingly.com/
  - It is a TAE member dojo ([TAE: About us](https://www.traditionalaikido.eu/aboutus.html)). It was set up in summer 2021, with Michael Ormerod as Technical Director ([aikidoonline.org/about](https://www.aikidoonline.org/about/)).
  - **Who appears:** Lewis (solo tutorials), Michael Ormerod, and a Saito awase compilation. The club's own site returned 403.
- **Lineage:** O-Sensei → Morihiro Saito → Lewis Bernaldo de Quiros → Michael Ormerod.
- **Style:** Saito-line Iwama (TAE). Tag `iw`: **Correct**.
  - The channel also has a "Lars Landberg, 6th Dan Aikikai" video (m4FA6gtz3Kg) that is not in the library. Landberg is on the TAE board, so it is still Iwama.
- **Why it belongs:** short solo tutorials by Lewis for home practice: jo tsuki, hasso gaeshi and 13 jo kata, kokyu handwork, and tying the hakama.
- **Sources:** as linked above.

### WCA: West Cumbria Aikido
- **Channel:** "West Cumbria Aikido". https://www.youtube.com/channel/UCuoJAnQmGPfkiCdUx3iM1YA
  - **Videos in the library:** 33 (28 clips, 5 seminar classes).
- **Who runs it:** West Cumbria Aikido, at St Bees School, Whitehaven (formerly Bega Aikido / Whitehaven Aikido). https://www.westcumbriaaikido.com/
  - **Instructors:** Jason Fisher (1st dan) and Adrian Punt (3rd dan), both TAE members. ([TAE: About us](https://www.traditionalaikido.eu/aboutus.html))
  - **Affiliations:** the Traditional Aikido Alliance, the British Aikido Board and TAE.
  - The channel films Lewis's seminars at St Bees, Lancaster, Edinburgh, Motril and Bolinas.
- **Lineage:** O-Sensei → Morihiro Saito → Lewis Bernaldo de Quiros → club.
- **Style:** Saito-line Iwama (TAE). Tag `iw`: **Correct**.
- **Why it belongs:** recent (2023–2026) focused clips of Lewis teaching tanto dori, rokkyo, kumijo and partnered jo. These are topics the older channels cover less well.
- **Sources:** as linked above; [dojos.co.uk](https://dojos.co.uk/WestCumbriaAikido).

### AW: aikiweesp
- **Channel:** "aikiweesp". https://www.youtube.com/channel/UCBAmcauB1Z0V54kIS4VTL2A
  - **Videos in the library:** 1 (I1psLuFTBb4, "Lewis Bernaldo de Quiros showing Takemusu Aikido", 2009).
- **Who runs it:** probably the Weesp dojo (Ensō Dojo / Takemusu Aikido Weesp, Arjan de Haan, TAKN/TAE). The channel has 5 videos, all about 17 years old. That it is the dojo's official channel is **unconfirmed (?)**. ([TAKN dojos](https://www.takn.nl/dojo-s))
- **Lineage:** as TAKN.
- **Style:** Saito-line Iwama. Tag `iw`: **Probably correct**.
- **Why it belongs:** one demonstration of Lewis in 2009. Low priority.
- **Sources:** as linked above.

### WSA: Wellsprings Aikido
- **Channel:** "Wellsprings Aikido". https://www.youtube.com/channel/UCsb454447PcvIL9rZoz38rQ
  - **Videos in the library:** 5 (Dorset 2019 seminar classes).
- **Who runs it:** Wellsprings Aikido, Poole, Dorset. Its website links this channel id. https://wellspringsaikido.co.uk/
  - **Main Technical Director:** Lewis Bernaldo de Quiros. The instructors include Mark Allcock (3rd dan, 2022). ([teachers](https://wellspringsaikido.co.uk/wellsprings-teachers/))
  - **Affiliations:** TAE, the Traditional Aikido Alliance and the BAB. It hosts the Dorset seminars.
- **Lineage:** O-Sensei → Morihiro Saito → Lewis → club. ([lineage](https://wellspringsaikido.co.uk/wellsprings-aikido-lineage/))
- **Style:** Saito-line Iwama (TAE). Tag `iw`: **Correct**.
- **Why it belongs:** the 2019 Dorset seminar classes, which aren't on the TAE channel.
- **Sources:** as linked above. There is no channel cache for WSA.

### WMAA: West Midlands Aikido Association
- **Channel:** "West Midlands Aikido Association". https://www.youtube.com/channel/UClhdLTcUifW2Jp8O4f_IUVg
  - **Videos in the library:** 0. The label is only watched.
- **Who runs it:** WMAA, Brownhills, Walsall, UK, teaching since 1982 (formerly the Washi Aikido Federation). Head coach and chairman: Richard Power. ([club history](https://westmidlandsaikido.org.uk/club-history/))
  - **Affiliation:** BAB member. Dan ranks are awarded "by either the W.M.A.A. or the Aikikai".
- **Lineage:**
  - O-Sensei → Morihiro Saito → Roger Tabberer. Tabberer was uchi-deshi in Iwama in September 1987 and principal coach until 2007.
  - Richard Power trained as uchi-deshi at Iwama, and with Ulf Evenås and Pat Hendricks.
  - Sources disagree on Evenås's rank: WMAA says 8th dan, Wikipedia says Iwama Ryu 7th dan from Saito ([Wikipedia](https://en.wikipedia.org/wiki/Morihiro_Saito)).
- **Style:** "Traditional Aikido, also called Iwama Style or Takemusu Aikido". ([style](https://westmidlandsaikido.org.uk/aikido-style/)) Tag `iw`: **Correct**.
- **Why it belongs:** a few rare Saito archive clips (tai no henko, shiho nage in 4 directions, atemi). Most of the channel is club promotion. Keep it watched; the library uses none of its videos yet.
- **Sources:** as linked above.

### AAUK: Aikido Alive U.K. (Björn Säw)
- **Channel:** "Aikido Alive U.K. 合気道". https://www.youtube.com/channel/UCobiXE6TgpQxDKsKJt9LrHA
  - **Videos in the library:** 9.
- **Who runs it:** Björn Säw, Aikido Alive U.K. (London, with a Wells branch since 2017), a BAB member. http://www.aikidoalive.co.uk/ ([dojos.co.uk](https://dojos.co.uk/AikidoAliveLondon))
- **Lineage:** O-Sensei → Morihiro Saito → Takeji Tomita (Stockholm from 1969) → Björn Säw. ([bio](http://www.aikidoalive.co.uk/bjorn-saw/); [Aikido Journal, aikido in Sweden](https://aikidojournal.com/2011/08/27/history-of-aikido-in-sweden/))
  - **Säw's ranks:**
    - He began in 1974, was uchi- and soto-deshi in Iwama for 2.5 years between 1987 and 1993, and received nidan from Saito in 1993.
    - After 2002, Ulf Evenås promoted him to 3rd dan (2005), 4th (2009) and 5th (2014).
    - He calls himself "5 dan Aikikai". That the rank is registered with the Aikikai is **unconfirmed (?)**.
  - He teaches "his own development of Takemusu Aikido", with influences from meditation and Dan Harden's internal training.
- **Style:** Saito-line Iwama with a personal slant. Tag `iw`: **Correct**.
- **Why it belongs:** a clear "basic to flow" series for the 20 jo suburi, the 13 jo kata explained, jo dori and tanto dori, and a rare 1992 clip of Saito with Säw as uke.
- **Sources:** as linked above.

### IAH: Iwama Aikido (Hitohiro Saito)
- **Channel:** "Iwama Aikido". https://www.youtube.com/channel/UCbbLW-ByDn5n7AqhHbdYXkg
  - **Videos in the library:** 2 (roku no jo; 13 no jo).
- **Who runs it:** **unconfirmed (?)**.
  - The organisation's official site, https://iwamashinshinaikido.com/, links no YouTube channel, only Facebook.
  - The organisation keeps a members-only video platform and forbids re-uploading its material ([notice](https://iwamashinshinaikido.com/?p=3133)).
  - The channel titles (organisation demonstrations 2007–2019, the "Morihiro Saito Nidaime" ceremony) look like they come from inside the organisation. That is an inference.
- **Lineage:** O-Sensei → Morihiro Saito → Hitohiro (Hitohira) Saito. ([Wikipedia](https://en.wikipedia.org/wiki/Hitohiro_Saito))
  - Hitohiro was born on 12 February 1957 in Iwama and began under O-Sensei as a child.
  - He was Iwama dojo instructor from 1986 and left the Aikikai in late 2003 (see above).
  - His son Yasuhiro took the name "Morihiro Saito Nidaime" in 2019. ([ceremony](https://iwamashinshinaikido.com/2019/05/26/morihiro-saito-nidaime-ceremony/))
- **Style:** Iwama, continued in Hitohiro's independent, non-Aikikai Iwama Shin Shin Aiki Shuren Kai ("Shinshin Iwama style", [interview](https://aikidoblog.net/en/2015-saito-sensei-interview-2014-2/)). It is a different organisation from TAE, but the same root. Tag `iw`: **Correct**.
- **Why it belongs:** the founder's grandson's own versions of the jo kata. These are a reference for how the Saito family teaches them.
- **Sources:** as linked above.

### TAAI: Takemusu Aikido Association Italy (Corallini)
- **Channel:** "Takemusu Aikido Association Italy". https://www.youtube.com/channel/UCqp6_yLYyFgCm4_e7rngNJw
  - **Videos in the library:** 21.
- **Who runs it:** TAAI, Osimo, Italy. The association's site links this exact channel. https://www.taai.it/
- **Lineage:** O-Sensei → Morihiro Saito → Paolo Corallini → Francesco Corallini.
  - **Paolo Corallini**, born 1951 ([it.wikipedia](https://it.wikipedia.org/wiki/Paolo_Corallini); [Pranin](https://aikidojournal.com/2015/12/18/paolo-corallini-following-in-morihiro-saito-senseis-footsteps-by-stanley-pranin/)):
    - In Iwama from 1984.
    - 5th dan (1988) and 6th dan (1993) from Saito, and 7th dan Iwama Ryu (2001).
    - 7th dan Aikikai in 2011, Aikikai Shihan in 2017 ([TAAI](https://www.taai.it/2017/paolo-corallini-aikikai-shihan/)).
    - No 8th dan was found.
  - **The association:** founded as Iwama Ryu Italy in 1985, renamed TAAI in September 2002. It stayed in the Aikikai.
  - **Francesco Corallini:** 6th dan Aikikai (2018).
- **Style:** Saito-line Iwama inside the Aikikai. Tag `iw`: **Correct**.
- **Why it belongs:** the best-labelled archive of Saito himself explaining technique and weapons (Italy 1990–92, Berlin 2000, Iwama 1984), plus O-Sensei and Saito ken footage.
- **Sources:** as linked above.

### AMS: Aikido Media (Said Sebbagh)
- **Channel:** "Aikido Media - Said Sebbagh". https://www.youtube.com/channel/UCFM0Smq2s0MEGChanYQr2sw
  - **Videos in the library:** 3.
- **Who runs it:** Said Sebbagh, Iwama Ryu Budo Algérie, Oran. ([aikidoblog](https://aikidoblog.net/fr/news/iwama-ryu-algeria/))
  - He is described as a direct student of Daniel Toutain, 5th dan Iwama Ryu ([stages-aikido.fr](https://www.stages-aikido.fr/said-sebbagh-aikido-presentation-sensei-779.htm)), and was later listed as 6th dan.
  - He has taught for TIA in the UK since 2023 ([TIA event](https://takemusu-iwama-aikido.org/events/sensei-said-sebbagh-uchi-deshi-seminar-may-2023-seminar/)).
  - No outside site links the channel. That it is his own is **unconfirmed (?)**.
- **Lineage:** O-Sensei → Morihiro Saito → Daniel Toutain → Said Sebbagh.
- **Style:** Saito-line Iwama (Toutain branch). Tag `iw`: **Correct**.
- **Why it belongs:** clear key-point clips for sankyo, yonkyo and koshi nage.
- **Sources:** as linked above.

### CVP: Carlo Van Parys, Sakura Aikido
- **Channel:** "Carlo Van Parys - Sakura Aikido". https://www.youtube.com/channel/UCKuOoTCin7SeFzqUP_MKN7w
  - **Videos in the library:** 4 (all Daniel Toutain, 2006–07).
- **Who runs it:** Carlo Van Parys, Sakura Dojo, Aywaille, Belgium. https://sakuradojoaywaille.be/ and https://www.carlovanparys.org/
  - The dojo site links @carlovanparysaikido. That the handle is this channel id is **unconfirmed (?)**.
  - **His rank:** "6e Dan Takemusu Aïkido et 5e Dan Aïkikaï" by the dojo site. Who issued the 6th dan is **unconfirmed (?)**.
- **Lineage:** O-Sensei → Morihiro Saito → Daniel Toutain → Carlo Van Parys. ([bio](https://sakuradojoaywaille.be/carlo-van-parys/))
  - Toutain's Fundamental Aikido Association (2012) had its seat at the Sakura Dojo. ([aikidoblog](https://aikidoblog.net/fr/news/2012-01-faa-fundamental-aikido-association/))
- **Style:** Saito-line Iwama (Toutain branch), Aikikai-graded. Tag `iw`: **Correct**.
  - Toutain's later Wanomichi is a different matter (see WIA), but these 2006–07 clips date from his Iwama Ryu period.
- **Why it belongs:** clear ushiro waza and gokyo from a 6th dan Saito student.
- **Sources:** as linked above.

### WIA: Wanomichi Iwama Aiki Channel (Daniel Toutain)
- **Channel:** "WANOMICHI IWAMA AIKI CHANNEL". https://www.youtube.com/channel/UCGcxkqpTyBenpJGlTJ65JSQ
  - **Videos in the library:** 0. The label is only watched.
- **Who runs it:** Daniel Toutain, Wanomichi. The official site links this channel id. https://www.wanomichi.fr/
- **Lineage:** O-Sensei → Morihiro Saito → Daniel Toutain. ([aikidoblog](https://aikidoblog.net/?p=5399); [stages-aikido.fr](https://www.stages-aikido.fr/daniel-toutain-aikido-presentation-sensei-50.htm); [iwama-ryu-tr.org](https://iwama-ryu-tr.org/eng/toutain))
  - **Before Saito:** Noro 1968–78, then Tamura until 1982 or 1988 (sources disagree).
  - **With Saito:** his student from 1992, uchi-deshi from 1993, and 6th dan Iwama Ryu in 2002.
  - **After Saito:**
    - He hosted Hitohiro Saito in Rennes in November 2003 ([aikidoblog](https://aikidoblog.net/?p=595)).
    - He received 6th dan Aikikai in 2013 ([aikidoblog](https://aikidoblog.net/?p=5355)).
    - He founded the Fundamental Aikido Association in 2012 and Wanomichi in 2018.
  - **His rank now:** 8th dan (wanomichi.fr) or 7th dan (stages-aikido.fr); sources disagree.
- **Style:**
  - **Archive footage:** Saito seminars and the 2007–08 summer camps are Saito-line Iwama.
  - **Wanomichi itself** is a new school derived from Iwama, adding Wing Chun ideas and yoga-based "Kaizen Dosa". It has been an associated discipline of the French FFAAA since 2021. ([origin](https://www.wanomichi.fr/origine-du-wanomichi/); [FFAAA Occitanie](https://aikido-ligue-occitanie-ffaaa.fr/disciplines/wanomichi))
  - Tag `iw`: **Probably correct** for archive and Iwama-era material. New Wanomichi-branded videos should be looked at one by one.
- **Why it belongs:** a source of archive Saito and Toutain footage. Nothing is used yet, so it's low priority.
- **Sources:** as linked above.

### ATG: Atago Aikido (Giorgio Oscari)
- **Channel:** "Atago Aikido". https://www.youtube.com/channel/UC8a4vFrUfz6AxRNlqZPtypA
  - **Videos in the library:** 5 (Saito archive, with Oscari as partner).
- **Who runs it:** ATAGO, the "Association Takemusu Aiki Giorgio Oscari", Modena, founded 2007. https://atago.it/en/home-en ([bio](https://atago.it/?p=1992))
  - The site links @AtagoAikido. That the handle is this channel id is **unconfirmed (?)**.
- **Lineage:** O-Sensei → Morihiro Saito → Giorgio Oscari.
  - He met Saito in 1985 (another ATAGO timeline says 1973) and made more than 12 trips to Iwama.
  - 5th dan Takemusu Aiki Iwama Ryu (1991), 6th dan Aikikai (2020).
  - Aikido Journal calls his Modena school the largest dojo in Italy ([Aikido Journal](https://aikidojournal.com/?p=3645)).
  - He stayed in the Aikikai.
- **Style:** Saito-line Iwama inside the Aikikai. Tag `iw`: **Correct**.
- **Why it belongs:** rare film of Saito teaching jo dori, 31 no jo awase and kumijo 6–10.
- **Sources:** as linked above.

### IALG: Daniel Brasse (Iwama Aikido Legacy)
- **Channel:** "Daniel Brasse". https://www.youtube.com/channel/UCx-AbLr68Q0wIW44ho64Cyw
  - **Videos in the library:** 4 (Saito archive).
- **Who runs it:** Daniel Brasse, head instructor (5th dan), Aikido By the Bay, San Mateo, California. https://aikidobythebay.com/about/
  - The site links @BrasseAikido. That the handle is this channel id is **unconfirmed (?)**.
  - He was born in Mauritius and trained in Melbourne. ([Aikido Journal](https://aikidojournal.com/?p=39857))
- **Lineage:** O-Sensei → Morihiro Saito → Michael Field (Melbourne) → Daniel Brasse.
  - He also trained with Saito directly, from 1995, including as uchi-deshi in Iwama.
  - Membership of the US Takemusu Aikido Association, which the Aikikai recognises ([takemusu.org](https://takemusu.org/?p=142)), is **unconfirmed (?)**.
  - He hosts seminars with Lewis Bernaldo de Quiros and Hoa Newens. ([event](https://luma.com/61p9ho40))
- **Style:** Saito-line Iwama. Tag `iw`: **Correct**.
- **Why it belongs:** Saito archive clips of tai no henko, shiho nage from many holds, the 13 jo kata and kumijo.
- **Sources:** as linked above.

### AUS: Australia Aikido
- **Channel:** "Australia Aikido". https://www.youtube.com/channel/UCXKGv_KtMvB13uRPnwFhxCg
  - **Videos in the library:** 0. The label is only watched.
- **Who runs it:** most likely the Takemusu Aiki Association Inc., Sydney ("Aikido Australia"). Its site footer links youtube.com/aikidoaustralia, and the channel titles match its events, such as Hirosawa's 2011 Sydney seminar. ([aikidoaus.com.au](https://aikidoaus.com.au/); [Hirosawa page](https://hirosawa-sensei.pages.dev/))
  - That the handle is this channel id is **unconfirmed (?)**.
  - **Chief instructor:** Saburo Takayasu, 7th dan Shihan. The founding year is given as 1980 by the site and 1977 by the [Aikido Journal encyclopedia](https://aikidojournal.com/?p=4045).
  - **Other teachers:** Derek Minus (6th dan) and Ian Thomson (6th dan). ([first student](https://aikidoaus.com.au/first-student/))
- **Lineage:** O-Sensei → Morihiro Saito → Saburo Takayasu. The association is affiliated with the Aikikai Foundation.
- **Style:** Saito-line Iwama inside the Aikikai. Tag `iw`: **Probably correct**, pending confirmation of who owns the channel.
- **Why it belongs:** hundreds of short clips that work as a catalogue of Saito's syllabus. Use none until the owner is confirmed.
- **Sources:** as linked above.

### TAK: Takemusu Aikido Kai (Japan headquarters and Australia)
- **Channel:** "武産合気道会 Takemusu Aikido Kai". https://www.youtube.com/channel/UC-KCjiX8lnr9133dpM0qFtg
  - **Videos in the library:** 67.
- **Who runs it:** Takemusu Aikido Kai. https://takemusuaikidokai.org/
  - **Headquarters:** Chiba, Japan. The kaishu (head) is Suzuki Shigeyuki and the deputy is Suzuki Yukiko.
  - **Who appears** (channel titles): Japanese headquarters videos, some by Suzuki Yukiko and Suzuki Shigeyuki, and "Eaton Honbucho" videos from the Australian branch (George Eaton, https://tak.org.au/). Also a film of Ueshiba Morihei and Suzuki Toshinobu (SuJZ3mPv7S4), and a UK branch demonstration at the 2018 Japan gashuku (Z0arq0KkgJM).
  - Whether the channel is run by Japan or by Australia is **unconfirmed (?)**.
- **Lineage:** O-Sensei → Suzuki Toshinobu (disciple from 1958, independent from 1975, died 2009) → Suzuki Shigeyuki (kaishu from 2010). Australia: → George Eaton (8th dan Shihan) → Michael Pyers (7th dan, branch head from 2023). ([history](https://takemusuaikidokai.org/history/); [tak.org.au](https://tak.org.au/history/))
- **Style:** Takemusu Aikido Kai, a line straight from O-Sensei and outside the Aikikai since 1975. Not Iwama. Tag `kai`: **Correct**.
- **Why it belongs:** the parent organisation of the Kai syllabus. It's the best source of Kai kihon and the Kai weapons basics (杖の基本動作 1–6, 剣の基本動作).
- **Sources:** as linked above.

### TAN: Takemusu Aikido Norwich
- **Channel:** "takemusu aikido Norwich". https://www.youtube.com/channel/UCAnyM7kaDUq5b6pqQNFx_qQ
  - **Videos in the library:** 9.
- **Who runs it:** Takemusu Aikido Kai Norwich. https://www.takemusu-aikido-kai-norwich.com/
  - It is listed as a UK branch of Takemusu Aikido Kai under Richard Sims ([branch list](https://takemusuaikidokai.org/kyoshitsu/)).
  - The club's teachers page says its senior instructor received 7th dan from the Japanese headquarters in 2017, and is head of the Norfolk branch of Takemusu Aikido Kai in the UK. All its teachers hold British Aikido Board coaching accreditation. ([teachers](https://www.takemusu-aikido-kai-norwich.com/copy-of-about-us-1))
  - The club's instructors aren't named here.
  - That the YouTube channel is the club's own is likely from its titles and name, but **unconfirmed (?)**.
- **Lineage:** O-Sensei → Suzuki Toshinobu → Suzuki Shigeyuki → Richard Simms (UK head) → Norwich branch.
- **Style:** Takemusu Aikido Kai. Tag `kai`: **Correct**.
- **Why it belongs:** the Kai club's own videos (gokyo, ikkyo to nikkyo, shiho nage, the 20 jo kata), so it matches the Kai syllabus directly.
- **Sources:** as linked above.

### UK: UK Takemusu Aikido Kai
- **Channel:** "UK Takemusu Aikido Kai". https://www.youtube.com/channel/UCTOq8U7BzkHYQtwKOOlJRVQ
  - **Videos in the library:** 3.
- **Who runs it:** **unconfirmed (?)**. It has 5 videos, 7–12 years old. The titles point to the Bristol dojo ("Takemusu-Kai-Bristol-student-demo", gradings dated 08/12/2018). The UK organisation is led by Richard Simms. ([ATK Bristol](https://www.atk-bristol.co.uk/aikido))
- **Lineage:** as TAN.
- **Style:** Takemusu Aikido Kai. Tag `kai`: **Correct**.
- **Why it belongs:** the five-count jo kata as taught in Bristol. The other two library videos (2_yBdenCyAI, MYyoxS3cGCY) are 7th kyu gradings by students. They show the grading format, but they are students, not teachers, so their value as technique references is low.
- **Sources:** as linked above.

### BR: Jnr (Bristol)
- **Channel:** "Jnr". https://www.youtube.com/channel/UCOCJuROXrBz6V6PLvGEiWBA
  - **Videos in the library:** 13.
- **Who runs it:** **unconfirmed (?)**. The channel titles include "Takemusu aikido kai Bristol" (twice), "Dojo Space Mivart Studio" and a 3rd dan grading of 08/12/2018, the same date as the UK channel's gradings.
  - Bristol dojo (Aikido Takemusu Kai Bristol): https://www.atk-bristol.co.uk/
  - An attempt to read the channel's /about page met a YouTube consent wall and was stopped.
- **Lineage:** O-Sensei → Suzuki Toshinobu → Suzuki Shigeyuki → Richard Simms (8th dan, teaches at Bristol). ([ATK Bristol](https://www.atk-bristol.co.uk/aikido))
- **Style:** Takemusu Aikido Kai. Tag `kai`: **Probably correct**. The content and titles fit Kai (five-, ten- and thirteen-count jo kata, eight-direction cutting), but the owner isn't confirmed.
- **Why it belongs:** short, clear Kai basics: ukemi, shikko, eight-direction body turn and cutting, and the Kai jo kata. They match the Kai syllabus directly.
- **Sources:** as linked above.

### AR: Aikido Ryu (Talant, France)
- **Channel:** "Aikido Ryu". https://www.youtube.com/channel/UCz3Z2YOdtYG76u8QLvN_uvg
  - **Videos in the library:** 1 (kHO3vbGhWh4, suwari waza ai hanmi katate dori yonkyo).
- **Who runs it:** Aïkido Ryu Talant, Côte-d'Or, founded 2006 by Gilbert Aloisio (3rd dan) and Christophe Aloisio (4th dan).
  - It is affiliated to the GHAAN (Groupe Historique Aïkido André Nocquet) in the FFAB. ([qui sommes-nous](https://aikido-ryu-talant.webnode.fr/qui-sommes-nous/); [Talant](https://www.talant.fr/association/aikido-ryu))
- **Lineage:** O-Sensei → André Nocquet (first foreign uchi-deshi, 1955–57) and the FFAB (Tamura) → the Aloisios. Who graded the Aloisios is **unconfirmed (?)**. ([Wikipedia: Nocquet](https://en.wikipedia.org/wiki/Andr%C3%A9_Nocquet); [Wikipedia: Tamura](https://en.wikipedia.org/wiki/Nobuyoshi_Tamura))
- **Style:** mainstream French Aikikai-line aikido. Not Iwama. Tag `oth`: **Correct**. The "lineage not confirmed" note in CLAUDE.md can now be updated.
- **Why it belongs:** one video, used where Iwama and Kai sources lack a clear suwari waza yonkyo. It's marginal; it could be replaced when an Iwama equivalent turns up.
- **Sources:** as linked above.

### Howcast: How to Do Aikido (New York Aikikai)
- **Channel:** Howcast playlist PL970B7BDB368DB950 (https://www.youtube.com/playlist?list=PL970B7BDB368DB950). No channel id is stored.
  - **Videos in the library:** 28.
- **Who runs it:** Howcast, filmed with New York Aikikai instructors. ([Howcast](https://howcast.com/videos/505852-about-the-new-york-aikikai-instructors-aikido-lessons/))
  - **Steve Pimsler:** 7th dan Shihan, now NYA Chief Instructor ([NYA instructors](https://nyaikikai.com/instructors)).
  - **Claire Keller:** 5th dan.
  - **Mike Jones:** nidan at the time.
  - The filming date is **unconfirmed (?)**.
- **Lineage:** O-Sensei → Yoshimitsu Yamada (Hombu uchi-deshi from 1955, 8th dan, died 2023) → Steve Pimsler.
  - NYA is a member of the United States Aikido Federation, which is recognised by Hombu.
  - NYA's start date differs between sources: 1961 or 1962 ([NYA](https://nyaikikai.com/the-dojo); [Wikipedia: Yamada](https://en.wikipedia.org/wiki/Yoshimitsu_Yamada); [USAF](https://www.usaikifed.com/usaf-history)).
- **Style:** mainstream Aikikai (Hombu). Tag `oth`: **Correct**.
- **Why it belongs:** a neutral, well-produced overview with one video per technique. It is a useful outside reference point for the names and shapes shared across styles.
- **Sources:** as linked above.

### ASD: Aikido Silverdale (Dunken Francis)
- **Channel:** "AIKIDO SILVERDALE". https://www.youtube.com/channel/UC73eDRgTsTVjTgx8o_e9wrw
  - **Videos in the library:** 2.
- **Who runs it:** Dunken Francis, "The Institute of Aikido Auckland & Silverdale", NZ, established 2006. https://aikidoauckland.co.nz/home/
  - The dojo site links the channel.
  - **His rank, sources disagree:** 6th dan by his own site, 5th dan by an older listing.
- **Lineage:** O-Sensei → Kenshiro Abbe → Haydn Foster (founded the Institute of Aikido, 1973) → Dunken Francis. ([lineage](https://aikidoauckland.co.nz/instructor-lineage/); [Wikipedia: Abbe](https://en.wikipedia.org/wiki/Kenshiro_Abbe))
- **Style:** the early British Abbe / "Hut" line, independent and self-defence oriented. The channel also has non-aikido content: ninjutsu, Yoshinkan, BJJ and jodo (channel titles). Tag `oth`: **Correct**.
  - Tony Sargeant (TS/TIA) also started in the Institute of Aikido before following Saito.
- **Why it belongs:** two beginner explainers (tai no henko variations, ai hanmi pins). They're marginal; replace them with Iwama or Kai sources when possible.
- **Sources:** as linked above.

### MF: Martial Fusion
- **Channel:** "MARTIAL FUSION". https://www.youtube.com/channel/UCt9J-0hJuhPpF171Ny2V-oQ
  - **Videos in the library:** 6 (the "Aikido Drills" series: footwork, forward rolls, defence against a punch).
- **Who runs it:** Guillermo Gomez, Sarasota, Florida. Martial Fusion is his blend of aikido, kickboxing, yoga, qigong and zen. ([SRQ](https://www.srqmagazine.com/srq-daily/2018-01-12/7630_Gomez-Opens-Martial-Fusion-Budo-Center-in-Sarasota); [USA Dojo](https://www.usadojo.com/?p=147662))
  - **His rank, sources disagree:** 3rd to 6th dan "Aikikai". ([course page](https://martial-fusion-s-school.teachable.com/courses/2124518/lectures/48372446); [Black Belt](https://www.blackbeltmag.com/post/aikido-against-aggression-can-it-really-work-for-self-defense))
- **Lineage:** O-Sensei → … → Nelson Requena (Venezuela Aikikai) → Guillermo Gomez. The steps above Requena are **unconfirmed (?)**.
- **Style:** Aikikai-based aikido within a fusion system. Tag `oth`: **Correct**.
- **Why it belongs:** six simple beginner drills. They're weakly justified; the lineage is thin and the ranks disagree, so consider replacing them with Iwama or Kai ukemi and footwork videos.
- **Sources:** as linked above.

---

## Labels to check

### Channels
No channel tag is **Questionable** or **Wrong**. These need fixing or watching:

1. **AVD: wrong `people`.** `sources.json` gives "Miles Kessler, Aikido Virtual Dojo", and CLAUDE.md's channel table says "(Miles Kessler)". The channel belongs to **Aikido Vevey** (Durward Burrell, Marcin Hernik; Patrick Cassidy line). Miles Kessler's channel is MK. The `iw` tag stays.
2. **BR, UK, IAH, AMS: owner not confirmed.**
   - BR "Jnr" and UK "UK Takemusu Aikido Kai" both look like the Bristol dojo.
   - IAH: no official link from Hitohiro Saito's organisation.
   - AMS: no outside link.
   - The tags fit the content either way.
3. **AUS, ATG, CVP, IALG: handle not matched to channel id.** The organisations' websites link @aikidoaustralia, @AtagoAikido, @carlovanparysaikido and @BrasseAikido. Whether those handles are the stored channel ids is unconfirmed.
4. **WIA: check new uploads one by one.** Its newer videos are Wanomichi, a school derived from Iwama with Wing Chun and yoga elements. Only archive Saito or Toutain Iwama footage should get `iw`.
5. **AR: CLAUDE.md is out of date.** The "lineage not confirmed" note can be replaced with "FFAB / GHAAN (André Nocquet line), Aikikai-style".
6. **Credit words that could mislabel videos.** In `credit_names` and `credit_styles`, "aikikai" maps to Howcast / `oth` and "kai" maps to `kai`.
   - Many Iwama teachers are Aikikai-graded, and channel titles say "9 Dan Aikikai" (ATG) or "Aikikai 6th dan" (TAAI).
   - "Hara Kai" contains "kai".
   - A bracket credit using either word would get the wrong style. None does today, since no video's tag differs from its label's style.

### Individual videos whose teacher may be from another line

| Video id | Label (tag) | Library title | YouTube title / why |
|---|---|---|---|
| 4iScW5ZcfzA | TAE (iw) | Around the World in 24 Hours, June 2020 Session 9: California, part 1 | "Kayla Feder / California". Kayla Feder is 7th dan Aikikai at Aikido of Berkeley ([source](https://liasuzukisvirtualdojo.vhx.tv/aikido-summer-seminar-2021)), a mainstream Aikikai line. It should probably be `oth`. |
| IMs92FlRo9w | TAE (iw) | … Session 9: California, part 2 | Same as above. |
| 3nac4sL9rEI | TAOD (iw) | 31 jo kata, Saito and Hikitsuchi side by side | Michio Hikitsuchi (Kumano Juku, Shingū) is a different pre-war/Shingū line. The video is half Iwama and half another style. Keep `iw` for Saito, but note the comparison. |
| Ph37juHaPW8 | TAE (iw) | … Session 14: California | "Hoa Newens / California". Newens is 7th dan Aikikai Shihan; his teachers were Saito, Seiichi Sugano and Dang Thong Phong ([source](https://aikidodavis.com/?p=1054)). Mostly Iwama, partly Sugano. `iw` is probably fine. |
| 42pS1_Hi_Jc | TAOD (iw) | tenchi nage, Hoa Newens Sensei | Same as above. Probably fine. |
| zi777mAGiy8 | TAOD (iw) | aiki taiso, Hoa Newens Sensei | Same as above. Probably fine. |
| tPDeOveDxxI | TAE (iw) | … Session 10: Zurich | "Nik Bärtsch / Zurich". Lineage **unconfirmed (?)**. |
| m1N591KgedQ | TAE (iw) | … Session 15: Zurich | "Nik Bärtsch / Zurich". Lineage **unconfirmed (?)**. |
| hX9VWFbEAQ4 | TAE (iw) | … Session 4: Gothenburg | "Pia Moberg & Jan Bratt". Lineage **unconfirmed (?)**. Gothenburg is Ulf Evenås's city, which would make it Iwama, but that is not sourced. |
| eLRmccI82C0 | TAE (iw) | … Session 13: Buenos Aires | "Roberto Palma". Lineage **unconfirmed (?)**. |
| sU4ABg--k5c | TAE (iw) | … Session 16: California | "Louis Jumonville". Lineage **unconfirmed (?)**. |
| JzVIG-bWRFs | TAE (iw) | … Session 17: Melbourne | "Jillian Pattinson". Lineage **unconfirmed (?)**. |

Not style problems, but worth knowing:
- **TAKN titles starting "TAN".** Seven TAKN videos have YouTube titles starting "TAN": I8dY2RhowoU, UEEpzGy5Mq4, 2yae6g48gbw, AtTj5gMSgX0, t9EpY6PirZw, ZrbY7gmSDis and JevBHA7uapw. This is the Dutch body's old prefix, not the Norwich TAN label. Their `iw` tag is right.
- **Archive Saito footage on other channels.** Videos such as AAUK a--a1fxyHV8, and TAOD Wojq0OeO_PM, LGFRQp-GSDE and 0bvOsGx5uaY, show Saito (sometimes with O-Sensei) on other people's channels. Their `iw` tag is right. The label names the uploader, not the teacher.
- **UK student gradings.** 2_yBdenCyAI and MYyoxS3cGCY are 7th kyu gradings by students. They are correctly `kai`, but weak as technique references.
