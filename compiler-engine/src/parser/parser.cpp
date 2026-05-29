#include "parser/parser.h"

#include <unordered_set>

struct P {
  const std::vector<Token>* tks = nullptr;
  int i = 0;
  ParseResult out;
  AstFactory ast;

  const Token& cur() const { return (*tks)[i]; }
  bool atEnd() const { return cur().type == TokenType::End; }
  bool matchLex(const std::string& s) {
    if (cur().lexeme == s) {
      i++;
      return true;
    }
    return false;
  }
  bool matchType(TokenType ty) {
    if (cur().type == ty) {
      i++;
      return true;
    }
    return false;
  }
  void errHere(const std::string& msg, const std::string& hint = "") {
    ParseError e;
    e.message = msg;
    e.line = cur().line;
    e.col = cur().col;
    e.hint = hint;
    out.errors.push_back(e);
  }

  // === Expression parsing (very practical subset) ===
  std::shared_ptr<AstNode> parsePrimary() {
    if (cur().type == TokenType::Identifier) {
      auto id = cur().lexeme;
      i++;
      // call expression: id '(' args ')'
      if (matchLex("(")) {
        auto call = ast.make("CallExpression", id);
        if (!matchLex(")")) {
          while (!atEnd() && cur().lexeme != ")") {
            call->children.push_back(parseExpression());
            if (!matchLex(",")) break;
          }
          if (!matchLex(")")) errHere("Expected ')'", "Close function call parentheses.");
        }
        return call;
      }
      return ast.make("Identifier", id);
    }
    if (cur().type == TokenType::Number) {
      auto n = cur().lexeme;
      i++;
      return ast.make("NumberLiteral", n);
    }
    if (cur().type == TokenType::String) {
      auto s = cur().lexeme;
      i++;
      return ast.make("StringLiteral", s);
    }
    if (matchLex("(")) {
      auto expr = parseExpression();
      if (!matchLex(")")) errHere("Expected ')'", "Close the parenthesized expression.");
      return expr;
    }
    errHere("Unexpected token in expression: " + cur().lexeme);
    i++;
    return ast.make("Error");
  }

  std::shared_ptr<AstNode> parseUnary() {
    if (matchLex("!") || matchLex("-") || matchLex("+") || matchLex("++") || matchLex("--")) {
      std::string op = (*tks)[i - 1].lexeme;
      auto n = ast.make("UnaryExpression", op);
      n->children.push_back(parseUnary());
      return n;
    }
    return parsePrimary();
  }

  std::shared_ptr<AstNode> parseMul() {
    auto left = parseUnary();
    while (cur().lexeme == "*" || cur().lexeme == "/" || cur().lexeme == "%") {
      std::string op = cur().lexeme;
      i++;
      auto bin = ast.make("BinaryExpression", op);
      bin->children.push_back(left);
      bin->children.push_back(parseUnary());
      left = bin;
    }
    return left;
  }

  std::shared_ptr<AstNode> parseAdd() {
    auto left = parseMul();
    while (cur().lexeme == "+" || cur().lexeme == "-") {
      std::string op = cur().lexeme;
      i++;
      auto bin = ast.make("BinaryExpression", op);
      bin->children.push_back(left);
      bin->children.push_back(parseMul());
      left = bin;
    }
    return left;
  }

  std::shared_ptr<AstNode> parseRel() {
    auto left = parseAdd();
    while (cur().lexeme == "<" || cur().lexeme == ">" || cur().lexeme == "<=" || cur().lexeme == ">=") {
      std::string op = cur().lexeme;
      i++;
      auto bin = ast.make("BinaryExpression", op);
      bin->children.push_back(left);
      bin->children.push_back(parseAdd());
      left = bin;
    }
    return left;
  }

  std::shared_ptr<AstNode> parseEq() {
    auto left = parseRel();
    while (cur().lexeme == "==" || cur().lexeme == "!=") {
      std::string op = cur().lexeme;
      i++;
      auto bin = ast.make("BinaryExpression", op);
      bin->children.push_back(left);
      bin->children.push_back(parseRel());
      left = bin;
    }
    return left;
  }

  std::shared_ptr<AstNode> parseAssign() {
    auto left = parseEq();
    if (cur().lexeme == "=") {
      i++;
      auto asn = ast.make("Assignment", "=");
      asn->children.push_back(left);
      asn->children.push_back(parseAssign());
      return asn;
    }
    return left;
  }

  std::shared_ptr<AstNode> parseExpression() { return parseAssign(); }

  // === Statements ===
  bool isTypeKeyword(const Token& t) const {
    static const std::unordered_set<std::string> tys = {"int","float","double","char","bool","void","long","short","signed","unsigned"};
    return t.type == TokenType::Keyword && tys.count(t.lexeme);
  }

