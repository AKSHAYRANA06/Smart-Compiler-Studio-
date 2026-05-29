const KEYWORDS = new Set([
  "if", "else", "while", "for", "return", "int", "float", "double", "char", "void", "bool",
  "long", "short", "signed", "unsigned", "include", "using", "namespace", "std", "cout", "cin",
  "true", "false", "struct", "class",
]);

const TWO_OPS = new Set([
  "==", "!=", "<=", ">=", "++", "--", "&&", "||", "<<", ">>", "+=", "-=", "*=", "/=", "::",
]);

export function tokenize(code) {
  const out = [];
  let line = 1;
  let col = 1;
  const n = code.length;

  const push = (type, lexeme, l, c) => {
    out.push({ type, lexeme, line: l, col: c });
  };

  for (let i = 0; i < n; ) {
    const ch = code[i];

    if (ch === "\n") {
      line++;
      col = 1;
      i++;
      continue;
    }
    if (ch === " " || ch === "\t" || ch === "\r") {
      col++;
      i++;
      continue;
    }

    if (ch === "/" && code[i + 1] === "/") {
      while (i < n && code[i] !== "\n") i++;
      continue;
    }
    if (ch === "/" && code[i + 1] === "*") {
      i += 2;
      col += 2;
      while (i + 1 < n && !(code[i] === "*" && code[i + 1] === "/")) {
        if (code[i] === "\n") {
          line++;
          col = 1;
        } else col++;
        i++;
      }
      if (i + 1 < n) {
        i += 2;
        col += 2;
      }
      continue;
    }

    if (ch === "#") {
      const l = line;
      const c = col;
      let lex = "";
      while (i < n && code[i] !== "\n") {
        lex += code[i];
        // #include <...> ends at '>' even on a single-line pasted buffer
        if (lex.startsWith("#include") && code[i] === ">") {
          i++;
          col++;
          break;
        }
        i++;
        col++;
      }
      push("Preprocessor", lex, l, c);
      continue;
    }

    if (ch === '"') {
      const l = line;
      const c = col;
      let lex = '"';
      i++;
      col++;
      while (i < n) {
        const cc = code[i++];
        col++;
        lex += cc;
        if (cc === "\\" && i < n) {
          lex += code[i++];
          col++;
          continue;
        }
        if (cc === '"') break;
        if (cc === "\n") break;
      }
      push("String", lex, l, c);
      continue;
    }

    if (ch === "'") {
      const l = line;
      const c = col;
      let lex = "'";
      i++;
      col++;
      while (i < n) {
        const cc = code[i++];
        col++;
        lex += cc;
        if (cc === "\\" && i < n) {
          lex += code[i++];
          col++;
          continue;
        }
        if (cc === "'") break;
        if (cc === "\n") break;
      }
      push("Char", lex, l, c);
      continue;
    }

    if (/\d/.test(ch)) {
      const l = line;
      const c = col;
      let lex = "";
      while (i < n && (/\d/.test(code[i]) || code[i] === ".")) {
        lex += code[i++];
        col++;
      }
      push("Number", lex, l, c);
      continue;
    }

    if (/[A-Za-z_]/.test(ch)) {
      const l = line;
      const c = col;
      let lex = "";
      while (i < n && /[A-Za-z0-9_]/.test(code[i])) {
        lex += code[i++];
        col++;
      }
      push(KEYWORDS.has(lex) ? "Keyword" : "Identifier", lex, l, c);
      continue;
    }

    const two = i + 1 < n ? ch + code[i + 1] : "";
    if (TWO_OPS.has(two)) {
      push("Operator", two, line, col);
      i += 2;
      col += 2;
      continue;
    }

    const l = line;
    const c = col;
    const punct = new Set(["(", ")", "{", "}", ";", ",", "[", "]"]);
    const ops = new Set(["+", "-", "*", "/", "%", "=", "<", ">", "!", "&", "|", ".", ":"]);
    if (punct.has(ch)) push("Punct", ch, l, c);
    else if (ops.has(ch)) push("Operator", ch, l, c);
    else push("Punct", ch, l, c);
    i++;
    col++;
  }

  out.push({ type: "End", lexeme: "<EOF>", line, col });
  return out;
}

export function tokensToCode(tokens) {
  const noSpaceBefore = new Set([")", "]", "}", ";", ",", ":", "::"]);
  const noSpaceAfter = new Set(["(", "[", "{", "::"]);
  const lexemes = tokens.filter((t) => t.type !== "End").map((t) => t.lexeme);
  let s = "";
  for (let i = 0; i < lexemes.length; i++) {
    const tok = lexemes[i];
    if (s) {
      const prev = lexemes[i - 1];
      if (!noSpaceAfter.has(prev) && !noSpaceBefore.has(tok)) s += " ";
    }
    s += tok;
  }
  return s;
}
