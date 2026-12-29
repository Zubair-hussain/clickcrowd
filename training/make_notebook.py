"""Pack the training scripts into one Kaggle notebook.  usage: python make_notebook.py OUT_DIR [--smoke]"""
import json
import sys
from pathlib import Path

here, out, smoke = Path(__file__).parent, Path(sys.argv[1]), "--smoke" in sys.argv
out.mkdir(parents=True, exist_ok=True)
md = lambda t: dict(cell_type="markdown", metadata={}, source=t)
code = lambda t: dict(cell_type="code", metadata={}, source=t, outputs=[], execution_count=None)
put = lambda f: code(f"%%writefile {f}\n" + (here / f).read_text(encoding="utf8"))
flag = " --smoke" if smoke else ""
cells = [
    md("# ClickCrowd: which title gets more clicks?\n\nA 52-million-parameter text model trained on real, randomised headline A/B tests from the "
       "[Upworthy Research Archive](https://upworthy.natematias.com/) (CC BY 4.0). It scores titles against each other. "
       "It is not connected to Google and does not reproduce Search Console data.\n\n"
       "Steps: download the archive, build leak-free splits, train three learning rates, keep the one with the lowest validation loss, test it once on the archive's own holdout."),
    code("!pip install -q onnx onnxruntime onnxscript 2>&1 | tail -1\n!nvidia-smi --query-gpu=name,memory.total --format=csv"),
    md("## 1. Real click data"),
    code("import urllib.request, os\nos.makedirs('raw', exist_ok=True)\n"
         "for name, key in {'exploratory': '3vqmp', 'confirmatory': 'vy8mj', 'holdout': 'ynf3k'}.items():\n"
         "    urllib.request.urlretrieve(f'https://osf.io/download/{key}/', f'raw/upworthy-{name}.csv')\n"
         "    print(name, os.path.getsize(f'raw/upworthy-{name}.csv'))"),
    put("build_dataset.py"), code("!python build_dataset.py raw data"),
    md("## 2. Train"), put("train.py"),
    code("import subprocess, sys, json, shutil\nbest = None\n"
         f"for lr in ({'3e-5,' if smoke else '2e-5, 3e-5, 5e-5'}):\n"
         f"    code = subprocess.call(f'{{sys.executable}} train.py data run_{{lr}} --lr {{lr}} --epochs {1 if smoke else 4}{flag}', shell=True)\n"
         "    assert code == 0\n    v = json.load(open(f'run_{lr}/training_log.json'))['best_val_loss']\n    print('lr', lr, 'validation loss', v)\n"
         "    if best is None or v < best[0]: best = (v, lr)\n"
         "shutil.move(f'run_{best[1]}', 'model'); print('kept lr', best[1])"),
    md("## 3. Test once on held-out experiments, then export for the browser"), put("evaluate.py"),
    code("assert subprocess.call(f'{sys.executable} evaluate.py data model', shell=True) == 0\n"
         "shutil.rmtree('raw'); [shutil.rmtree(d) for d in os.listdir() if d.startswith('run_')]\n!ls -la model model/onnx data"),
]
nb = dict(cells=cells, metadata=dict(kernelspec=dict(name="python3", display_name="Python 3", language="python"), language_info=dict(name="python")), nbformat=4, nbformat_minor=4)
slug = "clickcrowd-trial-run" if smoke else "clickcrowd-title-click-model-training"
title = "ClickCrowd trial run" if smoke else "ClickCrowd title click model training"
(out / "notebook.ipynb").write_text(json.dumps(nb, indent=1), encoding="utf8")
(out / "kernel-metadata.json").write_text(json.dumps(dict(
    id=f"zubairhussain786/{slug}", title=title, code_file="notebook.ipynb", language="python", kernel_type="notebook",
    is_private=smoke, enable_gpu=True, enable_internet=True, dataset_sources=[], competition_sources=[], kernel_sources=[], model_sources=[]), indent=1))
