import { api } from "../api.js";
import { requireRole, renderNavbar } from "../auth.js";
import { escapseHtml, badge, errorMarkup, itemsSummary, loadingMarkup, showMessage } from "../helper.js";

const owner = requireRole("owner");
renderNavbar();
const dashboard = document.getElementById("owner-dashboard");

let orders = [];
let partners = [];
let reminders = [];

function orderActionMarkup(order) {
  const cancel = `<button class="text-button danger-button" data-action="CANCELLED" data-order-id="${order.id}">Cancel</button>`;
  if (order.status === "PLACED") return `<button class="btn btn-small" data-action="ACCEPTED" data-order-id="${order.id}">Accept order</button>`;
  if (order.status === "ACCEPTED") return `<button class="btn btn-small" data-action="PREPARING" data-order-id="${order.id}">Start preparing</button>${cancel}`;
  if (order.status === "PREPARING") return `<button class="btn btn-small" data-action="READY" data-order-id="${order.id}">Mark ready</button>${cancel}`;
  if (order.status === "READY") {
    return `<form class="assign-delivery" data-order-id="${order.id}"><select name="partner" aria-label="Assign delivery partner" required><option value="">Assign delivery partner</option>${partners.map((partner) => `<option value="${partner.id}">${escapseHtml(partner.full_name)}</option>`).join("")}</select><button class="btn btn-small" type="submit">Assign</button></form>${cancel}`;
  }
  if (order.status === "ASSIGNED") return `<span class="muted">Assigned to ${escapseHtml(order.delivery_partner_name)}</span>${cancel}`;
  return order.delivery_partner_name ? `<span class="muted">Delivered by ${escapseHtml(order.delivery_partner_name)}</span>` : "";
}

function renderDashboard() {
  const activeOrders = orders.filter((order) => !["DELIVERED", "CANCELLED"].includes(order.status));
  const pendingReturns = orders.filter((order) => order.return_status === "requested");
  const revenue = orders
    .filter((order) => order.status !== "CANCELLED" && order.payment_status !== "refunded")
    .reduce((sum, order) => sum + order.subtotal_inr, 0);
  // Only show reminders for orders that are still waiting.
  const waiting = new Set(orders.filter((o) => ["PLACED", "ACCEPTED"].includes(o.status)).map((o) => o.id));
  const openReminders = reminders.filter((reminder) => waiting.has(reminder.order_id));

  dashboard.innerHTML = `
    <p id="owner-message" class="msg" role="alert" aria-live="polite"></p>
    <section class="stats-grid">
      <div class="card stat-card"><span class="muted">Total orders</span><strong>${orders.length}</strong></div>
      <div class="card stat-card"><span class="muted">Active orders</span><strong>${activeOrders.length}</strong></div>
      <div class="card stat-card"><span class="muted">Revenue</span><strong>₹${revenue}</strong></div>
      <div class="card stat-card"><span class="muted">Refund requests</span><strong>${pendingReturns.length}</strong></div>
    </section>
    ${openReminders.map((reminder) => `<section class="card reminder-card"><strong>Pending reminder</strong><span>${escapseHtml(reminder.message)}</span></section>`).join("")}
    <div class="owner-section-heading">
      <div><p class="eyebrow">Incoming orders</p><h2>Order queue</h2></div>
      <span class="muted">${activeOrders.length} active</span>
    </div>
    <section class="owner-orders">
      ${
        orders.length
          ? orders.map((order) => `
            <article class="card owner-order-card">
              <div class="owner-order-top">
                <div><p class="muted">Order #${order.id} · ${escapseHtml(order.customer_name)}</p><h3>${itemsSummary(order)}</h3></div>
                ${badge(order.status)}
              </div>
              <p class="muted">Deliver to: ${escapseHtml(order.delivery_address_text)}</p>
              ${order.notes ? `<p class="muted">Notes: ${escapseHtml(order.notes)}</p>` : ""}
              <div class="owner-order-bottom">
                <strong>₹${order.subtotal_inr}</strong>
                <div class="owner-actions">${orderActionMarkup(order)}</div>
              </div>
            </article>
          `).join("")
          : `<section class="card empty-state"><h2>No orders yet</h2><p class="muted">New orders will appear here.</p></section>`
      }
    </section>
    <div class="owner-section-heading"><div><p class="eyebrow">Customer care</p><h2>Return and refund requests</h2></div></div>
    <section class="refund-list">
      ${
        pendingReturns.length
          ? pendingReturns.map((order) => `
            <article class="card refund-card">
              <div><strong>Order #${order.id} · ₹${order.subtotal_inr}</strong><p class="muted">${escapseHtml(order.return_reason || "No reason provided")}</p></div>
              <form class="owner-actions return-decision" data-order-id="${order.id}">
                <input name="admin_note" placeholder="Note for the customer (optional)" aria-label="Decision note" />
                <button class="btn btn-small" type="submit" value="approve">Approve</button>
                <button class="btn btn-small btn-outline" type="submit" value="reject">Reject</button>
              </form>
            </article>
          `).join("")
          : `<p class="muted">No pending return or refund requests.</p>`
      }
    </section>
  `;

  dashboard.querySelectorAll("[data-action]").forEach((button) => {
    button.addEventListener("click", () =>
      act(button, () => api.patch(`/restaurant/orders/${button.dataset.orderId}/status`, { status: button.dataset.action })),
    );
  });

  dashboard.querySelectorAll(".assign-delivery").forEach((form) => {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      act(form.querySelector("button"), () =>
        api.patch(`/restaurant/orders/${form.dataset.orderId}/assign`, {
          delivery_partner_id: Number(form.elements.partner.value),
        }),
      );
    });
  });

  dashboard.querySelectorAll(".return-decision").forEach((form) => {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const decision = event.submitter?.value || "approve";
      act(event.submitter, () =>
        api.post(`/restaurant/orders/${form.dataset.orderId}/return-decision`, {
          decision,
          admin_note: form.elements.admin_note.value.trim() || null,
        }),
      );
    });
  });
}

// Runs an action, swaps the updated order into the list and re-renders.
async function act(control, call) {
  if (control) control.disabled = true;
  try {
    const updated = await call();
    orders = orders.map((order) => (order.id === updated.id ? updated : order));
    renderDashboard();
  } catch (error) {
    showMessage("owner-message", error.message, "error");
    if (control) control.disabled = false;
  }
}

async function loadDashboard() {
  dashboard.innerHTML = loadingMarkup("Loading dashboard…");
  try {
    const [restaurant, orderList, partnerList, reminderList] = await Promise.all([
      api.get(`/restaurants/${owner.restaurant_id}`),
      api.get("/restaurant/orders"),
      api.get("/restaurant/delivery-partners"),
      api.get("/restaurant/reminders"),
    ]);
    document.getElementById("owner-title").textContent = restaurant.name;
    orders = orderList;
    partners = partnerList;
    reminders = reminderList.items;
    renderDashboard();
  } catch (error) {
    dashboard.innerHTML = errorMarkup(error);
  }
}

loadDashboard();
