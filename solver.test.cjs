const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const core = require("./public/solver-core.js");
const answers = require("./public/answers.js");
const guesses = require("./public/word-list.js");

assert.equal(answers.length, 2309);
assert.ok(answers.every(word => guesses.has(word)));
assert.deepEqual(core.scoreGuess("allee", "apple"), ["exact", "present", "absent", "absent", "exact"]);
assert.deepEqual(core.scoreGuess("cider", "cider"), Array(5).fill("exact"));
const words = ["apple", "allee", "level", "eerie", "crane", "cider", "honey"];
const solver = core.createSolver(words, words);
for (const answer of words) {
  const history = [{word: "allee", score: core.scoreGuess("allee", answer)}];
  assert.ok(solver.remaining(history).includes(answer), "Feedback must never eliminate the true answer");
  for (const candidate of solver.remaining(history)) assert.deepEqual(core.scoreGuess("allee", candidate), history[0].score);
}
const tied = core.createSolver(["honey", "cider"], ["honey", "cider", "zzzzz"]);
assert.equal(tied.recommend([]).word, "cider", "Ties prefer a candidate, then alphabetical order");
assert.equal(tied.recommend([{word:"honey",score:core.scoreGuess("honey","cider")}]).word, "cider");
assert.throws(() => tied.recommend([], "neural"), /model unavailable/i);
assert.throws(() => tied.remaining([{word:"honey",score:Array(5).fill("wrong")}]), /valid tile states/);
assert.throws(() => tied.remaining([{word:"zzzzz",score:Array(5).fill("exact")}]), /No answers/);
const finalHistory = Array.from({length:5},()=>({word:"zzzzz",score:Array(5).fill("absent")}));
assert.ok(tied.rank(finalHistory,"entropy",1).ranking.every(item=>["cider","honey"].includes(item.word)));
const features = core.features("allee",core.featureState(words,words.length,4));
assert.equal(features.length,19);
assert.ok([...features].every(value=>Number.isFinite(value)&&value>=0&&value<=1));
const split = core.splitAnswers(answers);
assert.deepEqual(core.splitAnswers(answers), split);
assert.equal(new Set([...split.train,...split.validation,...split.test]).size, answers.length);
assert.ok(split.train.every(word=>!split.validation.includes(word)&&!split.test.includes(word)));
assert.ok(split.validation.every(word=>!split.test.includes(word)));
const metadataPath = path.join(__dirname,".solver-cache/training/metadata.json");
if (fs.existsSync(metadataPath)) {
  const metadata = JSON.parse(fs.readFileSync(metadataPath,"utf8"));
  assert.deepEqual(metadata.splits,split);
  for (const name of ["train","validation"]) {
    assert.ok(metadata.generatedGames[name].every(word=>split[name].includes(word)&&!split.test.includes(word)),"Teacher games must not use held-out targets");
  }
}

const modelPath = path.join(__dirname,"public/neural-model.json");
if (fs.existsSync(modelPath)) {
  const model = JSON.parse(fs.readFileSync(modelPath,"utf8"));
  core.validateModel(model,core.fingerprint(answers,[...guesses].sort()));
  const parityPath = path.join(__dirname,".solver-cache/training/parity.json");
  if (fs.existsSync(parityPath)) {
    const parity = JSON.parse(fs.readFileSync(parityPath,"utf8"));
    parity.inputs.forEach((input,index)=>assert.ok(Math.abs(core.predict(model,input)-parity.predictions[index])<0.00001,"JavaScript must match PyTorch inference"));
  } else console.log("Python parity samples unavailable; regenerate training data and model to check cross-runtime parity.");
  assert.throws(()=>core.validateModel({...model,dictionaryId:"invalid"},core.fingerprint(answers,[...guesses].sort())),/does not match/);
}
console.log("Solver scoring, filtering, ranking, split, features, and available model parity: ok");
