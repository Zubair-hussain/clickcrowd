"""Write one readable page per real title test, plus an index.

usage: python make_examples.py TRAIN_PARQUET OUT_DIR [--count 912]

Only tests with a clear result are used: the best and worst headline differ at |z| > 3.
"""
import argparse
import math
import re
from pathlib import Path

import pandas as pd

p = argparse.ArgumentParser()
p.add_argument("train"); p.add_argument("out"); p.add_argument("--count", type=int, default=912)
a = p.parse_args()

# Left out of a public gallery. The full data still has them.
SKIP = re.compile(r"\b(rap(e|ed|ist)|sex\w*|porn\w*|suicid\w*|molest\w*|abus\w*|assault\w*|nazi\w*|n-word|slut\w*|bitch\w*|f\*+\w*|fuck\w*|"
                  r"shit\w*|ass|boob\w*|nud\w*|naked|penis\w*|vagina\w*|murder\w*|kill\w*|dead|died|shot|gun\w*|incest|lynch\w*)\b", re.I)


def z(best, worst):
    pool = (best.clicks + worst.clicks) / (best.impressions + worst.impressions)
    return (best.ctr - worst.ctr) / math.sqrt(pool * (1 - pool) * (1 / best.impressions + 1 / worst.impressions))


def slug(text):
    return re.sub(r"[^a-z0-9]+", "-", text.lower().replace("'", "")).strip("-")[:60].strip("-")


cell = lambda t: t.replace("|", "\\|").replace("<", "&lt;").replace("\n", " ").strip()
found = []
for tid, g in pd.read_parquet(a.train).groupby("test_id"):
    if SKIP.search(" ".join(g.title)):
        continue
    g = g.sort_values(["ctr", "title"], ascending=[False, True])
    best, worst = g.iloc[0], g.iloc[-1]
    if worst.clicks < 10 or (score := z(best, worst)) <= 3:
        continue
    found.append((score, tid, g))
found.sort(key=lambda x: (-x[0], x[1]))

out, rows, used = Path(a.out), [], set()
for _, tid, g in found[:a.count]:
    best, worst, date = g.iloc[0], g.iloc[-1], str(g.iloc[0].date)[:10]
    path = f"{date[:4]}/{date}-{slug(best.title)}.md"
    if path in used:
        path = path[:-3] + f"-{tid}.md"
    used.add(path)
    more = round((best.ctr / worst.ctr - 1) * 100)
    table = "\n".join(f"| {cell(r.title)} | {r.impressions:,} | {r.clicks:,} | {r.ctr:.2%} |" for r in g.itertuples())
    f = out / path
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(f"# {cell(best.title)}\n\nThis headline got a {more}% higher click rate than the weakest one in its test. "
                 f"Every visitor saw one of the {len(g)} headlines at random, with the same image.\n\n"
                 f"| Headline | Shown | Clicks | Click rate |\n|---|---:|---:|---:|\n{table}\n\n"
                 f"Tested on {date}. Test `{tid}` in [title_tests](../../title_tests). "
                 "Source: [Upworthy Research Archive](https://upworthy.natematias.com/), CC BY 4.0.\n", encoding="utf8", newline="\n")
    rows.append((date, path, best.title, len(g), more))

rows.sort()
body = "\n".join(f"| {d} | [{cell(t)}]({pth}) | {n} | +{m}% |" for d, pth, t, n, m in rows)
(out / "README.md").write_text(
    f"# {len(rows)} real title tests, and what won\n\nEach page shows every headline in one A/B test, with how often it was shown and clicked. "
    "These are the clearest results in the training data, so the gaps here are bigger than in a typical test, and some of each gap is luck.\n\n"
    "| Date | Winning headline | Headlines tested | Click rate over the weakest |\n|---|---|---:|---:|\n" + body + "\n", encoding="utf8", newline="\n")
print(len(found), "clear tests,", len(rows), "written")
