import { renderNavbar } from "../auth.js";
import { api } from "../api.js";
import { escapseHtml, badge, errorMarkup, loadingMarkup } from "../helper.js";

renderNavbar();
const box = document.getElementById("restaurant-list");

async function loadRestaurants() {
  box.innerHTML = loadingMarkup("Loading restaurants…");
  try {
    const restaurants = await api.get("/restaurants");
    if (restaurants.length === 0) {
      box.innerHTML = `<p class="empty">No Restaurants yet.</p>`;
      return;
    }
    box.innerHTML = restaurants
      .map(
        (r) => `
    <article class="card restaurant-card">
      <div class="restaurant-icon" aria-hidden="true">🍽️</div>
      <div class="restaurant-card-content">
        <div class="restaurant-card-title">
          <h3>${escapseHtml(r.name)}</h3>
          ${badge(r.is_active ? "Open" : "Closed")}
        </div>
        <p class="muted">${escapseHtml(r.address_text)}</p>
        <a class="btn btn-outline" href="menu.html?id=${r.id}">View menu <span aria-hidden="true">→</span></a>
      </div>
    </article>
    `,
      )
      .join("");
  } catch (error) {
    box.innerHTML = errorMarkup(error);
  }
}

loadRestaurants();
