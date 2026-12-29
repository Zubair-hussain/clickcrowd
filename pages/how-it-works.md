---
title: How ClickCrowd Predicts Which Title Gets More Clicks
description: Five types of simulated searchers, click rates by Google position and a model trained on real headline A/B tests. What each part does and where it can be wrong.
---
# How ClickCrowd works

ClickCrowd answers one question: if two titles sat in the same place on a results page, which one would more people click?

## 1. A model compares the titles

The model read 45,810 headlines from 10,846 A/B tests. In each test Upworthy showed the same story with the same picture and different headlines, and visitors were assigned to a headline at random. That makes it possible to separate the effect of the words from everything else.

The model gives each title a score. A score means nothing alone. The difference between two scores is an estimate of how many more clicks one would get.

On 2,674 tests it had never seen, it picked the better headline 76.5% of the time when there was a clear winner. Simple word counting got 65.9%. When it predicts a gap under 10%, it is right only a little more often than a coin toss, so the demo calls that a tie. The [model page](https://zubair-hussain.github.io/clickcrowd/model/) has all the numbers.

## 2. Position sets the starting point

Your current title starts at the average click rate for its position, from the [Advanced Web Ranking study](https://www.advancedwebranking.com/seo/organic-ctr) of Google results on US desktop computers in July 2026.

| Position | All results pages | With an AI Overview |
|---:|---:|---:|
| 1 | 20.02% | 9.69% |
| 2 | 10.36% | 3.69% |
| 3 | 3.89% | 1.70% |
| 4 | 1.71% | 1.27% |
| 5 | 1.08% | 1.02% |
| 10 | 0.58% | 0.43% |

## 3. 10,000 simulated searchers react

| Type | Share | What they do |
|---|---:|---|
| Quick skimmer | 35% | Looks at the first few results and taps the first one that fits |
| Careful reader | 25% | Compares titles before choosing, so wording matters most |
| Answer seeker | 20% | Reads the answer on the results page and usually leaves |
| Deep researcher | 10% | Goes all the way down the page |
| Brand loyalist | 10% | Clicks names they already know |

These types and shares are our assumptions, not measurements. They are set so that an average title gets exactly the published click rate at every position, and a test in the repository checks that.

The same 10,000 people meet every title, so a difference comes from the title and not from luck.

## Where it can be wrong

- The headlines are news stories from 2013 to 2015. People choosing a dentist or a pair of shoes behave differently.
- It doesn't know the search someone typed, so it can't tell whether a title answers it.
- It knows nothing about your brand, your description or the other results on the page.
- Google may show a different title from the one you wrote.

Use it to choose between honest titles for the same page. Then watch the page in Search Console for a few weeks, because that is where the real answer is.
