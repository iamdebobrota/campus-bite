import { api } from "../api.js";
import { requireRole, renderNavbar } from "../auth.js";
import { badge, errorMarkup, escapseHtml, formatDateTime, itemsSummary, loadingMarkup, showMessage } from "../helper.js";

requireRole("delivery");
renderNavbar();

const dashboard = document.getElementById("delivery-dashboard");
let orders = [];

async function setOrderStatus(button, orderId, status) {
  button.disabled = true;
  try {
    const updated = await api.patch(`/delivery/orders/${orderId}/status`, { status });
    orders = orders.map((order) => (order.id === updated.id ? updated : order));
    showMessage(
      "delivery-message",
      status === "OUT_FOR_DELIVERY"
        ? `Order #${orderId} is now out for delivery.`
        : `Order #${orderId} has been marked delivered.`,
      "success",
    );
    renderDashboard();
  } catch (error) {
    showMessage("delivery-message", error.message, "error");
    button.disabled = false;
  }
}

function orderAction(order) {
  if (order.status === "ASSIGNED") {
    return `<button class="btn btn-small delivery-action" data-order-id="${order.id}" data-next-status="OUT_FOR_DELIVERY">Mark out for delivery</button>`;
  }
  if (order.status === "OUT_FOR_DELIVERY") {
    return `<button class="btn delivery-action" data-order-id="${order.id}" data-next-status="DELIVERED">Mark delivered</button>`;
  }
  return "";
}

function deliveryCard(order) {
  return `
    <article class="card delivery-order-card">
      <div class="delivery-order-top">
        <div>
          <p class="muted">Order #${order.id} · ${escapseHtml(order.customer_name)}</p>
          <h3>${escapseHtml(order.restaurant_name)}</h3>
        </div>
        ${badge(order.status)}
      </div>
      <div class="delivery-details">
        <div><span class="detail-label">Items</span><p>${itemsSummary(order)}</p></div>
        <div><span class="detail-label">Deliver from</span><p>${escapseHtml(order.restaurant_address_text)}</p></div>
        <div><span class="detail-label">Deliver to</span><p>${escapseHtml(order.delivery_address_text)}</p></div>
        ${order.notes ? `<div><span class="detail-label">Customer notes</span><p>${escapseHtml(order.notes)}</p></div>` : ""}
        <div><span class="detail-label">Order total</span><strong class="delivery-total">₹${order.subtotal_inr}</strong></div>
        <div><span class="detail-label">Order placed</span><p>${escapseHtml(formatDateTime(order.placed_at))}</p></div>
        ${order.status === "DELIVERED" ? `<div><span class="detail-label">Delivered</span><p>${escapseHtml(formatDateTime(order.updated_at))}</p></div>` : ""}
      </div>
      <div class="delivery-order-bottom">${orderAction(order)}</div>
    </article>
  `;
}

function renderDashboard() {
  const activeOrders = orders.filter((order) => ["ASSIGNED", "OUT_FOR_DELIVERY"].includes(order.status));
  const completedOrders = orders.filter((order) => order.status === "DELIVERED");

  dashboard.innerHTML = `
    <section class="stats-grid delivery-stats">
      <div class="card stat-card"><span class="muted">Assigned to me</span><strong>${orders.length}</strong></div>
      <div class="card stat-card"><span class="muted">Active deliveries</span><strong>${activeOrders.length}</strong></div>
      <div class="card stat-card"><span class="muted">Completed</span><strong>${completedOrders.length}</strong></div>
    </section>
    <div class="delivery-section-heading">
      <div><p class="eyebrow">Current work</p><h2>Active deliveries</h2></div>
      <span class="muted">${activeOrders.length} active</span>
    </div>
    <section class="delivery-list">
      ${activeOrders.length
        ? activeOrders.map(deliveryCard).join("")
        : `<section class="card empty-state"><h2>No active deliveries</h2><p class="muted">Assigned orders will appear here.</p></section>`}
    </section>
    <div class="delivery-section-heading">
      <div><p class="eyebrow">History</p><h2>Completed deliveries</h2></div>
    </div>
    <section class="delivery-list">
      ${completedOrders.length ? completedOrders.map(deliveryCard).join("") : `<p class="muted">No completed deliveries yet.</p>`}
    </section>
  `;

  dashboard.querySelectorAll(".delivery-action").forEach((button) => {
    button.addEventListener("click", () =>
      setOrderStatus(button, Number(button.dataset.orderId), button.dataset.nextStatus),
    );
  });
}

async function loadDeliveries() {
  dashboard.innerHTML = loadingMarkup("Loading your deliveries…");
  try {
    orders = await api.get("/delivery/orders");
    renderDashboard();
  } catch (error) {
    dashboard.innerHTML = errorMarkup(error);
  }
}

loadDeliveries();
