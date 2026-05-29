import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runJsEngine } from "../engine/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function enginePath() {
  const root = path.resolve(__dirname, "../../../");
  const win = path.join(root, "compiler-engine", "build", "Release", "smart_compiler_engine.exe");
  const unix = path.join(root, "compiler-engine", "build", "smart_compiler_engine");
  return process.platform === "win32" ? win : unix;
}

function cppEngineAvailable() {
  return fs.existsSync(enginePath());
}

function runCppEngine({ code, mode, model, cursorTokenContext }) {
  return new Promise((resolve) => {
    const exe = enginePath();
    const args = ["--mode", mode];
    if (model) args.push("--model", model);
    if (cursorTokenContext?.length) args.push("--ctx", cursorTokenContext.join(" "));

    const child = spawn(exe, args, { stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    let err = "";
    child.stdout.on("data", (d) => (out += d.toString("utf8")));
    child.stderr.on("data", (d) => (err += d.toString("utf8")));
    child.on("close", (codeExit) => {
      if (codeExit !== 0) {
        resolve({
          ok: false,
          error: "engine_failed",
          engineStderr: err.trim(),
          raw: out.trim(),
        });
        return;
      }
      try {
        resolve(JSON.parse(out));
      } catch {
        resolve({
          ok: false,
          error: "engine_bad_json",
          engineStderr: err.trim(),
          raw: out.trim(),
        });
      }
    });

    child.stdin.write(code);
    child.stdin.end();
  });
}

async function runEngine({ code, mode, model, cursorTokenContext }) {
  if (cppEngineAvailable()) {
    const result = await runCppEngine({ code, mode, model, cursorTokenContext });
    if (result?.ok !== false) {
      return { ...result, runtime: "cpp" };
    }
    // If C++ engine fails at runtime, fall back to JS
    console.warn("[compile] C++ engine failed, using JavaScript fallback:", result.error);
  }

  return runJsEngine({ code, mode, model, cursorTokenContext });
}

export async function compilePipeline(code, options) {
  const autocorrect = options.autocorrect ?? true;
  const autocorrectOnly = options.autocorrectOnly ?? false;
  const predictOnly = options.predictOnly ?? false;
  const model = options.model ?? "trigram";

  if (predictOnly) {
    const result = await runEngine({
      code,
      mode: "predict",
      model,
      cursorTokenContext: options.cursorTokenContext ?? [],
    });
    return {
      ok: Boolean(result?.ok ?? true),
      prediction: result,
      runtime: result.runtime ?? "javascript",
    };
  }

  const mode = autocorrectOnly ? "autocorrect" : "compile";
  const result = await runEngine({ code, mode, model });

  if (result?.ok === false) {
    return {
      ok: false,
      error: result.error ?? "unknown",
      engine: result,
    };
  }

  if (!autocorrect) {
    return {
      ...result,
      autocorrect: { ...result.autocorrect, enabled: false },
    };
  }

  return result;
}
