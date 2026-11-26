import { dashboardFor, getCurrentUser, login, renderNavbar } from "../auth.js";
import { showMessage } from "../helper.js";

const alreadyLoggedIn = getCurrentUser();

if (alreadyLoggedIn) {
  location.href = dashboardFor(alreadyLoggedIn.role);
} else {
  renderNavbar();
}

document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("email").value.trim().toLowerCase();
  const password = document.getElementById("password").value;
  const button = e.currentTarget.querySelector("button[type=submit]");

  button.disabled = true;
  showMessage("msg", "Logging in…", "info");
  try {
    const user = await login(email, password);
    location.href = dashboardFor(user.role);
  } catch (error) {
    showMessage("msg", error.message, "error");
    button.disabled = false;
  }
});
