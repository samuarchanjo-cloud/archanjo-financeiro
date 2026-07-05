// Vercel Serverless Function — roda no servidor, nunca no navegador.
// Guarda a ANTHROPIC_API_KEY em segurança (variável de ambiente da Vercel)
// e repassa a interpretação de comando feita pelo Claude para o app.

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Método não permitido" });
    return;
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: "ANTHROPIC_API_KEY não configurada na Vercel." });
    return;
  }

  try {
    const { system, messages } = req.body;

    const anthropicRes = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 1000,
        system,
        messages,
      }),
    });

    const data = await anthropicRes.json();
    res.status(anthropicRes.status).json(data);
  } catch (err) {
    res.status(500).json({ error: "Erro ao chamar a API da Anthropic", details: String(err) });
  }
}
