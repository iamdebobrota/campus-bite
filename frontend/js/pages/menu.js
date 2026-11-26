import { api } from "../api.js";
import { getCurrentUser, renderNavbar, updateCartCount } from "../auth.js";
import { addToCart, getCart, updateCartItem } from "../cart.js";
import { badge, errorMarkup, escapseHtml, loadingMarkup } from "../helper.js";

renderNavbar();

const menuContent = document.getElementById("menu-content");
const currentUser = getCurrentUser();
const canOrder = currentUser?.role === "customer";
const restaurantId = Number(new URLSearchParams(window.location.search).get("id"));

let restaurant = null;
let menuItems = [];

function notFound() {
  menuContent.innerHTML = `
    <section class="card empty-state">
      <h1>Restaurant not found</h1>
      <p class="muted">Choose a restaurant from the list to view its menu.</p>
      <a class="btn" href="index.html">Browse restaurants</a>
    </section>
  `;
}

function actionMarkup(item, quantity) {
  if (!canOrder) {
    return item.is_available ? `<a class="btn btn-small btn-outline" href="login.html">Login to order</a>` : "";
  }
  if (!item.is_available) {
    return `<button class="btn btn-small btn-outline" disabled>Unavailable</button>`;
  }
  if (!quantity) {
    return `<button class="btn btn-small menu-action" data-action="add" data-item-id="${item.id}">Add to cart</button>`;
  }
  return `<div class="cart-controls">
      <button class="quantity-btn menu-action" data-action="decrease" data-item-id="${item.id}" aria-label="Decrease ${escapseHtml(item.name)} quantity">−</button>
      <span class="menu-quantity">${quantity}</span>
      <button class="quantity-btn menu-action" data-action="increase" data-item-id="${item.id}" aria-label="Increase ${escapseHtml(item.name)} quantity">+</button>
    </div>`;
}

function renderMenu() {
  const cart = canOrder ? getCart(currentUser.id) : { items: [] };

  menuContent.innerHTML = `
    <header class="menu-header">
      <div>
        <p class="eyebrow">Restaurant menu</p>
        <h1>${escapseHtml(restaurant.name)}</h1>
        <p class="muted">${escapseHtml(restaurant.address_text)}</p>
      </div>
      ${badge(restaurant.is_active ? "Open now" : "Closed")}
    </header>
    ${
      menuItems.length === 0
        ? `<section class="card empty-state"><p class="muted">No menu items are available right now.</p></section>`
        : `<div class="menu-grid">
            ${menuItems.map((item) => {
              const quantity = cart.items.find((cartItem) => cartItem.menu_item_id === item.id)?.quantity || 0;
              return `
                <article class="card menu-item">
                  <div class="menu-item-icon" aria-hidden="true">${item.image_url ? `<img src="${escapseHtml(item.image_url)}" alt="" />` : "🍽️"}</div>
                  <div class="menu-item-info">
                    <h2>${escapseHtml(item.name)}</h2>
                    <p class="muted">${escapseHtml(item.description)}</p>
                    <div class="menu-item-footer">
                      <div>
                        <strong>₹${item.price_inr}</strong>
                        ${item.is_available ? "" : `<span class="availability unavailable">Unavailable</span>`}
                      </div>
                      ${actionMarkup(item, quantity)}
                    </div>
                  </div>
                </article>
              `;
            }).join("")}
          </div>`
    }
  `;

  if (!canOrder) return;
  menuContent.querySelectorAll(".menu-action").forEach((button) => {
    button.addEventListener("click", () => {
      const item = menuItems.find((menuItem) => menuItem.id === Number(button.dataset.itemId));
      const currentCart = getCart(currentUser.id);
      const message = document.getElementById("cart-message");

      if (button.dataset.action === "add" && currentCart.restaurant_id && currentCart.restaurant_id !== item.restaurant_id) {
        message.textContent = "Your cart had dishes from another restaurant, so it was replaced.";
        message.className = "msg info";
      } else {
        message.textContent = "";
      }

      if (button.dataset.action === "decrease") {
        const currentQuantity = currentCart.items.find((cartItem) => cartItem.menu_item_id === item.id)?.quantity || 0;
        updateCartItem(currentUser.id, item.id, currentQuantity - 1);
      } else {
        addToCart(currentUser.id, item);
      }
      updateCartCount();
      renderMenu();
    });
  });
}

async function loadMenu() {
  if (!restaurantId) return notFound();
  menuContent.innerHTML = loadingMarkup("Loading menu…");
  try {
    [restaurant, menuItems] = await Promise.all([
      api.get(`/restaurants/${restaurantId}`),
      api.get(`/restaurants/${restaurantId}/menu`),
    ]);
    renderMenu();
  } catch (error) {
    if (error.status === 404) return notFound();
    menuContent.innerHTML = errorMarkup(error);
  }
}

loadMenu();
