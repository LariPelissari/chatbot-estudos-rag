// Funções puras: rodam no navegador e nos testes.
export type Chunk = { page: number; text: string; vector: number[] };
export type Doc = { id: string; name: string; pages: number; chunks: Chunk[] };
export type Source = { doc: string; page: number; text: string };

export function chunkPages(pages: string[], size = 1000, overlap = 200) {
  const out: { page: number; text: string }[] = [];
  pages.forEach((raw, i) => {
    const text = raw.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
    let start = 0;
    while (start < text.length) {
      let end = Math.min(start + size, text.length);
      if (end < text.length) {
        const cut = Math.max(...["\n\n", "\n", ". ", " "].map((s) => {
          const at = text.lastIndexOf(s, end - s.length);
          return at > start + size / 2 ? at + s.length : -1;
        }));
        if (cut > 0) end = cut;
      }
      const piece = text.slice(start, end).trim();
      if (piece) out.push({ page: i + 1, text: piece });
      if (end >= text.length) break;
      start = end - overlap;
    }
  });
  return out;
}

export function cosine(a: number[], b: number[]) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na * nb) || 1);
}

export function search(docs: Doc[], query: number[], k = 6): Source[] {
  return docs
    .flatMap((d) => d.chunks.map((c) => ({ doc: d.name, page: c.page, text: c.text, score: cosine(query, c.vector) })))
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map(({ doc, page, text }) => ({ doc, page, text }));
}

// Amostra trechos espalhados por todo o material, sem estourar o limite.
export function sample(docs: Doc[], limit = 120_000) {
  const all = docs.flatMap((d) => d.chunks.map((c) => c.text));
  const total = all.reduce((n, t) => n + t.length + 2, 0);
  const step = Math.max(1, Math.ceil(total / limit));
  return all.filter((_, i) => i % step === 0).join("\n\n").slice(0, limit);
}
