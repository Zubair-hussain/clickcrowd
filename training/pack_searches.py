"""Pack the simulated searches into Parquet and check them.  usage: python pack_searches.py BIN_DIR PAGES_DIR OUT_DIR TYPES.json"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
import pyarrow as pa
import pyarrow.parquet as pq

bins, pdir, out, types = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3]), json.loads(Path(sys.argv[4]).read_text())
out.mkdir(parents=True, exist_ok=True)
CROWD, PER_FILE = len(types["type"]), 500
seen, clicked = np.fromfile(bins / "seen.u8", np.uint8), np.fromfile(bins / "clicked.u8", np.uint8)
n = len(seen) // CROWD
assert len(seen) == len(clicked) == n * CROWD and (clicked <= seen).all()
kinds = pa.array(types["names"])
for part, start in enumerate(range(0, n, PER_FILE)):
    k = min(PER_FILE, n - start); s = slice(start * CROWD, (start + k) * CROWD)
    pq.write_table(pa.table({
        "page_id": pa.array(np.repeat(np.arange(start, start + k, dtype=np.uint16), CROWD)),
        "searcher_id": pa.array(np.tile(np.arange(CROWD, dtype=np.uint16), k)),
        "searcher_type": pa.DictionaryArray.from_arrays(pa.array(np.tile(np.array(types["type"], dtype=np.int8), k)), kinds),
        "results_seen": pa.array(seen[s]), "clicked_position": pa.array(clicked[s])}),
        out / f"searches-{part:02d}.parquet", compression="zstd", row_group_size=1_000_000)
m = clicked.reshape(n, CROWD)
pages = pd.read_parquet(pdir / "result_pages.parquet")
pages["simulated_clicks"] = np.stack([(m == p).sum(1) for p in range(1, 11)], 1).reshape(-1).astype(np.uint16)
pages["simulated_ctr"] = (pages.simulated_clicks / CROWD).astype("float32")
pages.to_parquet(pdir / "result_pages.parquet", index=False, compression="zstd")
print("rows", n * CROWD, "searches with a click", round(float((clicked > 0).mean()), 4))
print(pages.groupby(["ai_overview", "position"]).simulated_ctr.mean().unstack().round(4).to_string())
