const BASE = "/api";

// ── Token management ─────────────────────────
export function getToken()        { return localStorage.getItem("innofaso_token"); }
export function setToken(token)   { localStorage.setItem("innofaso_token", token); }
export function removeToken()     { localStorage.removeItem("innofaso_token"); }

// ── Fetch helper avec timeout et gestion réseau ──
async function request(path, options = {}) {
  const token      = getToken();
  const controller = new AbortController();
  const timer      = setTimeout(() => controller.abort(), 10_000);

  try {
    const res = await fetch(`${BASE}${path}`, {
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      signal: controller.signal,
      ...options,
    });

    clearTimeout(timer);

    let data;
    try {
      data = await res.json();
    } catch {
      throw new Error("Réponse serveur invalide");
    }

    if (!res.ok) throw new Error(data.error || "Erreur serveur");
    return data;
  } catch (err) {
    clearTimeout(timer);
    if (err.name === "AbortError") {
      throw new Error("Délai dépassé — vérifiez que le serveur backend est démarré (port 4000)");
    }
    if (!navigator.onLine || err.message === "Failed to fetch" || err.message.includes("NetworkError")) {
      throw new Error("Serveur inaccessible — lancez npm run dev et vérifiez que le backend tourne");
    }
    throw err;
  }
}

// ═══════════════════════════════════════════
// AUTH
// ═══════════════════════════════════════════
export const authAPI = {
  login: (username, password) =>
    request("/auth/login", { method: "POST", body: JSON.stringify({ username, password }) }),

  changePassword: (oldPassword, newPassword) =>
    request("/auth/change-password", { method: "POST", body: JSON.stringify({ oldPassword, newPassword }) }),
};

// ═══════════════════════════════════════════
// ZONES
// ═══════════════════════════════════════════
export const zonesAPI = {
  getAll: () => request("/zones"),

  create: (zone) =>
    request("/zones", { method: "POST", body: JSON.stringify(zone) }),

  update: (id, zone) =>
    request(`/zones/${id}`, { method: "PUT", body: JSON.stringify(zone) }),

  remove: (id) =>
    request(`/zones/${id}`, { method: "DELETE" }),
};

// ═══════════════════════════════════════════
// POINTS DE PRELEVEMENT
// ═══════════════════════════════════════════
export const pointsAPI = {
  getAll: () => request("/points"),

  create: (pt) =>
    request("/points", { method: "POST", body: JSON.stringify(pt) }),

  update: (id, pt) =>
    request(`/points/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(pt) }),

  remove: (id) =>
    request(`/points/${encodeURIComponent(id)}`, { method: "DELETE" }),
};

// ═══════════════════════════════════════════
// SETTINGS
// ═══════════════════════════════════════════
export const settingsAPI = {
  getThresholds: () => request("/settings/thresholds"),
  setThresholds: (data) =>
    request("/settings/thresholds", { method: "PUT", body: JSON.stringify(data) }),

  getSiteInfo: () => request("/settings/site"),
  setSiteInfo: (data) =>
    request("/settings/site", { method: "PUT", body: JSON.stringify(data) }),
};

// ═══════════════════════════════════════════
// LAB RESULTS (Import from files)
// ═══════════════════════════════════════════
export const labResultsAPI = {
  import: (results) =>
    request("/lab-results/import", { method: "POST", body: JSON.stringify({ results }) }),
};
