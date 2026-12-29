---
license: apache-2.0
language:
- en
base_model: distilbert/distilbert-base-uncased
library_name: transformers
pipeline_tag: text-classification
thumbnail: https://huggingface.co/zubairH123/clickcrowd/resolve/main/model.png
datasets:
- zubairH123/clickcrowd-50m
tags:
- seo
- ctr-prediction
- click-through-rate
- page-titles
- title-tag
- headline-analyzer
- ab-testing
- learning-to-rank
- onnx
- onnxruntime-web
model-index:
- name: ClickCrowd
  results:
  - task:
      type: text-classification
      name: Pick the headline with more clicks
    dataset:
      type: zubairH123/clickcrowd-50m
      name: ClickCrowd-50M title tests
      split: test
    metrics:
    - type: accuracy
      value: 0.7651
      name: Pair accuracy, pairs with a clear winner
---
# ClickCrowd: which title gets more clicks?

![ClickCrowd, which title gets the click: white mouse cursors sway like flowers on a violet hill under a bright cloud](https://huggingface.co/zubairH123/clickcrowd/resolve/main/model.gif)

ClickCrowd compares page titles and headlines and estimates which one more people would click. It has 52.8 million parameters and learned from 10,846 real, randomised headline A/B tests. A compressed copy (53 MB) runs in a web browser.

**[Try the demo](https://huggingface.co/spaces/zubairH123/clickcrowd)** · [Watch the 51-second video](https://zubair-hussain.github.io/clickcrowd/video/) · [Code and tests](https://github.com/Zubair-hussain/clickcrowd) · [Dataset](https://huggingface.co/datasets/zubairH123/clickcrowd-50m)

Made by [Zubair Hussain](https://zubairhussain.xyz) for [Sightline](https://sightaud.com).

## How good is it?

Tested once on 2,674 experiments (11,404 headlines) that it had never seen. "Pair accuracy" is how often it picks the better of two headlines from the same experiment, on the 6,193 pairs with a clear winner (|z| > 1.96).

| Method | Pair accuracy | 95% range | Extra clicks from its pick |
|---|---:|---:|---:|
| **ClickCrowd** | **76.5%** | 75.1 to 77.9% | **+14.4%** |
| ClickCrowd, browser copy | 76.5% | 75.0 to 77.8% | +14.4% |
| Simple word counting (TF-IDF and ridge) | 65.9% | 64.2 to 67.4% | +8.7% |
| Always the longer headline | 55.1% | 53.4 to 56.7% | +2.1% |
| Coin toss | 50.0% | | 0% |

"Extra clicks" compares the click rate of the headline it picked with the average of that experiment. A perfect pick would have earned +35.2%, though part of that is luck in the measured rates.

Most pairs don't have a clear winner, and there it is much less sure. On all pairs from 607 validation experiments, using the raw scores before the correction below:

| Predicted gap (raw) | How often the predicted winner had more clicks |
|---|---:|
| Under 5% | 50% |
| 5 to 10% | 57% |
| 10 to 15% | 60% |
| 15 to 20% | 67% |
| 20 to 30% | 75% |
| Over 30% | 84% |

That's why the demo calls a gap under 10% a tie.

## Use it

```python
import torch
from transformers import AutoModelForSequenceClassification, AutoTokenizer

name = "zubairH123/clickcrowd"
tokenizer = AutoTokenizer.from_pretrained(name)
model = AutoModelForSequenceClassification.from_pretrained(name).eval()

titles = ["Two Lives. Same Planet. Completely Different Worlds.",
          "Split Screen Look At Growing Up Rich Vs. Growing Up Poor"]
batch = tokenizer(titles, padding=True, truncation=True, max_length=64, return_tensors="pt")
with torch.no_grad():
    scores = model(**batch).logits[:, 0] * 0.85   # 0.85: see "Calibration"

print(titles[scores.argmax()])
print("expected click rate, second against first:", torch.exp(scores[1] - scores[0]).item())
```

This pair is in the training data, so it shows how to use the model and not how good it is. A single score means nothing: only compare titles written for the same page.

**Calibration.** The raw model exaggerates a little. On the unseen tests, a predicted +10% turned out to be about +8.5%, so multiply the scores by 0.85.

**In a browser:** load `onnx/model_quantized.onnx` with ONNX Runtime Web. [`src/score.ts`](https://github.com/Zubair-hussain/clickcrowd/blob/main/src/score.ts) is a working example.

## Where it goes wrong

- **It learned from Upworthy**, a news site, between January 2013 and April 2015. It knows what made those readers curious. It has not been tested on Google results or on shop, service or local business pages.
- **It doesn't know the search.** It can't tell whether a title answers what someone typed.
- **Odd titles can score well.** It rates "Untitled Document" above "How to fix a slow website". Only give it titles you would really publish.
- **English only.**
- It can prefer clickbait, because clickbait got clicks. Keep the title true to the page.

It isn't connected to Google or Search Console, and none of its data comes from Google.

## Training

- **Base:** DistilBERT, keeping the first 4 of its 6 layers
- **Data:** 45,810 headlines from 10,846 experiments, shown 168.6 million times and clicked 2.26 million times. Every training experiment that shared a headline with the test set was removed
- **Loss:** the exact likelihood of the observed clicks inside each experiment, so a score is a log click rate relative to its rivals
- **Settings:** three learning rates for 4 epochs each. The lowest validation loss came from 2e-5 after epoch 2
- **Hardware:** a free Kaggle GPU, about 3 minutes for each learning rate

You can read the [training notebook](https://www.kaggle.com/code/zubairhussain786/clickcrowd-title-click-model-training) and the [final test notebook](https://www.kaggle.com/code/zubairhussain786/clickcrowd-final-test-and-browser-export).

## Credit

Model and code: [Zubair Hussain](https://zubairhussain.xyz). Model licence: Apache 2.0, like DistilBERT.

Real clicks: Matias, Munger, Le Quere and Ebersole, [The Upworthy Research Archive](https://doi.org/10.1038/s41597-021-00934-7), Scientific Data 8:195 (2021), CC BY 4.0.
