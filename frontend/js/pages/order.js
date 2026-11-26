import { api } from "../api.js";
import { requireRole, renderNavbar } from "../auth.js";
import { escapseHtml, badge, errorMarkup, formatDateTime, loadingMarkup, showMessage } from "../helper.js";

requireRole("customer");
renderNavbar();
const orderContent = document.getElementById("order-content");
const orderId = Number(new URLSearchParams(window.location.search).get("id"));

function notFound() {
  orderContent.innerHTML = `<section class="card empty-state"><h1>Order not found</h1><a class="btn" href="customer.html">View my orders</a></section>`;
}

function renderOrder(order) {
  const canEdit = order.status === "PLACED";
  const canReview = order.status === "DELIVERED" && !order.review;
  const canReturn = order.status === "DELIVERED" && order.return_status === "none";

  orderContent.innerHTML = `
    <div class="order-detail-header">
      <div>
        <p class="eyebrow">Order #${order.id} · ${escapseHtml(formatDateTime(order.placed_at))}</p>
        <h1>${escapseHtml(order.restaurant_name)}</h1>
      </div>
      ${badge(order.status)}
    </div>
    <p id="order-message" class="msg" role="alert" aria-live="polite"></p>
    <div class="order-detail-layout">
      <section>
        <div class="card order-items">
          <h2>Items</h2>
          ${order.items.map((item) => `
            <div class="detail-row"><span>${item.quantity} × ${escapseHtml(item.item_name_snapshot)}</span><strong>₹${item.unit_price_snapshot * item.quantity}</strong></div>
          `).join("")}
          <div class="detail-row total-row"><span>Total</span><strong>₹${order.subtotal_inr}</strong></div>
          <p class="muted">Payment: ${escapseHtml(order.payment_status)}</p>
        </div>
        <div class="card status-card">
          <h2>Delivery status</h2>
          <p class="status-current">${escapseHtml(order.status)}</p>
          <p class="muted">${order.delivery_partner_name ? `Delivery partner: ${escapseHtml(order.delivery_partner_name)}` : order.status === "CANCELLED" ? "This order was cancelled." : "Your order is being prepared."}</p>
          ${order.notes ? `<p class="muted">Notes: ${escapseHtml(order.notes)}</p>` : ""}
        </div>
      </section>
      <aside>
        <div class="card order-actions">
          <h2>Delivery details</h2>
          ${
            canEdit
              ? `<form id="address-form">
                  <label for="order-address">Delivery address</label>
                  <textarea id="order-address" name="address" rows="3" minlength="3" required>${escapseHtml(order.delivery_address_text)}</textarea>
                  <button class="btn btn-small" type="submit">Update address</button>
                </form>
                <button class="text-button danger-button" id="cancel-order">Cancel order</button>`
              : `<p>${escapseHtml(order.delivery_address_text)}</p>`
          }
          ${
            canReview
              ? `<hr><h2>Leave a review</h2>
                <form id="review-form">
                  <label for="rating">Rating</label>
                  <select id="rating" name="rating"><option value="5">5 - Excellent</option><option value="4">4 - Good</option><option value="3">3 - Okay</option><option value="2">2 - Poor</option><option value="1">1 - Bad</option></select>
                  <label for="review-comment">Comment</label>
                  <textarea id="review-comment" name="comment" rows="3" required></textarea>
                  <button class="btn btn-small" type="submit">Submit review</button>
                </form>`
              : order.review
                ? `<hr><h2>Your review</h2><p>${"★".repeat(order.review.rating)}${"☆".repeat(5 - order.review.rating)}</p><p class="muted">${escapseHtml(order.review.comment)}</p>`
                : ""
          }
          ${
            canReturn
              ? `<hr><h2>Request return or refund</h2>
                <form id="return-form">
                  <label for="return-reason">Reason</label>
                  <textarea id="return-reason" name="reason" rows="3" minlength="3" required></textarea>
                  <button class="btn btn-small btn-outline" type="submit">Request refund</button>
                </form>`
              : order.return_status !== "none"
                ? `<hr><p><strong>Refund status:</strong> ${escapseHtml(order.return_status)}</p>
                   <p class="muted">${escapseHtml(order.return_reason || "")}</p>
                   ${order.return_admin_note ? `<p class="muted">Restaurant note: ${escapseHtml(order.return_admin_note)}</p>` : ""}`
                : ""
          }
        </div>
      </aside>
    </div>
  `;

  // Runs an API call, then re-renders with the updated order or shows the error.
  async function act(control, call) {
    if (control) control.disabled = true;
    try {
      renderOrder(await call());
    } catch (error) {
      showMessage("order-message", error.message, "error");
      if (control) control.disabled = false;
    }
  }

  document.getElementById("address-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    act(form.querySelector("button"), () =>
      api.patch(`/orders/${order.id}`, { delivery_address_text: form.elements.address.value.trim() }),
    );
  });

  document.getElementById("cancel-order")?.addEventListener("click", (event) => {
    act(event.currentTarget, () => api.patch(`/orders/${order.id}/cancel`));
  });

  document.getElementById("review-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    act(form.querySelector("button"), () =>
      api.post(`/orders/${order.id}/review`, {
        rating: Number(form.elements.rating.value),
        comment: form.elements.comment.value.trim(),
      }),
    );
  });

  document.getElementById("return-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    act(form.querySelector("button"), () =>
      api.post(`/orders/${order.id}/return-request`, { reason: form.elements.reason.value.trim() }),
    );
  });
}

async function loadOrder() {
  if (!orderId) return notFound();
  orderContent.innerHTML = loadingMarkup("Loading order…");
  try {
    renderOrder(await api.get(`/orders/${orderId}`));
  } catch (error) {
    if (error.status === 404 || error.status === 403) return notFound();
    orderContent.innerHTML = errorMarkup(error);
  }
}

loadOrder();
