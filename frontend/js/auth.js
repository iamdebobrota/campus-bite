import { escapseHtml } from "./helper.js";
import { api, clearSession, getStoredUser, saveSession } from "./api.js";
import { getCartCount } from "./cart.js";

// The backend sends roles as "CUSTOMER" / "OWNER" / "DELIVERY"; pages use lowercase.
function normalise(user) {
  return user ? { ...user, role: String(user.role).toLowerCase() } : null;
}

export async function login(email, password) {
  const session = await api.post("/auth/login", { email, password }, { auth: false });
  saveSession(session);
  return normalise(session.user);
}

export async function register(fullName, email, password) {
  const session = await api.post(
    "/auth/register",
    { full_name: fullName, email, password },
    { auth: false },
  );
  saveSession(session);
  return normalise(session.user);
}

export function getCurrentUser() {
  return normalise(getStoredUser());
}

export function logout() {
  clearSession();
  location.href = "login.html";
}

export function dashboardFor(role) {
  if (role === "owner") return "owner.html";
  if (role === "delivery") return "delivery.html";
  return "customer.html";
}

export function requireRole(role) {
  const user = getCurrentUser();
  if (!user) {
    location.href = "login.html";
    throw new Error("Not logged in");
  }
  if (user.role !== role) {
    location.href = dashboardFor(user.role);
    throw new Error("Wrong role");
  }
  return user;
}

function cartCount() {
  const user = getCurrentUser();
  if (!user || user.role !== "customer") return 0;
  return getCartCount(user.id);
}

export function renderNavbar() {
  const nav = document.getElementById("navbar");
  const user = getCurrentUser();

  let links = ``;
  if (!user) {
    links += `<a href="login.html">Login</a><a href="register.html">Register</a>`;
  } else {
    if (user.role === "customer") {
      links += `<a href="customer.html">My Orders</a><a href="cart.html">Cart (<span id="cart-count">${cartCount()}</span>)</a>`;
    } else if (user.role === "owner") {
      links += `<a href="owner.html">Dashboard</a><a href="owner-menu.html">Manage Menu</a>`;
    } else {
      links += `<a href="delivery.html">My Deliveries</a>`;
    }
    links += `<span class="muted">Hi, ${escapseHtml(user.full_name)} (${user.role})</span>
        <button class="btn btn-secondary" id="logout-btn">Logout</button>
        `;
  }

  nav.innerHTML = `
    <div class="container nav-inner"> <a class="logo" href="index.html">CampusBite</a>
    <div class="nav-links">${links}</div>
    </div>
    `;
  const btn = document.getElementById("logout-btn");
  if (btn) btn.onclick = logout;
}

export function updateCartCount() {
  const el = document.getElementById("cart-count");
  if (el) el.textContent = cartCount();
}
