import express from "express";
import cors from "cors";
import { z } from "zod";
import { compilePipeline } from "./services/compilePipeline.js";

const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));

app.get("/health", (_req, res) => res.json({ ok: true }));

const CodeBody = z.object({
  code: z.string().min(1),
  options: z
    .object({
      autocorrect: z.boolean().optional(),
      model: z.enum(["unigram", "bigram", "trigram"]).optional(),
    })
    .optional(),
});

app.post("/compile", async (req, res) => {
  const parsed = CodeBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request", details: parsed.error.flatten() });
  }
  const { code, options } = parsed.data;
  const result = await compilePipeline(code, options ?? {});
  res.json(result);
});

app.post("/autocorrect", async (req, res) => {
  const parsed = CodeBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request", details: parsed.error.flatten() });
  }
  const { code, options } = parsed.data;
  const result = await compilePipeline(code, { ...options, autocorrectOnly: true });
  res.json(result.autocorrect);
});

app.post("/tokens", async (req, res) => {
  const parsed = CodeBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request", details: parsed.error.flatten() });
  }
  const result = await compilePipeline(parsed.data.code, { autocorrect: false });
  res.json(result.phases.lexical);
});

app.post("/generate-ast", async (req, res) => {
  const parsed = CodeBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request", details: parsed.error.flatten() });
  }
  const result = await compilePipeline(parsed.data.code, { autocorrect: true });
  res.json(result.phases.ast);
});

app.post("/predict", async (req, res) => {
  const schema = z.object({
    code: z.string().min(1),
    cursorTokenContext: z.array(z.string()).max(3).optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request", details: parsed.error.flatten() });
  }
  const result = await compilePipeline(parsed.data.code, { autocorrect: false, predictOnly: true, cursorTokenContext: parsed.data.cursorTokenContext });
  res.json(result.prediction);
});

const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => {
  console.log(`Backend listening on http://localhost:${port}`);
});

