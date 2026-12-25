# Experiment design

Written before any model was run. Later changes are listed at the end, with the reason.

## Question

AI agents that use a screen do worse in Arabic. macOSWorld measured a 28.8% average drop from English to
Arabic on Mac apps, and its authors could not say whether "the visual complexity of Arabic glyphs or the
mirrored UI layout, or both" caused it ([Yang et al., 2025](https://arxiv.org/abs/2506.04135)).

On a real Arabic site the two always arrive together. Maraya pulls them apart.

## Design

Every site exists in four versions. Nothing else differs between them.

|             | Left-to-right          | Right-to-left         |
| ----------- | ---------------------- | --------------------- |
| **English** | the usual English site | English, mirrored     |
| **Arabic**  | Arabic, not mirrored   | the usual Arabic site |

- **Language** means all words: the interface and the instruction given to the agent.
- **Layout** means the direction in which the page is arranged, including arrows, sliders and calendars.
- Text always reads in its own direction, so English stays readable in a mirrored page.

Four sites (a shop, a clinic, a government portal, a bank), five tasks each: 20 tasks, 80 cells.

## Held constant

- The same data, prices, dates and task steps. The date inside every site is fixed.
- One font family that covers both scripts, and Western digits (0-9), which UAE sites commonly use.
- A 1280 x 800 window. The agent sees screenshots only: no page code, no labels.
- The same tools, step limit (30) and system prompt for every model. The prompt never mentions Arabic,
  mirroring or direction.
- No fallback to another model. If a model refuses, that run counts as a failure, whatever it did before.
- A run that ends without calling `done` (out of steps, no action, or an answer that was cut off) is still
  graded on its data, so it can pass. Refused and cut-off runs are also reported for each version.
- A fault in the network is not a run. Nothing is saved, and the next command does it again.
- Claude and Gemini models run at `medium` effort. Other services use their own default, which is not always comparable.

## Measures

1. **Success** (primary): the final data of the site matches what the task asked for, and nothing else was
   changed. Code decides this, never a model.
2. **Steps** used on successful runs, compared only over tasks passed in all four versions.
3. **Mirror misses**: clicks that hit no control, although the same point reflected left-to-right would have
   hit one. Such misses also happen by chance, so only the difference between the two layouts means anything.
   A click aimed at the unmirrored place often lands on a different control, such as "previous" for "next", and
   is then not counted. The number is therefore a lower limit.

## Hypotheses

- **H1** Success is lower in Arabic than in English, averaged over both layouts.
- **H2** Success is lower right-to-left than left-to-right, averaged over both languages.
- **H3** The layout cost is larger on tasks that need a direction-dependent control (slider, calendar, pager,
  stars) than on tasks that do not.

A result of "no difference" will be published in the same place as any other result.

## Analysis

Each task appears in all four versions, so comparisons are made within a task. Effects are differences in
success rate, with 95% intervals from a bootstrap that resamples whole tasks. Twenty tasks can only detect
large effects; the interval is always shown next to the number.

The interval does not decide whether an effect is real, because with twenty tasks it is a little too narrow.
A test does:

- H1 and H2: a sign-flip test over tasks (two-sided).
- H3: a permutation test that deals out the "directional" label again at random.
- Holm's correction over the three, for each model. An effect counts as real when the corrected p is below 0.05.
  There is no correction across models.

The report also shows how much larger the layout effect is in Arabic than in English. It explains cases where
only the Arabic, right-to-left version fails. It is not a hypothesis and is not tested.

## Checks on the benchmark itself

These run in the test suite:

- **Mirror check:** every control in the right-to-left page is the exact reflection of its left-to-right twin.
- **Solvable:** a scripted player finishes every task in all 80 cells with real mouse and keyboard input.
- **Not free:** doing nothing fails every task.
- **Replay check:** a recorded run, played back, ends in the same final data.

## Related work

- [macOSWorld](https://arxiv.org/abs/2506.04135) tests agents on Mac apps in five languages, with a mirrored
  interface in Arabic. Language and layout change together.
- [X-WebAgentBench](https://arxiv.org/abs/2505.15372) includes Arabic on a shopping site that agents read as
  text, so the layout plays no part.
- [LoWAgent](https://arxiv.org/abs/2610.27205) covers low-resource languages on the web, including Urdu. It
  has no variable for direction.

As far as these three papers say, none changes the direction of a page while keeping its language the same.

## Limits

- The sites are small and invented. They are cleaner than real Arabic sites, so real gaps may be larger.
- Language covers reading the page and understanding the instruction. This design does not separate those two.
- The system prompt, the tool descriptions and the error messages are in English in all four versions.
- Claude names points in pixels, Gemini on a grid from 0 to 1000. Each gets the kind it was trained on, so the
  prompt differs in that one sentence. An aim check must show that a model clicks accurately before it is scored.
- The Arabic was written with the help of AI and checked twice by AI. No native speaker has reviewed it.
- Dialects, Arabic-Indic digits and poorly mirrored sites are not covered.

## Changes since the first version

All made before any model was run.

- Set the step limit to 30. The longest scripted solution needs 10 actions.
- Wrote down how refusals and network faults are counted.
- Added a player that clicks at random, to show how many mirror misses happen by chance.
- Added related work.
- After an independent review: added the significance tests, the Arabic layout estimate and the rule for
  comparing steps; made "earliest appointment" in `clinic-find` unambiguous; merged equal items in the cart;
  accepted Arabic-Indic digits everywhere; stamped every run with a version.
- Added Gemini, the grid for its points, and the aim check.
- Corrected five Arabic phrases after a second language check.
