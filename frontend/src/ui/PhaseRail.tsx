import { motion } from "framer-motion";

const phases = [
  { key: "lexical", title: "Lexical Analysis", desc: "Tokenizer output" },
  { key: "syntax", title: "Syntax Analysis", desc: "Parser + errors" },
  { key: "autocorrect", title: "Auto Correction", desc: "N-Gram + Levenshtein" },
  { key: "ast", title: "AST", desc: "Syntax hierarchy JSON" },
];

export function PhaseRail({ report }: { report: any }) {
  const ok = report ? report.ok !== false : true;
  const runtime = report?.runtime;
  return (
    <div className="glass rounded-2xl shadow-glass border border-white/10 overflow-hidden">
      <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between">
        <div className="text-sm text-neutral-200">Compiler Pipeline</div>
        <div className="flex flex-col items-end gap-0.5">
          <div className={["text-xs", ok ? "text-emerald-300" : "text-rose-300"].join(" ")}>
            {!report ? "Idle" : ok ? "OK" : "Failed"}
          </div>
          {runtime ? (
            <div className="text-[10px] text-neutral-500">
              {runtime === "cpp" ? "C++ engine" : "JS engine (built-in)"}
            </div>
          ) : null}
        </div>
      </div>
      <div className="p-3 space-y-2">
        {phases.map((p, idx) => {
          const active =
            (p.key === "lexical" && report?.phases?.lexical) ||
            (p.key === "syntax" && report?.phases?.syntax) ||
            (p.key === "autocorrect" && report?.autocorrect) ||
            (p.key === "ast" && report?.phases?.ast?.ast);
          return (
            <motion.div
              key={p.key}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.03 }}
              className={[
                "rounded-xl border px-3 py-2",
                active ? "bg-white/10 border-white/15" : "bg-black/15 border-white/10",
              ].join(" ")}
            >
              <div className="flex items-center justify-between">
                <div className="text-sm font-semibold text-white">{p.title}</div>
                <div className={["text-xs", active ? "text-blue-200" : "text-neutral-500"].join(" ")}>
                  {active ? "✓" : "—"}
                </div>
              </div>
              <div className="text-xs text-neutral-400 mt-1">{p.desc}</div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

