#pragma once
#include <string>
#include <vector>

enum class TokenType {
  Identifier,
  Keyword,
  Number,
  String,
  Char,
  Operator,
  Punct,
  Preprocessor,
  End
};

struct Token {
  TokenType type;
  std::string lexeme;
  int line;
  int col;

  std::string typeName() const;
  bool is(const std::string& s) const { return lexeme == s; }
};

class Tokenizer {
 public:
  std::vector<Token> tokenize(const std::string& code) const;
};

