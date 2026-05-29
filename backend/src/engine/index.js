import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { NGramModel } from "./ngram.js";
import { tokenize } from "./tokenizer.js";
import { parse } from "./parser.js";
import { autoCorrect } from "./autocorrect.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let cachedModel = null;

function loadCorpus() {
  const corpusPath = path.resolve(__dirname, "../../../data/corpus.tokens.txt");
  if (!fs.existsSync(corpusPath)) return [];
  const raw = fs.readFileSync(corpusPath, "utf8");
  return raw
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t && !t.startsWith("#"));
}

function getModel() {
  if (!cachedModel) {
    cachedModel = new NGramModel();
    cachedModel.train(loadCorpus());
  }
  return cachedModel;
}

function lexicalJson(tokens) {
  return {
    tokens: tokens.map((t) => ({
      type: t.type,
      lexeme: t.lexeme,
      line: t.line,
      col: t.col,
    })),
    tokenCount: tokens.length,
  };
}

function syntaxJson(parsed) {
  return { ok: parsed.ok, errors: parsed.errors };
}

function astJson(parsed) {
  const count = parsed.nodeCount ?? 0;
  if (!parsed.astRoot || count <= 1) {
    return { ast: null, nodeCount: 0 };
  }
  return { ast: parsed.astRoot, nodeCount: count };
}

/** JavaScript fallback — same JSON shape as the C++ engine */
export function runJsEngine({ code, mode, model = "trigram", cursorTokenContext = [] }) {
  const ngram = getModel();
  const runtime = "javascript";

  if (mode === "predict") {
    return {
      ok: true,
      runtime,
      model,
      context: cursorTokenContext,
      predictions: ngram.predictNext(cursorTokenContext, model, 8),
      stats: ngram.stats(),
    };
  }

  const tokens = tokenize(code);
  const parsed1 = parse(tokens);

  const ac =
    mode === "compile" || mode === "autocorrect"
      ? autoCorrect(code, tokens, parsed1, ngram, model)
      : null;

  const codeForAst = ac?.correctedCode ?? code;
  const tokens2 = tokenize(codeForAst);
  const parsed2 = parse(tokens2);

  if (mode === "autocorrect") {
    return {
      ok: true,
      runtime,
      originalCode: code,
      autocorrect: ac,
    };
  }

  return {
    ok: true,
    runtime,
    originalCode: code,
    phases: {
      lexical: lexicalJson(tokens),
      syntax: syntaxJson(parsed1),
      ast: astJson(parsed2),
    },
    autocorrect: ac,
  };
}
