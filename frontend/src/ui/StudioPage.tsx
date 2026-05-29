import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import Editor from "@monaco-editor/react";
import { PhaseRail } from "./PhaseRail";
import { AstPanel } from "./AstPanel";
import { CompileReportPanel } from "./CompileReportPanel";
import { compileCode } from "./api";
import { saveAstSession } from "../ast/storage";

const starter = `#include <iostream>
using namespace std;

int main(){
  int x=0
  whille(x<5){
    cout<<"Hello"
    x=x+1
  }
}
`;

type Tab = "report" | "ast";

export function StudioPage() {
  const navigate = useNavigate();
  const [code, setCode] = useState(starter);
  const [tab, setTab] = useState<Tab>("report");
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<any>(null);
  const [model, setModel] = useState<"unigram" | "bigram" | "trigram">("trigram");

  const metrics = useMemo(() => {
    const r = report;
    return {
      errors: r?.autocorrect?.errors?.length ?? r?.phases?.syntax?.errors?.length ?? 0,
      fixes: r?.autocorrect?.fixes?.length ?? 0,
      tokens: r?.phases?.lexical?.tokens?.length ?? 0,
      astNodes: r?.phases?.ast?.nodeCount ?? 0,
      accuracy: r?.autocorrect?.syntaxAccuracyScore ?? null,
    };
  }, [report]);

  async function onCompile() {
    setBusy(true);
    try {
      const r = await compileCode(code, { model, autocorrect: true });
      setReport(r);
      if (r?.ok !== false && r?.autocorrect?.correctedCode) {
        setCode(r.autocorrect.correctedCode);
      }
      if (r?.ok !== false && r?.phases?.ast?.ast) {
        saveAstSession({
          ast: r.phases.ast.ast,
          nodeCount: r.phases.ast.nodeCount ?? 0,
        });
        setTab("ast");
      } else {
        setTab("report");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-neutral-950 bg-glow">
      <div className="mx-auto max-w-[1550px] px-4 py-4">
        <TopBar
          busy={busy}
          onCompile={onCompile}
          model={model}
          setModel={setModel}
          metrics={metrics}
          onOpenAst={() => navigate("/ast")}
          hasAst={Boolean(report?.phases?.ast?.ast)}
        />

        <div className="mt-4 grid grid-cols-12 gap-4">
          <div className="col-span-2">
            <Sidebar tab={tab} setTab={setTab} report={report} onOpenAst={() => navigate("/ast")} />
          </div>

          <div className="col-span-7 glass rounded-2xl shadow-glass border border-white/10 overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 border-b border-white/10">
              <div className="text-sm text-neutral-200">Editor</div>
              <div className="text-xs text-neutral-400">Monaco (C/C++)</div>
            </div>
            <div className="h-[72vh]">
              <Editor
                height="100%"
                defaultLanguage="cpp"
                theme="vs-dark"
                value={code}
                onChange={(v) => setCode(v ?? "")}
                options={{
                  fontSize: 14,
                  minimap: { enabled: true },
                  wordWrap: "on",
                  smoothScrolling: true,
                  cursorSmoothCaretAnimation: "on",
                  padding: { top: 14, bottom: 14 },
                }}
              />
            </div>
          </div>

          <div className="col-span-3 space-y-4">
            <PhaseRail report={report} />
            <div className="glass rounded-2xl shadow-glass border border-white/10 overflow-hidden h-[56vh]">
              <div className="flex items-center justify-between px-3 py-2 border-b border-white/10 gap-2">
                <div className="text-sm text-neutral-200 shrink-0">
                  {tab === "ast" ? "AST Preview" : "Compile & Auto Fix"}
                </div>
                <div className="flex gap-2 flex-wrap justify-end">
                  <TabButton active={tab === "report"} onClick={() => setTab("report")} label="Report" />
                  <TabButton active={tab === "ast"} onClick={() => setTab("ast")} label="AST" />
                </div>
              </div>
              <div className="h-full">
                {tab === "ast" ? (
                  <AstPanel report={report} onOpenFullView={() => navigate("/ast")} />
                ) : (
                  <CompileReportPanel report={report} />
                )}
              </div>
            </div>
          </div>
        </div>

        <footer className="mt-4 text-xs text-neutral-500">
          Smart Compiler Studio — N-Gram Error Correction • AST + Phase Visualizer
        </footer>
      </div>
    </div>
  );
}

function TopBar(props: {
  busy: boolean;
  onCompile: () => void;
  model: "unigram" | "bigram" | "trigram";
  setModel: (m: "unigram" | "bigram" | "trigram") => void;
  metrics: { errors: number; fixes: number; tokens: number; astNodes: number; accuracy: number | null };
  onOpenAst: () => void;
  hasAst: boolean;
}) {
  return (
    <div className="glass rounded-2xl shadow-glass border border-white/10 px-4 py-3 flex items-center justify-between flex-wrap gap-3">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-blue-500/50 to-fuchsia-500/40 border border-white/10" />
        <div>
          <div className="text-sm font-semibold text-white">Smart Compiler Studio</div>
          <div className="text-xs text-neutral-400">N-Gram intelligent syntax auto-correction • AST & compiler phases</div>
        </div>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <select
          value={props.model}
          onChange={(e) => props.setModel(e.target.value as "unigram" | "bigram" | "trigram")}
          className="text-xs bg-black/30 border border-white/10 rounded-lg px-2 py-2 text-neutral-200"
        >
          <option value="unigram">Unigram</option>
          <option value="bigram">Bigram</option>
          <option value="trigram">Trigram</option>
        </select>

        {props.hasAst ? (
          <motion.button
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={props.onOpenAst}
            className="text-xs px-3 py-2 rounded-xl border border-blue-400/30 bg-blue-500/10 text-blue-200 hover:bg-blue-500/20 font-medium"
          >
            Full AST View
          </motion.button>
        ) : null}

        <motion.button
          whileTap={{ scale: 0.98 }}
          type="button"
          onClick={props.onCompile}
          disabled={props.busy}
          className="relative overflow-hidden rounded-xl px-4 py-2 text-sm font-semibold
          bg-gradient-to-r from-blue-500 to-fuchsia-500 text-white shadow-lg shadow-fuchsia-500/10
          disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {props.busy ? "Compiling…" : "Compile & Auto Fix"}
        </motion.button>

        <div className="hidden md:flex items-center gap-3 text-xs text-neutral-300">
          <Metric label="Errors" value={props.metrics.errors} />
          <Metric label="Fixes" value={props.metrics.fixes} />
          <Metric label="Tokens" value={props.metrics.tokens} />
          <Metric label="AST" value={props.metrics.astNodes} />
        </div>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="px-3 py-2 rounded-xl bg-black/25 border border-white/10">
      <div className="text-[10px] text-neutral-400">{label}</div>
      <div className="text-sm font-semibold text-white">{value}</div>
    </div>
  );
}

function TabButton({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "text-xs px-2 py-1 rounded-lg border",
        active ? "bg-white/10 border-white/15 text-white" : "bg-black/10 border-white/10 text-neutral-300 hover:bg-white/5",
      ].join(" ")}
    >
      {label}
    </button>
  );
}

