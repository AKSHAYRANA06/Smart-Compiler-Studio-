import { AstFlowView } from "../ast/AstFlowView";
import { saveAstSession } from "../ast/storage";
import type { AstNode } from "../ast/types";

type Props = {
  report: any;
  onOpenFullView: () => void;
};

export function AstPanel({ report, onOpenFullView }: Props) {
  const ast: AstNode | null = report?.phases?.ast?.ast ?? null;
  const nodeCount = report?.phases?.ast?.nodeCount ?? 0;

  function handleOpenFull() {
    if (ast) {
      saveAstSession({ ast, nodeCount });
    }
    onOpenFullView();
  }

  if (!report) {
    return (
      <div className="p-4 text-sm text-neutral-300">
        Click <span className="font-semibold text-white">Compile & Auto Fix</span> to generate an AST.
      </div>
    );
  }

  if (!ast) {
    return (
      <div className="p-4 text-sm text-neutral-300">
        No AST available. Fix syntax errors and compile again.
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(56vh-44px)]">
      <div className="shrink-0 px-3 py-2 border-b border-white/10 flex items-center justify-between gap-2 bg-black/20">
        <span className="text-[11px] text-neutral-400">{nodeCount} nodes — preview only</span>
        <button
          type="button"
          onClick={handleOpenFull}
          className="text-xs px-3 py-1.5 rounded-lg font-medium bg-gradient-to-r from-blue-500 to-fuchsia-500 text-white hover:opacity-90"
        >
          Open full AST view →
        </button>
      </div>
      <div className="flex-1 min-h-0">
        <AstFlowView ast={ast} variant="compact" />
      </div>
    </div>
  );
}
