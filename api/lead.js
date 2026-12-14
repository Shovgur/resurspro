const LIMITS = {
  name: 120,
  phone: 40,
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

  const name = clip(body.name, LIMITS.name);
  const phone = clip(body.phone, LIMITS.phone);
  const digits = phone.replace(/\D/g, "");

  if (name.length < 2 || digits.length < 10) {
    return res.status(400).json({
      ok: false,
      error: "Укажите имя и телефон.",
    });
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatIds = String(process.env.TELEGRAM_CHAT_ID ?? "")
    .split(/[,\s;]+/)
    .filter(Boolean);
  if (!token || chatIds.length === 0) {
    return res.status(503).json({
      ok: false,
      error: "Отправка заявок ещё не настроена.",
    });
  }

  const text = [
    "<b>Новая заявка — нужны рабочие</b>",
    "",
    line("Имя", name),
    line("Телефон", phone),
    line("Комментарий", clip(body.comment, LIMITS.comment)),
  ]
    .filter(Boolean)
    .join("\n");

  const results = await Promise.allSettled(
    chatIds.map((chatId) =>
      fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: "HTML",
        }),
      }).then((response) => {
        if (!response.ok) throw new Error(`Telegram ${response.status}`);
      }),
    ),
  );

  results.forEach((result, index) => {
    if (result.status === "rejected") {
      console.error(`Telegram send failed for chat ${chatIds[index]}:`, result.reason);
    }
  });

  if (!results.some((result) => result.status === "fulfilled")) {
    return res.status(502).json({
      ok: false,
      error: "Не удалось отправить заявку. Попробуйте ещё раз.",
    });
  }

  return res.status(200).json({ ok: true });
}
