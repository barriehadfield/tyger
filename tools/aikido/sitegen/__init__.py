"""Generator for aikido/index.html. Run tools/aikido/build.py, not these modules.

config    data files and paths (everything editable without code lives in ../data and ../page)
text      doc XML runs -> HTML: inline formatting, glossary links, cross-links
videos    video links: one per line, tagged Iwama / Kai / Aikido with a source label
doc       the three doc tabs: headings, tables, lists; glossary harvest from Reference
sections  generated sections: Techniques and Index by attack
page      the page shell, nav, search index, and the final substitutions

The modules keep build state in module globals, so a build runs once per process.
"""
