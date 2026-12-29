"""Headline click test: which of two real headlines got more clicks?"""
import glob
import math
from dataclasses import dataclass

import kaggle_benchmarks as kbench
import pandas as pd

PER_PROMPT = 20


@dataclass
class Picks:
    answers: list[str]


def load_pairs():
    """400 pairs from tests kept out of training. In each, one headline clearly beat the other (z > 1.96). One pair per test."""
    d = pd.read_csv(next(p for p in glob.glob('/kaggle/input/**/headline_pairs_benchmark.csv', recursive=True)))
    return list(zip(d.headline_a, d.headline_b, d.winner))


@kbench.task(
    name='clickcrowd-pick-the-winning-headline',
    description='400 real headline A/B tests. The model sees two headlines for the same story and picks the one that got more clicks. Coin toss: 50%. ClickCrowd, a 52.8M-parameter model trained on other tests from the same source: 76.5% on the full test set.',
)
def pick_the_winning_headline(llm) -> tuple[float, float]:
    pairs, right = load_pairs(), 0
    for start in range(0, len(pairs), PER_PROMPT):
        part = pairs[start:start + PER_PROMPT]
        listing = '\n\n'.join(f'{i}.\nA: {a}\nB: {b}' for i, (a, b, _) in enumerate(part, 1))
        with kbench.chats.new(f'pairs-{start}'):
            reply = llm.prompt(
                'A news website showed the same story, with the same picture, to random visitors under two different headlines. '
                f'For each of the {len(part)} pairs below, pick the headline that got the higher click rate. '
                f'Return exactly {len(part)} answers in order, each "A" or "B". Do not skip any.\n\n' + listing, schema=Picks)
        given = [str(v).strip().upper()[:1] for v in reply.answers][:len(part)]
        given += ['?'] * (len(part) - len(given))  # a missing answer counts as wrong
        right += sum(g == truth for g, (_, _, truth) in zip(given, part))
    share = right / len(pairs)
    margin = 1.96 * math.sqrt(share * (1 - share) / len(pairs))
    print(f'{right} of {len(pairs)} right: {share:.1%}, give or take {margin:.1%}')
    return share, margin


pick_the_winning_headline.run(kbench.llm)
