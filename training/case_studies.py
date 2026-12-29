"""Work out every number on the case studies page from the real tests.

usage: python training/case_studies.py            writes src/case-studies.json
"""
import json
import re
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).parent.parent
# Six held-out tests, chosen by hand because the gap is clear and the lesson is easy to see.
CASES = {"map": "test-00009", "list": "test-02216", "ranger": "test-00028", "dance": "test-01066", "conan": "test-00539", "tips": "test-00724"}
# Same patterns as notebooks/question-headlines.ipynb.
HABITS = {
    "“She” or “her”": r"(?i)\b(?:she|her)\b", "“Video” or “watch”": r"(?i)\b(?:video|watch)\b", "“He” or “his”": r"(?i)\b(?:he|his|him)\b",
    "A number": r"\d", "“This”, “these” or “here”": r"(?i)\b(?:this|these|here)\b", "Starts with a number": r"^\d",
    "“Not”, “never” or “don’t”": r"(?i)\b(?:not|never|no|don't|won't|can't)\b", "Two or more sentences": r"[.!?] +[A-Z]",
    "“I”, “my”, “we” or “our”": r"(?i)\b(?:i|my|we|our)\b", "“You” or “your”": r"(?i)\b(?:you|your)\b", "“Why”": r"(?i)\bwhy\b",
    "Quotation marks": r'["“”]', "“How”": r"(?i)\bhow\b", "A word in ALL CAPS": r"\b[A-Z]{4,}\b", "A colon": ":", "An exclamation mark": "!",
    "A question mark": r"\?",
}


def effect(d, pattern, rng):
    """Change in clicks, in percent, against other headlines in the same test (Mantel-Haenszel), with a 95% range."""
    d = d.assign(has=[bool(re.search(pattern, t)) for t in d.title])
    share = d.groupby("test_id").has.transform("mean")
    t = d[(share > 0) & (share < 1)].groupby(["test_id", "has"])[["clicks", "impressions"]].sum().unstack("has")
    c1, c0, n1, n0 = (t[(c, h)].to_numpy(float) for c in ("clicks", "impressions") for h in (True, False))
    top, bottom = c1 * n0 / (n1 + n0), c0 * n1 / (n1 + n0)
    again = rng.integers(0, len(top), (1000, len(top)))
    low, high = np.percentile(top[again].sum(1) / bottom[again].sum(1), [2.5, 97.5])
    return [round(float(100 * (x - 1)), 1) for x in (top.sum() / bottom.sum(), low, high)]


def cases(test):
    out = {}
    for name, test_id in CASES.items():
        rows = test[test.test_id == test_id].sort_values("ctr", ascending=False)
        out[name] = {"test": test_id, "date": str(rows.date.iloc[0])[:10],
                     "headlines": [{"title": r.title, "clicks": int(r.clicks), "views": int(r.impressions)} for r in rows.itertuples()]}
    return out


def habits(train, test):
    rng, out = np.random.default_rng(0), []
    for name, pattern in HABITS.items():
        a, b = effect(train, pattern, rng), effect(test, pattern, rng)
        sign = [np.sign(v) for v in (*a, *b)]
        out.append({"habit": name, "first": a[0], "second": b[0], "held": bool(len(set(sign)) == 1 and sign[0] != 0)})
    return sorted(out, key=lambda h: -h["first"])


def main():
    train, test = (pd.read_parquet(ROOT / "data/title_tests" / f"{s}.parquet") for s in ("train", "test"))
    text = json.dumps({"cases": cases(test), "habits": habits(train, test)}, ensure_ascii=False, indent=1)
    (ROOT / "src/case-studies.json").write_text(text + "\n", encoding="utf8", newline="\n")


if __name__ == "__main__":
    main()
