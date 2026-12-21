#!/usr/bin/env python3
"""Pull fresh content from the Claude Doc into data/, then build and check.

The doc can only be read through the Claude Docs tool, so this takes what that tool returned:

  1. Claude reads each tab that changed with the Docs `read` tool:
       read(ref={"object":"node","id":<tab body id>}, container={"kind":"project","id":"84838172-2ca0-49da-8fd5-336aacc715b2"},
            engine="prose", payload={"kind":"view","sinceRev":0})
     Tab body ids: path 5d271d1d-bc1e, grades caa1d545-8dfe, ref 49999e7c-d182.
     Large results are saved to a file; small ones can be saved by hand. Always use sinceRev 0 (the whole tab).
  2. python3 -I tools/aikido/refresh.py <saved result or .xml> [...]

Each input may be the tool's JSON result (the XML is in data.xml) or the bare XML. The tab is worked out from
the XML's <doc node="..."> id, so the files can be passed in any order.
"""
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from sitegen import config  # noqa: E402


def find_xml(obj):
    """The first string in a JSON tool result that is a doc export."""
    if isinstance(obj, str):
        s = obj.lstrip()
        if s.startswith("<doc "):
            return s
        if s[:1] in "[{":
            try:  # the Docs tool appends notes after the JSON, so decode just the leading value
                return find_xml(json.JSONDecoder().raw_decode(s)[0])
            except ValueError:
                return None
        return None
    if isinstance(obj, dict):
        obj = list(obj.values())
    if isinstance(obj, list):
        for v in obj:
            x = find_xml(v)
            if x:
                return x
    return None


def main(argv):
    if not argv:
        sys.exit(__doc__)
    for f in argv:
        raw = open(f, encoding="utf-8").read()
        xml = raw.lstrip() if raw.lstrip().startswith("<doc ") else find_xml(raw)
        if not xml:
            sys.exit(f"{f}: no doc export found")
        attrs = dict(re.findall(r"(\w+)=['\"]([^'\"]*)['\"]", xml[:xml.index(">")]))
        if attrs.get("node") not in config.TAB_FILES:
            sys.exit(f"{f}: not one of the three tabs ({xml[:80]!r})")
        if attrs.get("sinceRev") != "0":
            sys.exit(f"{f}: a partial read (sinceRev {attrs.get('sinceRev')}); read the tab again with sinceRev 0")
        tab = config.TAB_FILES[attrs["node"]]
        out = os.path.join(config.DATA, f"{tab}.xml")
        old = open(out, encoding="utf-8").read() if os.path.exists(out) else ""
        open(out, "w", encoding="utf-8").write(xml)
        print(flush=True, *[f"{tab}.xml: rev {attrs.get('rev', '?')}{' (unchanged)' if old == xml else ''}"])
    sys.exit(subprocess.call([sys.executable, "-I", os.path.join(HERE, "build.py")]))


if __name__ == "__main__":
    main(sys.argv[1:])
