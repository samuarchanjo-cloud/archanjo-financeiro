import { useState, useEffect, useMemo, useRef } from "react";

/* ============================================================
   ARCHANJO DIGITAL — Painel Financeiro
   Mobile-first · Preto/Vermelho/Dourado · Persistência via window.storage
   ============================================================ */

const C = {
  bg: "#050505",
  card: "#181818",
  card2: "#1f1f1f",
  red: "#C50E0C",
  redSoft: "#ff4a45",
  gold: "#E7A005",
  white: "#FFFFFF",
  gray: "#9a9a9a",
  grayDark: "#6a6a6a",
  border: "#2a2a2a",
  green: "#2fbf71",
};

const STORAGE_KEY = "archanjo-fin-v3";
const MID_STORAGE_KEY = "archanjo-fin-v2";
const OLD_STORAGE_KEY = "archanjo-fin-v1";

const defaultGoal = () => ({
  id: "g1",
  month: new Date().getMonth() + 1,
  year: new Date().getFullYear(),
  amount: 5000,
  type: "received", // received | closed
  notes: "Meta principal da Archanjo Digital para o mês.",
});

const MONTH_NAMES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/* ---------- Helpers de data e moeda ---------- */
const isoDay = (d) => {
  const x = new Date(d);
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0, 10);
};
const today = () => isoDay(new Date());
const addDays = (n, base) => {
  const d = base ? new Date(base + "T12:00:00") : new Date();
  d.setDate(d.getDate() + n);
  return isoDay(d);
};
const nextWeekday = (wd) => {
  const d = new Date();
  const diff = (wd - d.getDay() + 7) % 7 || 7;
  d.setDate(d.getDate() + diff);
  return isoDay(d);
};
const fmt = (n) =>
  (Number(n) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const fmtDate = (iso) => {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y.slice(2)}`;
};
const dayLabel = (iso) => {
  if (!iso) return "sem data";
  if (iso === today()) return "hoje";
  if (iso === addDays(1)) return "amanhã";
  if (iso < today()) return "atrasado";
  return fmtDate(iso);
};
const parseMoney = (s) => {
  if (s == null) return null;
  const m = String(s).replace(/r\$\s*/gi, "").trim();
  const clean = m.replace(/\.(?=\d{3})/g, "").replace(",", ".");
  const v = parseFloat(clean);
  return isNaN(v) ? null : v;
};
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

/* ---------- Status ---------- */
const statusOf = (p) => {
  if (p.archived) return "arquivado";
  if (p.paid >= p.total - 0.005) return "pago";
  if (p.paid > 0) return "parcial";
  if (p.closedAwaiting) return "fechado";
  return "pendente";
};
const STATUS_META = {
  pago: { label: "Pago", color: C.green },
  parcial: { label: "Parcial", color: C.gold },
  pendente: { label: "Pendente", color: C.redSoft },
  fechado: { label: "Fechado · aguardando", color: C.redSoft },
  arquivado: { label: "Arquivado", color: C.grayDark },
};

const goalStatusMeta = (pct) =>
  pct >= 100 ? { label: "Meta batida", color: C.green }
  : pct >= 70 ? { label: "Quase lá", color: C.gold }
  : pct >= 40 ? { label: "Em andamento", color: C.gold }
  : { label: "Atenção, ainda está longe", color: C.redSoft };
const pctStr = (pct) => pct.toFixed(2).replace(".", ",") + "%";

/* ---------- Dados reais iniciais ---------- */
function seedData() {
  // A data real de fechamento/pagamento é sempre preservada como ocorreu de fato.
  // A "competência" (mês em que o valor conta para a meta) é controlada à parte.
  const P = (i, clientName, company, service, total, paid, opts = {}) => ({
    id: "p" + i,
    clientName,
    company,
    service: service || "Landing page",
    total,
    paid,
    dueDate: opts.due || null,
    closedAt: opts.closed || addDays(-(opts.ago ?? 5)),
    method: opts.method || "Pix",
    notes: opts.notes || "",
    closedAwaiting: !!opts.closedAwaiting,
    archived: false,
  });

  const projects = [
    P(1, "Rogério", "Safelife", "Site profissional", 300, 300, { ago: 12 }),
    P(2, "Sagatty", "Calhau Desentupidora", "Site express", 99.99, 99.99, { ago: 11 }),
    P(3, "Taiara", "Concept Unique", "Landing page", 349.99, 349.99, { ago: 9 }),
    P(4, "Sotto", "Sotto Refrigeração", "Site express", 99.99, 99.99, { ago: 9 }),
    P(5, "Baiano", "Mega Collor", "Site + Google", 150, 0, { ago: 4, due: addDays(2) }),
    P(6, "Márcio", "Oliveira Segurança", "Landing page", 250, 125, { ago: 6, due: addDays(3) }),
    P(7, "Alexandre", "Tech Frio", "Site express", 200, 100, {
      ago: 5, due: addDays(7), notes: "Falta mais uma parcela na próxima semana.",
    }),
    P(8, "Renata", "Tempero Raiz", "Cardápio digital", 125, 0, { ago: 3, due: addDays(2) }),
    P(9, "Vanessa", "VN Quentinhas", "Cardápio digital", 125, 125, { ago: 7 }),
    P(10, "Tiago", "Reboque de Motos", "Landing page", 349.99, 0, { ago: 3, due: addDays(4) }),
    P(11, "João", "Pai e Filho Construção", "Landing page", 349.99, 0, { ago: 2, due: addDays(5) }),
    P(12, "Ecokempes", "Ecokempes", "Landing page", 349.99, 0, {
      ago: 1, due: addDays(1), closedAwaiting: true,
      notes: "Cliente fechou, pagamento ficou para a manhã seguinte por limitação bancária no horário.",
    }),
    P(13, "Amanda Viana", "Amanda Viana Estética Facial", "Site express", 99.99, 99.99, { ago: 8 }),
    P(14, "GF2", "GF2 Service", "Implantação + recorrência", 797, 548.5, {
      ago: 6, due: addDays(6),
      notes: "R$300 = 1 mês de serviço recorrente + R$248,50 = metade da implantação. Falta R$248,50 da outra metade.",
    }),
    P(15, "Viviane", "Corretora Viviane", "Site profissional", 850, 850, { ago: 10 }),
    P(16, "Artes e Ferros", "Artes e Ferros", "Landing page", 170, 170, { ago: 4 }),
    P(17, "Bruno", "Bruno", "Serviço digital", 80, 80, { ago: 0 }),
  ];

  const now = new Date();
  const curCompMonth = now.getMonth() + 1, curCompYear = now.getFullYear();
  const pay = (projId, amount, ago, notes = "") => {
    const p = projects.find((x) => x.id === projId);
    return {
      id: uid(), projectId: projId, clientName: p.clientName, company: p.company,
      service: p.service, amount, date: addDays(-ago), method: "Pix", notes,
      // Competência: estes 17 registros iniciais compõem o recebido atual da empresa
      // (R$2.948,46), então contam para a meta do mês corrente — mesmo quando a
      // data real do pagamento é de dias/semanas atrás. A data real nunca é alterada.
      competenceMonth: curCompMonth, competenceYear: curCompYear, countsForGoal: true,
    };
  };
  const payments = [
    pay("p1", 300, 12), pay("p2", 99.99, 11),
    pay("p3", 200, 10, "Primeira parte"), pay("p3", 149.99, 9, "Quitação"),
    pay("p4", 99.99, 9), pay("p6", 125, 6, "Primeira metade"),
    pay("p7", 100, 5, "1ª parcela"), pay("p9", 125, 7),
    pay("p13", 99.99, 8),
    pay("p14", 300, 6, "1 mês de recorrência"), pay("p14", 248.5, 6, "Metade da implantação"),
    pay("p15", 850, 10), pay("p16", 170, 4), pay("p17", 80, 0),
  ];

  const recurrences = [
    { id: "r1", clientName: "Rafa", company: "Rafa", amount: 125, frequency: "semanal", weekday: 1, nextDue: nextWeekday(1), active: true, notes: "" },
    { id: "r2", clientName: "Erick", company: "Erick Açaí", amount: 125, frequency: "semanal", weekday: 1, nextDue: nextWeekday(1), active: true, notes: "" },
  ];

  const log = [{ id: uid(), type: "sistema", description: "Sistema inicializado com os dados reais da Archanjo Digital (17 projetos + 2 recorrências).", amount: null, date: today(), ts: Date.now() }];

  return { projects, payments, recurrences, goals: [defaultGoal()], log, seeded: true };
}

/* ---------- Parser local de comandos (fallback) ---------- */
function localParse(text, db) {
  const t = text.toLowerCase();
  const monies = [...text.matchAll(/(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)/g)]
    .map((m) => parseMoney(m[1])).filter((v) => v != null && v > 0);
  const findClient = () => {
    const all = [...db.projects.map((p) => ({ n: p.clientName, c: p.company })), ...db.recurrences.map((r) => ({ n: r.clientName, c: r.company }))];
    for (const x of all) {
      if (x.n && t.includes(x.n.toLowerCase())) return x.n;
      if (x.c && t.includes(x.c.toLowerCase())) return x.c;
    }
    return null;
  };
  const client = findClient();
  const dateWord = t.includes("amanhã") || t.includes("amanha") ? addDays(1) : today();
  const weekdays = { domingo: 0, segunda: 1, terça: 2, terca: 2, quarta: 3, quinta: 4, sexta: 5, sábado: 6, sabado: 6 };
  const wd = Object.keys(weekdays).find((k) => t.includes(k));
  const mIdxAny = MONTH_NAMES.findIndex((m) => t.includes(m));

  /* --- Competência: mexe no último pagamento registrado ou anexa ao próprio pagamento --- */
  if (/n[ãa]o (conta|entra)\b.*meta|remove.*(da meta|na meta)/.test(t)) {
    return { action: "set_last_competence", countsForGoal: false, resumo: "Esse pagamento deixa de contar para a meta do mês." };
  }
  if (/(inclui|volta a contar|conta).*meta/.test(t) && !/n[ãa]o/.test(t)) {
    return { action: "set_last_competence", countsForGoal: true, resumo: "Esse pagamento passa a contar para a meta do mês." };
  }
  if (/(conta|competência|competencia)/.test(t) && mIdxAny >= 0 && !monies.length) {
    return { action: "set_last_competence", competenceMonth: mIdxAny + 1, competenceYear: new Date().getFullYear(), countsForGoal: true, resumo: `Esse pagamento passa a contar como competência de ${MONTH_NAMES[mIdxAny]}.` };
  }

  if (/meta/.test(t)) {
    if (/(quanto falta|porcentagem|percentual|quanto.*bati|j[áa] bati|bateu)/.test(t) && !monies.length) {
      return { action: "goal_query", resumo: "Consultar situação da meta do mês." };
    }
    const goalType = /(fechado|faturamento)/.test(t) ? "closed" : "received";
    const mIdx = MONTH_NAMES.findIndex((m) => t.includes(m));
    if (monies.length) {
      const month = mIdx >= 0 ? mIdx + 1 : new Date().getMonth() + 1;
      const year = new Date().getFullYear();
      return { action: "set_goal", goalAmount: monies[0], goalType, month, year, resumo: `Definir a meta de ${MONTH_NAMES[month - 1]} de ${year} como ${fmt(monies[0])}, baseada em ${goalType === "closed" ? "faturamento fechado" : "dinheiro recebido"}.` };
    }
    if (/(recebido|fechado|faturamento)/.test(t)) {
      const g = (db.goals || []).find((x) => x.month === new Date().getMonth() + 1 && x.year === new Date().getFullYear());
      if (g) return { action: "set_goal", goalAmount: g.amount, goalType, month: g.month, year: g.year, resumo: `Passar a acompanhar a meta do mês por ${goalType === "closed" ? "faturamento fechado" : "dinheiro recebido"}.` };
    }
    return { action: "goal_query", resumo: "Consultar situação da meta do mês." };
  }
  if (/recorr[êe]ncia/.test(t) && /(adiciona|inclui|cria)/.test(t)) {
    const freq = t.includes("quinzenal") ? "quinzenal" : t.includes("mensal") ? "mensal" : "semanal";
    return { action: "add_recurrence", client: client || text.split(/de r\$|para/i).pop()?.trim() || "Novo cliente", amount: monies[0] || 0, frequency: freq, weekday: wd != null ? weekdays[wd] : 1, resumo: `Criar recorrência ${freq} de ${fmt(monies[0] || 0)}${wd ? " toda " + wd : ""} para ${client || "novo cliente"}.` };
  }
  if (/(remove|cancela|arquiva)/.test(t) && client) {
    return { action: "remove", client, resumo: `Arquivar ${client} da lista.` };
  }
  if (/(pagou|quitou|pix|recebi|pago)/.test(t) && client) {
    const amount = monies[0] || null;
    const remaining = /falta/.test(t) ? monies[1] ?? null : null;
    const compMatch = /comp[eê]t[êe]ncia/.test(t) && mIdxAny >= 0 ? { competenceMonth: mIdxAny + 1, competenceYear: new Date().getFullYear() } : {};
    const compTxt = compMatch.competenceMonth ? `, competência de ${MONTH_NAMES[compMatch.competenceMonth - 1]}` : "";
    if (!amount) return { action: "mark_paid", client, resumo: `Marcar ${client} como pago (valor restante).` };
    return { action: "payment", client, amount, remaining, date: dateWord, ...compMatch, resumo: `Registrar pagamento de ${fmt(amount)} de ${client}${remaining != null ? `, restando ${fmt(remaining)}` : ""}${compTxt}.` };
  }
  if (/(adiciona|inclui|fechou)/.test(t)) {
    const nameMatch = text.match(/(?:cliente|adiciona|inclui)\s+([^,]+)/i);
    const name = client || (nameMatch ? nameMatch[1].trim() : "Novo cliente");
    return { action: "add_project", client: name, total: monies[0] || 0, service: /site/.test(t) ? "Site" : /landing/.test(t) ? "Landing page" : /card[áa]pio/.test(t) ? "Cardápio digital" : "Serviço digital", resumo: `Adicionar ${name} com projeto de ${fmt(monies[0] || 0)}, pendente.` };
  }
  return { action: "unknown", resumo: "Não consegui interpretar. Tente algo como: “Márcio pagou R$125 hoje, falta R$125.”" };
}

/* ---------- Parser via Claude API ---------- */
async function aiParse(text, db) {
  const names = [
    ...db.projects.filter((p) => !p.archived).map((p) => `${p.clientName} / ${p.company}`),
    ...db.recurrences.map((r) => `${r.clientName} (recorrência)`),
  ].join("; ");
  const sys = `Você interpreta comandos do sistema financeiro da Archanjo Digital. Hoje é ${today()}. Clientes existentes: ${names}. Interprete linguagem informal ("mandou o pix", "quitou", "fechou comigo"). Responda APENAS com JSON válido, sem markdown, no schema: {"action":"add_project|payment|mark_paid|remove|add_recurrence|update_due|set_goal|goal_query|set_last_competence|unknown","client":string|null,"company":string|null,"service":string|null,"amount":number|null,"total":number|null,"remaining":number|null,"date":"YYYY-MM-DD"|null,"dueDate":"YYYY-MM-DD"|null,"frequency":"semanal|quinzenal|mensal"|null,"weekday":number|null,"goalAmount":number|null,"goalType":"received|closed"|null,"month":number|null,"year":number|null,"competenceMonth":number|null,"competenceYear":number|null,"countsForGoal":boolean|null,"resumo":string}. Regras: "payment" quando alguém pagou um valor (amount = valor pago agora; remaining = quanto falta, se dito). Se a frase mencionar competência diferente da data real (ex. "pago hoje mas competência de julho"), preencha competenceMonth/competenceYear no próprio "payment" — NUNCA altere "date", que é sempre a data real do Pix. "mark_paid" para quitar sem valor. "add_project" para cliente/projeto novo (total = valor do projeto). "set_goal" quando o usuário define/altera a meta mensal da empresa (goalAmount = valor; month/year = mês da meta, padrão mês atual; goalType: "received" para dinheiro recebido [padrão], "closed" para faturamento fechado; também use set_goal se o usuário só quiser trocar o tipo de acompanhamento, mantendo goalAmount null). "goal_query" quando o usuário pergunta sobre a meta (quanto falta, porcentagem, se bateu). "set_last_competence" quando o usuário se refere a "esse pagamento" (o mais recente registrado) para incluir/remover da meta ou mudar sua competência, sem informar cliente/valor novo — ex. "esse pagamento conta para julho" (competenceMonth=7, countsForGoal=true), "esse valor não entra na meta" (countsForGoal=false), "inclui na meta desse mês" (competenceMonth/Year do mês atual, countsForGoal=true), "remove da meta desse mês" (countsForGoal=false). "weekday": 1=segunda...0=domingo. "resumo": frase curta de confirmação em português, ex. para set_goal: "Definir a meta de julho de 2026 como R$5.000,00 baseada em dinheiro recebido. Confirmar?"; para set_last_competence: "Esse pagamento passa a ter competência de julho e conta para a meta. Confirmar?". Se o cliente citado existir na lista, use exatamente o nome existente em "client".`;
  const res = await fetch("/api/parse", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ system: sys, messages: [{ role: "user", content: text }] }),
  });
  if (!res.ok) throw new Error("Falha ao interpretar comando (API indisponível)");
  const data = await res.json();
  const raw = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
  const clean = raw.replace(/```json|```/g, "").trim();
  return JSON.parse(clean);
}

/* ---------- Localizar projeto por nome ---------- */
const matchProject = (db, name) => {
  if (!name) return null;
  const n = name.toLowerCase();
  return db.projects.find((p) => !p.archived && (p.clientName.toLowerCase().includes(n) || n.includes(p.clientName.toLowerCase()) || p.company.toLowerCase().includes(n) || n.includes(p.company.toLowerCase())));
};

/* ============================================================ APP ============================================================ */
export default function App() {
  const [db, setDbRaw] = useState(null);
  const [tab, setTab] = useState("dash");
  const [toast, setToast] = useState(null);
  const [modal, setModal] = useState(null); // {type, project, ...}

  /* Fonte */
  useEffect(() => {
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700;800&family=Archivo+Black&display=swap";
    document.head.appendChild(l);
  }, []);

  /* Carregar / migrar / seed
     Modelo de competência: payment_date é a data real e NUNCA é alterada.
     competenceMonth/competenceYear/countsForGoal controlam separadamente
     se e quando o valor entra na meta do mês — são campos à parte. */
  const backfillCompetence = (x) => {
    const now = new Date();
    const [y, m] = (x.date || today()).split("-");
    return {
      ...x,
      competenceMonth: x.competenceMonth ?? Number(m) ?? now.getMonth() + 1,
      competenceYear: x.competenceYear ?? Number(y) ?? now.getFullYear(),
      countsForGoal: x.countsForGoal ?? true,
    };
  };

  useEffect(() => {
    (async () => {
      // 1) já existe no formato atual (v3) — usar direto, só garantindo os campos de competência
      try {
        const r = await window.storage.get(STORAGE_KEY);
        if (r?.value) {
          const parsed = JSON.parse(r.value);
          parsed.payments = (parsed.payments || []).map(backfillCompetence);
          if (!parsed.goals) parsed.goals = [defaultGoal()];
          setDbRaw(parsed);
          return;
        }
      } catch (e) { /* chave v3 ainda não existe */ }

      // 2) migrar de versões anteriores.
      //    v1 tem a DATA REAL correta (nunca foi clampada).
      //    v2 pode ter a data real "achatada" para o mês corrente (bug da versão da Meta)
      //    mas já tem as metas configuradas pelo usuário — preservamos as metas e
      //    restauramos a data verdadeira do v1 casando pelo id do registro.
      let v1 = null, v2 = null;
      try { const r = await window.storage.get(OLD_STORAGE_KEY); if (r?.value) v1 = JSON.parse(r.value); } catch (e) { /* sem v1 */ }
      try { const r = await window.storage.get(MID_STORAGE_KEY); if (r?.value) v2 = JSON.parse(r.value); } catch (e) { /* sem v2 */ }

      if (v1 || v2) {
        const base = v2 || v1;
        const trueDateById = {};
        (v1?.payments || []).forEach((p) => { trueDateById[p.id] = p.date; });
        const trueClosedById = {};
        (v1?.projects || []).forEach((p) => { trueClosedById[p.id] = p.closedAt; });
        const now = new Date();
        const curM = now.getMonth() + 1, curY = now.getFullYear();

        const migrated = {
          ...base,
          payments: (base.payments || []).map((x) => {
            const realDate = trueDateById[x.id] || x.date; // nunca perde a data real
            return backfillCompetence({
              ...x,
              date: realDate,
              // Registros que já existiam antes da meta contam como competência
              // do mês corrente (fazem parte do R$2.948,46 já recebido), preservando a data real.
              competenceMonth: x.competenceMonth ?? curM,
              competenceYear: x.competenceYear ?? curY,
            });
          }),
          projects: (base.projects || []).map((p) => ({ ...p, closedAt: trueClosedById[p.id] || p.closedAt })),
          goals: base.goals || [defaultGoal()],
        };
        setDbRaw(migrated);
        try { await window.storage.set(STORAGE_KEY, JSON.stringify(migrated)); } catch (e) { console.error(e); }
        return;
      }

      // 3) instalação nova
      const seeded = seedData();
      setDbRaw(seeded);
      try { await window.storage.set(STORAGE_KEY, JSON.stringify(seeded)); } catch (e) { console.error(e); }
    })();
  }, []);

  const setDb = (updater) => {
    setDbRaw((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      window.storage.set(STORAGE_KEY, JSON.stringify(next)).catch((e) => console.error("Falha ao salvar", e));
      return next;
    });
  };

  const notify = (msg) => { setToast(msg); setTimeout(() => setToast(null), 2600); };
  const addLog = (next, type, description, amount = null) => {
    next.log = [{ id: uid(), type, description, amount, date: today(), ts: Date.now() }, ...next.log].slice(0, 400);
  };

  /* ---------- Mutations ---------- */
  const [lastPaymentId, setLastPaymentId] = useState(null);

  const registerPayment = (projectId, amount, date, notes = "", newRemaining = null, competence = {}) => {
    const payDate = date || today();
    const [cy, cm] = payDate.split("-");
    const compMonth = competence.competenceMonth ?? Number(cm);
    const compYear = competence.competenceYear ?? Number(cy);
    const countsForGoal = competence.countsForGoal ?? true;
    let newId = null;
    setDb((prev) => {
      const next = { ...prev, projects: prev.projects.map((p) => ({ ...p })), payments: [...prev.payments], log: [...prev.log] };
      const p = next.projects.find((x) => x.id === projectId);
      if (!p) return prev;
      p.paid = Math.round((p.paid + amount) * 100) / 100;
      if (newRemaining != null) p.total = Math.round((p.paid + newRemaining) * 100) / 100;
      if (p.paid >= p.total) { p.paid = p.total; p.closedAwaiting = false; }
      newId = uid();
      next.payments.unshift({ id: newId, projectId, clientName: p.clientName, company: p.company, service: p.service, amount, date: payDate, method: "Pix", notes, competenceMonth: compMonth, competenceYear: compYear, countsForGoal });
      addLog(next, "pagamento", `${p.clientName} (${p.company}) pagou ${fmt(amount)}. ${p.total - p.paid > 0.005 ? `Falta ${fmt(p.total - p.paid)}.` : "Quitado."}`, amount);
      return next;
    });
    setLastPaymentId(newId);
    notify("Pagamento registrado ✓");
  };

  const markPaid = (projectId) => {
    let newId = null;
    setDb((prev) => {
      const next = { ...prev, projects: prev.projects.map((p) => ({ ...p })), payments: [...prev.payments], log: [...prev.log] };
      const p = next.projects.find((x) => x.id === projectId);
      const rest = Math.round((p.total - p.paid) * 100) / 100;
      const now = new Date();
      if (rest > 0) {
        newId = uid();
        next.payments.unshift({ id: newId, projectId, clientName: p.clientName, company: p.company, service: p.service, amount: rest, date: today(), method: "Pix", notes: "Quitação", competenceMonth: now.getMonth() + 1, competenceYear: now.getFullYear(), countsForGoal: true });
      }
      p.paid = p.total; p.closedAwaiting = false;
      addLog(next, "pagamento", `${p.clientName} (${p.company}) marcado como pago (${fmt(rest)}).`, rest);
      return next;
    });
    if (newId) setLastPaymentId(newId);
    notify("Marcado como pago ✓");
  };

  const archiveProject = (projectId) => {
    setDb((prev) => {
      const next = { ...prev, projects: prev.projects.map((p) => p.id === projectId ? { ...p, archived: true } : p), log: [...prev.log] };
      const p = prev.projects.find((x) => x.id === projectId);
      addLog(next, "arquivado", `${p.clientName} (${p.company}) foi arquivado. Nada foi apagado.`);
      return next;
    });
    notify("Arquivado (pode restaurar depois)");
  };

  const restoreProject = (projectId) => {
    setDb((prev) => {
      const next = { ...prev, projects: prev.projects.map((p) => p.id === projectId ? { ...p, archived: false } : p), log: [...prev.log] };
      const p = prev.projects.find((x) => x.id === projectId);
      addLog(next, "editado", `${p.clientName} restaurado do arquivo.`);
      return next;
    });
    notify("Restaurado ✓");
  };

  const updateProject = (projectId, fields, logMsg) => {
    setDb((prev) => {
      const next = { ...prev, projects: prev.projects.map((p) => p.id === projectId ? { ...p, ...fields } : p), log: [...prev.log] };
      const p = prev.projects.find((x) => x.id === projectId);
      addLog(next, "editado", logMsg || `${p.clientName} atualizado.`);
      return next;
    });
    notify("Atualizado ✓");
  };

  const addProject = (data) => {
    setDb((prev) => {
      const next = { ...prev, projects: [...prev.projects], payments: [...prev.payments], log: [...prev.log] };
      const proj = { id: uid(), clientName: data.clientName, company: data.company || data.clientName, service: data.service || "Serviço digital", total: data.total || 0, paid: data.paid || 0, dueDate: data.dueDate || null, closedAt: today(), method: "Pix", notes: data.notes || "", closedAwaiting: false, archived: false };
      next.projects.unshift(proj);
      if (proj.paid > 0) {
        const now = new Date();
        next.payments.unshift({ id: uid(), projectId: proj.id, clientName: proj.clientName, company: proj.company, service: proj.service, amount: proj.paid, date: today(), method: "Pix", notes: "Entrada", competenceMonth: now.getMonth() + 1, competenceYear: now.getFullYear(), countsForGoal: true });
      }
      addLog(next, "novo", `Projeto adicionado: ${proj.clientName} (${proj.company}) · ${proj.service} · ${fmt(proj.total)}.`, proj.total);
      return next;
    });
    notify("Cliente adicionado ✓");
  };

  const addRecurrence = (data) => {
    setDb((prev) => {
      const next = { ...prev, recurrences: [...prev.recurrences], log: [...prev.log] };
      next.recurrences.unshift({ id: uid(), clientName: data.clientName, company: data.company || data.clientName, amount: data.amount, frequency: data.frequency || "semanal", weekday: data.weekday ?? 1, nextDue: data.weekday != null ? nextWeekday(data.weekday) : addDays(7), active: true, notes: "" });
      addLog(next, "novo", `Recorrência ${data.frequency || "semanal"} criada: ${data.clientName} · ${fmt(data.amount)}.`, data.amount);
      return next;
    });
    notify("Recorrência criada ✓");
  };

  const payRecurrence = (recId) => {
    let newId = null;
    setDb((prev) => {
      const next = { ...prev, recurrences: prev.recurrences.map((r) => ({ ...r })), payments: [...prev.payments], log: [...prev.log] };
      const r = next.recurrences.find((x) => x.id === recId);
      const now = new Date();
      newId = uid();
      next.payments.unshift({ id: newId, recurrenceId: recId, clientName: r.clientName, company: r.company, service: `Recorrência ${r.frequency}`, amount: r.amount, date: today(), method: "Pix", notes: "", competenceMonth: now.getMonth() + 1, competenceYear: now.getFullYear(), countsForGoal: true });
      const step = r.frequency === "semanal" ? 7 : r.frequency === "quinzenal" ? 14 : 30;
      r.nextDue = addDays(step, r.nextDue >= today() ? r.nextDue : today());
      addLog(next, "pagamento", `${r.clientName} pagou recorrência de ${fmt(r.amount)}. Próxima: ${fmtDate(r.nextDue)}.`, r.amount);
      return next;
    });
    setLastPaymentId(newId);
    notify("Recorrência recebida ✓");
  };

  const toggleRecurrence = (recId) => {
    setDb((prev) => {
      const next = { ...prev, recurrences: prev.recurrences.map((r) => r.id === recId ? { ...r, active: !r.active } : r), log: [...prev.log] };
      const r = prev.recurrences.find((x) => x.id === recId);
      addLog(next, "editado", `Recorrência de ${r.clientName} ${r.active ? "pausada" : "reativada"}.`);
      return next;
    });
  };

  const updatePayment = (paymentId, fields, logMsg) => {
    setDb((prev) => {
      const next = { ...prev, payments: prev.payments.map((x) => x.id === paymentId ? { ...x, ...fields } : x), log: [...prev.log] };
      const x = prev.payments.find((y) => y.id === paymentId);
      addLog(next, "editado", logMsg || `Pagamento de ${x.clientName} atualizado.`);
      return next;
    });
    notify("Pagamento atualizado ✓");
  };

  const setLastPaymentCompetence = (fields) => {
    if (!lastPaymentId) { notify("Nenhum pagamento recente para ajustar"); return; }
    const x = db.payments.find((p) => p.id === lastPaymentId);
    updatePayment(lastPaymentId, fields, `Competência do pagamento de ${x?.clientName || ""} ajustada.`);
  };

  const setGoal = (data) => {
    setDb((prev) => {
      const goals = [...(prev.goals || [])];
      const i = goals.findIndex((g) => g.month === data.month && g.year === data.year);
      if (i >= 0) goals[i] = { ...goals[i], ...data };
      else goals.unshift({ id: uid(), ...data });
      const next = { ...prev, goals, log: [...prev.log] };
      addLog(next, "meta", `Meta de ${MONTH_NAMES[data.month - 1]}/${data.year} definida: ${fmt(data.amount)} (${data.type === "closed" ? "faturamento fechado" : "dinheiro recebido"}).`, data.amount);
      return next;
    });
    notify("Meta atualizada ✓");
  };

  /* ---------- Aplicar comando interpretado ---------- */
  const applyCommand = (cmd) => {
    if (cmd.action === "payment") {
      const p = matchProject(db, cmd.client);
      if (!p) { notify("Cliente não encontrado — adicione primeiro"); return; }
      registerPayment(p.id, cmd.amount, cmd.date || today(), "Via comando", cmd.remaining ?? null, {
        competenceMonth: cmd.competenceMonth ?? null, competenceYear: cmd.competenceYear ?? null, countsForGoal: cmd.countsForGoal,
      });
    } else if (cmd.action === "mark_paid") {
      const p = matchProject(db, cmd.client);
      if (!p) { notify("Cliente não encontrado"); return; }
      markPaid(p.id);
    } else if (cmd.action === "set_last_competence") {
      setLastPaymentCompetence({
        ...(cmd.competenceMonth ? { competenceMonth: cmd.competenceMonth } : {}),
        ...(cmd.competenceYear ? { competenceYear: cmd.competenceYear } : {}),
        ...(cmd.countsForGoal != null ? { countsForGoal: cmd.countsForGoal } : {}),
      });
    } else if (cmd.action === "remove") {
      const p = matchProject(db, cmd.client);
      if (!p) { notify("Cliente não encontrado"); return; }
      archiveProject(p.id);
    } else if (cmd.action === "add_project") {
      addProject({ clientName: cmd.client, company: cmd.company, service: cmd.service, total: cmd.total || cmd.amount || 0, dueDate: cmd.dueDate });
    } else if (cmd.action === "add_recurrence") {
      addRecurrence({ clientName: cmd.client, company: cmd.company, amount: cmd.amount || 0, frequency: cmd.frequency, weekday: cmd.weekday });
    } else if (cmd.action === "set_goal") {
      const amount = cmd.goalAmount ?? cmd.amount ?? cmd.total;
      if (!amount) { notify("Valor da meta não identificado"); return; }
      setGoal({
        month: cmd.month || new Date().getMonth() + 1,
        year: cmd.year || new Date().getFullYear(),
        amount,
        type: cmd.goalType || "received",
        notes: "",
      });
    } else if (cmd.action === "update_due") {
      const p = matchProject(db, cmd.client);
      if (!p) { notify("Cliente não encontrado"); return; }
      updateProject(p.id, { dueDate: cmd.dueDate }, `Vencimento de ${p.clientName} alterado para ${fmtDate(cmd.dueDate)}.`);
    }
  };

  /* ---------- Cálculos ---------- */
  const calc = useMemo(() => {
    if (!db) return null;
    const active = db.projects.filter((p) => !p.archived);
    const pend = (p) => Math.max(0, Math.round((p.total - p.paid) * 100) / 100);
    const in7 = (iso) => iso && iso >= today() && iso <= addDays(7);
    const weekRecs = db.recurrences.filter((r) => r.active && in7(r.nextDue));
    const weekRecTotal = weekRecs.reduce((s, r) => s + r.amount, 0);

    const totalGeral = active.reduce((s, p) => s + p.total, 0) + weekRecTotal;
    const totalPago = active.reduce((s, p) => s + p.paid, 0);
    const totalPend = active.reduce((s, p) => s + pend(p), 0) + weekRecTotal;

    const pendings = active.filter((p) => pend(p) > 0);
    const dueOn = (iso) => pendings.filter((p) => p.dueDate === iso).reduce((s, p) => s + pend(p), 0) + db.recurrences.filter((r) => r.active && r.nextDue === iso).reduce((s, r) => s + r.amount, 0);

    const recToday = db.payments.filter((x) => x.date === today()).reduce((s, x) => s + x.amount, 0);
    const dueWeek = pendings.filter((p) => in7(p.dueDate)).reduce((s, p) => s + pend(p), 0) + weekRecTotal;
    const overdue = pendings.filter((p) => p.dueDate && p.dueDate < today());
    const closedUnpaid = active.filter((p) => p.paid === 0);

    /* --- Meta do mês (usa COMPETÊNCIA, não a data real do pagamento) --- */
    const now = new Date();
    const curM = now.getMonth() + 1, curY = now.getFullYear();
    const ym = today().slice(0, 7);
    // Recebido pela data real em que o Pix caiu — útil para conferência/fluxo de caixa.
    const monthReceivedByDate = db.payments.filter((x) => (x.date || "").slice(0, 7) === ym).reduce((s, x) => s + x.amount, 0);
    // Recebido por competência — é o que conta para a meta do mês.
    const monthReceivedByCompetence = db.payments.filter((x) => x.competenceMonth === curM && x.competenceYear === curY && x.countsForGoal !== false).reduce((s, x) => s + x.amount, 0);
    const monthClosed = active.filter((p) => (p.closedAt || "").slice(0, 7) === ym).reduce((s, p) => s + p.total, 0);
    const goal = (db.goals || []).find((g) => g.month === curM && g.year === curY) || null;
    const goalCurrent = goal ? (goal.type === "closed" ? monthClosed : monthReceivedByCompetence) : 0;
    const goalPct = goal && goal.amount > 0 ? (goalCurrent / goal.amount) * 100 : 0;
    const goalMissing = goal ? Math.max(0, Math.round((goal.amount - goalCurrent) * 100) / 100) : 0;
    const goalOver = goal ? Math.max(0, Math.round((goalCurrent - goal.amount) * 100) / 100) : 0;
    const lastDay = new Date(curY, curM, 0).getDate();
    const daysLeft = Math.max(1, lastDay - now.getDate() + 1);
    const dailyNeeded = goalMissing / daysLeft;

    return {
      active, pend, totalGeral, totalPago, totalPend, weekRecs, weekRecTotal,
      pendings, recToday, dueToday: dueOn(today()), dueTomorrow: dueOn(addDays(1)), dueWeek,
      overdue, closedUnpaid,
      monthReceived: monthReceivedByCompetence, monthReceivedByDate, monthReceivedByCompetence, monthClosed,
      goal, goalCurrent, goalPct, goalMissing, goalOver, daysLeft, dailyNeeded,
      nPagos: active.filter((p) => statusOf(p) === "pago").length,
      nPend: active.filter((p) => ["pendente", "fechado"].includes(statusOf(p))).length,
      nParcial: active.filter((p) => statusOf(p) === "parcial").length,
    };
  }, [db]);

  if (!db || !calc) {
    return (
      <div style={{ background: C.bg, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", color: C.gold, fontFamily: "Archivo, system-ui, sans-serif" }}>
        Carregando painel…
      </div>
    );
  }

  const S = { font: { fontFamily: "'Archivo', system-ui, -apple-system, sans-serif" } };

  return (
    <div style={{ background: C.bg, minHeight: "100vh", color: C.white, ...S.font, paddingBottom: "calc(120px + env(safe-area-inset-bottom))" }}>
      {/* Header */}
      <header style={{ padding: "9px 14px", display: "flex", alignItems: "center", justifyContent: "space-between", position: "sticky", top: 0, background: "rgba(5,5,5,.92)", backdropFilter: "blur(8px)", zIndex: 20, borderBottom: `1px solid ${C.border}` }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
          <div style={{ fontFamily: "'Archivo Black', 'Archivo', sans-serif", fontSize: 14.5, letterSpacing: 0.4 }}>
            ARCHANJO <span style={{ color: C.red }}>DIGITAL</span>
          </div>
          <div style={{ fontSize: 10.5, color: C.gray }}>{fmtDate(today())}</div>
        </div>
        <button onClick={() => setModal({ type: "addProject" })}
          style={{ background: C.red, color: "#fff", border: "none", borderRadius: 10, padding: "7px 12px", fontWeight: 700, fontSize: 13, ...S.font }}>
          + Novo
        </button>
      </header>

      <main style={{ padding: "14px 14px 0", maxWidth: 640, margin: "0 auto" }}>
        {tab === "dash" && <Dashboard calc={calc} db={db} openPend={() => setTab("pend")} setModal={setModal} />}
        {tab === "pend" && <Pendentes calc={calc} db={db} setModal={setModal} markPaid={markPaid} />}
        {tab === "pagos" && <Pagos db={db} setModal={setModal} />}
        {tab === "rec" && <Recorrencias db={db} payRecurrence={payRecurrence} toggleRecurrence={toggleRecurrence} setModal={setModal} />}
        {tab === "cmd" && <Comando db={db} calc={calc} applyCommand={applyCommand} />}
        {tab === "rel" && <Relatorios calc={calc} db={db} restoreProject={restoreProject} />}
      </main>

      {/* Bottom nav */}
      <nav style={{ position: "fixed", bottom: 0, left: 0, right: 0, background: "#0c0c0c", borderTop: `1px solid ${C.border}`, display: "flex", justifyContent: "space-around", padding: "8px 4px calc(8px + env(safe-area-inset-bottom))", zIndex: 30 }}>
        {[
          ["dash", "▦", "Painel"], ["pend", "◷", "Pendentes"], ["pagos", "✓", "Pagos"],
          ["rec", "↻", "Recorrentes"], ["cmd", "🎙", "Comando"], ["rel", "≡", "Relatórios"],
        ].map(([k, icon, label]) => (
          <button key={k} onClick={() => setTab(k)}
            style={{ background: "none", border: "none", color: tab === k ? C.gold : C.gray, display: "flex", flexDirection: "column", alignItems: "center", gap: 2, fontSize: 10.5, fontWeight: tab === k ? 700 : 500, ...S.font, minWidth: 52, padding: 4 }}>
            <span style={{ fontSize: 17, lineHeight: 1 }}>{icon}</span>{label}
          </button>
        ))}
      </nav>

      {toast && (
        <div style={{ position: "fixed", bottom: 92, left: "50%", transform: "translateX(-50%)", background: C.card2, border: `1px solid ${C.gold}`, color: C.white, padding: "10px 18px", borderRadius: 12, fontSize: 13.5, zIndex: 60, whiteSpace: "nowrap", boxShadow: "0 6px 24px rgba(0,0,0,.5)" }}>
          {toast}
        </div>
      )}

      {modal && <Modals modal={modal} setModal={setModal} db={db} registerPayment={registerPayment} markPaid={markPaid} archiveProject={archiveProject} updateProject={updateProject} addProject={addProject} addRecurrence={addRecurrence} setGoal={setGoal} updatePayment={updatePayment} />}
    </div>
  );
}

/* ============================================================ UI compartilhada ============================================================ */
const Card = ({ children, style }) => (
  <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: 14, ...style }}>{children}</div>
);
const SectionTitle = ({ children }) => (
  <div style={{ fontSize: 12, letterSpacing: 1.2, textTransform: "uppercase", color: C.gray, margin: "20px 2px 8px", fontWeight: 700 }}>{children}</div>
);
const Badge = ({ status }) => {
  const m = STATUS_META[status];
  return <span style={{ fontSize: 10.5, fontWeight: 700, color: m.color, border: `1px solid ${m.color}55`, padding: "2px 8px", borderRadius: 999, whiteSpace: "nowrap" }}>{m.label}</span>;
};
const Btn = ({ children, onClick, kind = "ghost", style }) => {
  const base = { border: "none", borderRadius: 10, padding: "9px 12px", fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" };
  const kinds = {
    red: { background: C.red, color: "#fff" },
    gold: { background: C.gold, color: "#111" },
    ghost: { background: C.card2, color: C.white, border: `1px solid ${C.border}` },
    danger: { background: "transparent", color: C.redSoft, border: `1px solid ${C.redSoft}66` },
  };
  return <button onClick={onClick} style={{ ...base, ...kinds[kind], ...style }}>{children}</button>;
};
const Input = (props) => (
  <input {...props} style={{ width: "100%", background: "#0d0d0d", border: `1px solid ${C.border}`, borderRadius: 10, color: C.white, padding: "11px 12px", fontSize: 15, fontFamily: "inherit", boxSizing: "border-box", ...props.style }} />
);

/* ============================================================ DASHBOARD ============================================================ */
function GoalCard({ calc, setModal }) {
  const g = calc.goal;
  if (!g) {
    return (
      <Card style={{ marginTop: 12, borderColor: `${C.gold}55`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <div style={{ fontSize: 11, letterSpacing: 1.5, color: C.gold, fontWeight: 800, textTransform: "uppercase" }}>Meta do mês</div>
          <div style={{ fontSize: 12.5, color: C.gray, marginTop: 4 }}>Nenhuma meta definida para {MONTH_NAMES[new Date().getMonth()]}.</div>
        </div>
        <Btn kind="gold" onClick={() => setModal({ type: "goal" })}>Definir meta</Btn>
      </Card>
    );
  }
  const hit = calc.goalPct >= 100;
  const st = goalStatusMeta(calc.goalPct);
  return (
    <Card style={{ marginTop: 12, borderColor: hit ? `${C.green}88` : `${C.gold}55` }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontSize: 11, letterSpacing: 1.5, color: hit ? C.green : C.gold, fontWeight: 800, textTransform: "uppercase" }}>
          Meta do mês · {MONTH_NAMES[g.month - 1]}/{g.year}
        </div>
        <button onClick={() => setModal({ type: "goal" })}
          style={{ background: "transparent", border: `1px solid ${C.border}`, color: C.gray, borderRadius: 8, padding: "5px 10px", fontSize: 11.5, fontWeight: 700, fontFamily: "inherit" }}>
          Editar meta
        </button>
      </div>

      <div style={{ display: "flex", alignItems: "baseline", gap: 7, marginTop: 12 }}>
        <span style={{ fontSize: 24, fontWeight: 800, color: hit ? C.green : C.gold }}>{fmt(calc.goalCurrent)}</span>
        <span style={{ fontSize: 14, color: C.gray }}>/ {fmt(g.amount)}</span>
      </div>
      <div style={{ fontSize: 10.5, color: C.grayDark, marginTop: 2 }}>
        {g.type === "closed" ? "por faturamento fechado" : "por dinheiro recebido"} no mês
      </div>

      <div style={{ marginTop: 11, height: 12, background: "#0d0d0d", borderRadius: 999, overflow: "hidden", border: `1px solid ${C.border}` }}>
        <div style={{
          width: `${Math.min(100, calc.goalPct)}%`, height: "100%",
          background: hit ? C.green : `linear-gradient(90deg, ${C.red}, ${C.gold})`,
          transition: "width .5s ease", borderRadius: 999,
        }} />
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
        <div style={{ fontSize: 13.5, fontWeight: 800, color: hit ? C.green : C.white }}>{pctStr(calc.goalPct)} concluído</div>
        <span style={{ fontSize: 11, fontWeight: 700, color: st.color, border: `1px solid ${st.color}55`, padding: "3px 9px", borderRadius: 999 }}>{st.label}</span>
      </div>

      <div style={{ fontSize: 12.5, color: C.gray, marginTop: 7, lineHeight: 1.5 }}>
        {hit
          ? <>Meta batida! Você ultrapassou em <b style={{ color: C.green }}>{fmt(calc.goalOver)}</b>. Tudo que entrar agora é acima da meta.</>
          : <>Você já bateu <b style={{ color: C.white }}>{pctStr(calc.goalPct)}</b> da meta do mês. Faltam <b style={{ color: C.gold }}>{fmt(calc.goalMissing)}</b> para chegar em {fmt(g.amount)}.</>}
      </div>
    </Card>
  );
}

function Dashboard({ calc, db, openPend, setModal }) {
  const big = (label, value, color = C.white, sub) => (
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontSize: 11, color: C.gray, marginBottom: 3 }}>{label}</div>
      <div style={{ fontSize: 18, fontWeight: 800, color, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{value}</div>
      {sub && <div style={{ fontSize: 10, color: C.grayDark }}>{sub}</div>}
    </div>
  );
  const mini = (label, value, color = C.white) => (
    <Card style={{ padding: 12 }}>
      <div style={{ fontSize: 11, color: C.gray }}>{label}</div>
      <div style={{ fontSize: 17, fontWeight: 800, color, marginTop: 3 }}>{value}</div>
    </Card>
  );

  return (
    <div>
      {/* Resumo principal */}
      <Card style={{ background: `linear-gradient(150deg, ${C.card} 55%, #241105)`, borderColor: "#3a2408" }}>
        <div style={{ fontSize: 11, letterSpacing: 1.5, color: C.gold, fontWeight: 800, textTransform: "uppercase" }}>Resumo geral</div>
        <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
          {big("Fechado", fmt(calc.totalGeral), C.white, "inclui recorrências da semana")}
          {big("Recebido", fmt(calc.totalPago), C.green)}
          {big("A receber", fmt(calc.totalPend), C.gold)}
        </div>
        <div style={{ marginTop: 12, height: 8, background: "#0d0d0d", borderRadius: 999, overflow: "hidden" }}>
          <div style={{ width: `${Math.min(100, (calc.totalPago / calc.totalGeral) * 100)}%`, height: "100%", background: `linear-gradient(90deg, ${C.red}, ${C.gold})` }} />
        </div>
        <div style={{ fontSize: 11.5, color: C.gray, marginTop: 8 }}>
          Você fechou <b style={{ color: C.white }}>{fmt(calc.totalGeral)}</b> até agora. Já recebeu <b style={{ color: C.green }}>{fmt(calc.totalPago)}</b> e ainda tem <b style={{ color: C.gold }}>{fmt(calc.totalPend)}</b> a receber.
        </div>
      </Card>

      <GoalCard calc={calc} setModal={setModal} />

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 12 }}>
        {mini("Recebido hoje", fmt(calc.recToday), C.green)}
        {mini("A receber hoje", fmt(calc.dueToday), C.gold)}
        {mini("A receber amanhã", fmt(calc.dueTomorrow), C.gold)}
        {mini("A receber na semana", fmt(calc.dueWeek), C.gold)}
        {mini("Recorrências da semana", fmt(calc.weekRecTotal), C.white)}
        {mini("Fechados não pagos", `${calc.closedUnpaid.length} · ${fmt(calc.closedUnpaid.reduce((s, p) => s + p.total, 0))}`, C.redSoft)}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginTop: 10 }}>
        {mini("Clientes pagos", calc.nPagos, C.green)}
        {mini("Pendentes", calc.nPend, C.redSoft)}
        {mini("Parciais", calc.nParcial, C.gold)}
      </div>

      {calc.overdue.length > 0 && (
        <Card style={{ marginTop: 12, borderColor: `${C.red}88` }}>
          <div style={{ fontSize: 12.5, fontWeight: 800, color: C.redSoft }}>⚠ {calc.overdue.length} pagamento{calc.overdue.length > 1 ? "s" : ""} atrasado{calc.overdue.length > 1 ? "s" : ""}</div>
          {calc.overdue.map((p) => (
            <div key={p.id} style={{ fontSize: 12.5, color: C.gray, marginTop: 5 }}>
              {p.clientName} ({p.company}) — <b style={{ color: C.white }}>{fmt(calc.pend(p))}</b> · venceu {fmtDate(p.dueDate)}
            </div>
          ))}
          <Btn kind="ghost" onClick={openPend} style={{ marginTop: 10, width: "100%" }}>Ver pendentes</Btn>
        </Card>
      )}

      <SectionTitle>Próximos recebimentos</SectionTitle>
      {[...calc.pendings.filter((p) => p.dueDate).map((p) => ({ k: p.id, name: p.clientName, comp: p.company, val: calc.pend(p), date: p.dueDate, rec: false })),
        ...db.recurrences.filter((r) => r.active).map((r) => ({ k: r.id, name: r.clientName, comp: r.company, val: r.amount, date: r.nextDue, rec: true }))]
        .sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8)
        .map((x) => (
          <Card key={x.k} style={{ marginBottom: 8, padding: "11px 14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{x.name} {x.rec && <span style={{ color: C.gold, fontSize: 11 }}>↻</span>}</div>
              <div style={{ fontSize: 11.5, color: C.gray }}>{x.comp}</div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 14.5, fontWeight: 800, color: C.gold }}>{fmt(x.val)}</div>
              <div style={{ fontSize: 11, color: x.date < today() ? C.redSoft : C.gray }}>{dayLabel(x.date)}</div>
            </div>
          </Card>
        ))}
    </div>
  );
}

