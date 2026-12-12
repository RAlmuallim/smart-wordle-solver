const WordleCore = (() => {
  const STATES = ["absent", "present", "exact"];
  const POWERS = [1, 3, 9, 27, 81];
  const NEURAL_SHORTLIST = 50;
  const encode = word => Uint8Array.from(word, letter => letter.charCodeAt(0) - 97);

  function pattern(guess, answer) {
    let exact = 0;
    let used = 0;
    let code = 0;
    for (let i = 0; i < 5; i++) {
      if (guess[i] === answer[i]) {
        exact |= 1 << i;
        used |= 1 << i;
        code += 2 * POWERS[i];
      }
    }
    for (let i = 0; i < 5; i++) {
      if (exact & (1 << i)) continue;
      for (let j = 0; j < 5; j++) {
        if (!(used & (1 << j)) && guess[i] === answer[j]) {
          used |= 1 << j;
          code += POWERS[i];
          break;
        }
      }
    }
    return code;
  }

  function scoreGuess(guess, answer) {
    const code = pattern(encode(guess), encode(answer));
    return POWERS.map(power => STATES[Math.floor(code / power) % 3]);
  }

  function scoreCode(score) {
    if (!Array.isArray(score) || score.length !== 5 || score.some(state => !STATES.includes(state))) {
      throw new Error("Feedback must contain five valid tile states.");
    }
    return score.reduce((code, state, i) => code + STATES.indexOf(state) * POWERS[i], 0);
  }

  function fingerprint(answers, guesses) {
    let hash = 2166136261;
    for (const char of answers.join(",") + "|" + guesses.join(",")) {
      hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
    }
    return hash.toString(16).padStart(8, "0");
  }

  function seededRandom(seed = 42) {
    return () => {
      seed |= 0;
      seed = seed + 0x6d2b79f5 | 0;
      let value = Math.imul(seed ^ seed >>> 15, 1 | seed);
      value = value + Math.imul(value ^ value >>> 7, 61 | value) ^ value;
      return ((value ^ value >>> 14) >>> 0) / 4294967296;
    };
  }

  function splitAnswers(answers) {
    const words = [...answers].sort();
    const random = seededRandom();
    for (let i = words.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [words[i], words[j]] = [words[j], words[i]];
    }
    const trainEnd = Math.floor(words.length * .8);
    const validationEnd = Math.floor(words.length * .9);
    return { train: words.slice(0, trainEnd), validation: words.slice(trainEnd, validationEnd), test: words.slice(validationEnd) };
  }

  function featureState(candidates, answerCount, attemptsLeft) {
    const positions = new Float64Array(130);
    const presence = new Float64Array(26);
    const support = new Float64Array(130);
    for (const word of candidates) {
      const counts = new Uint8Array(26);
      for (let i = 0; i < 5; i++) {
        const letter = word.charCodeAt(i) - 97;
        positions[i * 26 + letter]++;
        counts[letter]++;
      }
      for (let letter = 0; letter < 26; letter++) {
        if (counts[letter]) presence[letter]++;
        for (let count = 0; count < counts[letter]; count++) support[letter * 5 + count]++;
      }
    }
    for (const array of [positions, presence, support]) {
      for (let i = 0; i < array.length; i++) array[i] /= candidates.length;
    }
    return { positions, presence, support, candidates: new Set(candidates), size: Math.log2(candidates.length) / Math.log2(Math.max(2, answerCount)), attempts: attemptsLeft / 6 };
  }

  function features(word, state) {
    const result = new Float32Array(19);
    const counts = new Uint8Array(26);
    let unique = 0;
    for (let i = 0; i < 5; i++) {
      const letter = word.charCodeAt(i) - 97;
      if (!counts[letter]) unique++;
      const occurrence = counts[letter]++;
      result[i] = state.positions[i * 26 + letter];
      result[5 + i] = state.presence[letter];
      result[10 + i] = state.support[letter * 5 + occurrence];
    }
    result[15] = unique / 5;
    result[16] = state.candidates.has(word) ? 1 : 0;
    result[17] = state.size;
    result[18] = state.attempts;
    return result;
  }

  function validateModel(model, dictionaryId) {
    if (model?.featureVersion !== 1 || model.dictionaryId !== dictionaryId || model.layers?.length !== 3) {
      throw new Error("The neural model does not match these word lists. Retrain it locally.");
    }
    const sizes = [19, 64, 32, 1];
    model.layers.forEach((layer, index) => {
      if (layer.weights?.length !== sizes[index + 1] || layer.bias?.length !== sizes[index + 1] ||
          layer.weights.some(row => row.length !== sizes[index] || row.some(value => !Number.isFinite(value))) ||
          layer.bias.some(value => !Number.isFinite(value))) throw new Error("Invalid neural model weights.");
    });
  }

  function predict(model, input) {
    let values = input;
    for (let i = 0; i < model.layers.length; i++) {
      const layer = model.layers[i];
      const next = new Float64Array(layer.bias.length);
      for (let row = 0; row < next.length; row++) {
        let value = layer.bias[row];
        for (let col = 0; col < values.length; col++) value += layer.weights[row][col] * values[col];
        next[row] = i < model.layers.length - 1 ? Math.max(0, value) : value;
      }
      values = next;
    }
    return values[0];
  }

  function createSolver(answerWords, guessWords, model = null) {
    const answers = [...answerWords].sort();
    const guesses = [...guessWords].sort();
    if (!answers.length || !guesses.length || [...answers, ...guesses].some(word => !/^[a-z]{5}$/.test(word))) {
      throw new Error("Solver dictionaries must contain five-letter lowercase words.");
    }
    const guessIndex = new Map(guesses.map((word, index) => [word, index]));
    if (answers.some(word => !guessIndex.has(word))) throw new Error("Every answer must be a valid guess.");
    const answerCodes = answers.map(encode);
    const guessCodes = guesses.map(encode);
    const dictionaryId = fingerprint(answers, guesses);
    if (model) validateModel(model, dictionaryId);
    const patterns = new Map();
    const opening = new Map();
    const nLogN = Float64Array.from({ length: answers.length + 1 }, (_, n) => n ? n * Math.log2(n) : 0);

    function patternsFor(index) {
      if (!patterns.has(index)) patterns.set(index, Uint8Array.from(answerCodes, answer => pattern(guessCodes[index], answer)));
      return patterns.get(index);
    }

    function remaining(history) {
      let indices = answers.map((_, index) => index);
      for (const move of history) {
        if (!guessIndex.has(move.word)) throw new Error("History contains an invalid guess.");
        const expected = scoreCode(move.score);
        const row = patternsFor(guessIndex.get(move.word));
        indices = indices.filter(index => row[index] === expected);
      }
      if (!indices.length) throw new Error("No answers match the supplied feedback.");
      return indices;
    }

    function rank(history, method = "entropy", attemptsLeft = 6) {
      const started = performance.now();
      if (!Array.isArray(history) || history.length >= 6 || attemptsLeft !== 6 - history.length) throw new Error("Invalid turn history.");
      if (!["entropy", "neural"].includes(method)) throw new Error("Unknown solver.");
      if (method === "neural" && !model) throw new Error("Neural model unavailable. Run the local training script first.");
      const indices = remaining(history);
      const candidates = indices.map(index => answers[index]);
      const candidateSet = new Set(candidates);
      const played = new Set(history.map(move => move.word));
      if (!history.length && opening.has(method)) return { ...opening.get(method), decisionMs: performance.now() - started };
      const state = method === "neural" ? featureState(candidates, answers.length, attemptsLeft) : null;
      const histogram = new Uint16Array(243);
      const entropy = index => {
        histogram.fill(0);
        const row = patternsFor(index);
        for (const candidate of indices) histogram[row[candidate]]++;
        let value = Math.log2(indices.length);
        for (const count of histogram) value -= nLogN[count] / indices.length;
        return value;
      };
      let pool = [];
      for (let index = 0; index < guesses.length; index++) {
        const word = guesses[index];
        if (played.has(word) || ((candidates.length === 1 || attemptsLeft === 1) && !candidateSet.has(word))) continue;
        pool.push(index);
      }
      // Neural: the model shortlists the top NEURAL_SHORTLIST guesses, then exact entropy picks among them.
      if (method === "neural") {
        const scored = pool.map(index => ({ index, score: predict(model, features(guesses[index], state)) }));
        scored.sort((a, b) => b.score - a.score);
        const shortlist = new Set(scored.slice(0, NEURAL_SHORTLIST).map(item => item.index));
        // Few answers left: also consider each of them, so a winning guess is never pruned.
        if (indices.length <= NEURAL_SHORTLIST) for (const item of scored) if (candidateSet.has(guesses[item.index])) shortlist.add(item.index);
        pool = [...shortlist];
      }
      const ranking = pool.map(index => ({ word: guesses[index], value: entropy(index) }));
      ranking.sort((a, b) => Math.abs(b.value - a.value) > 1e-9 ? b.value - a.value :
        Number(candidateSet.has(b.word)) - Number(candidateSet.has(a.word)) || a.word.localeCompare(b.word));
      if (!ranking.length) throw new Error("No unplayed guesses remain.");
      const result = { candidates, ranking, decisionMs: performance.now() - started };
      if (!history.length) opening.set(method, result);
      return result;
    }

    function recommend(history, method = "entropy") {
      const result = rank(history, method, 6 - history.length);
      return { word: result.ranking[0].word, remaining: result.candidates.length, decisionMs: result.decisionMs,
        informationGain: method === "entropy" ? result.ranking[0].value : null };
    }

    return { rank, recommend, dictionaryId, remaining: history => remaining(history).map(index => answers[index]) };
  }

  return { scoreGuess, scoreCode, fingerprint, seededRandom, splitAnswers, featureState, features, predict, validateModel, createSolver };
})();
if (typeof module !== "undefined") module.exports = WordleCore;