function Sidebar(props: {
  tab: Tab;
  setTab: (t: Tab) => void;
  report: any;
  onOpenAst: () => void;
}) {
  const hasAst = Boolean(props.report?.phases?.ast?.ast);
  return (
    <div className="glass rounded-2xl shadow-glass border border-white/10 overflow-hidden">
      <div className="px-3 py-2 border-b border-white/10 text-xs text-neutral-400">Navigation</div>
      <div className="p-2 space-y-2">
        <NavItem label="Compile Report" active={props.tab === "report"} onClick={() => props.setTab("report")} />
        <NavItem label="AST Preview" active={props.tab === "ast"} onClick={() => props.setTab("ast")} />
        {hasAst ? (
          <button
            type="button"
            onClick={props.onOpenAst}
            className="w-full text-left px-3 py-2 rounded-xl border text-sm bg-blue-500/10 border-blue-400/25 text-blue-200 hover:bg-blue-500/20"
          >
            Open full AST page →
          </button>
        ) : null}
        <div className="mt-3 px-2 py-2 rounded-xl bg-black/20 border border-white/10">
          <div className="text-[10px] text-neutral-400">Tip</div>
          <div className="text-xs text-neutral-200 mt-1">
            Compile first, then open the full AST page for a clean tree layout.
          </div>
        </div>
      </div>
    </div>
  );
}

function NavItem({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "w-full text-left px-3 py-2 rounded-xl border text-sm",
        active ? "bg-white/10 border-white/15 text-white" : "bg-black/15 border-white/10 text-neutral-200 hover:bg-white/5",
      ].join(" ")}
    >
      {label}
    </button>
  );
}
