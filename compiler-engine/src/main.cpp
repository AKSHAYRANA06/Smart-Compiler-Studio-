#include <iostream>
#include <sstream>
#include <string>
#include <vector>

#include "utils/fs.h"
#include "utils/json.h"
#include "utils/strings.h"
#include "lexer/tokenizer.h"
#include "parser/parser.h"
#include "ngram/autocorrect.h"
#include "ngram/model.h"

static std::string readStdinAll() {
  std::ostringstream ss;
  ss << std::cin.rdbuf();
  return ss.str();
}

static std::string getArg(int argc, char** argv, const std::string& key, const std::string& def = "") {
  for (int i = 1; i < argc; i++) {
    if (std::string(argv[i]) == key && i + 1 < argc) return std::string(argv[i + 1]);
  }
  return def;
}

static bool hasFlag(int argc, char** argv, const std::string& key) {
  for (int i = 1; i < argc; i++) if (std::string(argv[i]) == key) return true;
  return false;
}

int main(int argc, char** argv) {
  const std::string mode = getArg(argc, argv, "--mode", "compile"); // compile | autocorrect | predict
  const std::string modelName = getArg(argc, argv, "--model", "trigram"); // unigram | bigram | trigram
  const std::string ctx = getArg(argc, argv, "--ctx", "");

  std::string code = readStdinAll();

  // Load training corpus tokens (one token per whitespace).
  // If missing, the engine still runs with a small built-in fallback.
  const std::string corpusPath = Fs::resolveRepoRelative("data/corpus.tokens.txt");
  auto corpusTokens = Fs::readTokensOrEmpty(corpusPath);

  NGramModel model;
  model.train(corpusTokens);

  if (mode == "predict") {
    auto ctxTokens = Strings::splitWhitespace(ctx);
    auto preds = model.predictNext(ctxTokens, modelName, 8);
    Json::Obj root;
    root["ok"] = true;
    root["model"] = modelName;
    root["context"] = Json::arrString(ctxTokens);
    root["predictions"] = Json::arrPredictions(preds);
    root["stats"] = model.statsJson();
    std::cout << Json::stringify(root) << "\n";
    return 0;
  }

  // Phase 1: tokenize
  Tokenizer tokenizer;
  auto tokens = tokenizer.tokenize(code);

  // Phase 2: parse (original)
  Parser parser;
  ParseResult parsed1 = parser.parse(tokens);

  // Phase 3: autocorrect (N-Gram + Levenshtein)
  AutoCorrectEngine corrector(model);
  AutoCorrectOptions aopts;
  aopts.model = modelName;
  aopts.enable = true;

  AutoCorrectResult ac = corrector.autoCorrect(code, tokens, parsed1, aopts);

  // Phase 4: parse (corrected)
  auto tokens2 = tokenizer.tokenize(ac.correctedCode);
  ParseResult parsed2 = parser.parse(tokens2);

  Json::Obj root;
  root["ok"] = true;
  root["originalCode"] = code;

  Json::Obj phases;
  phases["lexical"] = Json::lexicalJson(tokens);
  phases["syntax"] = Json::syntaxJson(parsed1);
  phases["ast"] = Json::astJson(parsed2);
  root["phases"] = phases;

  root["autocorrect"] = Json::autocorrectJson(ac, modelName);

  if (mode == "autocorrect") {
    // return only autocorrect summary with minimal phases too
    Json::Obj out;
    out["ok"] = true;
    out["originalCode"] = code;
    out["autocorrect"] = Json::autocorrectJson(ac, modelName);
    std::cout << Json::stringify(out) << "\n";
    return 0;
  }

  std::cout << Json::stringify(root) << "\n";
  return 0;
}

