"""Put real tested titles on made-up results pages.  usage: python make_pages.py DATA_DIR OUT_DIR [PAGES]"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

data, out, n = Path(sys.argv[1]), Path(sys.argv[2]), int(sys.argv[3]) if len(sys.argv) > 3 else 5000
out.mkdir(parents=True, exist_ok=True)
d = pd.read_parquet(data / "train.parquet")      # training titles only, so the test split stays unseen
d["log_rel"] = np.log(d.relative_ctr.clip(.1, 10))
noise = 1 / (d.clicks + .5)
spread = max(float((d.log_rel ** 2 - noise).mean()), .01)
d["appeal"] = d.log_rel * spread / (spread + noise)   # small tests are pulled towards "no difference"
rng = np.random.default_rng(2027)
d = d.sample(frac=1, random_state=2027).drop_duplicates("test_id")   # one title per A/B test
rows, pages = [], []
for page in range(n):
    pick = d.iloc[rng.choice(len(d), 10, replace=False)]
    ai = bool(rng.random() < .43)                # share of US desktop results pages with an AI Overview, July 2026
    pages.append(dict(kind="aiOverview" if ai else "all", appeal=[round(float(x), 4) for x in pick.appeal]))
    rows += [dict(page_id=page, position=i + 1, title=t, appeal=round(float(a), 4), ai_overview=ai)
             for i, (t, a) in enumerate(zip(pick.title, pick.appeal))]
(out / "pages.json").write_text(json.dumps(pages))
pd.DataFrame(rows).astype({"page_id": "uint16", "position": "uint8", "appeal": "float32"}).to_parquet(out / "result_pages.parquet", index=False, compression="zstd")
print("spread of real title effects (log):", round(spread ** .5, 3))
