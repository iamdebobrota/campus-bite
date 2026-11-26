import { api } from "../api.js";
import { requireRole, renderNavbar, updateCartCount } from "../auth.js";
import { clearCart, getCart, updateCartItem } from "../cart.js";
import { errorMarkup, escapseHtml, loadingMarkup, showMessage } from "../helper.js";

const user = requireRole("customer");
renderNavbar();
const cartContent = document.getElementById("cart-content");

// Prices shown here come from the live menu; the server recalculates the total anyway.
let restaurant = null;
let menuById = new Map();

function emptyCart() {
  cartContent.innerHTML = `
    <section class="card empty-state">
      <h2>Your cart is empty</h2>
      <p class="muted">Add something delicious from a restaurant to get started.</p>
      <a class="btn" href="index.html">Browse restaurants</a>
    </section>
  `;
}

function renderCart() {
  const cart = getCart(user.id);
  const cartItems = cart.items
    .map((cartItem) => ({ ...cartItem, menuItem: menuById.get(cartItem.menu_item_id) }))
    .filter((item) => item.menuItem);
  const subtotal = cartItems.reduce((sum, item) => sum + item.menuItem.price_inr * item.quantity, 0);
  const unavailable = cartItems.filter((item) => !item.menuItem.is_available);

  if (cartItems.length === 0) return emptyCart();

  cartContent.innerHTML = `
    <div class="cart-layout">
      <section>
        <div class="cart-restaurant">
          <p class="eyebrow">Ordering from</p>
          <h2>${escapseHtml(restaurant?.name || "Restaurant")}</h2>
        </div>
        <div class="cart-items">
          ${cartItems.map((item) => `
            <article class="card cart-item">
              <div>
                <h2>${escapseHtml(item.menuItem.name)}</h2>
                <p class="muted">₹${item.menuItem.price_inr} each${item.menuItem.is_available ? "" : " · <strong>Currently unavailable</strong>"}</p>
              </div>
              <div class="cart-item-actions">
                <button class="quantity-btn" data-action="decrease" data-item-id="${item.menuItem.id}" aria-label="Decrease quantity">−</button>
                <strong>${item.quantity}</strong>
                <button class="quantity-btn" data-action="increase" data-item-id="${item.menuItem.id}" aria-label="Increase quantity">+</button>
                <strong class="item-total">₹${item.menuItem.price_inr * item.quantity}</strong>
              </div>
            </article>
          `).join("")}
        </div>
        <button class="text-button" id="clear-cart">Clear cart</button>
      </section>
      <section class="card checkout-card">
        <h2>Checkout</h2>
        <form id="checkout-form">
          <label for="delivery-address">Delivery address</label>
          <textarea id="delivery-address" name="delivery_address" rows="3" minlength="3" required placeholder="Hostel, block and room number"></textarea>
          <label for="order-notes">Notes (optional)</label>
          <textarea id="order-notes" name="notes" rows="2" placeholder="Extra chutney, no onions…"></textarea>
          <label for="payment-method">Payment method</label>
          <select id="payment-method" name="payment_method">
            <option value="mock_card">Demo card payment</option>
            <option value="mock_upi">Demo UPI payment</option>
          </select>
          <div class="checkout-total"><span>Total</span><strong>₹${subtotal}</strong></div>
          <button class="btn" type="submit" ${unavailable.length ? "disabled" : ""}>Pay & place order</button>
          <p id="checkout-message" class="msg ${unavailable.length ? "error" : ""}" role="alert">${unavailable.length ? "Remove unavailable dishes to continue." : ""}</p>
        </form>
      </section>
    </div>
  `;

  cartContent.querySelectorAll(".quantity-btn").forEach((button) => {
    button.addEventListener("click", () => {
      const item = cart.items.find((cartItem) => cartItem.menu_item_id === Number(button.dataset.itemId));
      updateCartItem(user.id, item.menu_item_id, item.quantity + (button.dataset.action === "increase" ? 1 : -1));
      updateCartCount();
      renderCart();
    });
  });

  document.getElementById("clear-cart").addEventListener("click", () => {
    clearCart(user.id);
    updateCartCount();
    renderCart();
  });

  document.getElementById("checkout-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const address = form.elements.delivery_address.value.trim();
    const notes = form.elements.notes.value.trim();
    const button = form.querySelector("button[type=submit]");
    if (!address) return;

    button.disabled = true;
    showMessage("checkout-message", "Processing payment…", "info");
    try {
      // Only IDs and quantities are sent. The server owns the prices.
      const order = await api.post("/orders", {
        restaurant_id: cart.restaurant_id,
        delivery_address_text: address,
        notes: notes || null,
        items: cartItems.map(({ menu_item_id, quantity }) => ({ menu_item_id, quantity })),
      });
      clearCart(user.id);
      location.href = `order.html?id=${order.id}`;
    } catch (error) {
      showMessage("checkout-message", error.message, "error");
      button.disabled = false;
    }
  });
}

async function loadCart() {
  const cart = getCart(user.id);
  if (!cart.restaurant_id || cart.items.length === 0) return emptyCart();

  cartContent.innerHTML = loadingMarkup("Loading your cart…");
  try {
    const [restaurantData, menu] = await Promise.all([
      api.get(`/restaurants/${cart.restaurant_id}`),
      api.get(`/restaurants/${cart.restaurant_id}/menu`),
    ]);
    restaurant = restaurantData;
    menuById = new Map(menu.map((item) => [item.id, item]));
    renderCart();
  } catch (error) {
    if (error.status === 404) {
      clearCart(user.id);
      updateCartCount();
      return emptyCart();
    }
    cartContent.innerHTML = errorMarkup(error);
  }
}

loadCart();