/* ============================================================ PENDENTES ============================================================ */
function Pendentes({ calc, db, setModal, markPaid }) {
  const [filter, setFilter] = useState("todos");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(null);

  const filters = [
    ["todos", "Todos"], ["hoje", "Hoje"], ["amanha", "Amanhã"], ["semana", "Semana"],
    ["proxsem", "Próx. semana"], ["atrasados", "Atrasados"], ["parciais", "Parciais"],
  ];
  const list = calc.pendings.filter((p) => {
    const d = p.dueDate;
    if (filter === "hoje") return d === today();
    if (filter === "amanha") return d === addDays(1);
    if (filter === "semana") return d && d >= today() && d <= addDays(7);
    if (filter === "proxsem") return d && d > addDays(7) && d <= addDays(14);
    if (filter === "atrasados") return d && d < today();
    if (filter === "parciais") return statusOf(p) === "parcial";
    return true;
  }).filter((p) => !q || (p.clientName + " " + p.company + " " + p.service).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999"));

  const totalList = list.reduce((s, p) => s + calc.pend(p), 0);
  const parciais = calc.pendings.filter((p) => statusOf(p) === "parcial");

  return (
    <div>
      <Input placeholder="Buscar cliente, empresa ou serviço…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div style={{ display: "flex", gap: 7, overflowX: "auto", padding: "10px 0 4px", WebkitOverflowScrolling: "touch" }}>
        {filters.map(([k, label]) => (
          <button key={k} onClick={() => setFilter(k)}
            style={{ flexShrink: 0, background: filter === k ? C.red : C.card, color: filter === k ? "#fff" : C.gray, border: `1px solid ${filter === k ? C.red : C.border}`, borderRadius: 999, padding: "7px 13px", fontSize: 12.5, fontWeight: 700, fontFamily: "inherit" }}>
            {label}
          </button>
        ))}
      </div>

      <div style={{ fontSize: 12.5, color: C.gray, margin: "6px 2px 10px" }}>
        {list.length} pendência{list.length !== 1 ? "s" : ""} · total <b style={{ color: C.gold }}>{fmt(totalList)}</b>
        {filter === "todos" && parciais.length > 0 && <> · {parciais.length} parcial{parciais.length > 1 ? "is" : ""}</>}
      </div>

      {list.length === 0 && <Card><div style={{ color: C.gray, fontSize: 13.5, textAlign: "center", padding: 8 }}>Nada pendente nesse filtro. 🎉</div></Card>}

      {list.map((p) => {
        const st = statusOf(p);
        const rest = calc.pend(p);
        const isOpen = open === p.id;
        return (
          <Card key={p.id} style={{ marginBottom: 9, padding: 0, overflow: "hidden", borderColor: p.dueDate && p.dueDate < today() ? `${C.red}88` : C.border }}>
            <div onClick={() => setOpen(isOpen ? null : p.id)} style={{ padding: 13, cursor: "pointer" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 800 }}>{p.clientName}</div>
                  <div style={{ fontSize: 12, color: C.gray }}>{p.company} · {p.service}</div>
                </div>
                <Badge status={st} />
              </div>
              <div style={{ display: "flex", gap: 14, marginTop: 9, fontSize: 12.5 }}>
                <span style={{ color: C.gray }}>Total <b style={{ color: C.white }}>{fmt(p.total)}</b></span>
                <span style={{ color: C.gray }}>Pago <b style={{ color: C.green }}>{fmt(p.paid)}</b></span>
                <span style={{ color: C.gray }}>Falta <b style={{ color: C.gold }}>{fmt(rest)}</b></span>
              </div>
              <div style={{ fontSize: 11.5, color: p.dueDate && p.dueDate < today() ? C.redSoft : C.grayDark, marginTop: 5 }}>
                Vencimento: {dayLabel(p.dueDate)}{p.dueDate && p.dueDate >= today() ? ` (${fmtDate(p.dueDate)})` : ""}
              </div>
              {p.notes && <div style={{ fontSize: 11.5, color: C.grayDark, marginTop: 4, fontStyle: "italic" }}>“{p.notes}”</div>}
            </div>
            {isOpen && (
              <div style={{ borderTop: `1px solid ${C.border}`, padding: 11, display: "flex", flexWrap: "wrap", gap: 8, background: "#131313" }}>
                <Btn kind="gold" onClick={() => setModal({ type: "confirmPaid", project: p })}>✓ Marcar pago</Btn>
                <Btn kind="red" onClick={() => setModal({ type: "partial", project: p })}>+ Pagamento parcial</Btn>
                <Btn onClick={() => setModal({ type: "due", project: p })}>Vencimento</Btn>
                <Btn onClick={() => setModal({ type: "note", project: p })}>Observação</Btn>
                <Btn onClick={() => setModal({ type: "edit", project: p })}>Editar</Btn>
                <Btn kind="danger" onClick={() => setModal({ type: "archive", project: p })}>Arquivar</Btn>
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}

/* ============================================================ PAGOS ============================================================ */
function Pagos({ db, setModal }) {
  const [filter, setFilter] = useState("todos");
  const [q, setQ] = useState("");
  const monthStart = today().slice(0, 8) + "01";
  const now = new Date();
  const list = db.payments.filter((x) => {
    if (filter === "hoje") return x.date === today();
    if (filter === "semana") return x.date >= addDays(-7);
    if (filter === "mes") return x.date >= monthStart;
    return true;
  }).filter((x) => !q || (x.clientName + " " + x.company + " " + x.service).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.date.localeCompare(a.date));
  const total = list.reduce((s, x) => s + x.amount, 0);

  return (
    <div>
      <Input placeholder="Buscar por cliente ou serviço…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div style={{ display: "flex", gap: 7, padding: "10px 0 4px" }}>
        {[["todos", "Todos"], ["hoje", "Hoje"], ["semana", "Semana"], ["mes", "Mês"]].map(([k, label]) => (
          <button key={k} onClick={() => setFilter(k)}
            style={{ background: filter === k ? C.gold : C.card, color: filter === k ? "#111" : C.gray, border: `1px solid ${filter === k ? C.gold : C.border}`, borderRadius: 999, padding: "7px 14px", fontSize: 12.5, fontWeight: 700, fontFamily: "inherit" }}>
            {label}
          </button>
        ))}
      </div>
      <div style={{ fontSize: 12.5, color: C.gray, margin: "6px 2px 10px" }}>
        {list.length} pagamento{list.length !== 1 ? "s" : ""} · <b style={{ color: C.green }}>{fmt(total)}</b> recebidos · toque para ver/editar competência
      </div>
      {list.map((x) => {
        const isCurComp = x.competenceMonth === now.getMonth() + 1 && x.competenceYear === now.getFullYear() && x.countsForGoal !== false;
        return (
        <Card key={x.id} onClick={() => setModal({ type: "editPayment", payment: x })} style={{ marginBottom: 8, padding: "11px 14px", display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 700 }}>{x.clientName}</div>
            <div style={{ fontSize: 11.5, color: C.gray, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{x.company} · {x.service}{x.notes ? ` · ${x.notes}` : ""}</div>
            {x.countsForGoal === false && <div style={{ fontSize: 10.5, color: C.grayDark, marginTop: 2 }}>Não entra na meta</div>}
            {x.countsForGoal !== false && !isCurComp && x.competenceMonth && (
              <div style={{ fontSize: 10.5, color: C.gold, marginTop: 2 }}>Competência: {MONTH_NAMES[x.competenceMonth - 1]}/{x.competenceYear}</div>
            )}
          </div>
          <div style={{ textAlign: "right", flexShrink: 0, marginLeft: 8 }}>
            <div style={{ fontSize: 14.5, fontWeight: 800, color: C.green }}>{fmt(x.amount)}</div>
            <div style={{ fontSize: 11, color: C.gray }}>{fmtDate(x.date)} · {x.method}</div>
          </div>
        </Card>
      );})}
    </div>
  );
}

/* ============================================================ RECORRÊNCIAS ============================================================ */
const WD = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
function Recorrencias({ db, payRecurrence, toggleRecurrence, setModal }) {
  const active = db.recurrences.filter((r) => r.active);
  const weekTotal = active.filter((r) => r.nextDue <= addDays(7)).reduce((s, r) => s + r.amount, 0);
  const recPayments = db.payments.filter((p) => p.recurrenceId);

  return (
    <div>
      <Card style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <div style={{ fontSize: 11, color: C.gray }}>Recorrências previstas na semana</div>
          <div style={{ fontSize: 20, fontWeight: 800, color: C.gold }}>{fmt(weekTotal)}</div>
        </div>
        <Btn kind="red" onClick={() => setModal({ type: "addRec" })}>+ Nova</Btn>
      </Card>

      <SectionTitle>Ativas</SectionTitle>
      {db.recurrences.map((r) => (
        <Card key={r.id} style={{ marginBottom: 9, opacity: r.active ? 1 : 0.55 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <div style={{ fontSize: 15, fontWeight: 800 }}>{r.clientName} <span style={{ color: C.gold }}>↻</span></div>
              <div style={{ fontSize: 12, color: C.gray }}>{r.company} · {r.frequency}{r.frequency === "semanal" ? ` · toda ${WD[r.weekday]}` : ""}</div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 15, fontWeight: 800, color: C.gold }}>{fmt(r.amount)}</div>
              <div style={{ fontSize: 11, color: r.nextDue <= today() ? C.redSoft : C.gray }}>próx.: {dayLabel(r.nextDue)}</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 11 }}>
            {r.active && <Btn kind="gold" onClick={() => payRecurrence(r.id)}>✓ Recebi {fmt(r.amount)}</Btn>}
            <Btn onClick={() => toggleRecurrence(r.id)}>{r.active ? "Pausar" : "Reativar"}</Btn>
          </div>
        </Card>
      ))}

      <SectionTitle>Histórico de recorrências</SectionTitle>
      {recPayments.length === 0 && <div style={{ fontSize: 12.5, color: C.grayDark, padding: "0 2px" }}>Os recebimentos de recorrência vão aparecer aqui.</div>}
      {recPayments.slice(0, 15).map((x) => (
        <div key={x.id} style={{ display: "flex", justifyContent: "space-between", padding: "9px 2px", borderBottom: `1px solid ${C.border}`, fontSize: 13 }}>
          <span>{x.clientName}</span>
          <span style={{ color: C.gray }}>{fmtDate(x.date)} · <b style={{ color: C.green }}>{fmt(x.amount)}</b></span>
        </div>
      ))}
    </div>
  );
}

/* ============================================================ COMANDO ============================================================ */
function Comando({ db, calc, applyCommand }) {
  const [text, setText] = useState("");
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const recRef = useRef(null);

  const startVoice = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setPreview({ action: "unknown", resumo: "Reconhecimento de voz não disponível neste navegador. Digite o comando." }); return; }
    const rec = new SR();
    rec.lang = "pt-BR"; rec.interimResults = false;
    rec.onresult = (e) => setText((prev) => (prev ? prev + " " : "") + e.results[0][0].transcript);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec; setListening(true); rec.start();
  };

  const enrich = (cmd) => {
    /* Consulta de meta: responde na hora, sem alterar nada */
    if (cmd.action === "goal_query") {
      const g = calc.goal;
      const resumo = !g
        ? "Nenhuma meta definida para este mês. Diga: “Minha meta desse mês é R$5.000”."
        : calc.goalPct >= 100
          ? `Meta batida! Você recebeu ${fmt(calc.goalCurrent)} e ultrapassou a meta de ${fmt(g.amount)} em ${fmt(calc.goalOver)}.`
          : `Você já bateu ${pctStr(calc.goalPct)} da meta. Faltam ${fmt(calc.goalMissing)} para chegar em ${fmt(g.amount)}. Restam ${calc.daysLeft} dias: média de ${fmt(calc.dailyNeeded)} por dia.`;
      return { action: "info", resumo };
    }
    /* Pagamento: mostra empresa, status e restante após a alteração */
    if (["payment", "mark_paid"].includes(cmd.action)) {
      const proj = matchProject(db, cmd.client);
      if (proj) {
        const newPaid = cmd.action === "mark_paid" ? proj.total : proj.paid + (cmd.amount || 0);
        const total = cmd.remaining != null ? newPaid + cmd.remaining : proj.total;
        const rest = Math.max(0, Math.round((total - newPaid) * 100) / 100);
        cmd._rows = [
          ["Cliente", proj.clientName],
          ["Empresa", proj.company],
          ["Valor recebido", fmt(cmd.action === "mark_paid" ? proj.total - proj.paid : cmd.amount || 0)],
          ["Status após alteração", rest <= 0.005 ? "Pago" : "Parcial"],
          ["Valor restante", fmt(rest)],
        ];
        if (cmd.competenceMonth) cmd._rows.push(["Competência (conta na meta)", `${MONTH_NAMES[cmd.competenceMonth - 1]}/${cmd.competenceYear || new Date().getFullYear()}`]);
      }
    }
    /* Ajuste de competência do último pagamento registrado */
    if (cmd.action === "set_last_competence") {
      const last = db.payments[0];
      cmd._rows = last ? [
        ["Pagamento", `${last.clientName} · ${fmt(last.amount)} · ${fmtDate(last.date)}`],
        ...(cmd.competenceMonth ? [["Nova competência", `${MONTH_NAMES[cmd.competenceMonth - 1]}/${cmd.competenceYear || new Date().getFullYear()}`]] : []),
        ["Conta para a meta?", cmd.countsForGoal === false ? "Não" : "Sim"],
      ] : [["Aviso", "Nenhum pagamento recente encontrado"]];
    }
    return cmd;
  };

  const process = async () => {
    if (!text.trim()) return;
    setBusy(true); setPreview(null);
    try {
      const cmd = await aiParse(text, db);
      setPreview(enrich(cmd));
    } catch (e) {
      setPreview(enrich(localParse(text, db)));
    }
    setBusy(false);
  };

  const confirm = () => {
    if (!preview || preview.action === "unknown") return;
    applyCommand(preview);
    setPreview(null); setText("");
  };

  const examples = [
    "Márcio pagou R$125 hoje.",
    "Baiano da Mega Collor mandou o Pix de R$150.",
    "Adiciona cliente Carla, Studio Carla Nails, landing page, R$349,99, pendente.",
    "Adiciona recorrência semanal de R$125 toda segunda para Dari Cake.",
    "Remove Tiago da lista.",
    "Minha meta desse mês é R$5.000.",
    "Quanto falta para bater a meta?",
    "Esse pagamento não entra na meta.",
    "Registra Bruno pago hoje, mas competência de julho.",
  ];

  return (
    <div>
      <Card>
        <div style={{ fontSize: 12, letterSpacing: 1.2, color: C.gold, fontWeight: 800, textTransform: "uppercase", marginBottom: 8 }}>Adicionar por comando</div>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4}
          placeholder={"Fale ou digite. Ex.:\n“Taiara pagou R$200 hoje e falta R$149,99 amanhã.”"}
          style={{ width: "100%", background: "#0d0d0d", border: `1px solid ${C.border}`, borderRadius: 12, color: C.white, padding: 12, fontSize: 15, fontFamily: "inherit", boxSizing: "border-box", resize: "vertical" }} />
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <Btn kind={listening ? "red" : "ghost"} onClick={startVoice} style={{ flex: 1 }}>
            {listening ? "● Ouvindo…" : "🎙 Falar"}
          </Btn>
          <Btn kind="red" onClick={process} style={{ flex: 2 }}>{busy ? "Interpretando…" : "Processar"}</Btn>
        </div>
      </Card>

      {preview && (() => {
        const base = [];
        if (!preview._rows) {
          if (preview.client) base.push(["Cliente", preview.client]);
          if (preview.company) base.push(["Empresa", preview.company]);
          if (preview.service) base.push(["Serviço", preview.service]);
          if (preview.amount != null) base.push(["Valor", fmt(preview.amount)]);
          if (preview.total != null) base.push(["Valor total", fmt(preview.total)]);
          if (preview.remaining != null) base.push(["Restante", fmt(preview.remaining)]);
          if (preview.frequency) base.push(["Frequência", preview.frequency]);
          if (preview.goalAmount != null) base.push(["Meta", fmt(preview.goalAmount)]);
          if (preview.goalType) base.push(["Tipo da meta", preview.goalType === "closed" ? "Faturamento fechado" : "Dinheiro recebido"]);
          if (preview.month) base.push(["Mês", `${MONTH_NAMES[preview.month - 1]}/${preview.year || new Date().getFullYear()}`]);
          if (preview.date) base.push(["Data", fmtDate(preview.date)]);
          if (preview.dueDate) base.push(["Vencimento", fmtDate(preview.dueDate)]);
        }
        const rows = preview._rows || base;
        const isInfo = preview.action === "info" || preview.action === "unknown";
        return (
          <Card style={{ marginTop: 12, borderColor: preview.action === "unknown" ? `${C.red}88` : `${C.gold}88` }}>
            <div style={{ fontSize: 11, color: C.gray, textTransform: "uppercase", letterSpacing: 1, fontWeight: 700 }}>
              {preview.action === "info" ? "Resposta" : "Prévia da interpretação"}
            </div>
            <div style={{ fontSize: 14.5, marginTop: 7, lineHeight: 1.45 }}>{preview.resumo}</div>
            {rows.length > 0 && (
              <div style={{ marginTop: 10, background: "#0d0d0d", border: `1px solid ${C.border}`, borderRadius: 10, padding: "4px 12px" }}>
                {rows.map(([k, v]) => (
                  <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "7px 0", borderBottom: `1px solid ${C.border}`, fontSize: 12.5 }}>
                    <span style={{ color: C.gray }}>{k}</span><b style={{ textAlign: "right" }}>{v}</b>
                  </div>
                ))}
              </div>
            )}
            {isInfo ? (
              <Btn onClick={() => setPreview(null)} style={{ width: "100%", marginTop: 12 }}>OK</Btn>
            ) : (
              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                <Btn kind="gold" onClick={confirm} style={{ flex: 1.2 }}>Confirmar</Btn>
                <Btn onClick={() => setPreview(null)} style={{ flex: 1 }}>Editar</Btn>
                <Btn kind="danger" onClick={() => { setPreview(null); setText(""); }} style={{ flex: 1 }}>Cancelar</Btn>
              </div>
            )}
          </Card>
        );
      })()}

      <SectionTitle>Exemplos rápidos</SectionTitle>
      {examples.map((ex) => (
        <div key={ex} onClick={() => setText(ex)} style={{ fontSize: 13, color: C.gray, background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: "10px 12px", marginBottom: 7, cursor: "pointer" }}>
          “{ex}”
        </div>
      ))}

      <SectionTitle>Integração futura (Siri / Atalhos)</SectionTitle>
      <Card>
        <div style={{ fontSize: 12.5, color: C.gray, lineHeight: 1.55 }}>
          O caminho mais prático para receber comandos de fora: <b style={{ color: C.white }}>1)</b> publicar esta interface como PWA (adicionar à tela inicial) para abrir direto na aba Comando; <b style={{ color: C.white }}>2)</b> quando migrar para Supabase, criar uma <b style={{ color: C.white }}>Edge Function</b> que recebe POST com o texto do comando — o Atalho do iPhone chama essa URL via “Obter conteúdo de URL” após ditado por voz (“Ei Siri, Archanjo Digital”); <b style={{ color: C.white }}>3)</b> alternativa sem código: URL com parâmetro <span style={{ color: C.gold }}>?cmd=texto</span> que já cai preenchido nesta tela. A estrutura de ações deste app (payment, add_project, add_recurrence…) já é o formato que o webhook usaria.
        </div>
      </Card>
    </div>
  );
}

