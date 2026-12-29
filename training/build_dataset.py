"""Turn the Upworthy Research Archive (CC BY 4.0) into clean title A/B tests.

A "test" here is a set of different headlines shown with the SAME image in the SAME
experiment, so the headline is the only thing on the card that differs.

usage: python build_dataset.py RAW_DIR OUT_DIR
"""
import html
import json
import re
import sys
from pathlib import Path

import numpy as np
import pandas as pd

raw, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
FILES = {"train": ["exploratory", "confirmatory"], "test": ["holdout"]}


def clean(t):
    t = html.unescape(re.sub(r"<[^>]+>", " ", str(t)))
    return re.sub(r"\s+", " ", t).strip()


def load(names):
    parts = [pd.read_csv(next(raw.glob(f"*{n}*.csv")), index_col=0, low_memory=False) for n in names]
    d = pd.concat(parts, ignore_index=True)
    d["title"] = d.headline.map(lambda x: clean(x) if isinstance(x, str) else "")
    d = d[(d.title.str.len() >= 8) & (d.impressions >= 100) & (d.clicks <= d.impressions)]
    d["test_id"] = d.clickability_test_id.astype(str) + "_" + d.eyecatcher_id.astype(str)
    g = (d.groupby(["test_id", "title"], as_index=False)
          .agg(impressions=("impressions", "sum"), clicks=("clicks", "sum"),
               experiment=("clickability_test_id", "first"), date=("created_at", "min")))
    g["date"] = g.date.str[:10]
    n = g.groupby("test_id").title.transform("size")
    c = g.groupby("test_id").clicks.transform("sum")
    return g[(n >= 2) & (c >= 10)].copy()


test, train = load(FILES["test"]), load(FILES["train"])
norm = lambda s: s.str.lower().str.replace(r"[^a-z0-9]+", " ", regex=True).str.strip()

# No leakage: drop every training test that shares an experiment or a headline with the test split.
seen = set(norm(test.title))
bad = set(train.test_id[norm(train.title).isin(seen) | train.experiment.isin(set(test.experiment))])
before = train.test_id.nunique()
train = train[~train.test_id.isin(bad)].copy()

# 5% of training experiments become the validation split. Tests that share a headline stay on one side.
experiments = np.array(sorted(train.experiment.unique()))
val_ids = set(np.random.default_rng(7).choice(experiments, int(len(experiments) * .05), replace=False))
val = train[train.experiment.isin(val_ids)].copy()
train = train[~train.experiment.isin(val_ids)].copy()
vt = set(norm(val.title))
train = train[~train.test_id.isin(set(train.test_id[norm(train.title).isin(vt)]))].copy()

stats = {}
for name, d in [("train", train), ("validation", val), ("test", test)]:
    s = d.groupby("test_id")[["impressions", "clicks"]].transform("sum")
    d["ctr"] = d.clicks / d.impressions
    d["test_ctr"] = s.clicks / s.impressions
    # +0.5 smoothing keeps zero-click titles finite
    d["relative_ctr"] = ((d.clicks + .5) / (d.impressions + 1)) / d.test_ctr
    codes = {t: i for i, t in enumerate(sorted(d.test_id.unique()))}
    d["test_id"] = d.test_id.map(lambda t: f"{name}-{codes[t]:05d}")
    cols = ["test_id", "title", "impressions", "clicks", "ctr", "test_ctr", "relative_ctr", "date"]
    d = d.sort_values(["test_id", "ctr"], ascending=[True, False])[cols]
    d.to_parquet(out / f"{name}.parquet", index=False, compression="zstd")
    stats[name] = dict(titles=len(d), tests=int(d.test_id.nunique()), unique_titles=int(d.title.nunique()),
                       impressions=int(d.impressions.sum()), clicks=int(d.clicks.sum()))
stats["dropped_for_leakage"] = before - len(set(train.test_id)) - val.test_id.nunique()
(out / "stats.json").write_text(json.dumps(stats, indent=1))
print(json.dumps(stats, indent=1))
