# 🎓 Chatbot de Estudos RAG (PDF + Gemini)

Converse com suas apostilas em PDF: respostas com a página de origem, resumo, quiz e flashcards.
Feito com Next.js e Google Gemini, pronto para a Vercel.

## ✨ O que ele faz

- Vários PDFs ao mesmo tempo, com opção de marcar quais usar
- Respostas em tempo real, com citações clicáveis que mostram o trecho e a página
- Resumo, quiz de múltipla escolha e flashcards
- Material e conversa salvos no navegador
- Tema claro e escuro, funciona no celular

## 🧠 Como funciona (RAG)

1. O PDF é lido **no navegador** e dividido em trechos de até 1000 caracteres, com sobreposição.
2. Cada trecho vira um vetor com `gemini-embedding-2` e fica salvo no IndexedDB.
3. A cada pergunta, os 6 trechos mais parecidos são escolhidos por similaridade de cosseno.
4. O `gemini-3.8-flash` responde usando esses trechos e cita a fonte.

O arquivo PDF não é enviado ao servidor; o texto dos trechos é enviado ao Gemini.

## ▲ Deploy na Vercel

1. Em [vercel.com/new](https://vercel.com/new), importe este repositório.
2. Deixe o preset **Next.js** e clique em **Deploy**.

**Com a sua chave:** em **Settings → Environment Variables**, crie `GEMINI_API_KEY` e faça um novo deploy.
O campo de chave some da tela e todos os visitantes passam a usar a sua cota.

**Sem a variável:** cada visitante informa a própria [Gemini API Key](https://aistudio.google.com/apikey).
`GEMINI_CHAT_MODEL` permite trocar o modelo sem mexer no código.

## 🧰 Rodar no computador

Precisa do Node.js 22 ou mais novo.

```bash
npm install
npm run dev     # http://localhost:3000
npm test
```

## ⚠️ Limites

- PDFs digitalizados (só imagem) precisam de OCR antes.
- Resumo, quiz e flashcards de materiais muito grandes usam uma amostra dos trechos.

## 👩‍💻 Autora

**Larissa Pelissari**, designer UX/UI e desenvolvedora de software. [LinkedIn](https://www.linkedin.com/in/laripelissari/)
