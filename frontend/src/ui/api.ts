export async function compileCode(
  code: string,
  options: { model: "unigram" | "bigram" | "trigram"; autocorrect: boolean }
) {
  const res = await fetch("http://localhost:4000/compile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, options }),
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`Compile failed (${res.status}): ${t}`);
  }
  return res.json();
}

