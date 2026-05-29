#pragma once
#include <string>
#include <vector>

namespace Fs {
std::string resolveRepoRelative(const std::string& rel);
std::vector<std::string> readTokensOrEmpty(const std::string& file);
} // namespace Fs

