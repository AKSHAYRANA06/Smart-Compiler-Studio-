import type { Node, Edge } from "reactflow";
import type { AstNode } from "./types";

const X_GAP = 240;
const Y_GAP = 110;

const TYPE_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  Program: { bg: "rgba(59,130,246,0.18)", border: "rgba(96,165,250,0.5)", text: "#dbeafe" },
  Function: { bg: "rgba(168,85,247,0.18)", border: "rgba(192,132,252,0.5)", text: "#f3e8ff" },
  IfStatement: { bg: "rgba(251,191,36,0.15)", border: "rgba(251,191,36,0.45)", text: "#fef3c7" },
  WhileLoop: { bg: "rgba(34,197,94,0.15)", border: "rgba(74,222,128,0.45)", text: "#dcfce7" },
  ForLoop: { bg: "rgba(34,197,94,0.15)", border: "rgba(74,222,128,0.45)", text: "#dcfce7" },
  ReturnStatement: { bg: "rgba(244,63,94,0.15)", border: "rgba(251,113,133,0.45)", text: "#ffe4e6" },
  VariableDeclaration: { bg: "rgba(14,165,233,0.15)", border: "rgba(56,189,248,0.45)", text: "#e0f2fe" },
  Assignment: { bg: "rgba(99,102,241,0.15)", border: "rgba(129,140,248,0.45)", text: "#e0e7ff" },
  BinaryExpression: { bg: "rgba(100,116,139,0.2)", border: "rgba(148,163,184,0.4)", text: "#f1f5f9" },
  CallExpression: { bg: "rgba(236,72,153,0.15)", border: "rgba(244,114,182,0.45)", text: "#fce7f3" },
  Include: { bg: "rgba(45,212,191,0.12)", border: "rgba(45,212,191,0.4)", text: "#ccfbf1" },
  Block: { bg: "rgba(255,255,255,0.06)", border: "rgba(255,255,255,0.15)", text: "#e5e5e5" },
};

function styleForType(type: string) {
  return TYPE_COLORS[type] ?? { bg: "rgba(255,255,255,0.06)", border: "rgba(255,255,255,0.12)", text: "#fff" };
}

/** Centered tree layout — much cleaner than naive level counters */
export function layoutAstTree(ast: AstNode | null): { nodes: Node[]; edges: Edge[] } {
  if (!ast) return { nodes: [], edges: [] };

  const nodes: Node[] = [];
  const edges: Edge[] = [];
  let nextLeaf = 0;

  function walk(n: AstNode, depth: number): number {
    const children = n.children ?? [];
    let x: number;

    if (children.length === 0) {
      x = nextLeaf * X_GAP;
      nextLeaf++;
    } else {
      const xs = children.map((c) => walk(c, depth + 1));
      x = (xs[0] + xs[xs.length - 1]) / 2;
      for (const c of children) {
        edges.push({
          id: `${n.id}->${c.id}`,
          source: n.id,
          target: c.id,
          type: "smoothstep",
          style: { stroke: "rgba(147,197,253,0.5)", strokeWidth: 2 },
        });
      }
    }

    const colors = styleForType(n.type);
    const label = n.label ? `${n.type}\n${n.label}` : n.type;

    nodes.push({
      id: n.id,
      position: { x, y: depth * Y_GAP },
      data: { label, nodeType: n.type },
      style: {
        background: colors.bg,
        border: `1px solid ${colors.border}`,
        color: colors.text,
        borderRadius: 12,
        padding: "10px 14px",
        fontSize: 12,
        fontWeight: 600,
        lineHeight: 1.35,
        whiteSpace: "pre-line",
        minWidth: 120,
        maxWidth: 220,
        textAlign: "center",
        boxShadow: "0 4px 24px rgba(0,0,0,0.35)",
      },
    });

    return x;
  }

  walk(ast, 0);
  return { nodes, edges };
}
