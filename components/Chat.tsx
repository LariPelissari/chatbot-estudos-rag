"use client";

import { ArrowUp, Square, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { api, embed } from "@/lib/client";
import { search, type Doc, type Source } from "@/lib/rag";

export type Message = { role: "user" | "assistant"; content: string; sources?: Source[]; failed?: boolean };

const IDEAS = ["Quais são os conceitos principais?", "Explique o tema como se eu fosse iniciante", "O que provavelmente cairia na prova?"];

type Props = {
  docs: Doc[];
  apiKey: string;
  messages: Message[];
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
};

export default function Chat({ docs, apiKey, messages, setMessages }: Props) {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState<{ n: number; source: Source } | null>(null);
  const abort = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [messages]);
  useEffect(() => () => abort.current?.abort(), []);

  async function ask(question: string) {
    if (!question.trim() || loading) return;
    const history = messages.filter((m) => !m.failed && m.content).map(({ role, content }) => ({ role, content }));
    setInput("");
    setOpen(null);
    setLoading(true);
    setMessages((m) => [...m, { role: "user", content: question }, { role: "assistant", content: "" }]);
    const patch = (change: Partial<Message>) =>
      setMessages((m) => m.map((x, i) => (i === m.length - 1 ? { ...x, ...change } : x)));
    const controller = (abort.current = new AbortController());
    let text = "";
    try {
      // A pergunta anterior ajuda a buscar trechos para "e o segundo?".
      const previous = [...history].reverse().find((m) => m.role === "user")?.content ?? "";
      const [vector] = await embed([`task: question answering | query: ${previous} ${question}`.slice(0, 4000)], apiKey);
      const sources = search(docs, vector);
      const res = await api("chat", apiKey, { question, history, sources }, controller.signal);
      patch({ sources });
      const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        text += value;
        patch({ content: text });
      }
      if (!text) patch({ content: "O Gemini não devolveu resposta. Tente reformular a pergunta.", failed: true });
    } catch (e) {
      if (controller.signal.aborted) patch({ content: text || "Resposta interrompida.", failed: !text });
      else patch({ content: (e as Error).message, failed: true });
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="scroll">
        <div className="column">
          {!messages.length && (
            <div className="ideas">
              <h1>O que vamos estudar hoje?</h1>
              {IDEAS.map((q) => <button key={q} onClick={() => ask(q)}>{q}</button>)}
            </div>
          )}
          {messages.map((m, i) => (
            <article key={i} className={`msg ${m.role}${m.failed ? " failed" : ""}`}>
              {m.role === "user" ? m.content : !m.content ? (
                <span className="typing">Procurando no material…</span>
              ) : (
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    a: ({ href, children }) => {
                      const n = href?.startsWith("#fonte-") ? Number(href.slice(7)) : 0;
                      const source = n ? m.sources?.[n - 1] : undefined;
                      return source ? (
                        <button className="cite" onClick={() => setOpen({ n, source })}
                          title={`${source.doc}, página ${source.page}`}>p. {source.page}</button>
                      ) : <a href={href} target="_blank" rel="noreferrer">{children}</a>;
                    },
                  }}
                >
                  {m.content.replace(/\[(\d+(?:\s*,\s*\d+)*)\]/g, (_, list: string) =>
                    list.split(",").map((n) => `[${n.trim()}](#fonte-${n.trim()})`).join(" "))}
                </ReactMarkdown>
              )}
            </article>
          ))}
          <div ref={end} />
        </div>
      </div>

      <div className="composer column">
        {open && (
          <div className="source">
            <div>
              <strong>{open.source.doc}, página {open.source.page}</strong>
              <button className="icon" aria-label="Fechar trecho" onClick={() => setOpen(null)}><X size={16} /></button>
            </div>
            <p><mark>{open.source.text}</mark></p>
          </div>
        )}
        <form onSubmit={(e) => { e.preventDefault(); ask(input); }}>
          <textarea rows={1} value={input} placeholder="Pergunte algo sobre o material" aria-label="Sua pergunta"
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(input); }
            }} />
          {loading ? (
            <button type="button" className="send" aria-label="Parar" onClick={() => abort.current?.abort()}><Square size={16} /></button>
          ) : (
            <button className="send" aria-label="Enviar" disabled={!input.trim()}><ArrowUp size={20} /></button>
          )}
        </form>
        {messages.length > 0 && !loading && (
          <button className="link" onClick={() => { setMessages([]); setOpen(null); }}>Nova conversa</button>
        )}
      </div>
    </>
  );
}
