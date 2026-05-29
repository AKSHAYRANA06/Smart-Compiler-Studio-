#pragma once
#include <map>
#include <string>
#include <variant>
#include <vector>

#include "lexer/tokenizer.h"
#include "parser/parser.h"
#include "ast/ast.h"
#include "ngram/autocorrect.h"
#include "ngram/model.h"

namespace Json {

struct Value;
using Obj = std::map<std::string, Value>;
using Arr = std::vector<Value>;

struct Value {
  using V = std::variant<std::nullptr_t, bool, double, std::string, Obj, Arr>;
  V v;

  Value() : v(nullptr) {}
  Value(std::nullptr_t) : v(nullptr) {}
  Value(bool b) : v(b) {}
  Value(int n) : v((double)n) {}
  Value(double n) : v(n) {}
  Value(const std::string& s) : v(s) {}
  Value(const char* s) : v(std::string(s)) {}
  Value(const Obj& o) : v(o) {}
  Value(const Arr& a) : v(a) {}
};

std::string stringify(const Value& v);

Value arrString(const std::vector<std::string>& xs);
Value arrPredictions(const std::vector<NGramPrediction>& preds);

Value lexicalJson(const std::vector<Token>& tokens);
Value syntaxJson(const ParseResult& parsed);
Value astJson(const ParseResult& parsed);
Value autocorrectJson(const AutoCorrectResult& ac, const std::string& modelName);

} // namespace Json

