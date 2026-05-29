import { useMemo } from "react";
import ReactFlow, { Background, Controls, MiniMap, type Node, type Edge } from "reactflow";
import "reactflow/dist/style.css";
import type { AstNode } from "./types";
import { layoutAstTree } from "./layout";

type Props = {
  ast: AstNode | null;
  /** compact = small sidebar preview; fullscreen = dedicated AST page */
  variant?: "compact" | "fullscreen";
};

export function AstFlowView({ ast, variant = "compact" }: Props) {
  const flow = useMemo(() => layoutAstTree(ast), [ast]);

  if (!ast) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-sm text-neutral-400">
        No AST to display.
      </div>
    );
  }

  const heightClass = variant === "fullscreen" ? "h-full" : "h-[calc(56vh-44px)]";

  return (
    <div className={heightClass}>
      <ReactFlow
        nodes={flow.nodes}
        edges={flow.edges}
        fitView
        fitViewOptions={{ padding: variant === "fullscreen" ? 0.25 : 0.15 }}
        minZoom={0.05}
        maxZoom={2}
        nodesDraggable
        nodesConnectable={false}
        proOptions={{ hideAttribution: true }}
      >
        <MiniMap
          pannable
          zoomable
          nodeStrokeWidth={2}
          nodeColor={(n) => {
            const t = (n.data as { nodeType?: string })?.nodeType ?? "";
            if (t.includes("Loop")) return "rgba(74,222,128,0.5)";
            if (t === "IfStatement") return "rgba(251,191,36,0.5)";
            if (t === "Function") return "rgba(192,132,252,0.5)";
            return "rgba(147,197,253,0.35)";
          }}
          className="!bg-neutral-900/90 !border-white/10"
        />
        <Controls className="!bg-neutral-900/90 !border-white/10 !shadow-lg" />
        <Background gap={20} color="rgba(255,255,255,0.05)" />
      </ReactFlow>
    </div>
  );
}
