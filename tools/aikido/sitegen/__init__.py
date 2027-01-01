"""Generator for aikido/index.html. Run tools/aikido/build.py, not these modules.

config        paths, the data files (loaded once) and lookups built from them: labels, techniques, tech_for(). No HTML.
markers       the control-character markers that carry build state between stages (check.py fails on any left)
markup        small HTML builders shared by every module: esc, slug, headings, external links, video lines
text          doc XML runs -> HTML: formatting, links, glossary terms, label and video markers, cross-links
videos        video links: one per line, tagged Iwama / Kai / Aikido, with the label that credits each
doc           the three doc tabs (data/*.xml) -> HTML; the glossary harvest; what the Syllabus tab needs
techniques    the Techniques section, and fill_techniques(), which files every video under its techniques
sections      Index by attack, Links, Reference > Seminars, About > Video channels
syllabus      the Syllabus tab, from what doc.py collected
page          the build: arranges the tabs, the side menu, the page's script data and the shell
finish        the last passes over the whole page: markers resolved, videos filed, channel counts, moved links
xref          splits the finished page: the .xref sections (end of About) go to aikido/xref.html, loaded after the page
attack_icons  one inline SVG per attack
youtube       request headers and challenge test for the helper scripts (not the build)

The modules keep build state in module globals, so a build runs once per process.
"""
