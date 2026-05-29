#include "utils/fs.h"

#include <fstream>
#include <sstream>
#include <string>
#include <vector>

#if defined(_WIN32)
#include <windows.h>
#endif

namespace Fs {

static std::string parentDir(const std::string& p) {
  auto pos = p.find_last_of("/\\");
  if (pos == std::string::npos) return "";
  return p.substr(0, pos);
}

static bool fileExists(const std::string& p) {
  std::ifstream f(p);
  return f.good();
}

static std::string exePath() {
#if defined(_WIN32)
  char buf[MAX_PATH];
  DWORD len = GetModuleFileNameA(nullptr, buf, MAX_PATH);
  return std::string(buf, buf + len);
#else
  return "";
#endif
}

std::string resolveRepoRelative(const std::string& rel) {
  // Assume engine is executed from compiler-engine/build/...; climb up to repo root.
  // If that fails, just return rel.
  const std::string exe = exePath();
  if (exe.empty()) return rel;

  std::string dir = parentDir(exe);
  for (int i = 0; i < 6; i++) {
    const std::string candidate = dir + "\\" + rel;
    if (fileExists(candidate)) return candidate;
    dir = parentDir(dir);
    if (dir.empty()) break;
  }
  return rel;
}

std::vector<std::string> readTokensOrEmpty(const std::string& file) {
  std::ifstream in(file);
  if (!in.good()) return {};
  std::vector<std::string> toks;
  std::string t;
  while (in >> t) toks.push_back(t);
  return toks;
}

} // namespace Fs

