# Wordle Solver

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The project owner is building and using the game locally on Windows. Any wider audience is undecided.

## Product Purpose

Build an AI Wordle solver. The first milestone is a working Wordle-style game that provides the foundation for that solver. The game is a development step toward the larger product, rather than the entire product.

The playable game now supports an entropy baseline and a locally trained neural-assisted solver, with six-turn evaluation on the same held-out words.

## Operating Context

- The user prefers running the project locally on their own machine.
- The current implementation uses plain HTML, CSS, and JavaScript in `public/`, served by a dependency-free Node.js server at `http://127.0.0.1:4173`.
- `Start Fivefold.cmd` is the Windows launcher. Its command window owns the server lifetime.
- Announce commands and their purpose before executing them. Do not silently start servers, open browsers, or interact with the user's apps. Let the user control when the game runs.
- A private hosted copy exists from earlier development. Local operation is the current preference; further publication requires a user request.

## Capabilities and Constraints

Current implementation, documented from the source:

- Guess a five-letter English answer in up to six attempts.
- Support physical keyboard and on-screen keyboard input, including submission and deletion.
- Distinguish exact matches, letters in another position, and absent letters; account for repeated letters.
- Show immediate submission feedback, win/loss messages, and a new-word action.
- Choose a random answer on every page load and new round. Exclude the previous answer; remember it in session storage to prevent immediate repeats on refresh when storage is available.
- Validate guesses against a bundled five-letter Wordle word list. Invalid guesses stay editable and do not consume an attempt. Validation runs locally.
- Keep round state in memory. Refreshing resets play; statistics, streaks, and saved progress are not implemented.
- Use a bundled corpus of 2,309 possible answers and 14,855 valid guesses, with provenance in DATA_SOURCES.md.
- Run either an entropy solver or a trained 19 → 64 → 32 → 1 neural information-gain estimator. Both filter candidates using exact tile feedback, without receiving the hidden game answer.
- Run, stop, or reset autoplay; computation runs in a cancellable Web Worker. The move log shows each guess, the candidates before it, and decision time.
- Compare both methods on the identical seed-42 held-out set of 231 answers. The six-attempt benchmark reports wins, guesses per win, failures, and first/warm decision times.
- Training is local CPU PyTorch in an isolated environment. Exported weights ship with the app; normal play needs only Node.js, not Python or a cloud service.

## Evidence on Hand

- `public/index.html`: existing game screen and instructions; the current game name is Fivefold.
- `public/app.js`: game state, solver controls, cancellation, and input handling.
- `public/solver-core.js`: shared repeated-letter scoring, exact candidate filtering, entropy ranking, neural features, and browser inference.
- `public/solver-worker.js`: background solver work; receives public history only.
- `tools/generate-training.cjs`, `tools/train.py`, and `public/neural-model.json`: reproducible supervised training and exported weights.
- `public/word-list.js` and `public/word-list.LICENSE`: bundled guess dictionary and its MIT license, sourced from tabatkins/wordle-list.
- `public/styles.css`: existing responsive interface, focus states, and reduced-motion support.
- `server.cjs` and `Start Fivefold.cmd`: local execution workflow.
- `score.test.cjs`: scoring assertions, including a repeated-letter case. These do not establish that the complete browser workflow works.
- The user has reported failed Enter-key submissions and port conflicts. Reliable input and clear server ownership matter for the current milestone.
- `public/benchmark-results.json`: measured local test results, 231/231 wins for each method; entropy 3.42 guesses per win, neural-assisted 3.77. These results apply to the bundled held-out set, not every possible dictionary or official puzzle.
- `guess.test.cjs` and `solver.test.cjs`: input regressions, worker privacy/cancellation, filtering, deterministic splits, model compatibility, and available Python/JavaScript parity checks. README.md documents reproduction and runtime limits.

## Product Principles

1. Establish a reliable playable game before building the AI solver.
2. Make submission feedback prompt, correct, and understandable.
3. Preserve simple local execution and explicit user control over running processes.
4. Keep the solver blind to the selected answer and compare methods on identical held-out games. Report measured results without assuming neural networks are stronger.

## Open Decisions

- Intended users beyond the project owner.
- Future model improvements and performance targets beyond the current baseline comparison.
- Whether to adopt a different answer corpus or official schedule in a later milestone.
- Whether Fivefold remains the game name or becomes part of the solver's identity.
