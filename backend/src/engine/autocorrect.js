import { levenshtein } from "./levenshtein.js";
import { tokenize } from "./tokenizer.js";
import { fixMissingBraces, keywordBeforeMatchingParen } from "./braces.js";

const KEYWORD_DICT = [
  "if", "else", "while", "for", "return", "int", "float", "double", "char", "void", "bool",
  "long", "short", "signed", "unsigned", "using", "namespace", "include", "cout", "cin", "std", "main",
];

const STMT_START = new Set([
  "if", "else", "while", "for", "return", "int", "float", "double", "char", "void", "bool",
  "using",
]);

function looksLikeStmtStart(lexeme) {
  if (STMT_START.has(lexeme)) return true;
  if (lexeme.startsWith("#")) return true;
  for (const kw of STMT_START) {
    if (levenshtein(lexeme, kw) <= 1) return true;
  }
  return false;
}

function isLikelyExprEnd(t) {
  return (
    t.type === "Identifier" ||
    t.type === "Number" ||
    t.type === "String" ||
    t.type === "Char" ||
    t.lexeme === ")" ||
    t.lexeme === "++" ||
    t.lexeme === "--"
  );
}

function ngramScore(model, context, candidate, modelName) {
  return model.probInContext(context, candidate, modelName);
}

function fixKeywordTypos(tokens, model, modelName, fixes) {
  let confAccum = 0;
  const parts = [];
  const context = [];

  for (let ti = 0; ti < tokens.length; ti++) {
    const t = tokens[ti];
    if (t.type === "End") break;
    let outTok = t.lexeme;

    if (t.type === "Identifier" && t.lexeme.length >= 2) {
      let bestDist = 999;
      let bestKw = "";
      for (const kw of KEYWORD_DICT) {
        const d = levenshtein(t.lexeme, kw);
        if (d < bestDist) {
          bestDist = d;
          bestKw = kw;
        }
      }
      if (bestDist === 1 || (bestDist === 2 && t.lexeme.length >= 5)) {
        const p = ngramScore(model, context, bestKw, modelName);
        const pSelf = ngramScore(model, context, t.lexeme, modelName);
        const accept = bestDist === 1 || p > pSelf * 1.05;
        if (accept) {
          outTok = bestKw;
          const conf = Math.min(
            0.99,
            0.6 + 0.2 * (2 - Math.min(2, bestDist)) + Math.min(0.35, p * 4)
          );
          confAccum += conf;
          fixes.push({
            from: t.lexeme,
            to: bestKw,
            confidence: conf,
            explanation: `Keyword typo corrected (${modelName} N-Gram + Levenshtein, P≈${(p * 100).toFixed(1)}%).`,
            context: context.length ? context[context.length - 1] : "",
          });
        }
      }
    }

    parts.push(outTok);
    let ctxTok = outTok;
    if (t.type === "String" || t.type === "Char" || t.type === "Number") ctxTok = "<LIT>";
    context.push(ctxTok);
    if (context.length > 2) context.shift();

    const next = tokens[ti + 1];
    if (next && next.line > t.line) parts.push("\n");
  }
  return { code: rebuildFromParts(parts), confAccum };
}

function rebuildFromParts(parts) {
  const noSpaceBefore = new Set([")", "]", "}", ";", ",", ":", "::"]);
  const noSpaceAfter = new Set(["(", "[", "{", "::"]);
  let s = "";
  for (let i = 0; i < parts.length; i++) {
    const tok = parts[i];
    if (tok === "\n") {
      s += "\n";
      continue;
    }
    if (s && s[s.length - 1] !== "\n") {
      const prev = parts[i - 1];
      if (prev && prev !== "\n" && !noSpaceAfter.has(prev) && !noSpaceBefore.has(tok)) s += " ";
    }
    s += tok;
  }
  return s;
}

function fixMissingSemicolons(tokens, fixes) {
  let confAccum = 0;
  const out = [];

  for (let idx = 0; idx < tokens.length; idx++) {
    const t = tokens[idx];
    if (t.type === "End") break;
    out.push(t.lexeme);
    const next = tokens[idx + 1];
    if (!next || next.type === "End") continue;

    // Never hang ';' on brace tokens themselves
    if (t.lexeme === "}" || next.lexeme === "}") {
      if (next.line > t.line) out.push("\n");
      continue;
    }

    const insertSemi = () => {
      out.push(";");
      fixes.push({
        from: "<missing>",
        to: ";",
        confidence: 0.78,
        explanation: "Inserted missing semicolon to terminate the previous statement.",
        context: `before '${next.lexeme}'`,
      });
      confAccum += 0.78;
    };

    if (next.lexeme === "}" && t.lexeme !== ";" && isLikelyExprEnd(t)) {
      let controlHeader = false;
      for (let back = idx; back >= 0 && back >= idx - 8; back--) {
        if (["if", "for", "while"].includes(tokens[back].lexeme)) {
          controlHeader = true;
          break;
        }
        if (tokens[back].lexeme === "{" || tokens[back].lexeme === ";") break;
      }
      if (!controlHeader) insertSemi();
      continue;
    }

    // Before next statement (keyword, typo-keyword, or new identifier line)
    const CONTINUATION = new Set([
      ")", "}", ";", ",", "else", "+", "-", "*", "/", "%", "&&", "||",
      "<", ">", "==", "!=", "<=", ">=", "++", "--", "=",
    ]);
    const needsSemi =
      t.lexeme !== ";" &&
      isLikelyExprEnd(t) &&
      next.type !== "End" &&
      !CONTINUATION.has(next.lexeme) &&
      (next.type === "Keyword" || next.type === "Identifier" || next.type === "Preprocessor");

    // Do not insert ';' between if/while/for (...) and its body
    if (t.lexeme === ")" && keywordBeforeMatchingParen(tokens, idx)) {
      // skip — braces pass will add { ... } if needed
    } else if (needsSemi) {
      let controlHeader = false;
      for (let back = idx; back >= 0 && back >= idx - 8; back--) {
        if (tokens[back].lexeme === "for" && tokens[back + 1]?.lexeme === "(") {
          const open = tokens.findIndex((tok, ti) => ti > back && tok.lexeme === "(");
          const close = tokens.findIndex((tok, ti) => ti > back && tok.lexeme === ")");
          if (idx > open && idx < close) controlHeader = true;
          break;
        }
      }
      if (!controlHeader) insertSemi();
    }

    if (next.line > t.line) out.push("\n");
  }

  return { code: rebuildFromParts(out), confAccum };
}

export function autoCorrect(code, tokens, parsed, model, modelName) {
  const fixes = [];
  if (!modelName) modelName = "trigram";

  const stageA = fixKeywordTypos(tokens, model, modelName, fixes);
  const t2 = tokenize(stageA.code);
  const stageB = fixMissingBraces(t2, fixes, rebuildFromParts);
  const t3 = tokenize(stageB.code);
  const stageC = fixMissingSemicolons(t3, fixes);

  let confidence;
  if (fixes.length === 0) confidence = parsed.ok ? 65 : 40;
  else {
    const avg = (stageA.confAccum + stageB.confAccum + stageC.confAccum) / fixes.length;
    confidence = Math.min(99, 70 + avg * 30);
  }

  const syntaxAccuracyScore = parsed.ok ? 100 : Math.max(20, 100 - parsed.errors.length * 12);

  return {
    enabled: true,
    model: modelName,
    correctedCode: stageC.code,
    confidence,
    syntaxAccuracyScore,
    errors: parsed.errors,
    fixes,
    ngramStats: model.stats(),
  };
}
