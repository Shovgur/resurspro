const LIMITS = {
  company: 160,
  name: 120,
  phone: 40,
  contact: 160,
  objectType: 80,
  address: 240,
  headcount: 80,
  schedule: 80,
  start: 80,
  comment: 1000,
};

function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string" && req.body.trim()) {
    return JSON.parse(req.body);
  }
  return {};
}

function clip(value, max) {
  return String(value ?? "").trim().slice(0, max);
}

function esc(value) {
  return clip(value, 2000)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function line(label, value) {
  const text = clip(value, 2000);
  if (!text) return "";
  return `<b>${esc(label)}:</b> ${esc(text)}`;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, error: "Метод не поддерживается." });
  }

  let body;
  try {
    body = readBody(req);
  } catch {
    return res.status(400).json({ ok: false, error: "Некорректная заявка." });
  }

  if (clip(body.website, 200)) {
    return res.status(200).json({ ok: true });
  }

  const company = clip(body.company, LIMITS.company);
  const name = clip(body.name, LIMITS.name);
  const phone = clip(body.phone, LIMITS.phone);
  const digits = phone.replace(/\D/g, "");

  if (company.length < 2 || name.length < 2 || digits.length < 10) {
    return res.status(400).json({
      ok: false,
      error: "Укажите компанию, имя и телефон.",
    });
  }

  const roles = Array.isArray(body.roles)
    ? body.roles.map((role) => clip(role, 60)).filter(Boolean).slice(0, 12)
    : [];

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    return res.status(503).json({
      ok: false,
      error: "Отправка заявок ещё не настроена.",
    });
  }

  const text = [
    "<b>Новая заявка — нужны рабочие</b>",
    "",
    line("Компания", company),
    line("Имя", name),
    line("Телефон", phone),
    line("Связь", clip(body.contact, LIMITS.contact)),
    line("Объект", clip(body.objectType, LIMITS.objectType)),
    line("Адрес", clip(body.address, LIMITS.address)),
    line("Сколько человек", clip(body.headcount, LIMITS.headcount)),
    line("Кто нужен", roles.join(", ")),
    line("График", clip(body.schedule, LIMITS.schedule)),
    line("Когда выйти", clip(body.start, LIMITS.start)),
    line("Комментарий", clip(body.comment, LIMITS.comment)),
  ]
    .filter(Boolean)
    .join("\n");

  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: "HTML",
    }),
  });

  if (!response.ok) {
    return res.status(502).json({
      ok: false,
      error: "Не удалось отправить заявку. Попробуйте ещё раз.",
    });
  }

  return res.status(200).json({ ok: true });
}
