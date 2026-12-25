"""Control characters that carry build state through the HTML text between stages. All are gone before the page is
written; check.py fails if any is left (ALL).

    GLOSS   \\x00n\\x00      a glossary term, index into a token list (text.fmt_text only)
    VID     \\x01n\\x01      a video link, index into videos.VIDS (text.runs -> videos.videos -> finish)
    LABEL   \\x02LAB\\x02    a source label such as TAOD found in the text (text -> videos -> finish)
    CREDIT  \\x03c|LAB\\x03  a bracket credit after videos, "(Nick Regnier)" (inside videos.videos only)
    SRC     \\x04url\\x04    the slot for a video's source span, filled once every label is known (finish)
    TECH    \\x05key\\x05    a technique's video table, filled by techniques.fill_techniques
    TAG     \\x06n\\x06      a protected tag while a checklist cell is split (doc.grade_checklist only)
    GRADES  \\x07…\\x07      around the Grades tab: in the page only until its videos are filed, then removed
    COUNT   \\x0eLAB\\x0e    a channel's video count, filled at the end (finish.channel_counts)
"""
GLOSS = "\x00"
VID = "\x01"
LABEL = "\x02"
CREDIT = "\x03"
SRC = "\x04"
TECH = "\x05"
TAG = "\x06"
GRADES = "\x07"
COUNT = "\x0e"

ALL = (GLOSS, VID, LABEL, CREDIT, SRC, TECH, TAG, GRADES, COUNT)


def wrap(marker, s):
    return f"{marker}{s}{marker}"
