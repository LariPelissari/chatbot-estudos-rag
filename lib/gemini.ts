// Só roda no servidor (rotas /api).
export const CHAT_MODEL = process.env.GEMINI_CHAT_MODEL || "gemini-3.8-flash";
// Usados quando o principal está sobrecarregado.
const FALLBACK_MODELS = ["gemini-3.6-flash", "gemini-3.5-flash-lite"];
export const EMBED_MODEL = "gemini-embedding-2";
export const EMBED_DIMS = 768;
const BASE = process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com/v1beta";

export function fail(message: string, status: number, retryAfter?: number) {
  return Response.json({ error: message, retryAfter }, { status });
}

export function getKey(req: Request) {
  return req.headers.get("x-gemini-key")?.trim() || process.env.GEMINI_API_KEY || "";
}

export async function gemini(path: string, key: string, body: unknown, signal?: AbortSignal) {
  return fetch(`${BASE}/models/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify(body),
    signal,
  });
}

// Tenta o modelo principal e depois os reservas. Com `timeout`, desiste de um modelo
// que demora a começar a responder; o limite não interrompe a resposta já iniciada.
export async function generate(action: string, key: string, body: unknown, signal?: AbortSignal, timeout?: number) {
  const models = [CHAT_MODEL, ...(timeout ? [] : [CHAT_MODEL]), ...FALLBACK_MODELS];
  let failure: Response | undefined;
  for (const [i, model] of models.entries()) {
    const slow = new AbortController();
    const timer = timeout ? setTimeout(() => slow.abort(), timeout) : undefined;
    try {
      const signals = signal ? [signal, slow.signal] : [slow.signal];
      const res = await gemini(`${model}:${action}`, key, body, AbortSignal.any(signals));
      if (res.ok) return res;
      // Chave recusada, limite de uso etc.: trocar de modelo não resolve.
      if (i === 0 && ![500, 503].includes(res.status)) return res;
      failure ??= res;
    } catch (e) {
      if (!slow.signal.aborted) throw e;
    } finally {
      clearTimeout(timer);
    }
    if (!timeout && i === 0) await new Promise((r) => setTimeout(r, 1500));
  }
  return failure ?? Response.json({ error: { message: "timeout" } }, { status: 503 });
}

export async function geminiError(res: Response) {
  const data = await res.json().catch(() => null);
  const detail: string = data?.error?.message ?? "";
  const delay = data?.error?.details?.find((d: { retryDelay?: string }) => d.retryDelay)?.retryDelay;
  const retryAfter = delay ? Math.ceil(parseFloat(delay)) : undefined;
  if (res.status === 429) return fail("Limite de uso do Gemini atingido. Aguarde um pouco e tente de novo.", 429, retryAfter);
  if (res.status === 401 || res.status === 403 || /api key/i.test(detail))
    return fail("Chave da API recusada. Confira sua Gemini API Key.", 401);
  console.error("Gemini", res.status, detail);
  if (res.status === 503) return fail("O Gemini está sobrecarregado agora. Aguarde um minuto e tente de novo.", 503);
  return fail(`O Gemini respondeu com erro ${res.status}. ${detail.slice(0, 200)}`, 502, retryAfter);
}
