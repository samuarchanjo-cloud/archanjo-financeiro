# Archanjo Digital — Painel Financeiro

App de gestão financeira da Archanjo Digital. React + Vite, mobile-first,
comando por texto/voz interpretado por IA, persistência local no navegador.

## O que muda em relação à versão de dentro do Claude

- **Dados**: salvos em `localStorage` do navegador (ficam no aparelho onde você abrir o app).
- **Comando por IA**: passa por uma função serverless (`/api/parse`) que guarda sua chave
  da Anthropic em segredo na Vercel — o navegador nunca vê a chave.

## 1. Rodar localmente (opcional, para conferir antes de subir)

```bash
npm install
cp .env.local.example .env.local
# edite .env.local e cole sua chave real: ANTHROPIC_API_KEY=sk-ant-...
npm run dev
```

Abra o link que aparecer no terminal (geralmente http://localhost:5173).

## 2. Subir para o GitHub

Crie um repositório vazio em https://github.com/new (ex.: `archanjo-financeiro`),
sem README/gitignore (para não dar conflito), e rode:

```bash
git init
git add .
git commit -m "Painel financeiro Archanjo Digital"
git branch -M main
git remote add origin https://github.com/samuarchanjo-cloud/archanjo-financeiro.git
git push -u origin main
```

(troque a URL acima pela do repositório que você criar, se o nome for diferente)

## 3. Deploy na Vercel

**Pelo site (mais simples):**
1. https://vercel.com/new → Import Git Repository → escolha `archanjo-financeiro`
2. Framework Preset: Vite (a Vercel detecta sozinha)
3. Em **Environment Variables**, adicione:
   - Nome: `ANTHROPIC_API_KEY`
   - Valor: sua chave da Anthropic (a mesma do `.env.local`)
4. Deploy

**Pelo terminal (se preferir):**

```bash
npm i -g vercel
vercel login
vercel --prod
```

Na primeira vez ele pergunta o nome do projeto e o time — use o time
`samuarchanjo-clouds-projects` se aparecer como opção. Depois, para adicionar
a chave da API:

```bash
vercel env add ANTHROPIC_API_KEY production
```

(cole a chave quando pedir, dê redeploy com `vercel --prod` depois)

## 4. Instalar no iPhone (fica como um app, com ícone e tela cheia)

1. Abra o link da Vercel no **Safari** do iPhone (precisa ser Safari, não Chrome)
2. Toque no botão de compartilhar (quadrado com seta para cima)
3. "Adicionar à Tela de Início"

O app já está preparado para isso (fica em tela cheia, sem barra do navegador).

## Sobre os dados ficarem "só no aparelho"

Como o storage é local ao navegador, se você abrir o app em outro celular ou
limpar os dados do Safari, os lançamentos não aparecem lá. Para dados
sincronizados entre aparelhos, o próximo passo natural é conectar ao Supabase
(estrutura de tabelas já pensada no projeto original — client, projects,
payments, recurrences, monthly_goals) — quando quiser, é só pedir que eu monte
essa migração.
