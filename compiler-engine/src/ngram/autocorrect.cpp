#include "ngram/autocorrect.h"

#include <algorithm>
#include <functional>
#include <unordered_set>

#include "ngram/levenshtein.h"

static const std::vector<std::string> kKeywordDict = {
    "if","else","while","for","return","int","float","double","char","void","bool",
    "long","short","signed","unsigned","using","namespace","include","cout","cin","std","main"
};

static bool isPotentialKeywordTypo(const Token& t) {
  if (t.type != TokenType::Identifier) return false;
  if (t.lexeme.size() < 2) return false;
  // avoid auto-rewriting typical variable names like i, x, y, foo
  return true;
}

double AutoCorrectEngine::ngramReplacementScore(const std::vector<std::string>& context,
                                                const std::string& candidate,
                                                const std::string& modelName) const {
  if (modelName == "unigram") return model_.unigramProb(candidate);
  if (modelName == "bigram") {
    if (context.empty()) return model_.unigramProb(candidate);
    return model_.bigramProb(context.back(), candidate);
  }
  // trigram
  if (context.size() >= 2) return model_.trigramProb(context[context.size() - 2], context[context.size() - 1], candidate);
  if (context.size() == 1) return model_.bigramProb(context.back(), candidate);
  return model_.unigramProb(candidate);
}

std::string AutoCorrectEngine::fixKeywordTypos(const std::vector<Token>& tokens,
                                               const std::string& modelName,
                                               std::vector<FixItem>& fixes,
                                               double& confAccum) const {
  // Token-level correction; we reconstruct corrected code token stream with minimal spacing.
  // This targets errors like foor->for, whille->while, iff->if.
  std::vector<std::string> corrected;
  corrected.reserve(tokens.size());

  std::vector<std::string> context;
  context.reserve(3);

  for (size_t idx = 0; idx < tokens.size(); idx++) {
    const auto& t = tokens[idx];
    if (t.type == TokenType::End) break;

    std::string outTok = t.lexeme;
    if (isPotentialKeywordTypo(t)) {
      int bestDist = 999;
      std::string bestKw;
      for (const auto& kw : kKeywordDict) {
        int d = Levenshtein::distance(t.lexeme, kw);
        if (d < bestDist) {
          bestDist = d;
          bestKw = kw;
        }
      }

      // Only consider very close typos
      if (bestDist == 1 || (bestDist == 2 && t.lexeme.size() >= 5)) {
        // Use N-Gram probability to validate if the replacement is plausible.
        double p = ngramReplacementScore(context, bestKw, modelName);
        double pSelf = ngramReplacementScore(context, t.lexeme, modelName);
        if (p > pSelf * 1.2) {
          outTok = bestKw;
          double conf = std::min(1.0, 0.55 + 0.15 * (2 - std::min(2, bestDist)) + std::min(0.3, p * 3.0));
          confAccum += conf;
          FixItem f;
          f.from = t.lexeme;
          f.to = bestKw;
          f.confidence = conf;
          f.explanation = "Keyword typo corrected using Levenshtein + N-Gram likelihood.";
          f.context = context.empty() ? "" : context.back();
          fixes.push_back(f);
        }
      }
    }

    corrected.push_back(outTok);

    // maintain small context of token lexemes (excluding noisy literals)
    auto ctxTok = outTok;
    if (t.type == TokenType::String || t.type == TokenType::Char || t.type == TokenType::Number) ctxTok = "<LIT>";
    context.push_back(ctxTok);
    if (context.size() > 2) context.erase(context.begin());
  }

  // Reconstruct with lightweight spacing rules.
  std::string s;
  auto needsSpaceBefore = [](const std::string& tok) {
    static const std::unordered_set<std::string> noSpaceBefore = {")","]","}",";",",",":","::"};
    return !noSpaceBefore.count(tok);
  };
  auto needsSpaceAfter = [](const std::string& tok) {
    static const std::unordered_set<std::string> noSpaceAfter = {"(","[","{","::"};
    return !noSpaceAfter.count(tok);
  };

  for (size_t i = 0; i < corrected.size(); i++) {
    const std::string& tok = corrected[i];
    if (!s.empty()) {
      const std::string& prev = corrected[i - 1];
      if (needsSpaceAfter(prev) && needsSpaceBefore(tok)) s.push_back(' ');
    }
    s += tok;
  }
  return s;
}

