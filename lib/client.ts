import { chunkPages, type Doc } from "./rag";

export async function api(path: string, key: string, body: unknown, signal?: AbortSignal): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`/api/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", ...(key && { "x-gemini-key": key }) },
      body: JSON.stringify(body),
      signal,
    });
    if (res.ok) return res;
    const data = await res.json().catch(() => ({}));
    // Na indexação, o plano gratuito esbarra no limite por minuto: espera e tenta de novo.
    if (res.status === 429 && path === "embed" && attempt < 4) {
      await new Promise((r) => setTimeout(r, 1000 * Math.min(data.retryAfter ?? 20, 65)));
      continue;
    }
    const slow = res.status === 504 ? "O Gemini demorou demais para responder. Tente de novo." : "";
    throw new Error(data.error || slow || `Erro ${res.status}`);
  }
}

export async function embed(texts: string[], key: string): Promise<number[][]> {
  return (await (await api("embed", key, { texts })).json()).vectors;
}

// O PDF é lido no próprio navegador: o arquivo nunca é enviado ao servidor.
export async function indexPdf(file: File, key: string, onProgress: (label: string, ratio: number) => void): Promise<Doc> {
  onProgress("Lendo o PDF", 0);
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
  const { text, totalPages } = await extractText(pdf, { mergePages: false });
  const pieces = chunkPages(text);
  if (!pieces.length) throw new Error("Não encontrei texto neste PDF. Se for digitalizado (imagem), passe um OCR antes.");
  if (pieces.length > 1500) throw new Error("PDF grande demais. Divida em partes menores (até cerca de 500 páginas).");

  const name = file.name.replace(/\.pdf$/i, "");
  const chunks: Doc["chunks"] = [];
  for (let i = 0; i < pieces.length; i += 50) {
    onProgress(`Indexando trechos ${i + 1} a ${Math.min(i + 50, pieces.length)} de ${pieces.length}`, i / pieces.length);
    const batch = pieces.slice(i, i + 50);
    const vectors = await embed(batch.map((p) => `title: ${name} | text: ${p.text}`), key);
    batch.forEach((p, j) => chunks.push({ ...p, vector: vectors[j] }));
  }
  return { id: crypto.randomUUID(), name, pages: totalPages, chunks };
}
