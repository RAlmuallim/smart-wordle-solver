const fs = require("node:fs");
const path = require("node:path");
const core = require("../public/solver-core.js");
const answers = require("../public/answers.js");
const guesses = require("../public/word-list.js");
const output = path.join(__dirname, "../.solver-cache/training");
const solver = core.createSolver(answers, guesses);
const splits = core.splitAnswers(answers);
const random = core.seededRandom(73);
const metadata = { featureVersion: 1, dictionaryId: solver.dictionaryId, splitSeed: 42, splits, generatedGames: {}, rows: {} };
fs.mkdirSync(output, { recursive: true });

for (const [split, limit] of [["train", 512], ["validation", 64]]) {
  const featureRows = [];
  const targets = [];
  const seen = new Set();
  const games = splits[split].slice(0, limit);
  console.log(`Generating ${split}: ${games.length} teacher games`);
  for (let game = 0; game < games.length; game++) {
    const answer = games[game];
    const history = [];
    for (let turn = 0; turn < 6; turn++) {
      const result = solver.rank(history, "entropy", 6 - turn);
      const stateKey = result.candidates.join(",") + ":" + turn;
      if (result.candidates.length > 1 && !seen.has(stateKey)) {
        seen.add(stateKey);
        const state = core.featureState(result.candidates, answers.length, 6 - turn);
        const byWord = new Map(result.ranking.map(item => [item.word, item.value]));
        const selection = new Set(result.ranking.slice(0, 32).map(item => item.word));
        const possible = result.candidates.filter(word => byWord.has(word));
        const candidateSamples = Math.min(64, possible.length);
        for (let i = 0; i < candidateSamples; i++) {
          const index = Math.floor(random() * possible.length);
          selection.add(possible.splice(index, 1)[0]);
        }
        while (selection.size < Math.min(128, result.ranking.length)) {
          selection.add(result.ranking[Math.floor(random() * result.ranking.length)].word);
        }
        for (const word of selection) {
          featureRows.push(...core.features(word, state));
          targets.push(byWord.get(word) / Math.log2(result.candidates.length));
        }
      }
      const word = result.ranking[0].word;
      if (word === answer) break;
      history.push({ word, score: core.scoreGuess(word, answer) });
    }
    if ((game + 1) % 16 === 0 || game === games.length - 1) console.log(`${split}: ${game + 1}/${games.length}, ${targets.length} examples`);
  }
  const features = Float32Array.from(featureRows);
  const labels = Float32Array.from(targets);
  fs.writeFileSync(path.join(output, `${split}-features.f32`), Buffer.from(features.buffer));
  fs.writeFileSync(path.join(output, `${split}-targets.f32`), Buffer.from(labels.buffer));
  metadata.generatedGames[split] = games;
  metadata.rows[split] = targets.length;
}
fs.writeFileSync(path.join(output, "metadata.json"), JSON.stringify(metadata, null, 2));
console.log(`Saved training data to ${output}. Test answers were not simulated.`);