/* ============================================================ RELATÓRIOS ============================================================ */
function Relatorios({ calc, db, restoreProject }) {
  const monthStart = today().slice(0, 8) + "01";
  const monthPays = db.payments.filter((x) => x.date >= monthStart);
  const monthReceived = monthPays.reduce((s, x) => s + x.amount, 0);
  const monthClosed = calc.active.filter((p) => p.closedAt >= monthStart);
  const overdueTotal = calc.overdue.reduce((s, p) => s + calc.pend(p), 0);
  const ticket = calc.active.length ? calc.active.reduce((s, p) => s + p.total, 0) / calc.active.length : 0;

  const byClient = {};
  db.payments.forEach((x) => { byClient[x.clientName] = (byClient[x.clientName] || 0) + x.amount; });
  const topClients = Object.entries(byClient).sort((a, b) => b[1] - a[1]).slice(0, 5);

  const byService = {};
  calc.active.forEach((p) => { byService[p.service] = (byService[p.service] || 0) + p.total; });
  const topServices = Object.entries(byService).sort((a, b) => b[1] - a[1]).slice(0, 5);

  const archived = db.projects.filter((p) => p.archived);
  const row = (label, value, color = C.white) => (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "9px 2px", borderBottom: `1px solid ${C.border}`, fontSize: 13.5 }}>
      <span style={{ color: C.gray }}>{label}</span><b style={{ color }}>{value}</b>
    </div>
  );

  return (
    <div>
      <Card style={{ borderColor: `${C.gold}66` }}>
        <div style={{ fontSize: 14.5, lineHeight: 1.5 }}>
          Você fechou <b style={{ color: C.gold }}>{fmt(calc.totalGeral)}</b> até agora. Já recebeu <b style={{ color: C.green }}>{fmt(calc.totalPago)}</b> e ainda tem <b style={{ color: C.gold }}>{fmt(calc.totalPend)}</b> pendentes.
        </div>
      </Card>

      <SectionTitle>Desempenho da meta</SectionTitle>
      <Card style={{ marginBottom: 10 }}>
        {row("Recebido por data real (Pix no mês)", fmt(calc.monthReceivedByDate))}
        {row("Recebido por competência (usado na meta)", fmt(calc.monthReceivedByCompetence), C.gold)}
        <div style={{ fontSize: 11.5, color: C.grayDark, padding: "8px 2px 2px", lineHeight: 1.5 }}>
          A data real do pagamento nunca muda. A competência é o mês em que o valor conta para a meta — pode ser diferente do dia em que o Pix caiu.
        </div>
      </Card>
      {!calc.goal ? (
        <Card><div style={{ fontSize: 13, color: C.gray }}>Nenhuma meta definida para este mês. Defina no Dashboard ou pela aba Comando.</div></Card>
      ) : (
        <Card style={{ borderColor: calc.goalPct >= 100 ? `${C.green}66` : C.border }}>
          {row(`Meta de ${MONTH_NAMES[calc.goal.month - 1]}/${calc.goal.year}`, fmt(calc.goal.amount), C.gold)}
          {row(calc.goal.type === "closed" ? "Fechado no mês (por competência)" : "Recebido no mês (por competência)", fmt(calc.goalCurrent), C.green)}
          {row("Percentual atingido", pctStr(calc.goalPct), calc.goalPct >= 100 ? C.green : C.white)}
          {row("Status", goalStatusMeta(calc.goalPct).label, goalStatusMeta(calc.goalPct).color)}
          {calc.goalPct >= 100
            ? row("Ultrapassou em", fmt(calc.goalOver), C.green)
            : (<>
                {row("Valor faltante", fmt(calc.goalMissing), C.gold)}
                {row("Dias restantes no mês", calc.daysLeft)}
                {row("Média diária necessária", fmt(calc.dailyNeeded), C.gold)}
              </>)}
          <div style={{ fontSize: 12.5, color: C.gray, padding: "10px 2px 4px", lineHeight: 1.5 }}>
            {calc.goalPct >= 100
              ? "Meta já batida. Tudo que entrar agora é acima da meta."
              : <>Faltam <b style={{ color: C.gold }}>{fmt(calc.goalMissing)}</b> para bater a meta. Restam {calc.daysLeft} dias no mês: você precisa {calc.goal.type === "closed" ? "fechar" : "receber"} em média <b style={{ color: C.gold }}>{fmt(calc.dailyNeeded)}</b> por dia até o fim do mês.</>}
          </div>
        </Card>
      )}

      {(db.goals || []).length > 1 && (
        <>
          <SectionTitle>Histórico de metas</SectionTitle>
          {(db.goals || [])
            .slice()
            .sort((a, b) => (b.year * 100 + b.month) - (a.year * 100 + a.month))
            .map((g) => {
              // Histórico também usa competência, não a data real do pagamento.
              const recv = db.payments.filter((x) => x.competenceMonth === g.month && x.competenceYear === g.year && x.countsForGoal !== false).reduce((s, x) => s + x.amount, 0);
              const ym = `${g.year}-${String(g.month).padStart(2, "0")}`;
              const clos = db.projects.filter((p) => !p.archived && (p.closedAt || "").slice(0, 7) === ym).reduce((s, p) => s + p.total, 0);
              const cur = g.type === "closed" ? clos : recv;
              const pct = g.amount > 0 ? (cur / g.amount) * 100 : 0;
              const st = goalStatusMeta(pct);
              return (
                <Card key={g.id} style={{ marginBottom: 8 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <b style={{ fontSize: 13.5, textTransform: "capitalize" }}>{MONTH_NAMES[g.month - 1]}/{g.year}</b>
                    <span style={{ fontSize: 11, fontWeight: 700, color: st.color }}>{st.label}</span>
                  </div>
                  <div style={{ fontSize: 12.5, color: C.gray, marginTop: 5, lineHeight: 1.55 }}>
                    Meta {fmt(g.amount)} · {g.type === "closed" ? "Fechado" : "Recebido"} <b style={{ color: C.white }}>{fmt(cur)}</b> · {pctStr(pct)}
                    {pct >= 100
                      ? <> · Ultrapassou <b style={{ color: C.green }}>{fmt(cur - g.amount)}</b></>
                      : <> · Faltou <b style={{ color: C.gold }}>{fmt(g.amount - cur)}</b></>}
                  </div>
                </Card>
              );
            })}
        </>
      )}


      <SectionTitle>Este mês</SectionTitle>
      <Card>
        {row("Recebido no mês (data real do Pix)", fmt(monthReceived), C.green)}
        {row("Projetos fechados no mês", monthClosed.length)}
        {row("Faturamento fechado no mês", fmt(monthClosed.reduce((s, p) => s + p.total, 0)), C.gold)}
        {row("Pendente total", fmt(calc.totalPend), C.gold)}
        {row("Atrasados", fmt(overdueTotal), overdueTotal > 0 ? C.redSoft : C.gray)}
        {row("Recorrências ativas", db.recurrences.filter((r) => r.active).length)}
        {row("Ticket médio", fmt(ticket))}
      </Card>

      <SectionTitle>Clientes que mais pagaram</SectionTitle>
      <Card>{topClients.map(([n, v]) => row(n, fmt(v), C.green))}</Card>

      <SectionTitle>Serviços que mais geraram</SectionTitle>
      <Card>{topServices.map(([n, v]) => row(n, fmt(v), C.gold))}</Card>

      <SectionTitle>Histórico de movimentações</SectionTitle>
      <Card style={{ padding: "4px 14px" }}>
        {db.log.slice(0, 40).map((l) => (
          <div key={l.id} style={{ padding: "9px 0", borderBottom: `1px solid ${C.border}` }}>
            <div style={{ fontSize: 12.5, lineHeight: 1.45 }}>{l.description}</div>
            <div style={{ fontSize: 10.5, color: C.grayDark, marginTop: 2 }}>{fmtDate(l.date)} · {l.type}</div>
          </div>
        ))}
      </Card>

      {archived.length > 0 && (
        <>
          <SectionTitle>Arquivados</SectionTitle>
          {archived.map((p) => (
            <Card key={p.id} style={{ marginBottom: 8, display: "flex", justifyContent: "space-between", alignItems: "center", opacity: 0.7 }}>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 700 }}>{p.clientName}</div>
                <div style={{ fontSize: 11.5, color: C.gray }}>{p.company} · {fmt(p.total)}</div>
              </div>
              <Btn onClick={() => restoreProject(p.id)}>Restaurar</Btn>
            </Card>
          ))}
        </>
      )}
    </div>
  );
}

