const WORDS = [
  "amber", "beach", "bloom", "brave", "charm", "cider", "climb", "coral", "crane", "dream",
  "earth", "flame", "flint", "frost", "grace", "grain", "grove", "honey", "ivory", "jolly",
  "lemon", "light", "maple", "mirth", "ocean", "olive", "pearl", "petal", "piano", "pride",
  "quilt", "raven", "river", "robin", "shore", "spark", "spice", "stone", "tiger", "toast",
  "ultra", "vivid", "waltz", "whale", "wheat", "world", "youth", "zesty"
];

function scoreGuess(guess, answer) {
  const result = Array(5).fill("absent");
  const remaining = {};
  for (let i = 0; i < 5; i++) {
    if (guess[i] === answer[i]) result[i] = "exact";
    else remaining[answer[i]] = (remaining[answer[i]] || 0) + 1;
  }
  for (let i = 0; i < 5; i++) {
    if (result[i] !== "exact" && remaining[guess[i]]) {
      result[i] = "present";
      remaining[guess[i]]--;
    }
  }
  return result;
}

if (typeof module !== "undefined") module.exports = { scoreGuess };

if (typeof document !== "undefined") {
  const board = document.querySelector("#board");
  const keyboard = document.querySelector("#keyboard");
  const status = document.querySelector("#status");
  const attemptLabel = document.querySelector("#attempt-label");
  const roundLabel = document.querySelector("#round-label");
  const keyRows = ["QWERTYUIOP", "ASDFGHJKL", "↵ZXCVBNM⌫"];
  const keyRanks = { absent: 1, present: 2, exact: 3 };
  let answer;
  let guesses;
  let current;
  let finished;

  function dailyWord() {
    const days = Math.floor(Date.now() / 86400000);
    return WORDS[days % WORDS.length];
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
          tile.classList.add("reveal", state);
          tile.style.animationDelay = `${col * 80}ms`;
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
      const key = keyboard.querySelector(`[data-key="${letter}"]`);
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
  }

  function press(key) {
    if (finished) return;
    if (key === "ENTER") submit();
    else if (key === "BACKSPACE") {
      current = current.slice(0, -1);
      draw();
    } else if (/^[A-Z]$/.test(key) && current.length < 5) {
      current += key.toLowerCase();
      draw();
    }
  }

  function reset(random = false) {
    answer = random ? WORDS[Math.floor(Math.random() * WORDS.length)] : dailyWord();
    guesses = [];
    current = "";
    finished = false;
    keyboard.querySelectorAll(".key").forEach(key => {
      key.classList.remove("absent", "present", "exact");
      delete key.dataset.state;
    });
    roundLabel.textContent = random ? "FRESH PUZZLE" : "TODAY’S PUZZLE";
    setStatus("Type a five-letter word");
    draw();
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
    press(event.key.toUpperCase());
  });
  document.querySelector("#new-game").addEventListener("click", () => reset(true));
  reset();
}