std::string AutoCorrectEngine::fixMissingSemicolons(const std::string& code,
                                                    const std::vector<Token>& tokens,
                                                    std::vector<FixItem>& fixes,
                                                    double& confAccum) const {
  // Heuristic fix: insert semicolons before '}' or before a newline boundary after statements that look like expressions.
  // We implement this by scanning tokens and injecting ';' in likely places.
  // This is intentionally conservative to avoid damaging blocks/headers.

  std::vector<std::string> out;
  out.reserve(tokens.size() + 16);

  auto isStmtTerminator = [](const Token& t) {
    return t.lexeme == ";" || t.lexeme == "{" || t.lexeme == "}" || t.lexeme == ")";
  };
  auto isLikelyExprEnd = [](const Token& t) {
    return t.type == TokenType::Identifier || t.type == TokenType::Number || t.type == TokenType::String ||
           t.type == TokenType::Char || t.lexeme == ")" || t.lexeme == "++" || t.lexeme == "--";
  };

  for (size_t i = 0; i < tokens.size(); i++) {
    const auto& t = tokens[i];
    if (t.type == TokenType::End) break;
    out.push_back(t.lexeme);

    const auto& next = (i + 1 < tokens.size()) ? tokens[i + 1] : t;

    // Insert ';' before '}' if previous token ends an expression and we don't already have ';'
    if (next.lexeme == "}" && t.lexeme != ";" && isLikelyExprEnd(t)) {
      // avoid inserting after control headers: for(...) / while(...) / if(...)
      // (best-effort check: look back for keyword right before '(' that matches if/for/while)
      bool controlHeader = false;
      for (int back = (int)i; back >= 0 && back >= (int)i - 8; back--) {
        if (tokens[back].lexeme == "if" || tokens[back].lexeme == "for" || tokens[back].lexeme == "while") {
          controlHeader = true;
          break;
        }
        if (tokens[back].lexeme == "{" || tokens[back].lexeme == ";" ) break;
      }
      if (!controlHeader) {
        out.push_back(";");
        FixItem f;
        f.from = "<missing>";
        f.to = ";";
        f.confidence = 0.78;
        f.explanation = "Inserted missing semicolon before '}' to terminate the previous statement.";
        f.context = "before '}'";
        fixes.push_back(f);
        confAccum += f.confidence;
      }
    }
  }

  // rebuild string with minimal spacing
  std::string s;
  auto needsSpaceBefore = [](const std::string& tok) {
    static const std::unordered_set<std::string> noSpaceBefore = {")","]","}",";",",",":","::"};
    return !noSpaceBefore.count(tok);
  };
  auto needsSpaceAfter = [](const std::string& tok) {
    static const std::unordered_set<std::string> noSpaceAfter = {"(","[","{","::"};
    return !noSpaceAfter.count(tok);
  };
  for (size_t i = 0; i < out.size(); i++) {
    if (!s.empty()) {
      const std::string& prev = out[i - 1];
      const std::string& tok = out[i];
      if (needsSpaceAfter(prev) && needsSpaceBefore(tok)) s.push_back(' ');
    }
    s += out[i];
  }
  (void)code;
  return s;
}

std::string AutoCorrectEngine::keywordBeforeMatchingParen(const std::vector<Token>& tokens, size_t idx) {
  if (idx >= tokens.size() || tokens[idx].lexeme != ")") return "";
  int pDepth = 1;
  for (int i = (int)idx - 1; i >= 0; i--) {
    const auto& lx = tokens[i].lexeme;
    if (lx == ")") pDepth++;
    else if (lx == "(") {
      pDepth--;
      if (pDepth == 0) {
        int j = i - 1;
        if (j >= 0) {
          if (tokens[j].lexeme == "if" || tokens[j].lexeme == "while" || tokens[j].lexeme == "for")
            return tokens[j].lexeme;
          if (j >= 1 && tokens[j].type == TokenType::Identifier) {
            const auto& ty = tokens[j - 1].lexeme;
            if (ty == "int" || ty == "float" || ty == "double" || ty == "char" || ty == "void" || ty == "bool")
              return "function";
          }
        }
        return "";
      }
    }
  }
  return "";
}

