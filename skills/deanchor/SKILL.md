---
name: deanchor
description: "Treat examples, samples, templates, and prior outputs as evidence of intent rather than copy targets: name what they share (intent, constraints, taste), then produce an original result at the same level. Use when the user says 照这个样子写 / 参考这几个例子 / 按模板来 / 样例 / 别照抄 / 保持一致风格 / 接着上面那个写 / 改成同款, or when a sample is already sitting in the conversation. Never ship a light reword of one example."
user-invocable: false
---

# Deanchor

Examples pull hard on a language model. Once a sample is in context, its
wording, structure, and specifics become the most likely continuation, so
the output tends to be one of the examples lightly reworded. A person reads
the same examples differently: they ask what the examples have in common,
find the right level of generalization, and make something new that fits
that pattern without repeating any one of them.

## When this applies

- the user points at samples ("照这个样子写", "参考这几个", "按模板来");
- the conversation already contains something to imitate — a pasted document,
  the previous turn's output, another project's README — even when the user never
  says "use it as an example";
- the user asks for consistency with an existing style or format.

## Do what the person does

Before writing, name what the examples share (the intent, constraints, and
taste behind them) and what is incidental (exact phrasing, length, topic,
order). Keep the first and let go of the second.

A template is a format constraint, not a content sample: when the user
explicitly asks for a template's shape, keep that shape exactly and still
derive the content from the shared intent, not from the sample's facts.

## Check the result

Anchoring is decidable. The output is anchored if any of these is true:

1. you cannot say which shared intent each section serves;
2. any sentence is the sample's sentence with a few words swapped;
3. the sample's concrete facts — numbers, names, examples, ordering — survived
   into your output without the user asking for them.

If it is anchored, go back to the principle and rewrite; do not polish the copy.
