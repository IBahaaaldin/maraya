# Maraya (مرايا)

**Can AI agents use Arabic websites? If not, is it the language or the layout?**

[**Try it live**](https://ibahaaaldin.github.io/maraya/) · [**Test your own model**](https://ibahaaaldin.github.io/maraya/live.html) · [Experiment design](docs/DESIGN.md)

![One booking task done in four versions of the same clinic site at once. The pointers in the left and right versions move as mirror images.](docs/media/demo.gif)

An Arabic site differs from an English one in two ways: the words are Arabic, and the whole page is mirrored.
"Next" points left, sliders fill from the right, calendars start on the right. When an agent fails on such a
site, you cannot tell which change broke it, because the two always come together.

Maraya (Arabic for "mirrors") builds the same site four times and changes one thing at a time:

|             | Left to right          | Right to left         |
| ----------- | ---------------------- | --------------------- |
| **English** | the usual English site | English, mirrored     |
| **Arabic**  | Arabic, not mirrored   | the usual Arabic site |

## Results

One model so far: **Gemini 3.5 Flash-Lite**, 20 tasks in four versions, one attempt each (80 runs, December 2026).
It passed 74 of 80.

| Tasks passed | Left to right | Right to left |
| ------------ | ------------- | ------------- |
| **English**  | 20 of 20      | 17 of 20      |
| **Arabic**   | 18 of 20      | 19 of 20      |

**No reliable effect on success, from language or from layout.** Arabic changed the success rate by 0 points (95%
interval -12.5 to +12.5) and the mirrored layout by -5 points (-17.5 to +7.5). Both have p = 1.0 after correction.
Twenty tasks and one attempt can only show large effects, so this does not prove that there is none.

**The mirrored pages did draw clicks to the wrong side.** Mirror misses were 0 of 213 clicks on left-to-right pages
and 37 of 312 on right-to-left pages. Of those 37, 28 were aimed at where a "previous" or "next" arrow would be if
the page were not mirrored. They all come from 4 of the 20 tasks, and the design set no test for this measure, so
treat it as an observation to follow up.

A player that clicks at random passes 0 of 80 runs, and about 4% of its clicks count as mirror misses.

The [design](docs/DESIGN.md) was written before any model was run. Every run can be replayed on the
[website](https://ibahaaaldin.github.io/maraya/).

## What is in it

- **Four sites**: a shop, a clinic, a government portal and a bank, each in all four versions.
- **Twenty tasks**, such as "Move your dentist appointment to 7 January 2027 at 16:00".
- **Grading by code.** The saved data must match the correct answer exactly. One extra item is a failure.
- **Mirror misses**: clicks that hit nothing, where the same point on the other side of the page would have
  hit a control. They catch some of the clicks an agent makes as if the page were not
  mirrored. A click that lands on a different control is not counted.
- **Replays** of every run, rebuilt from the recorded actions on the real site.

The agent sees screenshots only. Its instructions never mention Arabic or direction.

## Can you trust the test?

The test suite checks the benchmark itself, on every task:

- Every control in a mirrored page is the exact reflection of its twin, at every step.
- A scripted player finishes every task in every version with a real mouse and keyboard.
- Doing nothing fails.
- A replay ends with exactly the same data as the run.

## Test your own model in the browser

On [this page](https://ibahaaaldin.github.io/maraya/live.html) you add your own Gemini or Claude key and watch the
model do a task. The key goes only from your browser to Google or Anthropic. It is not saved, and this project has
no server that could receive it. The page's security policy blocks connections to anyone else.

One run there is a demonstration, not a score. A web page has no real mouse, so the page imitates one, and the
picture is drawn by the page itself. Use the benchmark below to measure a model.

## Run it

You need Node 22.18 or newer.

```bash
npm install
npx playwright install chromium
npm run dev
```

Test a model:

```bash
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
npm run bench -- --model claude-haiku-5-5 --reps 3 --budget 5
```

Everyone uses their own key. For a Gemini model, put `GEMINI_API_KEY=your-key` in a file called `.env`, which git
ignores. First check that the model clicks where
it means to:

```bash
npm run bench -- --model gemini-helium --aim
```

Any service with an OpenAI-style chat endpoint works too, including models on your own computer:

```bash
MARAYA_BASE_URL=http://localhost:11434/v1 npm run bench -- --model your-model
```

Each finished run is one file in `results/`. Run the same command again to continue where it stopped. The
budget counts everything a model has cost so far, but runs already in progress still finish, and it works only
for models with a known price. Set a spending limit with the provider too. Runs from different versions of the
benchmark are never mixed.

`npm run check` runs the linter, the type checker and all tests. To use your installed Chrome instead of the
downloaded one, set `MARAYA_BROWSER=chrome`.

## How it is built

| Folder        | What it does                                                               |
| ------------- | -------------------------------------------------------------------------- |
| `src/sites`   | The four sites. Each is a pure function from actions to data, plus a view. |
| `src/harness` | Runs an agent in a real browser, grades it, and computes the statistics.   |
| `src/report`  | The website.                                                               |
| `test`        | Checks on the sites, the harness and the website.                          |

The page is drawn from the data alone and the data comes from the list of actions alone. That is why a replay
is exact and needs no video. Direction comes from one `dir` attribute: the styles never say left or right,
apart from one pair of text alignment rules for each direction.

## Limits

The sites are small and tidy, so gaps on real Arabic sites may be larger. Twenty tasks can only show large
effects, so every effect comes with its 95% interval and a test against chance. Dialects and Arabic-Indic digits are not covered.

## Licence

[MIT](LICENSE). All shops, people and money on the test sites are invented.
