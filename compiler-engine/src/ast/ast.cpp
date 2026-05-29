#include "ast/ast.h"

int AstNode::countNodes() const {
  int c = 1;
  for (const auto& ch : children) c += ch ? ch->countNodes() : 0;
  return c;
}

std::shared_ptr<AstNode> AstFactory::make(const std::string& type, const std::string& label) {
  return std::make_shared<AstNode>(std::to_string(nextId++), type, label);
}

