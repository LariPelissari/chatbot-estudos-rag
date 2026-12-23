import { test } from "node:test";
import assert from "node:assert/strict";
import { chunkPages, sample, search } from "../lib/rag.ts";

test("chunks guardam a página e respeitam o tamanho", () => {
  const chunks = chunkPages(["curta", "palavra ".repeat(600), ""]);
  assert.equal(chunks[0].page, 1);
  assert.ok(chunks.slice(1).every((c) => c.page === 2 && c.text.length <= 1000));
  assert.ok(chunks.length >= 6);
});

test("texto sem espaços não trava", () => {
  assert.equal(chunkPages(["x".repeat(2500)]).length, 3);
});

test("busca ordena por similaridade", () => {
  const doc = { name: "a", chunks: [{ page: 1, text: "longe", vector: [0, 1] }, { page: 2, text: "perto", vector: [1, 0] }] };
  assert.equal(search([doc], [1, 0.1], 1)[0].page, 2);
});

test("amostra respeita o limite", () => {
  const doc = { chunks: Array.from({ length: 500 }, () => ({ text: "a".repeat(1000) })) };
  assert.ok(sample([doc]).length <= 120_000);
});
