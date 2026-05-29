#pragma once
#include <memory>
#include <string>
#include <vector>

#include "ast/ast.h"
#include "lexer/tokenizer.h"

struct ParseError {
  std::string message;
  int line = 1;
  int col = 1;
  std::string hint;
};

struct ParseResult {
  bool ok = false;
  std::vector<ParseError> errors;
  std::shared_ptr<AstNode> astRoot;
};

// Educational subset parser for C/C++-like syntax.
// Produces an AST compatible with the frontend visualizer.
class Parser {
 public:
  ParseResult parse(const std::vector<Token>& tokens);
};

