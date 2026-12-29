"""Tests for the Python data scripts and for the published title tests."""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data" / "title_tests"


def run(script, *args):
    r = subprocess.run([sys.executable, "-m", "coverage", "run", "--parallel-mode", str(ROOT / "training" / script), *map(str, args)],
                       capture_output=True, text=True, cwd=ROOT)
    assert r.returncode == 0, r.stderr
    return r.stdout


def norm(s):
    return set(s.str.lower().str.replace(r"[^a-z0-9]+", " ", regex=True).str.strip())


@pytest.fixture(scope="module")
def splits():
    return {k: pd.read_parquet(DATA / f"{k}.parquet") for k in ("train", "validation", "test")}


def test_published_splits_share_no_headline(splits):
    names = list(splits)
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            assert not norm(splits[a].title) & norm(splits[b].title), (a, b)


def test_published_numbers_match_stats(splits):
    stats = json.loads((DATA / "stats.json").read_text())
    for k, d in splits.items():
        assert stats[k] == dict(titles=len(d), tests=d.test_id.nunique(), unique_titles=d.title.nunique(),
                                impressions=int(d.impressions.sum()), clicks=int(d.clicks.sum()))


def test_published_rows_are_valid(splits):
    for d in splits.values():
        assert not d.isna().any().any()
        assert (d.clicks <= d.impressions).all() and (d.impressions >= 100).all()
        assert (d.groupby("test_id").size() >= 2).all()
        assert not d.title.str.contains(r"<[a-z/]", regex=True).any()
        assert not d.duplicated(["test_id", "title"]).any()
        assert np.allclose(d.ctr, d.clicks / d.impressions)


def fake_archive(folder):
    """Three small files shaped like the real archive, with one headline leaking from holdout into training."""
    rng = np.random.default_rng(1)
    for name, start in (("exploratory", 0), ("confirmatory", 1000), ("holdout", 2000)):
        rows = [dict(created_at="2014-01-01 00:00:00", clickability_test_id=f"t{start + t}", eyecatcher_id="img",
                     headline=f"<b>Headline</b>  number {start + t} &amp; version {v}", impressions=3000, clicks=int(rng.integers(20, 90)))
                for t in range(40) for v in range(3)]
        if name == "exploratory":
            rows[0]["headline"] = "Headline number 2000 &amp; version 0"
        pd.DataFrame(rows).to_csv(folder / f"upworthy-{name}.csv")


def test_build_removes_leaks_and_html(tmp_path):
    raw = tmp_path / "raw"
    raw.mkdir()
    fake_archive(raw)
    run("build_dataset.py", raw, tmp_path / "out")
    d = {k: pd.read_parquet(tmp_path / "out" / f"{k}.parquet") for k in ("train", "validation", "test")}
    assert d["test"].test_id.nunique() == 40
    assert d["train"].test_id.nunique() + d["validation"].test_id.nunique() == 79     # the leaking test is gone
    assert not norm(d["train"].title) & norm(d["test"].title)
    assert d["test"].title.str.match(r"^Headline number \d+ & version \d$").all()


def test_simulated_searches_round_trip(tmp_path):
    run("make_pages.py", DATA, tmp_path, 3)
    pages = json.loads((tmp_path / "pages.json").read_text())
    assert len(pages) == 3 and all(len(p["appeal"]) == 10 for p in pages)
    crowd = 100
    rng = np.random.default_rng(0)
    seen = rng.integers(1, 11, 3 * crowd, dtype=np.uint8)
    clicked = np.minimum(rng.integers(0, 11, 3 * crowd, dtype=np.uint8), seen)
    seen.tofile(tmp_path / "seen.u8")
    clicked.tofile(tmp_path / "clicked.u8")
    (tmp_path / "types.json").write_text(json.dumps(dict(names=["a", "b"], type=[0, 1] * 50)))
    run("pack_searches.py", tmp_path, tmp_path, tmp_path / "searches", tmp_path / "types.json")
    d = pd.read_parquet(tmp_path / "searches")
    assert len(d) == 300 and (d.clicked_position <= d.results_seen).all()
    out = pd.read_parquet(tmp_path / "result_pages.parquet")
    assert out.simulated_clicks.sum() == (clicked > 0).sum()


def test_notebook_contains_every_script(tmp_path):
    run("make_notebook.py", tmp_path)
    nb = json.loads((tmp_path / "notebook.ipynb").read_text(encoding="utf8"))
    text = "".join(c["source"] for c in nb["cells"])
    for name in ("build_dataset.py", "train.py", "evaluate.py"):
        assert (ROOT / "training" / name).read_text(encoding="utf8") in text
    assert "--smoke" not in "".join(c["source"] for c in nb["cells"] if not c["source"].startswith("%%writefile"))


def test_example_pages_match_the_data(tmp_path, splits):
    run("make_examples.py", DATA / "train.parquet", tmp_path / "new")
    published = ROOT / "data" / "examples"
    new = {f.relative_to(tmp_path / "new"): f.read_text(encoding="utf8") for f in (tmp_path / "new").rglob("*.md")}
    old = {f.relative_to(published): f.read_text(encoding="utf8") for f in published.rglob("*.md")}
    assert new == old and len(old) == 913
    index = old[Path("README.md")]
    assert all(f"({p.as_posix()})" in index for p in old if p.name != "README.md")


def test_case_studies_page_uses_the_published_numbers():
    page = ROOT / "src" / "case-studies.json"
    before = page.read_text(encoding="utf8")
    run("case_studies.py")
    assert page.read_text(encoding="utf8") == before, "run python training/case_studies.py and commit src/case-studies.json"
