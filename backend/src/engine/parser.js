/** Educational C/C++ subset parser — builds a real AST */
const TYPE_KEYWORDS = new Set([
  "int", "float", "double", "char", "void", "bool", "long", "short", "signed", "unsigned",
]);

let idCounter = 1;
function makeNode(type, label = "") {
  return { id: String(idCounter++), type, label, children: [] };
}

export function parse(tokens) {
  idCounter = 1;
  const errors = [];
  let i = 0;

  const cur = () => tokens[i] ?? tokens[tokens.length - 1];
  const atEnd = () => cur().type === "End";
  const matchLex = (s) => {
    if (cur().lexeme === s) {
      i++;
      return true;
    }
    return false;
  };
  const errHere = (message, hint = "") => {
    errors.push({ message, line: cur().line, col: cur().col, hint });
  };

  function parseExpression() {
    return parseAssign();
  }

  function parseAssign() {
    let left = parseEq();
    if (cur().lexeme === "=") {
      i++;
      const asn = makeNode("Assignment", "=");
      asn.children.push(left, parseAssign());
      return asn;
    }
    return left;
  }

  function parseEq() {
    let left = parseRel();
    while (cur().lexeme === "==" || cur().lexeme === "!=") {
      const op = cur().lexeme;
      i++;
      const bin = makeNode("BinaryExpression", op);
      bin.children.push(left, parseRel());
      left = bin;
    }
    return left;
  }

  function parseRel() {
    let left = parseAdd();
    while (["<", ">", "<=", ">="].includes(cur().lexeme)) {
      const op = cur().lexeme;
      i++;
      const bin = makeNode("BinaryExpression", op);
      bin.children.push(left, parseAdd());
      left = bin;
    }
    return left;
  }

  function parseAdd() {
    let left = parseMul();
    while (cur().lexeme === "+" || cur().lexeme === "-") {
      const op = cur().lexeme;
      i++;
      const bin = makeNode("BinaryExpression", op);
      bin.children.push(left, parseMul());
      left = bin;
    }
    return left;
  }

  function parseMul() {
    let left = parseUnary();
    while (["*", "/", "%"].includes(cur().lexeme)) {
      const op = cur().lexeme;
      i++;
      const bin = makeNode("BinaryExpression", op);
      bin.children.push(left, parseUnary());
      left = bin;
    }
    return left;
  }

  function parseUnary() {
    if (["!", "-", "+", "++", "--"].includes(cur().lexeme)) {
      const op = cur().lexeme;
      i++;
      const n = makeNode("UnaryExpression", op);
      n.children.push(parseUnary());
      return n;
    }
    return parsePrimary();
  }

  function parsePrimary() {
    if (cur().type === "Identifier") {
      const id = cur().lexeme;
      i++;
      if (matchLex("(")) {
        const call = makeNode("CallExpression", id);
        if (!matchLex(")")) {
          while (!atEnd() && cur().lexeme !== ")") {
            call.children.push(parseExpression());
            if (!matchLex(",")) break;
          }
          if (!matchLex(")")) errHere("Expected ')'", "Close function call parentheses.");
        }
        return call;
      }
      return makeNode("Identifier", id);
    }
    if (cur().type === "Number") {
      const n = cur().lexeme;
      i++;
      return makeNode("NumberLiteral", n);
    }
    if (cur().type === "String") {
      const s = cur().lexeme;
      i++;
      return makeNode("StringLiteral", s);
    }
    if (matchLex("(")) {
      const expr = parseExpression();
      if (!matchLex(")")) errHere("Expected ')'", "Close the parenthesized expression.");
      return expr;
    }
    errHere(`Unexpected token in expression: ${cur().lexeme}`);
    i++;
    return makeNode("Error");
  }

  function isTypeKeyword() {
    return cur().type === "Keyword" && TYPE_KEYWORDS.has(cur().lexeme);
  }

  function parseStatement() {
    if (cur().type === "Preprocessor") {
      const n = makeNode("Include", cur().lexeme);
      i++;
      return n;
    }
    if (cur().lexeme === "using") {
      const n = makeNode("Using");
      i++;
      if (matchLex("namespace")) {
        if (cur().type === "Identifier" || cur().type === "Keyword") {
          n.children.push(makeNode("Identifier", cur().lexeme));
          i++;
        }
      }
      if (!matchLex(";")) errHere("Expected ';' after using statement", "Add a semicolon.");
      return n;
    }
    if (matchLex("{")) {
      const blk = makeNode("Block");
      while (!atEnd() && cur().lexeme !== "}") blk.children.push(parseStatement());
      if (!matchLex("}")) errHere("Expected '}'", "Close the block with '}'.");
      return blk;
    }
    if (matchLex("if")) {
      const n = makeNode("IfStatement");
      if (!matchLex("(")) errHere("Expected '(' after if", "Write: if(<condition>)");
      n.children.push(parseExpression());
      if (!matchLex(")")) errHere("Expected ')' after condition", "Close if condition with ')'.");
      n.children.push(parseStatement());
      if (matchLex("else")) n.children.push(parseStatement());
      return n;
    }
    if (matchLex("while")) {
      const n = makeNode("WhileLoop");
      if (!matchLex("(")) errHere("Expected '(' after while", "Write: while(<condition>)");
      n.children.push(parseExpression());
      if (!matchLex(")")) errHere("Expected ')' after condition", "Close while condition with ')'.");
      n.children.push(parseStatement());
      return n;
    }
    if (matchLex("for")) {
      const n = makeNode("ForLoop");
      if (!matchLex("(")) errHere("Expected '(' after for", "Write: for(init; cond; inc)");
      if (cur().lexeme !== ";") n.children.push(parseExpression());
      if (!matchLex(";")) errHere("Expected ';' in for header", "for(init; cond; inc) requires semicolons.");
      if (cur().lexeme !== ";") n.children.push(parseExpression());
      if (!matchLex(";")) errHere("Expected ';' in for header", "for(init; cond; inc) requires semicolons.");
      if (cur().lexeme !== ")") n.children.push(parseExpression());
      if (!matchLex(")")) errHere("Expected ')' after for header", "Close for header with ')'.");
      n.children.push(parseStatement());
      return n;
    }
    if (matchLex("return")) {
      const n = makeNode("ReturnStatement");
      if (cur().lexeme !== ";") n.children.push(parseExpression());
      if (!matchLex(";")) errHere("Expected ';' after return", "Add a semicolon.");
      return n;
    }
    if (isTypeKeyword()) {
      const decl = makeNode("VariableDeclaration", cur().lexeme);
      i++;
      if (cur().type !== "Identifier") {
        errHere("Expected identifier after type", "Declare a variable name.");
      } else {
        decl.children.push(makeNode("Identifier", cur().lexeme));
        i++;
      }
      if (matchLex("=")) decl.children.push(parseExpression());
      if (!matchLex(";")) errHere("Expected ';' after declaration", "Add a semicolon.");
      return decl;
    }

    const expr = parseExpression();
    const st = makeNode("ExpressionStatement");
    st.children.push(expr);
    if (!matchLex(";")) errHere("Expected ';' after statement", "Most statements end with ';'.");
    return st;
  }

  function parseFunctionOrStatement() {
    if (isTypeKeyword()) {
      const save = i;
      const ret = cur().lexeme;
      i++;
      if (cur().type === "Identifier") {
        const name = cur().lexeme;
        i++;
        if (matchLex("(")) {
          while (!atEnd() && cur().lexeme !== ")") i++;
          if (!matchLex(")")) errHere("Expected ')'", "Close function parameters.");
          const fn = makeNode("Function", name);
          fn.children.push(makeNode("ReturnType", ret));
          fn.children.push(parseStatement());
          return fn;
        }
      }
      i = save;
    }
    return parseStatement();
  }

  const root = makeNode("Program");
  while (!atEnd()) root.children.push(parseFunctionOrStatement());

  function countNodes(n) {
    if (!n) return 0;
    return 1 + n.children.reduce((s, c) => s + countNodes(c), 0);
  }

  return {
    ok: errors.length === 0,
    errors,
    astRoot: root,
    nodeCount: countNodes(root),
  };
}
