/** Unigram / Bigram / Trigram language model with add-1 smoothing */
export class NGramModel {
  constructor() {
    this.uni = new Map();
    this.bi = new Map();
    this.tri = new Map();
    this.total = 0;
  }

  train(tokens) {
    this.uni.clear();
    this.bi.clear();
    this.tri.clear();
    this.total = 0;

    const list =
      tokens.length > 0
        ? tokens
        : [
            "int", "main", "(", ")", "{", "int", "x", "=", "0", ";", "while", "(", "x", "<", "5", ")", "{",
            "x", "=", "x", "+", "1", ";", "}", "return", "0", ";", "}",
            "for", "(", "i", "=", "0", ";", "i", "<", "10", ";", "i", "++", ")", "{", "cout", "<<", '"Hello"', ";", "}",
          ];

    let prev1 = null;
    let prev2 = null;
    for (const w of list) {
      this.uni.set(w, (this.uni.get(w) ?? 0) + 1);
      this.total++;
      if (prev1) {
        if (!this.bi.has(prev1)) this.bi.set(prev1, new Map());
        const m = this.bi.get(prev1);
        m.set(w, (m.get(w) ?? 0) + 1);
      }
      if (prev2 && prev1) {
        const k = `${prev2}\t${prev1}`;
        if (!this.tri.has(k)) this.tri.set(k, new Map());
        const m = this.tri.get(k);
        m.set(w, (m.get(w) ?? 0) + 1);
      }
      prev2 = prev1;
      prev1 = w;
    }
  }

  vocabSize() {
    return Math.max(1, this.uni.size);
  }

  smoothProb(count, denom) {
    const vocab = this.vocabSize();
    return (count + 1) / (denom + vocab);
  }

  unigramProb(w) {
    return this.smoothProb(this.uni.get(w) ?? 0, Math.max(1, this.total));
  }

  bigramProb(a, b) {
    const row = this.bi.get(a);
    let denom = 0;
    let count = 0;
    if (row) {
      for (const v of row.values()) denom += v;
      count = row.get(b) ?? 0;
    }
    return this.smoothProb(count, Math.max(1, denom));
  }

  trigramProb(a, b, c) {
    const row = this.tri.get(`${a}\t${b}`);
    let denom = 0;
    let count = 0;
    if (row) {
      for (const v of row.values()) denom += v;
      count = row.get(c) ?? 0;
    }
    return this.smoothProb(count, Math.max(1, denom));
  }

  probInContext(context, w, modelName) {
    if (modelName === "unigram") return this.unigramProb(w);
    if (modelName === "bigram") {
      if (!context.length) return this.unigramProb(w);
      return this.bigramProb(context[context.length - 1], w);
    }
    if (context.length >= 2) {
      return this.trigramProb(context[context.length - 2], context[context.length - 1], w);
    }
    if (context.length === 1) return this.bigramProb(context[0], w);
    return this.unigramProb(w);
  }

  predictNext(context, modelName, k = 8) {
    const preds = [];
    for (const w of this.uni.keys()) {
      const p = this.probInContext(context, w, modelName);
      preds.push({ token: w, probability: p, score: p });
    }
    preds.sort((a, b) => b.score - a.score);
    return preds.slice(0, k);
  }

  stats() {
    return {
      trainingTokens: this.total,
      unigramSize: this.uni.size,
      bigramSize: this.bi.size,
      trigramSize: this.tri.size,
    };
  }
}
