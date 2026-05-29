#pragma once
#include <string>
#include <vector>

#include "utils/json.h"
#include "lexer/tokenizer.h"
#include "parser/parser.h"
#include "ngram/model.h"

struct FixItem {
  std::string from;
  std::string to;
  double confidence = 0.0; // 0..1
  std::string explanation;
  std::string context;
};

struct AutoCorrectOptions {
  bool enable = true;
  std::string model = "trigram";
};

struct AutoCorrectResult {
  bool enabled = true;
  std::string correctedCode;
  double confidence = 0.0; // 0..100
  double syntaxAccuracyScore = 0.0; // 0..100
  std::vector<ParseError> errors; // from original parse
  std::vector<FixItem> fixes;
  Json::Value ngramStats; // sizes and training token count
};

class AutoCorrectEngine {
 public:
  explicit AutoCorrectEngine(const NGramModel& model) : model_(model) {}
  AutoCorrectResult autoCorrect(const std::string& code,
                                const std::vector<Token>& tokens,
                                const ParseResult& parsed,
                                const AutoCorrectOptions& opts) const;

 private:
  const NGramModel& model_;

  std::string fixKeywordTypos(const std::vector<Token>& tokens,
                             const std::string& modelName,
                             std::vector<FixItem>& fixes,
                             double& confAccum) const;

  std::string fixMissingSemicolons(const std::string& code,
                                  const std::vector<Token>& tokens,
                                  std::vector<FixItem>& fixes,
                                  double& confAccum) const;

  std::string fixMissingBraces(const std::vector<Token>& tokens,
                               std::vector<FixItem>& fixes,
                               double& confAccum) const;

  static std::string keywordBeforeMatchingParen(const std::vector<Token>& tokens, size_t idx);

  double ngramReplacementScore(const std::vector<std::string>& context,
                               const std::string& candidate,
                               const std::string& modelName) const;
};

