import { dashboardFor, getCurrentUser, register, renderNavbar } from "../auth.js";
import { showMessage } from "../helper.js";

const alreadyLoggedIn = getCurrentUser();
if (alreadyLoggedIn) {
  location.href = dashboardFor(alreadyLoggedIn.role);
} else {
  renderNavbar();
}

document.getElementById("register-form").addEventListener("submit", async (event) => {
  event.preventDefault();

  const form = event.currentTarget;
  const fullName = form.elements.full_name.value.trim();
  const email = form.elements.email.value.trim().toLowerCase();
  const password = form.elements.password.value;
  const confirmPassword = form.elements.confirm_password.value;
  const button = form.querySelector("button[type=submit]");

  if (password !== confirmPassword) {
    showMessage("msg", "Passwords do not match.", "error");
    return;
  }

  button.disabled = true;
  showMessage("msg", "Creating your account…", "info");
  try {
    const user = await register(fullName, email, password);
    location.href = dashboardFor(user.role);
  } catch (error) {
    showMessage("msg", error.message, "error");
    button.disabled = false;
  }
});
