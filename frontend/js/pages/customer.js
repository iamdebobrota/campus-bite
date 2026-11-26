import { api } from "../api.js";
import { requireRole, renderNavbar } from "../auth.js";
import { escapseHtml, badge, errorMarkup, itemsSummary, loadingMarkup } from "../helper.js";
import { initOrderInsights } from "./insights.js";

requireRole("customer");
renderNavbar();
const ordersBox = document.getElementById("customer-orders");

async function loadOrders() {
  ordersBox.innerHTML = loadingMarkup("Loading your orders…");
  try {
    const { items: orders } = await api.get("/orders/me?limit=100");
    if (orders.length === 0) {
      ordersBox.innerHTML = `
        <section class="card empty-state">
          <h2>No orders yet</h2>
          <p class="muted">Your next meal is waiting.</p>
          <a class="btn" href="index.html">Find a restaurant</a>
        </section>
      `;
      return;
    }
    ordersBox.innerHTML = `
      <div class="order-list">
        ${orders.map((order) => `
          <article class="card order-card">
            <div class="order-card-top">
              <div>
                <p class="muted">Order #${order.id}</p>
                <h2>${escapseHtml(order.restaurant_name)}</h2>
              </div>
              ${badge(order.status)}
            </div>
            <p class="muted">${itemsSummary(order)}</p>
            <p class="muted">Payment: ${escapseHtml(order.payment_status)}${order.return_status !== "none" ? ` · Return: ${escapseHtml(order.return_status)}` : ""}</p>
            <div class="order-card-bottom">
              <strong>₹${order.subtotal_inr}</strong>
              <a class="btn btn-small btn-outline" href="order.html?id=${order.id}">View details</a>
            </div>
          </article>
        `).join("")}
      </div>
    `;
  } catch (error) {
    ordersBox.innerHTML = errorMarkup(error);
  }
}

loadOrders();
initOrderInsights();
