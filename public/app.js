const WORDS = typeof module !== "undefined" ? require("./answers.js") : ANSWERS;
const { scoreGuess } = typeof module !== "undefined" ? require("./solver-core.js") : WordleCore;

if (typeof module !== "undefined") module.exports = { scoreGuess };

if (typeof document !== "undefined") {
  const board = document.querySelector("#board");
  const keyboard = document.querySelector("#keyboard");
  const status = document.querySelector("#status");
  const attemptLabel = document.querySelector("#attempt-label");
  const roundLabel = document.querySelector("#round-label");
  const solverMethod = document.querySelector("#solver-method");
  const runButton = document.querySelector("#run-solver");
  const stopButton = document.querySelector("#stop-solver");
  const compareButton = document.querySelector("#compare-solvers");
  const solverStatus = document.querySelector("#solver-status");
  const solverLog = document.querySelector("#solver-log");
  const keyRows = ["QWERTYUIOP", "ASDFGHJKL", "↵ZXCVBNM⌫"];
  const keyRanks = { absent: 1, present: 2, exact: 3 };
  let answer;
  // Storage can be blocked; the game must still work without it.
  try { answer = sessionStorage.getItem("wordle-solver-last-answer"); } catch {}
  let guesses;
  let current;
  let finished;
  let worker = null;
  let taskId = 0;
  let running = false;
  let nextMoveTimer;

  function controls() {
    runButton.disabled = running || finished;
    stopButton.disabled = !running;
    compareButton.disabled = running;
    solverMethod.disabled = running;
    keyboard.querySelectorAll(".key").forEach(key => { key.disabled = running || finished; });
  }

  function stopSolver(message) {
    taskId++;
    clearTimeout(nextMoveTimer);
    worker?.terminate();
    worker = null;
    running = false;
    if (message) solverStatus.textContent = message;
    controls();
  }

  function showReport(report) {
    const body = document.querySelector("#benchmark-body");
    body.replaceChildren();
    for (const result of report.results) {
      const row = document.createElement("tr");
      for (const value of [result.method === "entropy" ? "Entropy" : "Neural-assisted", `${(result.winRate * 100).toFixed(1)}%`,
        result.averageGuessesOnWins?.toFixed(2) ?? "—", result.failures, `${result.meanDecisionMs.toFixed(1)} ms`, `${result.coldStartMs.toFixed(0)} ms`]) {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.append(cell);
      }
      body.append(row);
    }
    document.querySelector("#benchmark-caption").textContent = `${report.testAnswers.length} held-out answers · same six-attempt rules. Average guesses counts wins only; warm decision times exclude UI delay and model loading.`;
    document.querySelector("#benchmark-results").hidden = false;
  }

  function runSolver(type) {
    if (running || (type === "recommend" && finished)) return;
    const id = ++taskId;
    running = true;
    if (type === "recommend") {
      current = "";
      solverLog.replaceChildren();
      draw();
    }
    controls();
    solverStatus.textContent = type === "benchmark" ? "Comparing both solvers on held-out answers… You can stop at any time." : "Choosing a guess… The first move takes longer while feedback patterns are cached.";
    try {
      worker = new Worker("solver-worker.js");
      const sendMove = () => worker?.postMessage({ id, type, method: solverMethod.value, history: guesses.map(move => ({ word: move.word, score: [...move.score] })) });
      worker.onmessage = ({ data }) => {
        if (data.id !== taskId || !running) return;
        if (data.type === "error") { stopSolver(data.message); return; }
        if (data.type === "progress") {
          solverStatus.textContent = `${data.method === "entropy" ? "Entropy" : "Neural-assisted"}: ${data.completed} / ${data.total} test games`;
          return;
        }
        if (data.type === "benchmark") {
          showReport(data.report);
          stopSolver("Comparison complete. Timings vary by computer.");
          return;
        }
        if (data.type !== "recommend" || data.turn !== guesses.length) return;
        if (!VALID_GUESSES.has(data.word) || guesses.some(move => move.word === data.word)) {
          stopSolver("Solver returned an invalid move. Start a new game to try again.");
          return;
        }
        current = data.word;
        submit();
        const entry = document.createElement("li");
        entry.textContent = `${data.word.toUpperCase()} · ${data.remaining.toLocaleString()} possible before guess · ${data.decisionMs.toFixed(1)} ms`;
        solverLog.append(entry);
        if (finished) stopSolver(guesses.at(-1).word === answer ? `Solved in ${guesses.length} guesses.` : "Six guesses used. Try another round.");
        else {
          solverStatus.textContent = "Reading the feedback and choosing the next guess…";
          nextMoveTimer = setTimeout(sendMove, 400);
        }
      };
      worker.onerror = () => { if (id === taskId) stopSolver("Could not load the solver. Restart the local server and refresh."); };
      sendMove();
    } catch (error) {
      stopSolver(`Could not start the solver: ${error.message}`);
    }
  }

  function draw() {
    board.replaceChildren();
    for (let row = 0; row < 6; row++) {
      const rowEl = document.createElement("div");
      rowEl.className = "row";
      rowEl.setAttribute("role", "row");
      for (let col = 0; col < 5; col++) {
        const tile = document.createElement("div");
        const letter = guesses[row]?.word[col] || (row === guesses.length ? current[col] : "") || "";
        tile.className = `tile${letter ? " filled" : ""}`;
        tile.textContent = letter;
        tile.setAttribute("role", "gridcell");
        tile.setAttribute("aria-label", `Row ${row + 1}, column ${col + 1}${letter ? `, ${letter}` : ""}`);
        if (guesses[row]) {
          const state = guesses[row].score[col];
          tile.classList.add(state);
          tile.setAttribute("aria-label", `${letter}, ${state === "exact" ? "correct position" : state === "present" ? "wrong position" : "not in word"}`);
        }
        rowEl.append(tile);
      }
      board.append(rowEl);
    }
    attemptLabel.textContent = finished ? "ROUND COMPLETE" : `GUESS ${guesses.length + 1} OF 6`;
  }

  function setStatus(message, strong = false) {
    status.textContent = message;
    status.classList.toggle("strong", strong);
  }

  function updateKeys(word, score) {
    [...word].forEach((letter, i) => {
      const key = keyboard.querySelector(`[data-key="${letter.toUpperCase()}"]`);
      const oldState = key.dataset.state;
      if (!oldState || keyRanks[score[i]] > keyRanks[oldState]) {
        key.classList.remove("absent", "present", "exact");
        key.classList.add(score[i]);
        key.dataset.state = score[i];
      }
    });
  }

  function submit() {
    if (current.length !== 5) {
      setStatus("Five letters, please");
      const row = board.children[guesses.length];
      row.classList.remove("shake");
      void row.offsetWidth;
      row.classList.add("shake");
      return;
    }
    if (!VALID_GUESSES.has(current)) {
      setStatus("Not in word list. Try another word.");
      return;
    }
    const score = scoreGuess(current, answer);
    const won = current === answer;
    guesses.push({ word: current, score });
    updateKeys(current, score);
    current = "";
    finished = won || guesses.length === 6;
    draw();
    if (won) setStatus(guesses.length === 1 ? "Impossible. First try!" : `Lovely — solved in ${guesses.length}.`, true);
    else if (finished) setStatus(`The word was ${answer.toUpperCase()}.`, true);
    else setStatus("Keep going");
    controls();
  }

  function press(key) {
    if (finished || running) return;
    if (key === "ENTER") submit();
    else if (key === "BACKSPACE") {
      current = current.slice(0, -1);
      draw();
    } else if (/^[A-Z]$/.test(key) && current.length < 5) {
      current += key.toLowerCase();
      draw();
    }
  }

  function reset() {
    stopSolver();
    const choices = WORDS.filter(word => word !== answer);
    answer = choices[Math.floor(Math.random() * choices.length)];
    try { sessionStorage.setItem("wordle-solver-last-answer", answer); } catch {}
    guesses = [];
    current = "";
    finished = false;
    keyboard.querySelectorAll(".key").forEach(key => {
      key.classList.remove("absent", "present", "exact");
      delete key.dataset.state;
    });
    roundLabel.textContent = "FRESH PUZZLE";
    setStatus("Type a five-letter word");
    solverStatus.textContent = `${WORDS.length.toLocaleString()} possible answers. Choose a solver, then run a game.`;
    solverLog.replaceChildren();
    draw();
    controls();
  }

  keyRows.forEach(keys => {
    const row = document.createElement("div");
    row.className = "key-row";
    [...keys].forEach(letter => {
      const key = document.createElement("button");
      const value = letter === "↵" ? "ENTER" : letter === "⌫" ? "BACKSPACE" : letter;
      key.className = `key${value.length > 1 ? " wide" : ""}`;
      key.type = "button";
      key.dataset.key = letter;
      key.textContent = letter === "↵" ? "ENTER" : letter === "⌫" ? "DELETE" : letter;
      key.setAttribute("aria-label", value === "BACKSPACE" ? "Delete letter" : value);
      key.addEventListener("click", () => press(value));
      row.append(key);
    });
    keyboard.append(row);
  });

  document.addEventListener("keydown", event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key.toUpperCase();
    if (event.target?.tagName === "SELECT" || (key === "ENTER" && !current && !event.target?.disabled && event.target?.closest?.(".solver-tools"))) return;
    if (key === "ENTER" && event.target?.id === "new-game" && !current) return;
    if (key === "ENTER" || key === "BACKSPACE" || /^[A-Z]$/.test(key)) {
      // Enter must not also click the button that retained focus.
      event.preventDefault();
      press(key);
    }
  });
  document.querySelector("#new-game").addEventListener("click", () => reset());
  runButton.addEventListener("click", () => runSolver("recommend"));
  stopButton.addEventListener("click", () => stopSolver("Stopped. You can continue playing or run the solver again."));
  compareButton.addEventListener("click", () => runSolver("benchmark"));
  reset();
}