std::string AutoCorrectEngine::fixMissingBraces(const std::vector<Token>& tokens,
                                                std::vector<FixItem>& fixes,
                                                double& confAccum) const {
  std::vector<std::string> out;
  std::vector<std::string> blockStack;

  static const std::unordered_set<std::string> control = {"if", "while", "for"};
  static const std::unordered_set<std::string> types = {
      "int", "float", "double", "char", "void", "bool", "long", "short", "signed", "unsigned"};

  auto insertOpen = [&](const std::string& kind, const std::string& ctx) {
    out.push_back("{");
    blockStack.push_back(kind);
    FixItem f;
    f.from = "<missing>";
    f.to = "{";
    f.confidence = 0.82;
    f.explanation = "Inserted missing opening brace `{` for block body.";
    f.context = ctx;
    fixes.push_back(f);
    confAccum += f.confidence;
  };

  auto insertClose = [&](const std::string& ctx) {
    if (blockStack.empty()) return;
    blockStack.pop_back();
    out.push_back("}");
    FixItem f;
    f.from = "<missing>";
    f.to = "}";
    f.confidence = 0.8;
    f.explanation = "Inserted missing closing brace `}` to complete block.";
    f.context = ctx;
    fixes.push_back(f);
    confAccum += f.confidence;
  };

  std::function<void(const Token*)> tryCloseBlocksBefore;
  tryCloseBlocksBefore = [&](const Token* next) {
    if (!next || next->type == TokenType::End) {
      while (!blockStack.empty()) insertClose("end of file");
      return;
    }
    if (next->lexeme == "}") return;

    const bool nextIsControl = control.count(next->lexeme) != 0;
    const bool nextIsDecl = next->type == TokenType::Keyword && types.count(next->lexeme) != 0;
    const bool nextIsReturn = next->lexeme == "return";
    const bool nextIsElse = next->lexeme == "else";

    if (blockStack.empty()) return;
    const std::string& top = blockStack.back();

    if (top == "function" && (nextIsControl || nextIsDecl || nextIsElse)) return;

    if (top != "function" && (nextIsControl || nextIsDecl || nextIsReturn || nextIsElse)) {
      insertClose(std::string("before '") + next->lexeme + "'");
      tryCloseBlocksBefore(next);
    }
  };

  auto needsSpaceBefore = [](const std::string& tok) {
    static const std::unordered_set<std::string> noSpaceBefore = {")", "]", "}", ";", ",", ":", "::"};
    return !noSpaceBefore.count(tok);
  };
  auto needsSpaceAfter = [](const std::string& tok) {
    static const std::unordered_set<std::string> noSpaceAfter = {"(", "[", "{", "::"};
    return !noSpaceAfter.count(tok);
  };

  auto rebuild = [&]() {
    std::string s;
    for (size_t i = 0; i < out.size(); i++) {
      if (!s.empty()) {
        const std::string& prev = out[i - 1];
        const std::string& tok = out[i];
        if (needsSpaceAfter(prev) && needsSpaceBefore(tok)) s.push_back(' ');
      }
      s += out[i];
    }
    return s;
  };

  for (size_t idx = 0; idx < tokens.size(); idx++) {
    const auto& t = tokens[idx];
    if (t.type == TokenType::End) break;
    const Token* next = (idx + 1 < tokens.size()) ? &tokens[idx + 1] : nullptr;

    tryCloseBlocksBefore(next);
    out.push_back(t.lexeme);

    if (t.lexeme == ")") {
      const std::string kw = keywordBeforeMatchingParen(tokens, idx);
      if (!kw.empty() && next) {
        const bool skip = next->lexeme == "{" || next->lexeme == ";" || (kw == "if" && next->lexeme == "else");
        if (!skip) {
          const std::string kind = (kw == "function") ? "function" : kw;
          insertOpen(kind, kw == "function" ? "after function header" : "after " + kw + " (...)");
        }
      }
    }

    if (t.lexeme == "else" && next && next->lexeme != "if" && next->lexeme != "{") {
      insertOpen("else", "after else");
    }
  }

  tryCloseBlocksBefore(nullptr);

  int balance = 0;
  for (const auto& p : out) {
    if (p == "{") balance++;
    if (p == "}") balance--;
  }
  while (balance > 0) {
    out.push_back("}");
    balance--;
    FixItem f;
    f.from = "<missing>";
    f.to = "}";
    f.confidence = 0.76;
    f.explanation = "Inserted `}` to balance unmatched `{` in source.";
    f.context = "brace balance";
    fixes.push_back(f);
    confAccum += f.confidence;
  }

  return rebuild();
}

AutoCorrectResult AutoCorrectEngine::autoCorrect(const std::string& code,
                                                 const std::vector<Token>& tokens,
                                                 const ParseResult& parsed,
                                                 const AutoCorrectOptions& opts) const {
  AutoCorrectResult r;
  r.enabled = opts.enable;
  r.correctedCode = code;
  r.errors = parsed.errors;
  r.ngramStats = model_.statsJson();

  if (!opts.enable) {
    r.confidence = 0;
    r.syntaxAccuracyScore = parsed.ok ? 100.0 : 0.0;
    return r;
  }

  double confAccum = 0.0;
  std::vector<FixItem> fixes;

  // Stage A: keyword typos using Levenshtein + N-Gram
  std::string stageA = fixKeywordTypos(tokens, opts.model, fixes, confAccum);

  // Stage B: braces before semicolons (so if (...) body is not split by ';')
  Tokenizer tok2;
  auto t2 = tok2.tokenize(stageA);
  std::string stageB = fixMissingBraces(t2, fixes, confAccum);

  // Stage C: semicolons
  Tokenizer tok3;
  auto t3 = tok3.tokenize(stageB);
  std::string stageC = fixMissingSemicolons(stageB, t3, fixes, confAccum);

  r.correctedCode = stageC;
  r.fixes = fixes;

  // Convert accumulated fix confidence into a single score.
  // 0 fixes => 60 if syntax was ok else 35; else weighted towards 85..99.
  if (fixes.empty()) {
    r.confidence = parsed.ok ? 65.0 : 40.0;
  } else {
    double avg = confAccum / (double)fixes.size();
    r.confidence = std::min(99.0, 70.0 + avg * 30.0);
  }

  r.syntaxAccuracyScore = parsed.ok ? 100.0 : std::max(20.0, 100.0 - (double)parsed.errors.size() * 12.0);
  return r;
}

