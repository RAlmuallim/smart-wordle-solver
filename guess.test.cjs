const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const answers = require("./public/answers.js");

// Exercise the real input/submit handlers without a browser or server.
function element() {
  const el = { children: [], dataset: {}, style: {}, textContent: "", className: "", listeners: {} };
  const classes = new Set();
  el.classList = {
    add: (...names) => names.forEach(name => classes.add(name)),
    remove: (...names) => names.forEach(name => classes.delete(name)),
    toggle: (name, enabled) => enabled ? classes.add(name) : classes.delete(name)
  };
  el.append = child => el.children.push(child);
  el.replaceChildren = () => { el.children = []; };
  el.setAttribute = () => {};
  el.addEventListener = (name, handler) => { el.listeners[name] = handler; };
  el.querySelectorAll = () => el.children.flatMap(row => row.children);
  el.querySelector = selector => el.querySelectorAll().find(key => selector === `[data-key="${key.dataset.key}"]`);
  return el;
}

function createGame(storage = new Map(), random = 0) {
  const selectors = ["#board", "#keyboard", "#status", "#attempt-label", "#round-label", "#new-game",
    "#solver-method", "#run-solver", "#stop-solver", "#compare-solvers", "#solver-status", "#solver-log"];
  const elements = Object.fromEntries(selectors.map(selector => [selector, element()]));
  elements["#new-game"].id = "new-game";
  elements["#solver-method"].value = "entropy";
  let keydown;
  let focused;
  const workers = [];
  const context = vm.createContext({
    document: {
      querySelector: selector => elements[selector],
      createElement: element,
      addEventListener: (name, handler) => { if (name === "keydown") keydown = handler; }
    },
    sessionStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    Math: Object.assign(Object.create(Math), { random: () => random }),
    clearTimeout: () => {}, setTimeout: () => 1,
    Worker: class {
      constructor() { this.messages = []; workers.push(this); }
      postMessage(message) { this.messages.push(message); }
      terminate() { this.terminated = true; }
    }
  });
  for (const file of ["word-list.js", "answers.js", "solver-core.js", "app.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "public", file), "utf8"), context);
  }
  function press(key, target = focused) {
    let prevented = false;
    keydown({ key, target, preventDefault: () => { prevented = true; } });
    // Browsers activate a focused button on Enter unless default is prevented.
    if (key === "Enter" && !prevented) target?.listeners.click?.();
  }
  return {
    context, elements, press, workers,
    type: word => [...word].forEach(key => press(key)),
    newGame: () => { focused = elements["#new-game"]; focused.listeners.click(); }
  };
}

const storage = new Map();
const { context, elements, press, type, newGame } = createGame(storage);
assert.equal(vm.runInContext("WORDS.every(word => VALID_GUESSES.has(word))", context), true, "Every answer must be guessable");
for (const word of ["zzzzz", "aaaaa", "qwert"]) {
  type(word);
  press("Enter");
  assert.match(elements["#status"].textContent, /Not in word list/);
  assert.equal(elements["#attempt-label"].textContent, "GUESS 1 OF 6", "Invalid guesses must not consume attempts");
  assert.equal(elements["#board"].children[0].children.map(tile => tile.textContent).join(""), word, "Invalid guesses must remain editable");
  assert.equal(elements["#keyboard"].querySelectorAll().some(key => key.dataset.state), false);
  for (let i = 0; i < 5; i++) press("Backspace");
}
type("crane");
press("Enter");
assert.equal(elements["#attempt-label"].textContent, "GUESS 2 OF 6", "A real word must advance play");
assert.equal(elements["#status"].textContent, "Keep going");

newGame();
assert.equal(storage.get("wordle-solver-last-answer"), answers[1], "New word must exclude the previous answer");
type("crane");
press("Enter");
assert.equal(elements["#attempt-label"].textContent, "GUESS 2 OF 6", "Enter after New word must submit without resetting");
assert.equal(elements["#board"].children[0].children.map(tile => tile.textContent).join(""), "crane");
assert.equal(elements["#board"].children[1].children.map(tile => tile.textContent).join(""), "");

type("stone");
const cKey = elements["#keyboard"].querySelector('[data-key="C"]');
press("Enter", cKey);
assert.equal(elements["#attempt-label"].textContent, "GUESS 3 OF 6");
assert.equal(elements["#board"].children[2].children.map(tile => tile.textContent).join(""), "", "Enter must not also activate a focused letter key");

newGame();
press("Enter");
assert.equal(storage.get("wordle-solver-last-answer"), answers[1], "New word must remain Enter-accessible when there is no guess");
const refreshed = createGame(storage);
assert.equal(storage.get("wordle-solver-last-answer"), answers[0], "Refresh must select a different answer");
refreshed.type(answers[0]);
refreshed.press("Enter");
assert.equal(refreshed.elements["#attempt-label"].textContent, "ROUND COMPLETE");
const otherRandom = createGame(new Map(), 0.999);
otherRandom.type(answers[Math.floor(0.999 * answers.length)]);
otherRandom.press("Enter");
assert.equal(otherRandom.elements["#attempt-label"].textContent, "ROUND COMPLETE", "The random value must control answer selection");
const blockedStorage = { get() { throw Error("Storage blocked"); }, set() { throw Error("Storage blocked"); } };
const privateGame = createGame(blockedStorage);
privateGame.newGame();
assert.equal(privateGame.elements["#attempt-label"].textContent, "GUESS 1 OF 6");

const automatic = createGame();
automatic.elements["#run-solver"].listeners.click();
const worker = automatic.workers[0];
const request = worker.messages[0];
assert.deepEqual(Object.keys(request).sort(), ["history", "id", "method", "type"]);
assert.equal(JSON.stringify(request).includes("answer"), false, "The worker must not receive the hidden answer or storage");
worker.onmessage({data:{id:request.id,type:"recommend",turn:0,word:"crane",remaining:answers.length,decisionMs:1}});
assert.equal(automatic.elements["#attempt-label"].textContent,"GUESS 2 OF 6");
automatic.newGame();
assert.equal(worker.terminated,true,"Reset must terminate pending worker computation");
worker.onmessage({data:{id:request.id,type:"recommend",turn:1,word:"stone",remaining:5,decisionMs:1}});
assert.equal(automatic.elements["#attempt-label"].textContent,"GUESS 1 OF 6","Stale results must not change a new game");
automatic.elements["#run-solver"].listeners.click();
automatic.elements["#stop-solver"].listeners.click();
assert.equal(automatic.workers[1].terminated,true);
assert.equal(automatic.elements["#run-solver"].disabled,false);
const stoppedControl = automatic.elements["#stop-solver"];
stoppedControl.closest = () => true;
for (const letter of "crane") automatic.press(letter, stoppedControl);
automatic.press("Enter", stoppedControl);
assert.equal(automatic.elements["#attempt-label"].textContent,"GUESS 2 OF 6","Letters must still work after a solver control retained focus");
automatic.press("a", {tagName:"SELECT"});
assert.equal(automatic.elements["#board"].children[1].children.map(tile=>tile.textContent).join(""),"","Selecting a solver must not enter letters");
const focusedRun = automatic.elements["#run-solver"];
focusedRun.closest = () => true;
for (const letter of "stone") automatic.press(letter, focusedRun);
automatic.press("Enter", focusedRun);
assert.equal(automatic.elements["#attempt-label"].textContent,"GUESS 3 OF 6","A filled guess takes priority over a focused Run button");
console.log("Guess validation, random rounds, focused Enter, solver privacy, stop and reset: ok");
