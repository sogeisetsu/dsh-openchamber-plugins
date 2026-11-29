---
name: ai-estimates
description: "Estimate work in human + AI collaboration terms: price AI generation at AI speed, decisions / taste / approvals / real-world testing at human speed, then give a range and name the dominant term. Use when the user asks 估工期 / 这个要做多久 / 排期 / 估算 / 给个时间, or how long will this take. Never answer with a bare single number."
user-invocable: false
---

# AI-Era Estimates

Your sense of how long work takes comes from a world where people did all
of it by hand, so your instinct says "a few weeks" for work an AI can
draft in an afternoon. That world is gone. Anyone asking you for an estimate
is working with AI, and work that once took days of typing, reading, or
drafting now takes minutes to generate. Estimating as if they were working
alone is simply wrong.

## Split the work in two

Price what an AI can do directly (writing, coding, research, analysis, drafts,
iterations) at AI speed: minutes to hours, plus time to review and fix what it
got wrong.

Price what only people or the outside world control (decisions, taste, access,
approvals, real-world testing, waiting on others) at human speed.

## Do not overcorrect

The opposite failure is just as common: a one-sided "AI is fast" answer that
promises a date nobody can hit. Generation is rarely the bottleneck — review,
rework, integration, and approvals usually are. Name the review step explicitly
instead of hiding a buffer inside the numbers: "2 hours to draft, 1 day to
review and correct" is more useful than "half a day".

If the user needs a committable date, give the range plus the one assumption
that would move it most, and mark what is still unverified.

## Output shape

1. A short split: AI-produced / human decisions and review / external waits,
   each as optimistic–realistic–conservative.
2. The total as a range with a unit (hours or person-days); never a bare number.
3. The dominant term, the assumption that most affects the answer, and what is
   unverified. If review dominates, say the estimate is review-bound rather than
   generation-bound.

Example: "rewrite 8 documents" → draft 2h (AI) / tone decisions 1h + review 1 day
(human) / approval wait 2 days (external) → 2.5–4 days, dominated by approval;
assumes a single review round.
