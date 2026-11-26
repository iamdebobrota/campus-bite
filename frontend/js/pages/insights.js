import { api } from "../api.js";
import { showMessage } from "../helper.js";

// The browser only sends the question; the server adds the order data and calls Gemini.
export function initOrderInsights() {
  const form = document.getElementById("ai-form");
  const answerBox = document.getElementById("ai-answer");
  if (!form) return;

  form.querySelectorAll(".ai-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      form.elements.question.value = chip.textContent;
      form.elements.question.focus();
    });
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const question = form.elements.question.value.trim();
    const promptType = form.elements.prompt_type.value;
    const button = form.querySelector("button[type=submit]");
    if (question.length < 3) {
      showMessage("ai-message", "Please type a longer question.", "error");
      return;
    }

    button.disabled = true;
    button.textContent = "Thinking…";
    showMessage("ai-message", "", "info");
    try {
      const result = await api.post("/ai/orders/insights", { prompt_type: promptType, question });
      answerBox.textContent = result.answer; // textContent: model output is never treated as HTML
      answerBox.hidden = false;
      showMessage(
        "ai-message",
        result.orders_considered ? `Based on your ${result.orders_considered} most recent order(s).` : "",
        "info",
      );
    } catch (error) {
      answerBox.hidden = true;
      showMessage("ai-message", error.message, "error");
    } finally {
      button.disabled = false;
      button.textContent = "Ask";
    }
  });
}
