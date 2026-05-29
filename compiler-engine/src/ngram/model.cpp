#include "ngram/model.h"

#include <algorithm>
#include <cmath>
#include <unordered_set>

void NGramModel::train(const std::vector<std::string>& tokens) {
  uni_.clear();
  bi_.clear();
  tri_.clear();
  total_ = 0;

  if (tokens.empty()) {
    // Small fallback corpus to keep the engine functional out-of-the-box.
    const std::vector<std::string> fallback = {
        "int","main","("," )","{","int","x","=","0",";","while","(","x","<","5",")","{",
        "x","=","x","+","1",";","}","return","0",";","}",
        "for","(","i","=","0",";","i","<","10",";","i","++",")","{","cout","<<","\"Hello\"",";","}"
    };
    train(fallback);
    return;
  }

  std::string prev1, prev2;
  bool has1 = false, has2 = false;
  for (const auto& w : tokens) {
    uni_[w]++;
    total_++;
    if (has1) bi_[prev1][w]++;
    if (has2) tri_[prev2][prev1][w]++;
    prev2 = prev1;
    prev1 = w;
    has2 = has1;
    has1 = true;
  }
}

int NGramModel::vocabSize() const { return (int)uni_.size(); }

double NGramModel::smoothProb(int count, int denom, int vocab) const {
  // Add-1 smoothing
  return (count + 1.0) / (denom + 1.0 * vocab);
}

double NGramModel::unigramProb(const std::string& w) const {
  auto it = uni_.find(w);
  const int count = (it == uni_.end()) ? 0 : it->second;
  return smoothProb(count, std::max(1, total_), std::max(1, vocabSize()));
}

double NGramModel::bigramProb(const std::string& a, const std::string& b) const {
  const int vocab = std::max(1, vocabSize());
  auto itA = bi_.find(a);
  int denom = 0;
  int count = 0;
  if (itA != bi_.end()) {
    for (const auto& kv : itA->second) denom += kv.second;
    auto itB = itA->second.find(b);
    if (itB != itA->second.end()) count = itB->second;
  }
  return smoothProb(count, std::max(1, denom), vocab);
}

double NGramModel::trigramProb(const std::string& a, const std::string& b, const std::string& c) const {
  const int vocab = std::max(1, vocabSize());
  auto itA = tri_.find(a);
  int denom = 0;
  int count = 0;
  if (itA != tri_.end()) {
    auto itB = itA->second.find(b);
    if (itB != itA->second.end()) {
      for (const auto& kv : itB->second) denom += kv.second;
      auto itC = itB->second.find(c);
      if (itC != itB->second.end()) count = itC->second;
    }
  }
  return smoothProb(count, std::max(1, denom), vocab);
}

std::vector<NGramPrediction> NGramModel::predictNext(const std::vector<std::string>& context,
                                                     const std::string& modelName,
                                                     int k) const {
  std::vector<NGramPrediction> preds;
  preds.reserve(uni_.size());

  std::string a, b;
  if (context.size() >= 2) {
    a = context[context.size() - 2];
    b = context[context.size() - 1];
  } else if (context.size() == 1) {
    b = context[0];
  }

  for (const auto& kv : uni_) {
    const std::string& w = kv.first;
    double p = 0.0;
    if (modelName == "unigram") p = unigramProb(w);
    else if (modelName == "bigram") p = context.empty() ? unigramProb(w) : bigramProb(b, w);
    else p = (context.size() >= 2) ? trigramProb(a, b, w) : (context.size() == 1 ? bigramProb(b, w) : unigramProb(w));
    preds.push_back(NGramPrediction{w, p, p});
  }

  std::sort(preds.begin(), preds.end(), [](const auto& x, const auto& y) { return x.score > y.score; });
  if ((int)preds.size() > k) preds.resize(k);
  return preds;
}

Json::Value NGramModel::statsJson() const {
  Json::Obj o;
  o["trainingTokens"] = total_;
  o["unigramSize"] = (int)uni_.size();
  o["bigramSize"] = (int)bi_.size();
  o["trigramSize"] = (int)tri_.size();
  return o;
}

