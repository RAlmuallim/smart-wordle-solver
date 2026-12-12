const WordleBenchmark = (() => {
  function run(core, solver, answers, progress = () => {}) {
    const targets = core.splitAnswers(answers).test;
    const results = [];
    for (const method of ["entropy", "neural"]) {
      const cold = solver.recommend([], method).decisionMs;
      const games = [];
      let decisions = 0;
      let decisionMs = 0;
      for (let game = 0; game < targets.length; game++) {
        const answer = targets[game];
        const history = [];
        let solved = false;
        for (let turn = 0; turn < 6; turn++) {
          const move = solver.recommend(history, method);
          decisions++;
          decisionMs += move.decisionMs;
          history.push({ word: move.word, score: core.scoreGuess(move.word, answer) });
          if (move.word === answer) { solved = true; break; }
        }
        games.push({ answer, solved, guesses: history.length, words: history.map(move => move.word) });
        if ((game + 1) % 10 === 0 || game === targets.length - 1) progress({ method, completed: game + 1, total: targets.length });
      }
      const wins = games.filter(game => game.solved);
      results.push({ method, games: targets.length, wins: wins.length, failures: games.length - wins.length,
        winRate: wins.length / games.length, averageGuessesOnWins: wins.length ? wins.reduce((sum, game) => sum + game.guesses, 0) / wins.length : null,
        averageAttempts: games.reduce((sum, game) => sum + game.guesses, 0) / games.length,
        meanDecisionMs: decisionMs / decisions, coldStartMs: cold, details: games });
    }
    return { dictionaryId: solver.dictionaryId, splitSeed: 42, testAnswers: targets, timing: "Warm decisions; first-move computation reported separately. Includes filtering and ranking, excludes UI delay and model loading.",
      generatedAt: new Date().toISOString(), results };
  }
  return { run };
})();
if (typeof module !== "undefined") module.exports = WordleBenchmark;
