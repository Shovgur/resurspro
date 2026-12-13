const form = document.querySelector("#lead-form");
const body = document.querySelector(".form-body");
const status = document.querySelector("#form-status");
const submit = document.querySelector("#submit");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  status.textContent = "";
  status.className = "form-status";

  const data = new FormData(form);
  const payload = {
    name: data.get("name"),
    phone: data.get("phone"),
    comment: data.get("comment"),
    website: data.get("website"),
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
    body.hidden = true;
    status.className = "form-status ok";
    status.textContent = "Заявка ушла. Перезвоним и уточним задачу.";
  } catch (error) {
    status.className = "form-status err";
    status.textContent = error.message || "Не удалось отправить заявку.";
  } finally {
    submit.disabled = false;
    submit.textContent = "Жду звонка";
  }
});
