export function escapseHtml(s) {
  if (s == null || s === undefined) return "";
  return String(s).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  })[character]);
}

export function badge(value) {
  return `<span class="badge">${escapseHtml(value)}</span>`;
}

export function showMessage(id, message, type = "info") {
  const element = document.getElementById(id);
  if (!element) return;
  element.textContent = message;
  element.className = `msg ${type}`;
}

// "2 × Masala Dosa, 1 × Filter Coffee" from the API's order items.
export function itemsSummary(order) {
  return order.items
    .map((item) => `${item.quantity} × ${escapseHtml(item.item_name_snapshot)}`)
    .join(", ");
}

export function formatDateTime(value) {
  if (!value) return "Not available";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function loadingMarkup(text = "Loading…") {
  return `<section class="card empty-state"><p class="muted">${escapseHtml(text)}</p></section>`;
}

export function errorMarkup(error) {
  return `<section class="card empty-state"><h2>Something went wrong</h2><p class="muted">${escapseHtml(error.message)}</p></section>`;
}