/* ============================================================ MODAIS ============================================================ */
function Modals({ modal, setModal, db, registerPayment, markPaid, archiveProject, updateProject, addProject, addRecurrence, setGoal, updatePayment }) {
  const p = modal.project;
  const pay = modal.payment;
  const close = () => setModal(null);
  const curGoal = (db.goals || []).find((g) => g.month === new Date().getMonth() + 1 && g.year === new Date().getFullYear());
  const [f, setF] = useState(() => ({
    amount: "", date: today(), notes: "",
    clientName: p?.clientName || "", company: p?.company || "", service: p?.service || "",
    total: p?.total ?? "", dueDate: p?.dueDate || "", frequency: "semanal", weekday: 1,
    goalAmount: curGoal ? String(curGoal.amount).replace(".", ",") : "5000",
    goalMonth: curGoal?.month ?? new Date().getMonth() + 1,
    goalYear: curGoal?.year ?? new Date().getFullYear(),
    goalType: curGoal?.type ?? "received",
    payDate: pay?.date || today(),
    payCompMonth: pay?.competenceMonth ?? new Date().getMonth() + 1,
    payCompYear: pay?.competenceYear ?? new Date().getFullYear(),
    payCountsForGoal: pay?.countsForGoal !== false,
  }));
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const Shell = ({ title, children }) => (
    <div onClick={close} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.72)", zIndex: 50, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: "#141414", borderTop: `2px solid ${C.red}`, borderRadius: "18px 18px 0 0", width: "100%", maxWidth: 640, padding: "18px 16px calc(20px + env(safe-area-inset-bottom))", fontFamily: "'Archivo', system-ui, sans-serif", color: C.white, maxHeight: "88vh", overflowY: "auto" }}>
        <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 14 }}>{title}</div>
        {children}
      </div>
    </div>
  );
  const Label = ({ children }) => <div style={{ fontSize: 11.5, color: C.gray, margin: "10px 2px 5px", fontWeight: 700 }}>{children}</div>;

  if (modal.type === "confirmPaid") {
    const rest = Math.round((p.total - p.paid) * 100) / 100;
    return (
      <Shell title={`Marcar ${p.clientName} como pago?`}>
        <div style={{ fontSize: 13.5, color: C.gray, lineHeight: 1.5 }}>
          Isso registra um pagamento de <b style={{ color: C.gold }}>{fmt(rest)}</b> hoje e quita o projeto de {fmt(p.total)} ({p.company}).
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          <Btn kind="gold" style={{ flex: 1 }} onClick={() => { markPaid(p.id); close(); }}>Confirmar pagamento</Btn>
          <Btn style={{ flex: 1 }} onClick={close}>Cancelar</Btn>
        </div>
      </Shell>
    );
  }

  if (modal.type === "partial") {
    const rest = Math.round((p.total - p.paid) * 100) / 100;
    return (
      <Shell title={`Pagamento parcial — ${p.clientName}`}>
        <div style={{ fontSize: 12.5, color: C.gray }}>Falta {fmt(rest)} de {fmt(p.total)}.</div>
        <Label>Valor recebido agora</Label>
        <Input inputMode="decimal" placeholder="Ex.: 125,00" value={f.amount} onChange={set("amount")} autoFocus />
        <Label>Data do pagamento</Label>
        <Input type="date" value={f.date} onChange={set("date")} />
        <Label>Observação (opcional)</Label>
        <Input placeholder="Ex.: primeira metade" value={f.notes} onChange={set("notes")} />
        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          <Btn kind="red" style={{ flex: 1 }} onClick={() => {
            const v = parseMoney(f.amount);
            if (!v || v <= 0) return;
            registerPayment(p.id, v, f.date, f.notes);
            close();
          }}>Registrar</Btn>
          <Btn style={{ flex: 1 }} onClick={close}>Cancelar</Btn>
        </div>
      </Shell>
    );
  }

  if (modal.type === "due") {
    return (
      <Shell title={`Alterar vencimento — ${p.clientName}`}>
        <Label>Nova data de vencimento</Label>
        <Input type="date" value={f.dueDate} onChange={set("dueDate")} />
        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          <Btn kind="red" style={{ flex: 1 }} onClick={() => { updateProject(p.id, { dueDate: f.dueDate || null }, `Vencimento de ${p.clientName} alterado para ${fmtDate(f.dueDate)}.`); close(); }}>Salvar</Btn>
          <Btn style={{ flex: 1 }} onClick={close}>Cancelar</Btn>
        </div>
      </Shell>
    );
  }

  if (modal.type === "note") {
    return (
      <Shell title={`Observação — ${p.clientName}`}>
        <Input placeholder="Escreva a observação" value={f.notes} onChange={set("notes")} autoFocus />
        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          <Btn kind="red" style={{ flex: 1 }} onClick={() => { updateProject(p.id, { notes: p.notes ? p.notes + " | " + f.notes : f.notes }, `Observação adicionada em ${p.clientName}.`); close(); }}>Salvar</Btn>
          <Btn style={{ flex: 1 }} onClick={close}>Cancelar</Btn>
        </div>
      </Shell>
    );
  }

  if (modal.type === "archive") {
    return (
      <Shell title={`Arquivar ${p.clientName}?`}>
        <div style={{ fontSize: 13.5, color: C.gray, lineHeight: 1.5 }}>
          Nada é apagado: o registro sai das listas e dos totais, mas fica em “Arquivados” (aba Relatórios) e pode ser restaurado.
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          <Btn kind="danger" style={{ flex: 1 }} onClick={() => { archiveProject(p.id); close(); }}>Arquivar</Btn>
          <Btn style={{ flex: 1 }} onClick={close}>Cancelar</Btn>
        </div>
      </Shell>
    );
  }

  if (modal.type === "edit") {
    return (
      <Shell title={`Editar — ${p.clientName}`}>
        <Label>Cliente</Label><Input value={f.clientName} onChange={set("clientName")} />
        <Label>Empresa</Label><Input value={f.company} onChange={set("company")} />
        <Label>Serviço</Label><Input value={f.service} onChange={set("service")} />
        <Label>Valor total</Label><Input inputMode="decimal" value={f.total} onChange={set("total")} />
        <div style={{ fontSize: 11.5, color: C.grayDark, marginTop: 6 }}>Alterar o valor total recalcula o pendente automaticamente.</div>
        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          <Btn kind="red" style={{ flex: 1 }} onClick={() => {
            const total = parseMoney(String(f.total));
            updateProject(p.id, { clientName: f.clientName, company: f.company, service: f.service, total: total ?? p.total }, `${f.clientName} editado (total ${fmt(total ?? p.total)}).`);
            close();
          }}>Salvar</Btn>
          <Btn style={{ flex: 1 }} onClick={close}>Cancelar</Btn>
        </div>
      </Shell>
    );
  }

  if (modal.type === "addProject") {
    return (
      <Shell title="Novo cliente / projeto">
        <Label>Cliente</Label><Input value={f.clientName} onChange={set("clientName")} placeholder="Ex.: João" autoFocus />
        <Label>Empresa</Label><Input value={f.company} onChange={set("company")} placeholder="Ex.: Pai e Filho Construção" />
        <Label>Serviço</Label><Input value={f.service} onChange={set("service")} placeholder="Ex.: Landing page" />
        <Label>Valor total</Label><Input inputMode="decimal" value={f.total} onChange={set("total")} placeholder="349,99" />
        <Label>Já recebeu algum valor? (opcional)</Label><Input inputMode="decimal" value={f.amount} onChange={set("amount")} placeholder="0" />
        <Label>Previsão de pagamento (opcional)</Label><Input type="date" value={f.dueDate} onChange={set("dueDate")} />
        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          <Btn kind="red" style={{ flex: 1 }} onClick={() => {
            if (!f.clientName.trim()) return;
            addProject({ clientName: f.clientName.trim(), company: f.company.trim(), service: f.service.trim(), total: parseMoney(String(f.total)) || 0, paid: parseMoney(String(f.amount)) || 0, dueDate: f.dueDate || null });
            close();
          }}>Adicionar</Btn>
          <Btn style={{ flex: 1 }} onClick={close}>Cancelar</Btn>
        </div>
      </Shell>
    );
  }

  if (modal.type === "editPayment") {
    const selStyle = { width: "100%", background: "#0d0d0d", border: `1px solid ${C.border}`, borderRadius: 10, color: C.white, padding: "11px 12px", fontSize: 15, fontFamily: "inherit" };
    return (
      <Shell title={`Pagamento — ${pay.clientName}`}>
        <div style={{ fontSize: 12.5, color: C.gray, lineHeight: 1.5 }}>
          {pay.company} · {fmt(pay.amount)} {pay.notes ? `· ${pay.notes}` : ""}
        </div>

        <Label>Data real do pagamento</Label>
        <Input type="date" value={f.payDate} onChange={set("payDate")} />
        <div style={{ fontSize: 11, color: C.grayDark, marginTop: 4 }}>O dia em que o Pix realmente caiu. Fica no histórico como está, sempre.</div>

        <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
          <div style={{ flex: 1 }}>
            <Label>Competência (mês)</Label>
            <select value={f.payCompMonth} onChange={(e) => setF((x) => ({ ...x, payCompMonth: Number(e.target.value) }))} style={selStyle}>
              {MONTH_NAMES.map((m, i) => <option key={m} value={i + 1} style={{ textTransform: "capitalize" }}>{m}</option>)}
            </select>
          </div>
          <div style={{ flex: 1 }}>
            <Label>Ano</Label>
            <Input inputMode="numeric" value={f.payCompYear} onChange={(e) => setF((x) => ({ ...x, payCompYear: Number(e.target.value) || x.payCompYear }))} />
          </div>
        </div>

        <label style={{ display: "flex", alignItems: "center", gap: 9, marginTop: 14, fontSize: 13.5, cursor: "pointer" }}>
          <input type="checkbox" checked={f.payCountsForGoal} onChange={(e) => setF((x) => ({ ...x, payCountsForGoal: e.target.checked }))}
            style={{ width: 18, height: 18, accentColor: C.gold }} />
          Conta para a meta do mês
        </label>

        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          <Btn kind="gold" style={{ flex: 1 }} onClick={() => {
            updatePayment(pay.id, {
              date: f.payDate,
              competenceMonth: f.payCompMonth, competenceYear: f.payCompYear, countsForGoal: f.payCountsForGoal,
            }, `Pagamento de ${pay.clientName} (${fmt(pay.amount)}) ajustado: competência ${MONTH_NAMES[f.payCompMonth - 1]}/${f.payCompYear}${f.payCountsForGoal ? "" : ", fora da meta"}.`);
            close();
          }}>Salvar</Btn>
          <Btn style={{ flex: 1 }} onClick={close}>Cancelar</Btn>
        </div>
      </Shell>
    );
  }

  if (modal.type === "goal") {
    const selStyle = { width: "100%", background: "#0d0d0d", border: `1px solid ${C.border}`, borderRadius: 10, color: C.white, padding: "11px 12px", fontSize: 15, fontFamily: "inherit" };
    return (
      <Shell title="Meta do mês — Archanjo Digital">
        <Label>Valor da meta</Label>
        <Input inputMode="decimal" value={f.goalAmount} onChange={set("goalAmount")} placeholder="5.000,00" autoFocus />
        <div style={{ display: "flex", gap: 8 }}>
          <div style={{ flex: 1 }}>
            <Label>Mês</Label>
            <select value={f.goalMonth} onChange={(e) => setF((x) => ({ ...x, goalMonth: Number(e.target.value) }))} style={selStyle}>
              {MONTH_NAMES.map((m, i) => <option key={m} value={i + 1} style={{ textTransform: "capitalize" }}>{m}</option>)}
            </select>
          </div>
          <div style={{ flex: 1 }}>
            <Label>Ano</Label>
            <Input inputMode="numeric" value={f.goalYear} onChange={(e) => setF((x) => ({ ...x, goalYear: Number(e.target.value) || x.goalYear }))} />
          </div>
        </div>
        <Label>Tipo da meta</Label>
        <select value={f.goalType} onChange={set("goalType")} style={selStyle}>
          <option value="received">Por dinheiro recebido (o que entrou no caixa)</option>
          <option value="closed">Por faturamento fechado (vendido no mês)</option>
        </select>
        <div style={{ fontSize: 11.5, color: C.grayDark, marginTop: 8, lineHeight: 1.5 }}>
          Meta da empresa Archanjo Digital — não misture contas pessoais. O painel recalcula automaticamente a cada pagamento registrado.
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          <Btn kind="gold" style={{ flex: 1 }} onClick={() => {
            const v = parseMoney(String(f.goalAmount));
            if (!v || v <= 0) return;
            setGoal({ month: f.goalMonth, year: f.goalYear, amount: v, type: f.goalType, notes: "" });
            close();
          }}>Salvar meta</Btn>
          <Btn style={{ flex: 1 }} onClick={close}>Cancelar</Btn>
        </div>
      </Shell>
    );
  }

  if (modal.type === "addRec") {
    return (
      <Shell title="Nova recorrência">
        <Label>Cliente</Label><Input value={f.clientName} onChange={set("clientName")} placeholder="Ex.: Erick" autoFocus />
        <Label>Empresa</Label><Input value={f.company} onChange={set("company")} placeholder="Ex.: Erick Açaí" />
        <Label>Valor</Label><Input inputMode="decimal" value={f.amount} onChange={set("amount")} placeholder="125,00" />
        <Label>Frequência</Label>
        <select value={f.frequency} onChange={set("frequency")} style={{ width: "100%", background: "#0d0d0d", border: `1px solid ${C.border}`, borderRadius: 10, color: C.white, padding: "11px 12px", fontSize: 15, fontFamily: "inherit" }}>
          <option value="semanal">Semanal</option><option value="quinzenal">Quinzenal</option><option value="mensal">Mensal</option>
        </select>
        <Label>Dia da cobrança</Label>
        <select value={f.weekday} onChange={(e) => setF((x) => ({ ...x, weekday: Number(e.target.value) }))} style={{ width: "100%", background: "#0d0d0d", border: `1px solid ${C.border}`, borderRadius: 10, color: C.white, padding: "11px 12px", fontSize: 15, fontFamily: "inherit" }}>
          {WD.map((d, i) => <option key={d} value={i}>{d}</option>)}
        </select>
        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          <Btn kind="red" style={{ flex: 1 }} onClick={() => {
            if (!f.clientName.trim()) return;
            addRecurrence({ clientName: f.clientName.trim(), company: f.company.trim(), amount: parseMoney(String(f.amount)) || 0, frequency: f.frequency, weekday: f.weekday });
            close();
          }}>Criar</Btn>
          <Btn style={{ flex: 1 }} onClick={close}>Cancelar</Btn>
        </div>
      </Shell>
    );
  }

  return null;
}
