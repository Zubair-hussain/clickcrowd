"""Test ClickCrowd once on held-out A/B tests, beside simple baselines, then export it for browsers.

usage: python evaluate.py DATA_DIR MODEL_DIR
"""
import json
import math
import sys
from pathlib import Path

import numpy as np
import onnxruntime as ort
import pandas as pd
import torch
from onnxruntime.quantization import QuantType, quantize_dynamic
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import Ridge
from transformers import AutoModelForSequenceClassification, AutoTokenizer

data, mdir = Path(sys.argv[1]), Path(sys.argv[2])
test, train = pd.read_parquet(data / "test.parquet"), pd.read_parquet(data / "train.parquet")
tok = AutoTokenizer.from_pretrained(mdir)
model = AutoModelForSequenceClassification.from_pretrained(mdir, attn_implementation="eager").eval().float()
params = sum(p.numel() for p in model.parameters())


class Wrap(torch.nn.Module):
    def __init__(s, m):
        super().__init__(); s.m = m

    def forward(s, input_ids, attention_mask):
        return s.m(input_ids=input_ids, attention_mask=attention_mask).logits


(mdir / "onnx").mkdir(exist_ok=True)
fp32, int8 = mdir / "onnx" / "model.onnx", mdir / "onnx" / "model_quantized.onnx"
ex = tok(["A short title", "A second, slightly longer title"], padding=True, return_tensors="pt")
# Without eval() here, the exporter puts the model back into training mode and its scores become noisy.
wrapped = Wrap(model).eval()
torch.onnx.export(wrapped, (ex["input_ids"], ex["attention_mask"]), str(fp32), dynamo=False, opset_version=17,
                  input_names=["input_ids", "attention_mask"], output_names=["logits"],
                  dynamic_axes={"input_ids": {0: "batch", 1: "tokens"}, "attention_mask": {0: "batch", 1: "tokens"}, "logits": {0: "batch"}})


def run_torch(titles):
    dev = "cuda" if torch.cuda.is_available() else "cpu"
    model.to(dev); r = []
    with torch.no_grad():
        for i in range(0, len(titles), 256):
            e = tok(titles[i:i + 256], padding=True, truncation=True, max_length=64, return_tensors="pt").to(dev)
            r.append(model(input_ids=e["input_ids"], attention_mask=e["attention_mask"]).logits[:, 0].cpu().numpy())
    model.to("cpu"); return np.concatenate(r)


def run_onnx(path, titles, batch=64):
    s = ort.InferenceSession(str(path), providers=["CPUExecutionProvider"]); r = []
    for i in range(0, len(titles), batch):
        e = tok(titles[i:i + batch], padding=True, truncation=True, max_length=64, return_tensors="np")
        r.append(s.run(None, {k: e[k].astype(np.int64) for k in ("input_ids", "attention_mask")})[0][:, 0])
    return np.concatenate(r)


# Compress for browsers. The validation titles decide which way keeps the scores closest to the original.
valid = pd.read_parquet(data / "validation.parquet")
v_t, ways = run_torch(valid.title.tolist()), {}
for name, kw in {"u8": dict(weight_type=QuantType.QUInt8), "u8_reduced": dict(weight_type=QuantType.QUInt8, reduce_range=True),
                 "s8_per_channel": dict(weight_type=QuantType.QInt8, per_channel=True, reduce_range=True)}.items():
    f = mdir / "onnx" / f"try_{name}.onnx"
    quantize_dynamic(str(fp32), str(f), **kw)
    ways[name] = float(np.corrcoef(v_t, run_onnx(f, valid.title.tolist(), 1))[0, 1])
kept = max(ways, key=ways.get)
for name in ways:
    f = mdir / "onnx" / f"try_{name}.onnx"
    f.replace(int8) if name == kept else f.unlink()


