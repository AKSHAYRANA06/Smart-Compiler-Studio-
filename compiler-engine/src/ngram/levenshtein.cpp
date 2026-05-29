#include "ngram/levenshtein.h"

#include <algorithm>
#include <vector>

namespace Levenshtein {

int distance(const std::string& a, const std::string& b) {
  const int n = (int)a.size();
  const int m = (int)b.size();
  if (n == 0) return m;
  if (m == 0) return n;

  std::vector<int> prev(m + 1), cur(m + 1);
  for (int j = 0; j <= m; j++) prev[j] = j;
  for (int i = 1; i <= n; i++) {
    cur[0] = i;
    for (int j = 1; j <= m; j++) {
      int cost = (a[i - 1] == b[j - 1]) ? 0 : 1;
      cur[j] = std::min({prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost});
    }
    prev.swap(cur);
  }
  return prev[m];
}

} // namespace Levenshtein

