# Smart Compiler Studio with N-Gram Error Correction

A full-stack educational compiler IDE that feels like a mix of VS Code + Replit + Compiler Explorer + an interactive compiler visualizer.

## What you get

- **Modern IDE UI** (React + Tailwind + Monaco + Framer Motion)
- **Compile & Auto Fix** button
- **N-Gram auto-correction** (Unigram/Bigram/Trigram) + Levenshtein typo matching + missing `;` and `{` `}` fixes
- **Real tokenization + parsing** (C++ compiler engine)
- **Real AST generation** (JSON) + **AST visualization** (React Flow)
- **Compiler phase visualization** (lex → parse → autocorrect → AST)

## Repo structure

```
frontend/
backend/
compiler-engine/
  lexer/
  parser/
  ast/
  ngram/
  utils/
data/
examples/
```

## Prerequisites

### Required (run the full stack)
- Node.js 18+ (recommended 20+)

### Optional (C++ engine — faster native binary)
- Windows: Visual Studio 2022 Build Tools (MSVC) or MinGW
- CMake 3.20+

If CMake is not installed, the backend automatically uses the **built-in JavaScript engine** (same features: tokenize, parse, N-Gram autocorrect, AST).

### Optional (to regenerate Flex/Bison sources)
This project **includes** `.l` and `.y` sources for educational completeness. To regenerate lexer/parser code you’ll need:
- Windows: `winflexbison`
- Or on Linux/macOS: `flex` + `bison`

The engine **does not require** Flex/Bison regeneration for the default build in this repo because it uses a built-in tokenizer + parser implementation, and the `.l/.y` are provided for learning + future extension.

## Quick start (dev)

From repo root:

```bash
npm install
npm run dev
```

This starts:
- Frontend: `http://localhost:5173`
- Backend: `http://localhost:4000`

## Build the C++ engine

```bash
npm run build:engine
```

## Try it

Open the UI and paste one of these (also in `examples/`):

### Example 1
```cpp
foor(i=0 i<10 i++)
  cout<<"Hello"
```

Expected auto-fixes:
- `foor` → `for`
- Insert missing `;` between clauses and after output statement

### Example 2
```cpp
whille(x<5){
  x=x+1
}
```

Expected auto-fixes:
- `whille` → `while`
- missing `;` after assignment

## API

- `POST /compile` — runs phases (tokenize → parse → autocorrect → parse → AST) and returns a structured JSON report
- `POST /autocorrect` — returns corrected code + explanation + confidence + n-gram stats
- `POST /tokens` — tokens from tokenizer
- `POST /generate-ast` — AST JSON
- `POST /predict` — next-token prediction from N-Gram model

## AST full-screen view

After compiling, open **Full AST view** or navigate to:

`http://localhost:5173/ast`

## Git (version control)

This repo includes `.gitignore`, `.gitattributes`, and `LICENSE` (MIT).

**First-time setup** (from project root):

```bash
git init
git add .
git status
git commit -m "Initial commit: Smart Compiler Studio with N-Gram correction"
```

**What is ignored** (not committed): `node_modules/`, `frontend/dist/`, `compiler-engine/build/`, `.env`, IDE caches.

**What is committed**: source code, `package-lock.json`, `data/corpus.tokens.txt`, `examples/`.

**Clone on another machine:**

```bash
git clone <your-repo-url>
cd hydrogen
npm install
npm run dev
```

**Push to GitHub** (after creating a remote repo):

```bash
git remote add origin https://github.com/<user>/<repo>.git
git branch -M main
git push -u origin main
```

## Notes

- This is an **educational compiler studio**: the parser supports a practical subset of C/C++ constructs (includes, functions, declarations, assignments, if/while/for, return, calls, expressions).
- The N-Gram model is trained on `data/corpus.tokens.txt` and can be expanded with your own corpora.

