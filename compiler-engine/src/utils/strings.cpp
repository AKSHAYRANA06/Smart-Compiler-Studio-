#include "utils/strings.h"

#include <cctype>
#include <sstream>

namespace Strings {

std::vector<std::string> splitWhitespace(const std::string& s) {
  std::vector<std::string> out;
  std::istringstream iss(s);
  std::string tok;
  while (iss >> tok) out.push_back(tok);
  return out;
}

std::string toLower(std::string s) {
  for (auto& c : s) c = (char)std::tolower((unsigned char)c);
  return s;
}

bool isAlpha(char c) { return std::isalpha((unsigned char)c) != 0; }
bool isAlnum(char c) { return std::isalnum((unsigned char)c) != 0; }
bool isDigit(char c) { return std::isdigit((unsigned char)c) != 0; }

} // namespace Strings

