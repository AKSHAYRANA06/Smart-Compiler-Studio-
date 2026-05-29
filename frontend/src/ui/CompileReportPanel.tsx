import { useMemo } from "react";

export function CompileReportPanel({ report }: { report: any }) {
  const data = report;
  const original = data?.originalCode ?? "";
  const corrected = data?.autocorrect?.correctedCode ?? "";
  const errors = data?.autocorrect?.errors ?? data?.phases?.syntax?.errors ?? [];
  const fixes = data?.autocorrect?.fixes ?? [];
  const stats = data?.autocorrect?.ngramStats ?? null;

  const confidence = useMemo(() => {
    const c = data?.autocorrect?.confidence ?? null;
    if (typeof c === "number") return Math.max(0, Math.min(100, Math.round(c)));
    return null;
  }, [data]);

  if (!report) {
    return (
      <div className="p-4 text-sm text-neutral-300">
        Click <span className="font-semibold text-white">Compile & Auto Fix</span> to run the tokenizer, parser, N-Gram correction engine, and AST generator.
      </div>
    );
  }

  if (report.ok === false) {
    const msg = report.engine?.message ?? report.error ?? "Compilation failed";
    return (
      <div className="p-4 space-y-3 overflow-auto h-[calc(56vh-44px)]">
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 px-3 py-3 text-sm text-rose-100">
          <div className="font-semibold">Could not compile</div>
          <div className="text-xs text-rose-200/90 mt-1">{msg}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-3 space-y-3 overflow-auto h-[calc(56vh-44px)]">
      <Panel title="Summary">
        <div className="grid grid-cols-2 gap-2 text-xs">
          <Kpi label="Confidence" value={confidence == null ? "—" : `${confidence}%`} />
          <Kpi label="Model" value={data?.autocorrect?.model ?? "—"} />
          <Kpi label="Errors" value={String(errors.length)} />
          <Kpi label="Fixes" value={String(fixes.length)} />
        </div>
        {stats ? (
          <div className="mt-2 text-xs text-neutral-400">
            N-Gram: uni {stats.unigramSize}, bi {stats.bigramSize}, tri {stats.trigramSize} • trained tokens {stats.trainingTokens}
          </div>
        ) : null}
      </Panel>

      <Panel title={`Errors (${errors.length})`}>
        {errors.length === 0 ? (
          <div className="text-xs text-neutral-400">No syntax issues detected.</div>
        ) : (
          <ul className="space-y-2">
            {errors.map((e: any, i: number) => (
              <li key={i} className="rounded-xl bg-rose-500/10 border border-rose-500/20 px-3 py-2">
                <div className="text-xs text-rose-200 font-semibold">{e.message ?? String(e)}</div>
                {e.hint ? <div className="text-[11px] text-neutral-300 mt-1">{e.hint}</div> : null}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title={`Fixes (${fixes.length})`}>
        {fixes.length === 0 ? (
          <div className="text-xs text-neutral-400">No auto-fixes applied.</div>
        ) : (
          <ul className="space-y-2">
            {fixes.map((f: any, i: number) => (
              <li key={i} className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-3 py-2">
                <div className="text-xs text-emerald-200 font-semibold">
                  {f.from} → {f.to}{" "}
                  <span className="text-neutral-400 font-normal">({Math.round((f.confidence ?? 0) * 100)}%)</span>
                </div>
                <div className="text-[11px] text-neutral-300 mt-1">{f.explanation}</div>
                {f.context ? <div className="text-[11px] text-neutral-500 mt-1">Context: {f.context}</div> : null}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Original vs Corrected">
        <div className="grid grid-cols-1 gap-2">
          <CodeBox title="Original" code={original} />
          <CodeBox title="Corrected" code={corrected} />
        </div>
      </Panel>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: any }) {
  return (
    <div className="rounded-2xl bg-black/20 border border-white/10 overflow-hidden">
      <div className="px-3 py-2 border-b border-white/10 text-xs text-neutral-300">{title}</div>
      <div className="p-3">{children}</div>
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-black/20 border border-white/10 px-3 py-2">
      <div className="text-[10px] text-neutral-500">{label}</div>
      <div className="text-sm font-semibold text-white">{value}</div>
    </div>
  );
}

function CodeBox({ title, code }: { title: string; code: string }) {
  return (
    <div className="rounded-xl bg-neutral-950/60 border border-white/10 overflow-hidden">
      <div className="px-3 py-2 border-b border-white/10 text-[10px] text-neutral-400">{title}</div>
      <pre className="p-3 text-[11px] leading-relaxed text-neutral-200 overflow-auto whitespace-pre-wrap">{code}</pre>
    </div>
  );
}

