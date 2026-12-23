"use client";

import { BookOpen, FileUp, KeyRound, Layers, ListChecks, Menu, MessageCircle, Moon, Sun, Trash2, X } from "lucide-react";
import { get, set } from "idb-keyval";
import { useEffect, useRef, useState } from "react";
import Chat, { type Message } from "@/components/Chat";
import Study, { type Material } from "@/components/Study";
import { indexPdf } from "@/lib/client";
import type { Doc } from "@/lib/rag";

const TABS = [
  { id: "chat", label: "Conversa", icon: MessageCircle },
  { id: "summary", label: "Resumo", icon: BookOpen },
  { id: "quiz", label: "Quiz", icon: ListChecks },
  { id: "cards", label: "Flashcards", icon: Layers },
] as const;
type Tab = (typeof TABS)[number]["id"];

export default function Home() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [off, setOff] = useState<string[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [material, setMaterial] = useState<Material>({});
  const [tab, setTab] = useState<Tab>("chat");
  const [key, setKey] = useState("");
  const [serverKey, setServerKey] = useState<boolean | null>(null);
  const [remember, setRemember] = useState(false);
  const [progress, setProgress] = useState<{ label: string; ratio: number } | null>(null);
  const [error, setError] = useState("");
  const [drawer, setDrawer] = useState(false);
  const [drag, setDrag] = useState(false);
  const [ready, setReady] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then((c) => setServerKey(!!c.serverKey))
      .catch(() => setServerKey(false));
  }, []);
  // Com chave no servidor, ignora qualquer chave antiga salva no navegador.
  const apiKey = serverKey ? "" : key;

  // Carrega o que ficou salvo neste navegador.
  useEffect(() => {
    try {
      const saved = localStorage.getItem("gemini-key");
      setKey(saved ?? sessionStorage.getItem("gemini-key") ?? "");
      setRemember(!!saved);
      const theme = localStorage.getItem("theme");
      if (theme) document.documentElement.dataset.theme = theme;
    } catch {}
    Promise.all([get<Doc[]>("docs"), get<Message[]>("messages"), get<Material>("material")])
      .then(([d, m, s]) => {
        setDocs(d ?? []);
        setMessages(m ?? []);
        setMaterial(s ?? {});
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (!ready) return;
    set("docs", docs).catch(() => setError("Não consegui salvar o material neste navegador."));
  }, [ready, docs]);
  useEffect(() => { if (ready) set("messages", messages).catch(() => {}); }, [ready, messages]);
  useEffect(() => { if (ready) set("material", material).catch(() => {}); }, [ready, material]);

  function saveKey(value: string, keep = remember) {
    setKey(value);
    setRemember(keep);
    try {
      sessionStorage.setItem("gemini-key", value);
      if (keep) localStorage.setItem("gemini-key", value);
      else localStorage.removeItem("gemini-key");
    } catch {}
  }

  function toggleTheme() {
    const el = document.documentElement;
    const dark = el.dataset.theme ? el.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    el.dataset.theme = dark ? "light" : "dark";
    try { localStorage.setItem("theme", el.dataset.theme); } catch {}
  }

  async function addFiles(files: FileList | null) {
    if (!files?.length || busy.current || !ready) return;
    busy.current = true;
    setError("");
    try {
      for (const file of Array.from(files)) {
        if (!/\.pdf$/i.test(file.name)) throw new Error(`"${file.name}" não é um PDF.`);
        const doc = await indexPdf(file, apiKey, (label, ratio) => setProgress({ label, ratio }));
        setDocs((d) => [...d.filter((x) => x.name !== doc.name), doc]);
        setMaterial({});
        setDrawer(false);
      }
    } catch (e) {
      setError((e as Error).message);
      setDrawer(true);
    } finally {
      setProgress(null);
      busy.current = false;
    }
  }

  const active = docs.filter((d) => !off.includes(d.id));
  const picker = (
    <input type="file" accept="application/pdf" multiple hidden disabled={!!progress}
      onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
  );

  return (
    <div
      className="shell"
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrag(false); }}
      onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); }}
    >
      {drag && <div className="dropzone">Solte o PDF aqui</div>}
      {drawer && <button className="scrim" aria-label="Fechar menu" onClick={() => setDrawer(false)} />}

      <aside className={drawer ? "sidebar open" : "sidebar"}>
        <div className="brand">
          <img src="/mascote.png" alt="" width={44} height={44} />
          <strong>Chatbot de Estudos</strong>
          <button className="icon only-mobile" aria-label="Fechar menu" onClick={() => setDrawer(false)}><X size={18} /></button>
        </div>

        <h2>Seus materiais</h2>
        <label className="button primary">
          <FileUp size={18} /> Adicionar PDF
          {picker}
        </label>
        {progress && (
          <div className="progress" role="status">
            <progress value={progress.ratio} max={1} />
            <span>{progress.label}</span>
          </div>
        )}
        {error && <p className="error" role="alert">{error}</p>}

        <ul className="docs">
          {docs.map((d) => (
            <li key={d.id}>
              <label>
                <input type="checkbox" checked={!off.includes(d.id)}
                  onChange={() => { setOff((o) => o.includes(d.id) ? o.filter((x) => x !== d.id) : [...o, d.id]); setMaterial({}); }} />
                <span>{d.name}<small>{d.pages} páginas</small></span>
              </label>
              <button className="icon" aria-label={`Remover ${d.name}`}
                onClick={() => { setDocs((all) => all.filter((x) => x.id !== d.id)); setMaterial({}); }}>
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>

        <div className="keybox">
          {serverKey === false && (
            <>
          <h2><KeyRound size={15} /> Gemini API Key</h2>
          <input type="password" value={key} placeholder="Cole sua chave" autoComplete="off" aria-label="Gemini API Key"
            onChange={(e) => saveKey(e.target.value.trim())} />
          <label className="check">
            <input type="checkbox" checked={remember} onChange={(e) => saveKey(key, e.target.checked)} />
            Lembrar neste computador
          </label>
          <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Criar uma chave no Google AI Studio</a>
            </>
          )}
          <p className="note">O PDF é lido no seu navegador. Os trechos de texto vão para o Gemini, que no plano gratuito pode usá-los para melhorar os produtos do Google. Não envie dados sigilosos.</p>
        </div>
      </aside>

      <main>
        <header>
          <button className="icon only-mobile" aria-label="Abrir menu" onClick={() => setDrawer(true)}><Menu size={20} /></button>
          <nav aria-label="Modos de estudo">
            {TABS.map((t) => (
              <button key={t.id} aria-current={tab === t.id ? "page" : undefined} onClick={() => setTab(t.id)}>
                <t.icon size={17} /> <span>{t.label}</span>
              </button>
            ))}
          </nav>
          <button className="icon" aria-label="Alternar tema claro e escuro" onClick={toggleTheme}>
            <Sun size={18} className="sun" /><Moon size={18} className="moon" />
          </button>
        </header>

        {!docs.length ? (
          <section className="empty">
            <img src="/mascote.png" alt="Robô lendo um livro" width={128} height={128} />
            <h1>Estude conversando com o seu material</h1>
            <p>Envie uma apostila em PDF. Faça perguntas e confira em qual página está cada resposta, depois treine com quiz e flashcards.</p>
            <label className="button primary big">
              <FileUp size={20} /> Escolher PDF
              {picker}
            </label>
            <small>ou arraste o arquivo para qualquer lugar da tela</small>
            {serverKey === false && !key && <small>Cole antes a sua chave do Gemini no menu.</small>}
            {progress && <p role="status">{progress.label}</p>}
            {error && <p className="error">{error}</p>}
          </section>
        ) : !active.length ? (
          <section className="empty"><p>Marque pelo menos um material no menu para continuar.</p></section>
        ) : (
          <>
            {/* A conversa fica montada para a resposta não se perder ao trocar de aba. */}
            <div className="pane" hidden={tab !== "chat"}>
              <Chat docs={active} apiKey={apiKey} messages={messages} setMessages={setMessages} />
            </div>
            {tab !== "chat" && <Study key={tab} kind={tab} docs={active} apiKey={apiKey} material={material} setMaterial={setMaterial} />}
          </>
        )}
      </main>
    </div>
  );
}
