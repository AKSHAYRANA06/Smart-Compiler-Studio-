/** Insert missing { } around control bodies and balance braces */

const CONTROL = new Set(["if", "while", "for"]);
const TYPE_KW = new Set([
  "int", "float", "double", "char", "void", "bool", "long", "short", "signed", "unsigned",
]);

/** Walk back from `)` to see if it closes if/while/for or a function header */
export function keywordBeforeMatchingParen(tokens, idx) {
  if (tokens[idx]?.lexeme !== ")") return null;
  let pDepth = 1;
  for (let i = idx - 1; i >= 0; i--) {
    const lx = tokens[i].lexeme;
    if (lx === ")") pDepth++;
    else if (lx === "(") {
      pDepth--;
      if (pDepth === 0) {
        const j = i - 1;
        if (j >= 0 && CONTROL.has(tokens[j].lexeme)) return tokens[j].lexeme;
        if (j >= 0 && tokens[j].type === "Identifier" && j - 1 >= 0 && TYPE_KW.has(tokens[j - 1].lexeme)) {
          return "function";
        }
        return null;
      }
    }
  }
  return null;
}

export function fixMissingBraces(tokens, fixes, rebuildFromParts) {
  let confAccum = 0;
  const out = [];
  /** @type {string[]} */
  const blockStack = [];

  const insertOpen = (kind, context) => {
    out.push("{");
    blockStack.push(kind);
    fixes.push({
      from: "<missing>",
      to: "{",
      confidence: 0.82,
      explanation: "Inserted missing opening brace `{` for block body.",
      context,
    });
    confAccum += 0.82;
  };

  const insertClose = (context) => {
    if (blockStack.length === 0) return;
    blockStack.pop();
    out.push("}");
    fixes.push({
      from: "<missing>",
      to: "}",
      confidence: 0.8,
      explanation: "Inserted missing closing brace `}` to complete block.",
      context,
    });
    confAccum += 0.8;
  };

  const tryCloseBlocksBefore = (next) => {
    if (!next || next.type === "End") {
      while (blockStack.length > 0) insertClose("end of file");
      return;
    }
    if (next.lexeme === "}") return;

    const nextIsControl = CONTROL.has(next.lexeme);
    const nextIsDecl = next.type === "Keyword" && TYPE_KW.has(next.lexeme);
    const nextIsReturn = next.lexeme === "return";
    const nextIsElse = next.lexeme === "else";

    if (blockStack.length === 0) return;

    const top = blockStack[blockStack.length - 1];

    // Inside function: nested if/while/for/declarations do not close the function early
    if (top === "function" && (nextIsControl || nextIsDecl || nextIsElse)) return;

    // Inside if/while/for/else: sibling statement or return closes the inner block
    if (top !== "function" && (nextIsControl || nextIsDecl || nextIsReturn || nextIsElse)) {
      insertClose(`before '${next.lexeme}'`);
      tryCloseBlocksBefore(next);
    }
  };

  for (let idx = 0; idx < tokens.length; idx++) {
    const t = tokens[idx];
    if (t.type === "End") break;
    const next = tokens[idx + 1];

    tryCloseBlocksBefore(next);

    out.push(t.lexeme);

    if (t.lexeme === ")") {
      const kw = keywordBeforeMatchingParen(tokens, idx);
      if (kw && next) {
        const skipOpen = next.lexeme === "{" || next.lexeme === ";" || (kw === "if" && next.lexeme === "else");
        if (!skipOpen) {
          const kind = kw === "function" ? "function" : kw;
          insertOpen(kind, `after ${kw === "function" ? "function header" : kw + " (...)"}`);
        }
      }
    }

    if (t.lexeme === "else" && next && next.lexeme !== "if" && next.lexeme !== "{") {
      insertOpen("else", "after else");
    }

    if (next && next.line > t.line) out.push("\n");
  }

  tryCloseBlocksBefore({ type: "End", lexeme: "<EOF>" });

  // Balance any extra `{` typed without `}`
  let balance = 0;
  for (const p of out) {
    if (p === "{") balance++;
    if (p === "}") balance--;
  }
  while (balance > 0) {
    out.push("}");
    balance--;
    fixes.push({
      from: "<missing>",
      to: "}",
      confidence: 0.76,
      explanation: "Inserted `}` to balance unmatched `{` in source.",
      context: "brace balance",
    });
    confAccum += 0.76;
  }

  return { code: rebuildFromParts(out), confAccum };
}
