#pragma once
#include <map>
#include <string>
#include <unordered_map>
#include <vector>

#include "utils/json.h"

struct NGramPrediction {
  std::string token;
  double probability = 0.0;
  double score = 0.0;
};

class NGramModel {
 public:
  void train(const std::vector<std::string>& tokens);

  std::vector<NGramPrediction> predictNext(const std::vector<std::string>& context,
                                          const std::string& modelName,
                                          int k) const;

  Json::Value statsJson() const;

  double unigramProb(const std::string& w) const;
  double bigramProb(const std::string& a, const std::string& b) const;
  double trigramProb(const std::string& a, const std::string& b, const std::string& c) const;

  const std::unordered_map<std::string, int>& unigram() const { return uni_; }

 private:
  std::unordered_map<std::string, int> uni_;
  std::unordered_map<std::string, std::unordered_map<std::string, int>> bi_;
  std::map<std::string, std::map<std::string, std::unordered_map<std::string, int>>> tri_;
  int total_ = 0;

  double smoothProb(int count, int denom, int vocab) const;
  int vocabSize() const;
};

