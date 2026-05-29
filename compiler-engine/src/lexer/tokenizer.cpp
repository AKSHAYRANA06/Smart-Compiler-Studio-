#include "lexer/tokenizer.h"

#include <unordered_set>

#include "utils/strings.h"

static const std::unordered_set<std::string> kKeywords = {
    "if",      "else",   "while",  "for",    "return", "int",   "float", "double",
    "char",    "void",   "bool",   "long",   "short",  "signed","unsigned",
    "include", "using",  "namespace", "std",  "cout",  "cin",   "true",  "false",
    "struct",  "class"
};

std::string Token::typeName() const {
  switch (type) {
    case TokenType::Identifier: return "Identifier";
    case TokenType::Keyword: return "Keyword";
    case TokenType::Number: return "Number";
    case TokenType::String: return "String";
    case TokenType::Char: return "Char";
    case TokenType::Operator: return "Operator";
    case TokenType::Punct: return "Punct";
    case TokenType::Preprocessor: return "Preprocessor";
    case TokenType::End: return "End";
  }
  return "Unknown";
}

static bool isKeyword(const std::string& s) {
  return kKeywords.find(s) != kKeywords.end();
}

std::vector<Token> Tokenizer::tokenize(const std::string& code) const {
  std::vector<Token> out;
  int line = 1;
  int col = 1;

  auto push = [&](TokenType ty, const std::string& lex, int l, int c) {
    out.push_back(Token{ty, lex, l, c});
  };

  const int n = (int)code.size();
  for (int i = 0; i < n;) {
    char ch = code[i];

    if (ch == '\n') {
      line++;
      col = 1;
      i++;
      continue;
    }
    if (ch == ' ' || ch == '\t' || ch == '\r') {
      col++;
      i++;
      continue;
    }

    // single-line comment
    if (ch == '/' && i + 1 < n && code[i + 1] == '/') {
      while (i < n && code[i] != '\n') i++;
      continue;
    }
    // block comment
    if (ch == '/' && i + 1 < n && code[i + 1] == '*') {
      i += 2;
      col += 2;
      while (i + 1 < n && !(code[i] == '*' && code[i + 1] == '/')) {
        if (code[i] == '\n') {
          line++;
          col = 1;
          i++;
        } else {
          col++;
          i++;
        }
      }
      if (i + 1 < n) {
        i += 2;
        col += 2;
      }
      continue;
    }

    // preprocessor line
    if (ch == '#') {
      int l = line, c = col;
      std::string lex;
      while (i < n && code[i] != '\n') {
        lex.push_back(code[i]);
        if (lex.rfind("#include", 0) == 0 && code[i] == '>') {
          i++;
          col++;
          break;
        }
        i++;
        col++;
      }
      push(TokenType::Preprocessor, lex, l, c);
      continue;
    }

    // string literal
    if (ch == '"') {
      int l = line, c = col;
      std::string lex;
      lex.push_back('"');
      i++;
      col++;
      while (i < n) {
        char cc = code[i];
        lex.push_back(cc);
        i++;
        col++;
        if (cc == '\\' && i < n) {
          lex.push_back(code[i]);
          i++;
          col++;
          continue;
        }
        if (cc == '"') break;
        if (cc == '\n') break;
      }
      push(TokenType::String, lex, l, c);
      continue;
    }

    // char literal
    if (ch == '\'') {
      int l = line, c = col;
      std::string lex;
      lex.push_back('\'');
      i++;
      col++;
      while (i < n) {
        char cc = code[i];
        lex.push_back(cc);
        i++;
        col++;
        if (cc == '\\' && i < n) {
          lex.push_back(code[i]);
          i++;
          col++;
          continue;
        }
        if (cc == '\'') break;
        if (cc == '\n') break;
      }
      push(TokenType::Char, lex, l, c);
      continue;
    }

    // number
    if (Strings::isDigit(ch)) {
      int l = line, c = col;
      std::string lex;
      while (i < n && (Strings::isDigit(code[i]) || code[i] == '.')) {
        lex.push_back(code[i]);
        i++;
        col++;
      }
      push(TokenType::Number, lex, l, c);
      continue;
    }

    // identifier/keyword
    if (Strings::isAlpha(ch) || ch == '_') {
      int l = line, c = col;
      std::string lex;
      while (i < n && (Strings::isAlnum(code[i]) || code[i] == '_')) {
        lex.push_back(code[i]);
        i++;
        col++;
      }
      if (isKeyword(lex)) push(TokenType::Keyword, lex, l, c);
      else push(TokenType::Identifier, lex, l, c);
      continue;
    }

    // two-char operators
    auto two = (i + 1 < n) ? std::string() + code[i] + code[i + 1] : "";
    static const std::unordered_set<std::string> kTwoOps = {
        "==", "!=", "<=", ">=", "++", "--", "&&", "||", "<<", ">>", "+=", "-=", "*=", "/=",
        "::"
    };
    if (!two.empty() && kTwoOps.count(two)) {
      push(TokenType::Operator, two, line, col);
      i += 2;
      col += 2;
      continue;
    }

    // one-char ops/punct
    int l = line, c = col;
    std::string lex(1, ch);
    static const std::unordered_set<char> kPunct = {'(', ')', '{', '}', ';', ',', '[', ']'};
    static const std::unordered_set<char> kOps = {'+', '-', '*', '/', '%', '=', '<', '>', '!', '&', '|', '.', ':'};
    if (kPunct.count(ch)) push(TokenType::Punct, lex, l, c);
    else if (kOps.count(ch)) push(TokenType::Operator, lex, l, c);
    else push(TokenType::Punct, lex, l, c);
    i++;
    col++;
  }

  out.push_back(Token{TokenType::End, "<EOF>", line, col});
  return out;
}

