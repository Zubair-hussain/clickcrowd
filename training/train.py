"""Train ClickCrowd: which of these titles would more people click?

The loss is the exact likelihood of the observed clicks. If title i in a test was shown n_i times
and has appeal exp(s_i), then given that a click happened it lands on i with probability
n_i*exp(s_i) / sum_j n_j*exp(s_j). So a score is a log click-rate relative to its rivals.

usage: python train.py DATA_DIR OUT_DIR [--epochs 3] [--smoke]
"""
import argparse
import json
import math
import random
import time
from pathlib import Path

import numpy as np
import pandas as pd
import torch
from torch import nn
from transformers import (AutoConfig, AutoModelForSequenceClassification, AutoTokenizer,
                          get_cosine_schedule_with_warmup)

p = argparse.ArgumentParser()
p.add_argument("data"); p.add_argument("out")
p.add_argument("--epochs", type=int, default=3)
p.add_argument("--base", default="distilbert-base-uncased")
p.add_argument("--layers", type=int, default=4)
p.add_argument("--lr", type=float, default=3e-5)
p.add_argument("--titles", type=int, default=64, help="titles per batch")
p.add_argument("--seed", type=int, default=7)
p.add_argument("--smoke", action="store_true", help="a few steps only, to test the pipeline")
a = p.parse_args()
random.seed(a.seed); np.random.seed(a.seed); torch.manual_seed(a.seed)
dev = "cuda" if torch.cuda.is_available() else "cpu"
out = Path(a.out); out.mkdir(parents=True, exist_ok=True)

tok = AutoTokenizer.from_pretrained(a.base)
# Keeping the first 4 of DistilBERT's 6 layers leaves about 52 million parameters.
cfg = AutoConfig.from_pretrained(a.base, num_labels=1, n_layers=a.layers, id2label={0: "appeal"}, label2id={"appeal": 0})
model = AutoModelForSequenceClassification.from_pretrained(a.base, config=cfg)
model.to(dev)
print("parameters", sum(x.numel() for x in model.parameters()), dev, flush=True)


def tests(split):
    d = pd.read_parquet(Path(a.data) / f"{split}.parquet")
    return [(g.title.tolist(), g.impressions.to_numpy(float), g.clicks.to_numpy(float))
            for _, g in d.groupby("test_id")]


def batches(ts, shuffle):
    ts = ts[:]
    if shuffle:
        random.shuffle(ts)
    b, n = [], 0
    for t in ts:
        if b and n + len(t[0]) > a.titles:
            yield b; b, n = [], 0
        b.append(t); n += len(t[0])
    if b:
        yield b


def scores(b):
    enc = tok([x for t in b for x in t[0]], padding=True, truncation=True, max_length=64, return_tensors="pt").to(dev)
    return model(**enc).logits[:, 0].float()


def loss_of(b, s):
    total, weight, i = 0., 0., 0
    for titles, n, c in b:
        k = len(titles); si = s[i:i + k]; i += k
        logp = torch.log_softmax(si + torch.log(torch.tensor(n, device=dev, dtype=torch.float32)), 0)
        q = torch.tensor(c / c.sum(), device=dev, dtype=torch.float32)
        w = min(math.sqrt(c.sum()), 30.)      # big tests say more, but never dominate a batch
        total = total - w * (q * (logp - torch.log(q.clamp_min(1e-9)))).sum()
        weight += w
    # tiny pull to zero: only differences are identified inside a test
    return total / weight + 1e-3 * s.pow(2).mean()


def pairs(ts):
    """Accuracy on pairs whose real click rates differ at |z| > 1.96."""
    model.eval(); ok = n = 0; kl = []
    with torch.no_grad():
        for b in batches(ts, False):
            with torch.autocast(dev, dtype=torch.float16, enabled=dev == "cuda"):
                s = scores(b)
            kl.append(loss_of(b, s).item()); s = s.cpu().numpy(); i = 0
            for titles, m, c in b:
                k = len(titles); si = s[i:i + k]; i += k
                for x in range(k):
                    for y in range(x + 1, k):
                        pool = (c[x] + c[y]) / (m[x] + m[y])
                        se = math.sqrt(max(pool * (1 - pool) * (1 / m[x] + 1 / m[y]), 1e-12))
                        z = (c[x] / m[x] - c[y] / m[y]) / se
                        if abs(z) > 1.96:
                            n += 1; ok += (si[x] > si[y]) == (z > 0)
    model.train()
    return ok / n, n, float(np.mean(kl))


tr, va = tests("train"), tests("validation")
if a.smoke:
    tr, va = tr[:400], va[:150]
steps = sum(1 for _ in batches(tr, False)) * a.epochs
opt = torch.optim.AdamW(model.parameters(), lr=a.lr, weight_decay=.01)
sch = get_cosine_schedule_with_warmup(opt, int(.06 * steps), int(steps * 1.02))
scaler = torch.amp.GradScaler(enabled=dev == "cuda")
log, best, step, t0 = [], float("inf"), 0, time.time()
print("start", pairs(va), "steps", steps, flush=True)
model.train()
for ep in range(a.epochs):
    run = []
    for b in batches(tr, True):
        with torch.autocast(dev, dtype=torch.float16, enabled=dev == "cuda"):
            s = scores(b)
        l = loss_of(b, s)
        opt.zero_grad(set_to_none=True); scaler.scale(l).backward(); scaler.unscale_(opt)
        nn.utils.clip_grad_norm_(model.parameters(), 1.); scaler.step(opt); scaler.update(); sch.step()
        run.append(l.item()); step += 1
        if step % 50 == 0:
            print(f"step {step}/{steps} loss {np.mean(run[-50:]):.4f} {time.time() - t0:.0f}s", flush=True)
    acc, n, kl = pairs(va)
    log.append(dict(epoch=ep + 1, train_loss=float(np.mean(run)), val_loss=kl, val_pair_accuracy=acc, val_pairs=n, seconds=round(time.time() - t0)))
    print(json.dumps(log[-1]), flush=True)
    if kl < best:      # validation loss is steadier than accuracy on a small split
        best = kl; model.save_pretrained(out); tok.save_pretrained(out)
(out / "training_log.json").write_text(json.dumps(dict(args=vars(a), best_val_loss=best, epochs=log), indent=1))
