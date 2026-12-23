import { EMBED_DIMS, EMBED_MODEL, fail, gemini, geminiError, getKey } from "@/lib/gemini";

export const maxDuration = 60;

export async function POST(req: Request) {
  const key = getKey(req);
  if (!key) return fail("Informe sua Gemini API Key.", 401);
  const { texts } = await req.json().catch(() => ({}));
  if (!Array.isArray(texts) || !texts.length || texts.length > 50 || texts.some((t) => typeof t !== "string" || t.length > 4000))
    return fail("Pedido inválido.", 400);

  // Um item por texto: passar uma lista simples ao gemini-embedding-2 gera um único vetor.
  const res = await gemini(`${EMBED_MODEL}:batchEmbedContents`, key, {
    requests: texts.map((text: string) => ({
      model: `models/${EMBED_MODEL}`,
      content: { parts: [{ text }] },
      outputDimensionality: EMBED_DIMS,
    })),
  });
  if (!res.ok) return geminiError(res);
  const data = await res.json();
  return Response.json({ vectors: data.embeddings.map((e: { values: number[] }) => e.values) });
}