def metrics(pred, d=test):
    """Everything is measured inside a test: same image, same experiment, random visitors."""
    d = d.assign(pred=pred); per = []
    for _, g in d.groupby("test_id"):
        c, m, s = g.clicks.to_numpy(float), g.impressions.to_numpy(float), g.pred.to_numpy(float)
        ok = n = 0
        for x in range(len(g)):
            for y in range(x + 1, len(g)):
                pool = (c[x] + c[y]) / (m[x] + m[y])
                se = math.sqrt(max(pool * (1 - pool) * (1 / m[x] + 1 / m[y]), 1e-12))
                z = (c[x] / m[x] - c[y] / m[y]) / se
                if abs(z) > 1.96:
                    n += 1; ok += .5 if s[x] == s[y] else (s[x] > s[y]) == (z > 0)
        r = c / m; avg = c.sum() / m.sum(); pick = np.isclose(s, s.max())
        per.append((ok, n, r[pick].mean() / avg, r.max() / avg, float(r[pick].mean() == r.max()) if pick.sum() == 1 else 1 / len(g), 1 / len(g)))
    per = np.array(per); rng = np.random.default_rng(0)
    boot = [per[rng.integers(0, len(per), len(per))] for _ in range(1000)]
    ci = lambda f: [round(float(x), 4) for x in np.percentile([f(b) for b in boot], [2.5, 97.5])]
    acc, lift = (lambda b: b[:, 0].sum() / b[:, 1].sum()), (lambda b: b[:, 2].mean() - 1)
    return dict(pair_accuracy=round(float(acc(per)), 4), pair_accuracy_ci95=ci(acc), pairs=int(per[:, 1].sum()),
                click_lift_of_pick=round(float(lift(per)), 4), click_lift_ci95=ci(lift),
                best_possible_lift=round(float(per[:, 3].mean() - 1), 4),
                picked_true_top=round(float(per[:, 4].mean()), 4), picked_top_by_chance=round(float(per[:, 5].mean()), 4))


titles = test.title.tolist()
s_t, s_f, s_q = run_torch(titles), run_onnx(fp32, titles), run_onnx(int8, titles, 1)  # one by one, as the browser does
y = np.log(train.relative_ctr.clip(.2, 5)); vec = TfidfVectorizer(ngram_range=(1, 2), min_df=3, sublinear_tf=True)
ridge = Ridge(alpha=3.).fit(vec.fit_transform(train.title), y, sample_weight=np.sqrt(train.clicks + 1))

# Calibration: slope 1 means a predicted +10% is, on average, an observed +10%.
t = test.assign(p=s_t, o=np.log(test.relative_ctr), w=test.clicks + 1.)
cen = lambda col: t[col] - (t[col] * t.w).groupby(t.test_id).transform("sum") / t.w.groupby(t.test_id).transform("sum")
p, o = cen("p"), cen("o"); slope = float((t.w * p * o).sum() / (t.w * p * p).sum())

def right_by_gap(pred, d):
    """How often the predicted winner of a pair really got more clicks, by the size of the predicted gap."""
    gaps, right = [], []
    for _, g in d.assign(pred=pred).groupby("test_id"):
        s, c = g.pred.to_numpy(float), g.ctr.to_numpy(float)
        x, y = np.triu_indices(len(g), 1)
        keep = c[x] != c[y]
        gaps += list(np.abs(np.expm1(-np.abs(s[x] - s[y])))[keep]); right += list(((s[x] > s[y]) == (c[x] > c[y]))[keep])
    gaps, right, rows = np.array(gaps), np.array(right, float), []
    for lo, hi in ((0, .02), (.02, .05), (.05, .1), (.1, .15), (.15, .2), (.2, .3), (.3, 1.01)):
        r = right[(gaps >= lo) & (gaps < hi)]
        if len(r):
            rows.append(dict(gap_from=lo, gap_to=hi, pairs=len(r), right=round(float(r.mean()), 4)))
    return rows


res = dict(parameters=params, test_tests=int(test.test_id.nunique()), test_titles=len(test),
           clickcrowd=metrics(s_t), clickcrowd_browser_int8=metrics(s_q), tfidf_ridge=metrics(ridge.predict(vec.transform(titles))),
           longer_title_wins=metrics(test.title.str.len().to_numpy(float)), shorter_title_wins=metrics(-test.title.str.len().to_numpy(float)),
           calibration_slope=round(slope, 3), validation_right_by_gap=right_by_gap(run_onnx(int8, valid.title.tolist(), 1), valid),
           compression=dict(kept=kept, validation_correlation={k: round(v, 5) for k, v in ways.items()}), onnx_max_difference=float(np.abs(s_t - s_f).max()),
           int8_correlation=round(float(np.corrcoef(s_t, s_q)[0, 1]), 5),
           size_mb=dict(fp32=round(fp32.stat().st_size / 1e6, 1), int8=round(int8.stat().st_size / 1e6, 1)))
(mdir / "evaluation.json").write_text(json.dumps(res, indent=1)); print(json.dumps(res, indent=1))
probe = ["How to fix a slow website", "Slow Website? 7 Fixes You Can Make Today", "Home", "Untitled Document"]
(mdir / "probe.json").write_text(json.dumps(dict(titles=probe, int8=[float(x) for x in run_onnx(int8, probe)])))