  std::shared_ptr<AstNode> parseStatement() {
    // include / using namespace
    if (cur().type == TokenType::Preprocessor) {
      auto n = ast.make("Include", cur().lexeme);
      i++;
      return n;
    }
    if (cur().lexeme == "using") {
      auto n = ast.make("Using");
      i++;
      if (matchLex("namespace")) {
        auto ns = ast.make("Identifier", cur().lexeme);
        if (cur().type == TokenType::Identifier || cur().type == TokenType::Keyword) i++;
        n->children.push_back(ns);
      }
      if (!matchLex(";")) errHere("Expected ';' after using statement", "Add a semicolon.");
      return n;
    }

    // compound
    if (matchLex("{")) {
      auto blk = ast.make("Block");
      while (!atEnd() && cur().lexeme != "}") {
        blk->children.push_back(parseStatement());
      }
      if (!matchLex("}")) errHere("Expected '}'", "Close the block with '}'.");
      return blk;
    }

    // if
    if (matchLex("if")) {
      auto n = ast.make("IfStatement");
      if (!matchLex("(")) errHere("Expected '(' after if", "Write: if(<condition>)");
      n->children.push_back(parseExpression());
      if (!matchLex(")")) errHere("Expected ')' after condition", "Close if condition with ')'.");
      n->children.push_back(parseStatement());
      if (matchLex("else")) n->children.push_back(parseStatement());
      return n;
    }

    // while
    if (matchLex("while")) {
      auto n = ast.make("WhileLoop");
      if (!matchLex("(")) errHere("Expected '(' after while", "Write: while(<condition>)");
      n->children.push_back(parseExpression());
      if (!matchLex(")")) errHere("Expected ')' after condition", "Close while condition with ')'.");
      n->children.push_back(parseStatement());
      return n;
    }

    // for
    if (matchLex("for")) {
      auto n = ast.make("ForLoop");
      if (!matchLex("(")) errHere("Expected '(' after for", "Write: for(init; cond; inc)");
      // init
      if (cur().lexeme != ";") n->children.push_back(parseExpression());
      if (!matchLex(";")) errHere("Expected ';' in for header", "for(init; cond; inc) requires semicolons.");
      // cond
      if (cur().lexeme != ";") n->children.push_back(parseExpression());
      if (!matchLex(";")) errHere("Expected ';' in for header", "for(init; cond; inc) requires semicolons.");
      // inc
      if (cur().lexeme != ")") n->children.push_back(parseExpression());
      if (!matchLex(")")) errHere("Expected ')' after for header", "Close for header with ')'.");
      n->children.push_back(parseStatement());
      return n;
    }

    // return
    if (matchLex("return")) {
      auto n = ast.make("ReturnStatement");
      if (cur().lexeme != ";") n->children.push_back(parseExpression());
      if (!matchLex(";")) errHere("Expected ';' after return", "Add a semicolon.");
      return n;
    }

    // variable declaration: <type> <id> (= expr)? ;
    if (isTypeKeyword(cur())) {
      auto decl = ast.make("VariableDeclaration", cur().lexeme);
      i++;
      if (cur().type != TokenType::Identifier) {
        errHere("Expected identifier after type", "Declare a variable name.");
      } else {
        decl->children.push_back(ast.make("Identifier", cur().lexeme));
        i++;
      }
      if (matchLex("=")) decl->children.push_back(parseExpression());
      if (!matchLex(";")) errHere("Expected ';' after declaration", "Add a semicolon.");
      return decl;
    }

    // expression statement
    auto expr = parseExpression();
    auto st = ast.make("ExpressionStatement");
    st->children.push_back(expr);
    if (!matchLex(";")) errHere("Expected ';' after statement", "Most statements end with ';'.");
    return st;
  }

  std::shared_ptr<AstNode> parseFunctionOrStatement() {
    // function: <type> <id> '(' params ')' block
    if (isTypeKeyword(cur())) {
      int save = i;
      std::string ret = cur().lexeme;
      i++;
      if (cur().type == TokenType::Identifier) {
        std::string name = cur().lexeme;
        i++;
        if (matchLex("(")) {
          // params (ignored for now)
          while (!atEnd() && cur().lexeme != ")") {
            i++;
          }
          if (!matchLex(")")) errHere("Expected ')'", "Close function parameters.");
          auto fn = ast.make("Function", name);
          fn->children.push_back(ast.make("ReturnType", ret));
          fn->children.push_back(parseStatement());
          return fn;
        }
      }
      i = save; // not a function, parse as statement
    }
    return parseStatement();
  }
};

ParseResult Parser::parse(const std::vector<Token>& tokens) {
  P p;
  p.tks = &tokens;
  p.i = 0;
  p.out.errors.clear();

  auto root = p.ast.make("Program");
  while (!p.atEnd()) {
    if (p.cur().type == TokenType::End) break;
    root->children.push_back(p.parseFunctionOrStatement());
  }

  p.out.ok = p.out.errors.empty();
  p.out.astRoot = root;
  return p.out;
}

