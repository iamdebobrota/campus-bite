// Single place that talks to the CampusBite backend.
// Change API_BASE_URL when the backend is deployed (e.g. your Render URL).
export const API_BASE_URL = "http://127.0.0.1:8000";

const TOKEN_KEY = "token";
const USER_KEY = "user";
const ROLE_KEY = "role";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function saveSession({ access_token, user }) {
  localStorage.setItem(TOKEN_KEY, access_token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  localStorage.setItem(ROLE_KEY, user.role);
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(ROLE_KEY);
}

export function getStoredUser() {
  const saved = localStorage.getItem(USER_KEY);
  if (!saved || !getToken()) return null;
  try {
    return JSON.parse(saved);
  } catch {
    return null;
  }
}

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// FastAPI errors come as {detail: "..."}, {details: "..."} or, for 422, {detail: [{msg, loc}, ...]}.
function errorMessage(body, status) {
  const detail = body?.detail ?? body?.details;
  if (Array.isArray(detail)) {
    return detail
      .map((issue) => {
        const field = issue.loc?.filter((part) => part !== "body").join(".");
        return field ? `${field}: ${issue.msg}` : issue.msg;
      })
      .join(" ");
  }
  if (typeof detail === "string" && detail) return detail;
  return `Request failed (${status})`;
}

async function request(method, path, { body, auth = true } = {}) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Is the backend running?");
  }

  const data = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    // Expired or invalid token: forget it and send the user to log in again.
    if (response.status === 401 && auth && token) {
      clearSession();
      location.href = "login.html";
    }
    throw new ApiError(response.status, errorMessage(data, response.status));
  }
  return data;
}

export const api = {
  get: (path, options) => request("GET", path, options),
  post: (path, body, options) => request("POST", path, { ...options, body }),
  patch: (path, body, options) => request("PATCH", path, { ...options, body }),
};
