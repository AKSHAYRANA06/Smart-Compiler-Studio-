#pragma once
#include <memory>
#include <string>
#include <vector>

struct AstNode {
  std::string id;
  std::string type;
  std::string label;
  std::vector<std::shared_ptr<AstNode>> children;

  AstNode(std::string id_, std::string type_, std::string label_ = "")
      : id(std::move(id_)), type(std::move(type_)), label(std::move(label_)) {}

  int countNodes() const;
};

struct AstFactory {
  int nextId = 1;
  std::shared_ptr<AstNode> make(const std::string& type, const std::string& label = "");
};

