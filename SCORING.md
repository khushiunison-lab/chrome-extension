# PromptCraft scoring model

The Prompt Quality Score (0–100) rates how clearly and completely a prompt is
written, according to PromptCraft's local rules. **It does not guarantee the
accuracy of any AI model's answer.** Scoring is deterministic and offline. It
reads the Phase 3 analysis and never re-analyses the prompt.

All numbers below live in `src/scoring/config.js`, and you can override them
by passing `{ config }` to `scorer.evaluate()`. `scoringConfig.validate()`
rejects unusable configurations, for example a non-positive weight or score
ranges with gaps.

## 1. Dimension weights

| Dimension | Base weight | Why |
|---|---:|---|
| Clarity | 10 | An unclear task cannot be answered well. |
| Content | 12 | The subject or material the task works on. |
| Specificity | 14 | The main difference between a generic and a useful answer. |
| Context | 10 | The audience or situation, where the task needs it. |
| Objective | 10 | A clear goal. |
| Instructions | 7 | Tone, style, steps or sources, where they matter. |
| Completeness | 12 | Task-essential details, such as the target language of a translation. |
| Output Format | 6 | Only for tasks where the layout matters. |
| Constraints | 6 | Length, timeframe or budget, where they matter. |
| Structure | 4 | Shown for information only. Layout and length never change the score. |
| Ambiguity | 6 | Vague wording. |
| Language Consistency | 3 | Only for mixed-language or romanized prompts. |
| **Total** | **100** | |

For every prompt, only the **applicable** dimensions are used. Their effective
weights are re-normalised to 100%. A dimension is excluded, and so cannot
lower the score, when one of these is true:

* **Not needed.** The analyzer marked it not applicable for this task, for
  example Output Format for "What is the capital of France?".
* **Not required.** No rule checked it for this task, and the prompt only
  happens to contain matching keywords. Writing "as a table" in a factual
  question is shown as a strength but adds no points. This prevents scoring
  points from keywords alone.
* **Scored elsewhere.** Completeness has no issue of its own, and the missing
  essentials belong to other dimensions. Those essentials are deducted in
  their own dimension, never twice.

## 2. Dimension scores (status-based)

| Analyzer status | Dimension score |
|---|---|
| Strong: relevant, no issues, positive evidence | 100 |
| Good: relevant, no issues, nothing explicit | 75 |
| Needs Improvement: medium/low issues | 100 − deductions + evidence bonus, **max 70** |
| Weak: at least one high-severity issue | 100 − deductions + evidence bonus, **max 30** |
| Not Needed | excluded (see above) |

Deductions per issue are high 85, medium 55 and low 35. A problem with several
pieces of evidence, such as three vague words, loses another 10 per extra item,
up to 20. Positive evidence in a dimension with issues recovers 5 per item, up
to 10, within the status ceiling. Every issue is owned by exactly one
dimension, so it is deducted exactly once.

**Severity weighting.** A dimension with issues counts more in the average.
Its base weight is multiplied by 1.5 (worst issue low), 2.5 (medium) or 3.5
(high). This stops a few problems from being diluted by many trivially
satisfied dimensions. It changes how much an issue counts, not how often.

## 3. Essential-information ceiling

The weighted average is limited when task-essential information is missing:

* 1 essential gap: at most **59**.
* 2 or more essential gaps: at most **49**.

The ceiling is a limit, not an extra deduction. If the average is already
lower, it does nothing. Whenever a ceiling is applied, it is reported in the
explanation.

## 4. Score ranges

| Range | Label |
|---|---|
| 90–100 | Excellent |
| 80–89 | Very Good |
| 70–79 | Good |
| 50–69 | Needs Improvement |
| 0–49 | Weak |

## 5. Formula

```
share(d)  = baseWeight(d) × multiplier(d) / Σ over applicable dimensions
weighted  = Σ share(d) × score(d)                    (rounded)
final     = min(weighted, essential ceiling)
pointsLost(d) = share(d) × (100 − score(d))          Σ pointsLost = 100 − weighted
```

## 6. Output (`scorer.evaluate(input).score`)

The output has these fields:

* `score` and `band`.
* `weightedScore` and `ceiling`.
* `explanation`: plain language.
* `dimensions[]`, each with a weight, normalised weight, score, deductions
  (with overall impact), evidence and the reason it was excluded.
* `deductions[]` and `positiveEvidence[]`.
* `mainWeaknesses[]`: up to 3.
* `improvementPriorities[]`: essential gaps first, each with an estimated gain.
* `notCounted[]` and `disclaimer`.

## Length and layout

A prompt is judged by what it says. There is no penalty and no bonus for being
long, short, one paragraph or a list. Four rules look at meaning instead:

| Rule | Dimension | Severity | Found when |
|---|---|---|---|
| U-REPETITION | Clarity | medium | The same instruction is given again, word for word or nearly so. |
| U-CONTRADICTION | Clarity | high | Two instructions cannot both be followed: use / do not use the same thing, "under 200 words" with "at least 1,500 words", a formal and a casual tone. |
| U-IRRELEVANT | Content | medium | A personal aside, marked by words such as "by the way" or "off topic", shares nothing with the task. |
| U-MOSTLY-VAGUE | Specificity | medium | At least three vague terms, in at least half of the sentences. |

They are cautious on purpose: each needs explicit evidence, and text to work on
(quotes, code, "Translate this: ...") is not checked. Contradictions and
unrelated remarks are recognised in English only.

## Open-ended requests

Some requests name at most a topic: "Tell me about dogs", "Write something about
AI", "Help me with my business", "Suggest some books", "Give me tips". They are
recognised in `src/rules/open-request.js`, also in Hindi, Gujarati and their
Latin-letter forms. Each detail left open is one finding in its own dimension,
so adding that detail removes exactly that finding:

| Rule | Dimension | Severity | Found when |
|---|---|---|---|
| U-NO-SUBJECT | Content | high | No topic is named. Counts as an essential gap (section 3). |
| U-OPEN-GOAL | Objective | medium | Nothing says what the answer should achieve. |
| U-OPEN-SCOPE | Specificity | medium | The topic is broad and no part of it is named. |
| U-OPEN-CONTEXT | Context | medium | Neither the reader nor the purpose is given. |
| U-OPEN-OUTPUT | Output Format | low | No format, length or number is given. |

A rule is skipped when the category already has its own rule for that detail, so
nothing is deducted twice. Requests that name their task ("Explain…",
"Compare…") and direct questions are not open-ended and are not affected.

| Prompt | Score |
|---|---:|
| Tell me about dogs | 63 |
| Tell me about the health problems of dogs | 79 |
| … , for a first-time owner | 89 |
| … , as a table | 93 |

The weights, deductions and ceilings above are unchanged by these rules.

## Worked example: "Explain machine learning."

| Dimension | Status | Score | Effective weight | Share |
|---|---|---:|---:|---:|
| Clarity | Strong | 100 | 10 | 10.4% |
| Content | Strong | 100 | 12 | 12.5% |
| Specificity | Needs Improvement (scope not given, low) | 65 | 14 × 1.5 = 21 | 21.9% |
| Context | Needs Improvement (audience not given, medium) | 45 | 10 × 2.5 = 25 | 26.0% |
| Objective | Strong | 100 | 10 | 10.4% |
| Completeness | Strong | 100 | 12 | 12.5% |
| Ambiguity | Strong | 100 | 6 | 6.3% |

The weighted score is **78 (Good)**. Output Format, Constraints, Structure,
Instructions and Language Consistency are not needed for this prompt, so they
do not count.
