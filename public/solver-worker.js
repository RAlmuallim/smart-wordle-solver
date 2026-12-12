importScripts("answers.js", "word-list.js", "solver-core.js", "solver-benchmark.js");

let engine;
let modelError = "";
const ready = fetch("neural-model.json").then(response => {
  if (!response.ok) throw new Error("Neural model unavailable. Run the local training script first.");
  return response.json();
}).then(model => {
  engine = WordleCore.createSolver(ANSWERS, VALID_GUESSES, model);
  return model;
}).catch(error => {
  modelError = error.message;
  engine = WordleCore.createSolver(ANSWERS, VALID_GUESSES);
  return null;
});
// Build the feedback table and cache the opening move before the first click.
ready.then(() => engine.recommend([], "entropy"));

self.onmessage = async ({ data }) => {
  const { id, type, history, method } = data;
  try {
    const model = await ready;
    if ((method === "neural" || type === "benchmark") && !model) throw new Error(modelError);
    if (type === "recommend") {
      const move = engine.recommend(history, method);
      self.postMessage({ id, type, turn: history.length, ...move });
    } else if (type === "benchmark") {
      const report = WordleBenchmark.run(WordleCore, engine, ANSWERS, progress => self.postMessage({ id, type: "progress", ...progress }));
      report.modelTraining = model.training;
      self.postMessage({ id, type, report });
    } else throw new Error("Unknown solver task.");
  } catch (error) {
    self.postMessage({ id, type: "error", message: error.message });
  }
};
