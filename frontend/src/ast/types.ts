export type AstNode = {
  id: string;
  type: string;
  label?: string;
  children?: AstNode[];
};

export type AstSession = {
  ast: AstNode;
  nodeCount: number;
  savedAt: number;
};
