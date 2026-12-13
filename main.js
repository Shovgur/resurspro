const form = document.querySelector("#lead-form");
const status = document.querySelector("#form-status");
const submit = document.querySelector("#submit");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  status.textContent = "";
  status.className = "form-status";

  const data = new FormData(form);
  const payload = {
    company: data.get("company"),
    name: data.get("name"),
    phone: data.get("phone"),
    contact: data.get("contact"),
    objectType: data.get("objectType"),
    address: data.get("address"),
    headcount: data.get("headcount"),
    schedule: data.get("schedule"),
    start: data.get("start"),
    comment: data.get("comment"),
    website: data.get("website"),
    roles: data.getAll("roles"),
  };

  submit.disabled = true;
  submit.textContent = "Отправляем…";

  try {
    const response = await fetch("/api/lead", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = await response.json().catch(() => ({}));

    if (!response.ok || !result.ok) {
      throw new Error(result.error || "Не удалось отправить заявку.");
    }

    form.reset();
    form.hidden = true;
    status.className = "form-status ok";
    status.textContent = "Заявка ушла. Свяжемся с вами и подготовим предложение.";
  } catch (error) {
    status.className = "form-status err";
    status.textContent = error.message || "Не удалось отправить заявку.";
  } finally {
    submit.disabled = false;
    submit.textContent = "Оставить заявку";
  }
});
