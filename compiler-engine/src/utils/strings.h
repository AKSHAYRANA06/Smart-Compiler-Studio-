#pragma once
#include <string>
#include <vector>

namespace Strings {
std::vector<std::string> splitWhitespace(const std::string& s);
std::string toLower(std::string s);
bool isAlpha(char c);
bool isAlnum(char c);
bool isDigit(char c);
} // namespace Strings

