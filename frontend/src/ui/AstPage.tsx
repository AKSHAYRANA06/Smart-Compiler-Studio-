import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { AstFlowView } from "../ast/AstFlowView";
import { loadAstSession } from "../ast/storage";

export function AstPage() {
  const navigate = useNavigate();
  const session = useMemo(() => loadAstSession(), []);

  const ast = session?.ast ?? null;
  const nodeCount = session?.nodeCount ?? 0;

  function exportJson() {
    if (!ast) return;
    const blob = new Blob([JSON.stringify(ast, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ast.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="h-screen flex flex-col bg-neutral-950 bg-glow overflow-hidden">
      <header className="shrink-0 glass border-b border-white/10 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="text-sm text-neutral-300 hover:text-white px-3 py-1.5 rounded-lg border border-white/10 bg-black/20 hover:bg-white/5"
          >
            ← Back to Studio
          </button>
          <div>
            <h1 className="text-base font-semibold text-white">Abstract Syntax Tree</h1>
            <p className="text-xs text-neutral-400">
              Full-screen view • {nodeCount} nodes • drag, zoom, and pan
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <motion.button
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={exportJson}
            disabled={!ast}
            className="text-xs px-3 py-2 rounded-lg border border-white/10 bg-black/25 text-neutral-200 hover:bg-white/5 disabled:opacity-40"
          >
            Export JSON
          </motion.button>
          <Link
            to="/"
            className="text-xs px-3 py-2 rounded-lg bg-gradient-to-r from-blue-500 to-fuchsia-500 text-white font-medium"
          >
            Open Editor
          </Link>
        </div>
      </header>

      {!ast ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 p-8 text-center">
          <p className="text-neutral-300 max-w-md">
            No AST saved yet. Compile your code in the studio, then use{" "}
            <span className="text-white font-medium">Open full AST view</span> from the AST tab.
          </p>
          <Link
            to="/"
            className="px-4 py-2 rounded-xl bg-white/10 border border-white/15 text-sm text-white hover:bg-white/15"
          >
            Go to Smart Compiler Studio
          </Link>
        </div>
      ) : (
        <main className="flex-1 min-h-0 p-3">
          <div className="h-full glass rounded-2xl border border-white/10 shadow-glass overflow-hidden">
            <AstFlowView ast={ast} variant="fullscreen" />
          </div>
        </main>
      )}

      <footer className="shrink-0 px-4 py-2 text-[10px] text-neutral-500 border-t border-white/5">
        Node colors: control flow (yellow/green), functions (purple), expressions (slate), calls (pink)
      </footer>
    </div>
  );
}
