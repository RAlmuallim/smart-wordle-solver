# Smart Wordle Solver

A local five-letter word game with two automatic solvers: an information-theory baseline and a small neural model trained to estimate its information-gain scores. The game ships with trained weights, so Python is **not** required to play or compare solvers.

## Play locally

Double-click `Start Wordle Solver.cmd`, or run `npm start` (or `node server.cjs`) and open http://127.0.0.1:4173. Keep the server window open while playing; press Ctrl+C in that window to stop it. If the port is occupied, use or stop the original server instead of launching another copy.

Choose a solver and click **Run solver**. **Stop** keeps guesses already made so you can continue manually. **New word** cancels any pending computation and starts a fresh random puzzle. Human input is disabled during autoplay. The worker builds the feedback-pattern cache in the background as soon as the page loads, so the first entropy move is ready by the time you click; calculations run in a Web Worker so the page stays responsive.

**Compare both solvers** plays the same 231 held-out answers with each method. It runs locally, reports progress, and can be stopped. Results include win rate, guesses per win, failures, average warm decision time, and first-decision time. Timing excludes the display pause and model download; results depend on your machine. The comparison leaves the current game intact.

## Results

Benchmark on the 231 held-out test answers (`npm run benchmark`, Node.js, 2026-12-12). Full per-game data: `public/benchmark-results.json`.

| Solver | Wins | Avg guesses | Warm move | First move |
|---|---|---|---|---|
| Entropy | 231 / 231 | **3.42** | 8.5 ms | 2.3 s |
| Neural-assisted | 231 / 231 | 3.45 | 34.9 ms | **80 ms** |

Guesses needed per game:

| Solver | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|
| Entropy | 6 | 127 | 92 | 6 | 0 |
| Neural-assisted | 6 | 122 | 95 | 8 | 0 |

Both open with `tarse`. Timings depend on the machine.

## What the solvers know

Both receive only public guess/feedback history, the common-answer corpus, and the valid-guess dictionary. Neither receives the selected game answer or session storage. The simulator alone scores guesses against a secret answer.

- **Entropy:** filter candidates with the shared repeated-letter scorer; maximize Shannon entropy over all unplayed legal guesses. Ties prefer a remaining answer, then alphabetical order.
- **Neural-assisted search:** the same exact filtering plus a 19 → 64 → 32 → 1 ReLU network that predicts normalized information gain. The network shortlists its top 50 guesses (plus every remaining answer once 50 or fewer are left), then exact entropy picks among them. This is supervised imitation, not reinforcement learning or an unrestricted neural policy.
- Both guess the sole candidate directly and choose a remaining candidate on the final attempt. Both know the same public answer universe, including possible test answers; test games and their feedback labels are excluded from training.
- Feature order: five positional frequencies, five presence frequencies, five repeated-letter occurrence supports, unique letters/5, candidate flag, normalized log candidate count, attempts remaining/6.
- The answer corpus contains 2,309 words; the broader guess dictionary contains 14,855. See `DATA_SOURCES.md` for provenance. No claim is made about the current official Wordle answer schedule.

## Reproduce training

Training needs Node.js and Python 3.12. Create an isolated environment if `.venv` is absent, then install the pinned CPU dependencies:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-training.txt
node tools/generate-training.cjs
.\.venv\Scripts\python.exe tools/train.py
node solver.test.cjs
node tools/benchmark.cjs
```

The deterministic seed-42 answer split is 80% training, 10% validation, and the remainder testing. Data generation simulates 512 training targets and 64 validation targets, sampling entropy-ranked, remaining-answer, and random legal guesses at each distinct public state. It does not simulate test targets. Training uses Adam (learning rate .001), MSE, batches of 1,024, at most 50 epochs, and early stopping after eight unimproved validation epochs. The best validation model is exported to `public/neural-model.json`; its metadata records counts, versions, and validation loss. Generated data and parity fixtures stay in ignored `.solver-cache/`.

`tools/benchmark.cjs` writes the complete per-answer comparison to `public/benchmark-results.json`. It records the fixed held-out set and dictionary fingerprint. The browser's Compare button runs the same simulator and engine rather than showing invented results.

The shipped model's measured 231-word test: both solvers won every game; entropy averaged 3.42 guesses and neural-assisted search 3.45. On this machine, warm decisions averaged about 8 ms and 35 ms respectively in Node.js; neural's first move takes about 80 ms against entropy's 2.3 s, because it needs feedback patterns for only its shortlist. These are measurements on this corpus, not a guarantee for other words or computers.

## Checks

```powershell
npm test
```

The checks cover repeated-letter scoring, dictionary validation, refresh/random rounds, focused Enter behavior, worker privacy and cancellation, candidate filtering, tie-breaking, data splits, and JavaScript/PyTorch parity. If training-cache parity fixtures are absent, the solver test validates the shipped model shape and fingerprint and skips only the Python parity samples.

## Limits

Entropy is a one-step information heuristic, not a guarantee of a globally optimal six-turn policy. Neural score approximation can lose playing strength; use the measured comparison rather than assuming the neural model is stronger or faster. Changing either word list requires regenerating data, retraining, and rerunning the benchmark; incompatible models are rejected. No cloud service, API key, GPU, or training-on-launch is required.
