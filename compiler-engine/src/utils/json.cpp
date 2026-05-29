#include "utils/json.h"

#include <cmath>
#include <sstream>

namespace Json {

static std::string escape(const std::string& s) {
  std::string out;
  out.reserve(s.size() + 8);
  for (char c : s) {
    switch (c) {
      case '\\': out += "\\\\"; break;
      case '"': out += "\\\""; break;
      case '\n': out += "\\n"; break;
      case '\r': out += "\\r"; break;
      case '\t': out += "\\t"; break;
      default:
        if ((unsigned char)c < 0x20) {
          std::ostringstream ss;
          ss << "\\u" << std::hex << (int)((unsigned char)c);
          out += ss.str();
        } else {
          out += c;
        }
    }
  }
  return out;
}

static std::string numToString(double n) {
  if (std::isfinite(n) == 0) return "null";
  if (std::floor(n) == n) {
    std::ostringstream ss;
    ss << (long long)n;
    return ss.str();
  }
  std::ostringstream ss;
  ss.setf(std::ios::fixed);
  ss.precision(6);
  ss << n;
  auto s = ss.str();
  while (!s.empty() && s.back() == '0') s.pop_back();
  if (!s.empty() && s.back() == '.') s.pop_back();
  return s.empty() ? "0" : s;
}

static std::string stringifyObj(const Obj& o);
static std::string stringifyArr(const Arr& a);

std::string stringify(const Value& v) {
  if (std::holds_alternative<std::nullptr_t>(v.v)) return "null";
  if (auto b = std::get_if<bool>(&v.v)) return *b ? "true" : "false";
  if (auto n = std::get_if<double>(&v.v)) return numToString(*n);
  if (auto s = std::get_if<std::string>(&v.v)) return "\"" + escape(*s) + "\"";
  if (auto o = std::get_if<Obj>(&v.v)) return stringifyObj(*o);
  if (auto a = std::get_if<Arr>(&v.v)) return stringifyArr(*a);
  return "null";
}

static std::string stringifyObj(const Obj& o) {
  std::string out = "{";
  bool first = true;
  for (const auto& kv : o) {
    if (!first) out += ",";
    first = false;
    out += "\"" + escape(kv.first) + "\":" + stringify(kv.second);
  }
  out += "}";
  return out;
}

static std::string stringifyArr(const Arr& a) {
  std::string out = "[";
  bool first = true;
  for (const auto& x : a) {
    if (!first) out += ",";
    first = false;
    out += stringify(x);
  }
  out += "]";
  return out;
}

Value arrString(const std::vector<std::string>& xs) {
  Arr a;
  a.reserve(xs.size());
  for (const auto& s : xs) a.emplace_back(s);
  return a;
}

Value arrPredictions(const std::vector<NGramPrediction>& preds) {
  Arr a;
  a.reserve(preds.size());
  for (const auto& p : preds) {
    Obj o;
    o["token"] = p.token;
    o["probability"] = p.probability;
    o["score"] = p.score;
    a.emplace_back(o);
  }
  return a;
}

Value lexicalJson(const std::vector<Token>& tokens) {
  Obj o;
  Arr arr;
  arr.reserve(tokens.size());
  for (const auto& t : tokens) {
    Obj x;
    x["type"] = t.typeName();
    x["lexeme"] = t.lexeme;
    x["line"] = t.line;
    x["col"] = t.col;
    arr.emplace_back(x);
  }
  o["tokens"] = arr;
  o["tokenCount"] = (int)tokens.size();
  return o;
}

Value syntaxJson(const ParseResult& parsed) {
  Obj o;
  o["ok"] = parsed.ok;
  Arr errs;
  for (const auto& e : parsed.errors) {
    Obj x;
    x["message"] = e.message;
    x["line"] = e.line;
    x["col"] = e.col;
    x["hint"] = e.hint;
    errs.emplace_back(x);
  }
  o["errors"] = errs;
  return o;
}

static Value astNodeJson(const std::shared_ptr<AstNode>& n) {
  if (!n) return nullptr;
  Obj o;
  o["id"] = n->id;
  o["type"] = n->type;
  if (!n->label.empty()) o["label"] = n->label;
  Arr ch;
  for (const auto& c : n->children) ch.emplace_back(astNodeJson(c));
  o["children"] = ch;
  return o;
}

Value astJson(const ParseResult& parsed) {
  Obj o;
  if (!parsed.ok || !parsed.astRoot) {
    o["ast"] = nullptr;
    o["nodeCount"] = 0;
    return o;
  }
  o["ast"] = astNodeJson(parsed.astRoot);
  o["nodeCount"] = parsed.astRoot->countNodes();
  return o;
}

Value autocorrectJson(const AutoCorrectResult& ac, const std::string& modelName) {
  Obj o;
  o["enabled"] = ac.enabled;
  o["model"] = modelName;
  o["correctedCode"] = ac.correctedCode;
  o["confidence"] = ac.confidence;
  o["syntaxAccuracyScore"] = ac.syntaxAccuracyScore;

  Arr errs;
  for (const auto& e : ac.errors) {
    Obj x;
    x["message"] = e.message;
    x["line"] = e.line;
    x["col"] = e.col;
    x["hint"] = e.hint;
    errs.emplace_back(x);
  }
  o["errors"] = errs;

  Arr fixes;
  for (const auto& f : ac.fixes) {
    Obj x;
    x["from"] = f.from;
    x["to"] = f.to;
    x["confidence"] = f.confidence;
    x["explanation"] = f.explanation;
    if (!f.context.empty()) x["context"] = f.context;
    fixes.emplace_back(x);
  }
  o["fixes"] = fixes;

  o["ngramStats"] = ac.ngramStats;
  return o;
}

} // namespace Json

