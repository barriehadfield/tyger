#!/usr/bin/env python3
"""Build aikido/index.html from the Claude Doc exports in data/, then check it.

    python3 -I tools/aikido/build.py            # data/*.xml -> aikido/index.html, then check.py
    python3 -I tools/aikido/build.py --no-check
    python3 -I tools/aikido/build.py path.xml grades.xml ref.xml out.html

Content lives in data/ (doc exports and JSON tables) and page/ (CSS and JS); the code is in sitegen/.
To pull fresh content from the doc first, see refresh.py.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)  # explicit, so `python3 -I` still finds sitegen/

from sitegen import config, page  # noqa: E402
import check  # noqa: E402


def main(argv):
    args = [a for a in argv if not a.startswith("--")]
    if args and len(args) != 4:
        sys.exit(__doc__)
    path_xml, grades_xml, ref_xml, out = args or [os.path.join(config.DATA, f"{t}.xml") for t in ("path", "grades", "ref")] + [config.OUT]
    page.build(path_xml, grades_xml, ref_xml, out)
    if "--no-check" not in argv:
        sys.exit(0 if check.main([out]) else 1)


if __name__ == "__main__":
    main(sys.argv[1:])
