"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { api } from "@/lib/client";
import { sample, type Doc } from "@/lib/rag";

type Question = { question: string; options: string[]; correct: number; explanation: string };
type Card = { front: string; back: string };
export type Material = { summary?: string; quiz?: Question[]; cards?: Card[] };

const COPY = {
  summary: { title: "Resumo do material", action: "Gerar resumo" },
  quiz: { title: "Teste o que você aprendeu", action: "Gerar quiz" },
  cards: { title: "Revise com flashcards", action: "Gerar flashcards" },
};

type Props = {
  kind: keyof typeof COPY;
  docs: Doc[];
  apiKey: string;
  material: Material;
  setMaterial: React.Dispatch<React.SetStateAction<Material>>;
};

export default function Study({ kind, docs, apiKey, material, setMaterial }: Props) {
  const [loading, setLoading] = useState<string>("");
  const [error, setError] = useState("");

  async function generate() {
    setLoading(kind);
    setError("");
    try {
      const res = await api("study", apiKey, { kind, material: sample(docs) });
      const { result } = await res.json();
      setMaterial((m) => ({ ...m, [kind]: result }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading("");
    }
  }

  return (
    <div className="scroll">
      <div className="column study">
        <h1>{COPY[kind].title}</h1>
        <button className="button primary" onClick={generate} disabled={!!loading}>
          {loading === kind ? "Gerando…" : material[kind] ? "Gerar de novo" : COPY[kind].action}
        </button>
        {error && <p className="error" role="alert">{error}</p>}
        {kind === "summary" && material.summary && (
          <div className="sheet"><ReactMarkdown remarkPlugins={[remarkGfm]}>{material.summary}</ReactMarkdown></div>
        )}
        {kind === "quiz" && material.quiz && <Quiz key={JSON.stringify(material.quiz)} questions={material.quiz} />}
        {kind === "cards" && material.cards && <Cards key={JSON.stringify(material.cards)} cards={material.cards} />}
      </div>
    </div>
  );
}

function Quiz({ questions }: { questions: Question[] }) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const done = Object.keys(answers).length;
  const score = questions.filter((q, i) => answers[i] === q.correct).length;
  return (
    <>
      {questions.map((q, i) => (
        <fieldset key={i} className="sheet">
          <legend>{i + 1}. {q.question}</legend>
          {q.options.map((option, j) => {
            const picked = answers[i] !== undefined;
            const state = !picked ? "" : j === q.correct ? "right" : answers[i] === j ? "wrong" : "";
            return (
              <button key={j} className={`option ${state}`} disabled={picked} onClick={() => setAnswers({ ...answers, [i]: j })}>
                {state === "right" ? "✓ " : state === "wrong" ? "✗ " : ""}{option}
              </button>
            );
          })}
          {answers[i] !== undefined && <p className="explain">{q.explanation}</p>}
        </fieldset>
      ))}
      <p className="score" role="status">
        {done === questions.length ? `Você acertou ${score} de ${questions.length}.` : `${done} de ${questions.length} respondidas`}
      </p>
      {done > 0 && <button className="button" onClick={() => setAnswers({})}>Refazer</button>}
    </>
  );
}

function Cards({ cards }: { cards: Card[] }) {
  const [queue, setQueue] = useState(cards);
  const [flipped, setFlipped] = useState(false);
  const card = queue[0];
  function next(knew: boolean) {
    setQueue(knew ? queue.slice(1) : [...queue.slice(1), card]);
    setFlipped(false);
  }
  if (!card)
    return (
      <>
        <p className="score">Você revisou os {cards.length} cartões.</p>
        <button className="button" onClick={() => setQueue(cards)}>Recomeçar</button>
      </>
    );
  return (
    <>
      <p className="note">{queue.length} cartões restantes</p>
      <button className={flipped ? "card back" : "card"} onClick={() => setFlipped(!flipped)}>
        <small>{flipped ? "Resposta" : "Pergunta"}</small>
        <span>{flipped ? card.back : card.front}</span>
        <small>Clique para virar</small>
      </button>
      <div className="row">
        <button className="button" onClick={() => next(false)}>Rever depois</button>
        <button className="button primary" onClick={() => next(true)}>Já sei</button>
      </div>
    </>
  );
}
