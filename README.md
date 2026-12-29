# ClickCrowd: test which page title gets more clicks

![ClickCrowd, which title gets the click: white mouse cursors sway like flowers on a violet hill under a bright cloud](assets/model.gif)

[![Tests](https://github.com/Zubair-hussain/clickcrowd/actions/workflows/ci.yml/badge.svg)](https://github.com/Zubair-hussain/clickcrowd/actions/workflows/ci.yml)
[![Coverage](https://img.shields.io/endpoint?url=https%3A%2F%2Fzubair-hussain.github.io%2Fclickcrowd%2Fcoverage%2Fbadge.json)](https://zubair-hussain.github.io/clickcrowd/coverage/)
[![Code: MIT](https://img.shields.io/badge/code-MIT-blue)](LICENSE)
[![Data: CC BY 4.0](https://img.shields.io/badge/data-CC%20BY%204.0-blue)](OWNERSHIP.md)

ClickCrowd is a free title tag tester for SEO. You type two or more page titles. A 52-million-parameter model trained on real headline A/B tests estimates which one gets the higher click-through rate (CTR), then 10,000 simulated searchers of five types show you the clicks.

**[Try the demo](https://zubair-hussain.github.io/clickcrowd/)** · [Case studies](https://zubair-hussain.github.io/clickcrowd/case-studies/) · [How it works](https://zubair-hussain.github.io/clickcrowd/how-it-works/) · [Hugging Face Space](https://huggingface.co/spaces/zubairH123/clickcrowd) · [Model](https://huggingface.co/zubairH123/clickcrowd) · [Dataset](https://huggingface.co/datasets/zubairH123/clickcrowd-50m) · [Dataset on Kaggle](https://www.kaggle.com/datasets/zubairhussain786/clickcrowd-50m) · [Model on Kaggle](https://www.kaggle.com/models/zubairhussain786/clickcrowd) · [Training notebook](https://www.kaggle.com/code/zubairhussain786/clickcrowd-title-click-model-training)

> Every number it shows is an estimate. ClickCrowd isn't connected to Google or Search Console, has no Google data in it, and sends no traffic to any website.

## How accurate is it?

On 2,674 headline tests it had never seen, for pairs with a clear winner:

| Method | Picks the better headline |
|---|---:|
| **ClickCrowd** | **76.5%** |
| Simple word counting (TF-IDF and ridge) | 65.9% |
| Always the longer headline | 55.1% |
| Coin toss | 50.0% |

Those are news headlines from 2013 to 2015. Nobody has measured it on Google results yet. The [model page](cards/model.md) has the ranges, the limits and the training details, and [`model/evaluation.json`](model/evaluation.json) has every number.

## ClickCrowd against large language models

| 400 pairs, one per test | Picked the winner |
|---|---:|
| ClickCrowd, 52.8M parameters, trained for this | 77.8% |
| GPT-6.3 Astra | 76.8% |
| Gemini 4 Argon | 73.0% |
| Gemini 3.8 Flash | 71.3% |
| Claude Opus 5.5 | 66.8% |
| GPT-6 Luna | 62.0% |
| Gemini 3.5 Flash-Lite | 62.0% |
| Always the longer headline | 57.5% |
| Claude Haiku 5.5 | 56.8% |
| Coin toss | 50.0% |

Each score can be off by 4 to 5 points, so the top two are level. ClickCrowd learned from other tests on the same website, and the language models had no training for this, just one plain question at their default settings. [Run it on another model](https://www.kaggle.com/benchmarks/tasks/zubairhussain786/clickcrowd-pick-the-winning-headline).

## What the real tests show

[![Which headline won? Two real headlines for the same story, and one got 2.3 times the clicks](public/case-studies-share.jpg)](https://zubair-hussain.github.io/clickcrowd/case-studies/)

Guess, then see the answer in [six headline A/B test case studies](https://zubair-hussain.github.io/clickcrowd/case-studies/).

- Headlines with a question mark got about 10% fewer clicks than other headlines for the same story.
- Headlines with a number got about 6% more.
- The winner of a test looked 33% better than average, but gave only 20% more with new visitors.

| Notebook | What is in it |
|---|---|
| [Do question headlines get more clicks?](https://www.kaggle.com/code/zubairhussain786/do-question-headlines-get-more-clicks-17-habits) | 17 headline habits, tested twice |
| [Why A/B test winners shrink](https://www.kaggle.com/code/zubairhussain786/why-a-b-test-winners-shrink-10-846-real-tests) | How much of a win is luck |
| [Can you beat 76.5%?](https://www.kaggle.com/code/zubairhussain786/can-you-beat-76-5-pick-the-winning-headline) | A fair score, baselines and a model to beat |
| [50 million searches with Polars](https://www.kaggle.com/code/zubairhussain786/50-million-searches-in-seconds-with-polars) | Fast queries on the simulated part |
| [How to write titles people click](https://www.kaggle.com/code/zubairhussain786/how-to-write-titles-people-click-14k-real-tests) | Five lessons and a checklist |
| [Which headline won?](https://www.kaggle.com/code/zubairhussain786/which-headline-won-6-real-a-b-tests-to-guess) | A quiz with six real tests |

Copies of the notebooks are in [`notebooks/`](notebooks).

## Watch it in 51 seconds

[![The explanation video: two titles, same page, which one gets the click?](assets/video-poster.jpg)](https://zubair-hussain.github.io/clickcrowd/video/)

## What you get

| | |
|---|---|
| **Demo** | A static page that runs the model in the browser. Titles never leave the device |
| **Model** | DistilBERT cut to 4 layers, 52.8 million parameters, 53 MB in the browser |
| **Real data** | 59,778 headlines, 14,127 randomised A/B tests, 220 million impressions, 2.95 million clicks |
| **Simulated data** | 50 million searches by 10,000 made-up people on 5,000 made-up results pages |

The real title tests are in [`data/title_tests`](data/title_tests). The simulated searches (82 MB) and the model are on Hugging Face and in this repository's releases.

## Run the demo

Needs Node 22.18 or newer.

```bash
npm install
npm run build
npm run serve      # http://localhost:8811
```

To try your own copy of the model, put `tokenizer.json`, `tokenizer_config.json` and `onnx/model_quantized.onnx` in `dist/model/` and open `http://localhost:8811/?local-model`.

## Link to a comparison

Fill in the titles from the address:

```
https://zubair-hussain.github.io/clickcrowd/?title=Old+title&compare=New+title&position=2
```

`compare` can appear up to three times. Add `embed=1` to hide the site menu inside an iframe.

## Tests and coverage

```bash
npm run check                      # types
npm run coverage                   # TypeScript tests and coverage
npx playwright install chromium && npm run e2e
pip install -r training/requirements-test.txt && python -m pytest test/python
```

The latest [coverage report](https://zubair-hussain.github.io/clickcrowd/coverage/) covers the simulator, page, model loader and data generator. The data scripts are covered by the Python tests. The training and evaluation scripts need a GPU, so they run on Kaggle and aren't counted.

Among other things, the tests check that an average title gets exactly the published click rate at every position, that no headline appears in two dataset splits, and that every page has a proper title, description and canonical address.

## What is where

| Path | What it does |
|---|---|
| `src/crowd.ts` | The five searcher types and the click simulation |
| `src/score.ts` | Runs the model in the browser |
| `src/titles.ts` | Trims and reorders a title to suggest others |
| `src/app.ts`, `src/index.html`, `src/style.css` | The demo page |
| `src/generate.ts` | Makes the 50 million simulated searches |
| `benchmark/` | The 400 pairs and the test for language models |
| `notebooks/` | The public Kaggle notebooks |
| `assets/` | The thumbnails and the video, and the code that draws them |
| `model/` | The model's settings, tokenizer and test scores. The weights are in the [release](https://github.com/Zubair-hussain/clickcrowd/releases) |
| `training/` | Python: builds the real dataset, trains, tests and exports the model |
| [`data/examples/`](data/examples) | 912 real title tests you can read, and what won |
| `data/title_tests/` | The real A/B tests, split into train, validation and test |
| `pages/`, `cards/`, `build.ts` | The website, and the pages shown on Hugging Face |
| `docs/indexing.md` | How to get the site into Google |

## Train it again

Run the [Kaggle notebook](https://www.kaggle.com/code/zubairhussain786/clickcrowd-title-click-model-training) with a free T4 GPU, or rebuild it with `python training/make_notebook.py OUT_DIR`.

## Credits

- Clicks: [Upworthy Research Archive](https://upworthy.natematias.com/), CC BY 4.0
- Click rates by position: [Advanced Web Ranking](https://www.advancedwebranking.com/seo/organic-ctr), US desktop, July 2026
- Base model: [DistilBERT](https://huggingface.co/distilbert/distilbert-base-uncased), Apache 2.0
- Font: Lexend, SIL Open Font License

## Owner

Made and owned by [Zubair Hussain](https://zubairhussain.xyz), who also makes [Sightline](https://sightaud.com), a website audit for SEO, speed and links. [OWNERSHIP.md](OWNERSHIP.md) says who owns each part and how to credit it. To cite ClickCrowd, use the **Cite this repository** button.
