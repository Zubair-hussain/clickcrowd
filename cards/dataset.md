---
license: cc-by-4.0
language:
- en
thumbnail: https://huggingface.co/datasets/zubairH123/clickcrowd-50m/resolve/main/dataset.png
pretty_name: "ClickCrowd-50M: Title A/B Tests and Simulated Search Clicks"
size_categories:
- 10M<n<100M
task_categories:
- text-classification
- tabular-classification
tags:
- seo
- ctr-prediction
- click-through-rate
- page-titles
- headlines
- ab-testing
- search
- click-model
- synthetic
configs:
- config_name: title_tests
  default: true
  data_files:
  - split: train
    path: title_tests/train.parquet
  - split: validation
    path: title_tests/validation.parquet
  - split: test
    path: title_tests/test.parquet
- config_name: simulated_searches
  data_files:
  - split: train
    path: simulated_searches/*.parquet
- config_name: result_pages
  data_files:
  - split: train
    path: result_pages.parquet
---
# ClickCrowd-50M: title A/B tests and simulated search clicks

![ClickCrowd-50M, real headline tests and 50 million simulated searches: white mouse cursors sway like flowers on a red hill](https://huggingface.co/datasets/zubairH123/clickcrowd-50m/resolve/main/dataset.gif)

Two datasets for click-through rate (CTR) prediction on titles:

1. **Real:** 59,778 titles from 14,127 randomised A/B tests, with 220 million impressions and 2.95 million clicks.
2. **Simulated:** 50 million searches by 10,000 made-up searchers on 5,000 made-up results pages.

> The 50 million searches are simulated. They are not Google data, not Search Console data and not records of real people. Use the real part to learn or measure what people click.

Created by [Zubair Hussain](https://zubairhussain.xyz) for [Sightline](https://sightaud.com). Try the [live demo](https://huggingface.co/spaces/zubairH123/clickcrowd), watch the [51-second video](https://zubair-hussain.github.io/clickcrowd/video/), or use the [trained model](https://huggingface.co/zubairH123/clickcrowd).

```python
from datasets import load_dataset

tests = load_dataset("zubairH123/clickcrowd-50m", "title_tests")
searches = load_dataset("zubairH123/clickcrowd-50m", "simulated_searches", streaming=True)
```

## What the real tests show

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

`headline_pairs_benchmark.csv` holds the 400 pairs.

## `title_tests`: real clicks

Every row is one headline. Rows with the same `test_id` ran in the same experiment with the same image, and visitors were assigned at random, so differences in clicks come from the headline and chance.

| Split | Titles | Tests | Impressions | Clicks |
|---|---:|---:|---:|---:|
| train | 45,810 | 10,846 | 168,615,905 | 2,264,943 |
| validation | 2,564 | 607 | 9,532,350 | 128,140 |
| test | 11,404 | 2,674 | 41,804,266 | 560,803 |

| Column | Meaning |
|---|---|
| `test_id` | The A/B test |
| `title` | Headline text, HTML removed |
| `impressions`, `clicks` | Visitors shown this headline, and how many clicked |
| `ctr` | clicks / impressions |
| `test_ctr` | Click rate of the whole test |
| `relative_ctr` | Smoothed `ctr` / `test_ctr`. Above 1 beat its rivals |
| `date` | When the test was created |

The test split is the archive's own holdout file. No headline or experiment appears in two splits: 3,515 training tests were dropped to make sure of that. Tests with fewer than 10 clicks, and headlines with fewer than 100 impressions, were left out.

**Source:** the [Upworthy Research Archive](https://upworthy.natematias.com/) (Matias, Munger, Le Quere and Ebersole, *Scientific Data*, 2021), CC BY 4.0. The headlines are from 2013 to 2015 and are mostly emotional news stories. Expect some sensitive topics.

## `simulated_searches`: 50 million rows

| Column | Meaning |
|---|---|
| `page_id` | Results page, 0 to 4,999. Joins to `result_pages` |
| `searcher_id` | Simulated person, 0 to 9,999. The same people visit every page |
| `searcher_type` | One of the five types below |
| `results_seen` | How many results they looked at |
| `clicked_position` | Position clicked, or 0 for no click |

| Searcher type | Share | Usually looks at | Swayed by wording |
|---|---:|---|---|
| Quick skimmer | 35% | Top 3 | Somewhat |
| Careful reader | 25% | Top 7 | Most |
| Answer seeker | 20% | Top 3, rarely clicks | Normally |
| Deep researcher | 10% | All 10 | Normally |
| Brand loyalist | 10% | Top 5 | Barely |

`result_pages` holds the ten titles on each page. They are real training-split headlines, with `appeal` (the log of the title's real click rate against its rivals, pulled towards zero for small tests), whether an AI answer was showing, and the simulated clicks.

**What the simulation is built on**

- Click rates by position, with and without an AI Overview, follow the [Advanced Web Ranking CTR study](https://www.advancedwebranking.com/seo/organic-ctr) (Google US desktop, July 2026).
- 43% of pages show an AI answer, the share in the same study.
- Title effects come from the real tests above.
- The searcher types and their shares are our own assumptions.

A model trained on the simulated part learns these rules back. It does not learn anything new about real searchers.

## Citation

Please credit the Upworthy Research Archive:

```bibtex
@article{matias2021upworthy,
  title   = {The Upworthy Research Archive, a time series of 32,487 experiments in U.S. media},
  author  = {Matias, J. Nathan and Munger, Kevin and Le Quere, Marianne Aubin and Ebersole, Charles},
  journal = {Scientific Data},
  volume  = {8},
  pages   = {195},
  year    = {2021}
}
```
