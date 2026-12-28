/**
 * Couche d'accès à l'API WEB STORE pour l'administration.
 * Aucune inscription ici : le premier compte admin est créé de façon sécurisée
 * côté backend (commande de management Django), jamais via cette interface.
 */

const WebStoreAdminAPI = (() => {
  // LOCAL: Django is expected at http://127.0.0.1:8000/api
// PRODUCTION: define window.WEBSTORE_API_BASE_URL before loading this file,
// or replace the local fallback above with your deployed backend /api URL.
const API_BASE_URL = (window.WEBSTORE_API_BASE_URL || "http://127.0.0.1:8000/api").replace(/\/+$/, "");
const TOKEN_KEY = "webstore_admin_token";

const AUTH_MARKER = "webstore_admin_authenticated";
try { localStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(TOKEN_KEY); } catch (_) {}
function setAuthenticated(value) {
  try {
    if (value) localStorage.setItem(AUTH_MARKER, "1");
    else localStorage.removeItem(AUTH_MARKER);
  } catch (_) {}
}
function isAuthenticated() {
  try { return localStorage.getItem(AUTH_MARKER) === "1"; } catch (_) { return false; }
}

  async function getAllPages(path, pageSize = 1000, maxPages = 100) {
    const results = [];
    const separator = path.includes("?") ? "&" : "?";
    for (let page = 1; page <= maxPages; page++) {
      const batch = await request(`${path}${separator}page=${page}&page_size=${pageSize}`);
      if (!Array.isArray(batch)) throw new Error("Réponse paginée invalide.");
      results.push(...batch);
      if (batch.length < pageSize) break;
    }
    return results;
  }

  async function request(path, options = {}) {
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    const response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
        "X-Auth-Transport": "cookie",
        ...(options.headers || {}),
      },
      credentials: "include",
    });

    if (response.status === 401) {
      setAuthenticated(false);
      if (!location.pathname.endsWith("/login.html")) {
        window.location.href = "login.html";
      }
      throw new Error("Session expirée");
    }

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.detail || `Erreur API (${response.status})`);
    }

    if (response.status === 204) return null;
    return response.json();
  }

  return {
    isAuthenticated,
    logout: async () => {
      try {
        if (isAuthenticated()) {
          await request("/admin/logout/", { method: "POST" });
        }
      } finally {
        // Efface toujours le jeton local, même si le serveur est indisponible.
        setAuthenticated(false);
      }
    },

    login: async (payload) => {
      const data = await request("/admin/login/", { method: "POST", body: JSON.stringify(payload) });
      if (!data?.mfa_required) setAuthenticated(true);
      return data;
    },
    completePasskeyLogin: async (mfa_token, credential) => {
      const data = await request("/admin/passkeys/login/verify/", { method: "POST", body: JSON.stringify({ mfa_token, credential }) });
      setAuthenticated(true);
      return data;
    },
    sendMfaFallback: (mfa_token) => request("/admin/passkeys/fallback/send/", { method: "POST", body: JSON.stringify({ mfa_token }) }),
    verifyMfaFallback: async (mfa_token, code) => {
      const data = await request("/admin/passkeys/fallback/verify/", { method: "POST", body: JSON.stringify({ mfa_token, code }) });
      setAuthenticated(true);
      return data;
    },
    getMe: () => request("/admin/me/"),
    changePassword: (payload) => request("/admin/password/change/", { method: "POST", body: JSON.stringify(payload) }),
    getPasskeys: () => request("/admin/passkeys/"),
    getAuditLogs: () => getAllPages("/admin/audit-logs/", 500),
    getPasskeyRegistrationOptions: (current_password) => request("/admin/passkeys/register/options/", { method: "POST", body: JSON.stringify({ current_password }) }),
    verifyPasskeyRegistration: (challenge_id, credential, device_name) => request("/admin/passkeys/register/verify/", { method: "POST", body: JSON.stringify({ challenge_id, credential, device_name }) }),
    deletePasskey: (id) => request(`/admin/passkeys/${id}/`, { method: "DELETE" }),

    // Vue générale
    getDashboardStats: () => request("/admin/dashboard/"),
    getCategories: () => request("/categories/"),
    getVisitorAnalytics: (period = "30", start = "", end = "") => request(`/admin/visitor-analytics/?period=${encodeURIComponent(period)}&start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`),
    getProjectAnalytics: (params = {}) => {
      const query = new URLSearchParams(params).toString();
      return request(`/admin/project-analytics/${query ? `?${query}` : ""}`);
    },
    getCategoryRelations: () => request("/admin/category-relations/"),
    saveCategoryRelation: (category_id, neighbor_id) => request("/admin/category-relations/", { method: "POST", body: JSON.stringify({ category_id, neighbor_id }) }),
    deleteCategoryRelation: (id) => request("/admin/category-relations/", { method: "DELETE", body: JSON.stringify({ id }) }),

    // Signalements
    getReports: () => getAllPages("/admin/reports/"),
    resolveReport: (kind, id) => request("/admin/reports/", { method: "POST", body: JSON.stringify({ kind, id }) }),

    // Développeurs
    getSuspendedDevelopers: () => getAllPages("/admin/suspended-developers/"),
    getDevelopers: (params = {}) => {
      const query = new URLSearchParams(params).toString();
      return getAllPages(`/admin/developers/${query ? `?${query}` : ""}`);
    },
    getDeveloper: (id) => request(`/admin/developers/${id}/`),
    suspendDeveloper: (id, reason) => request(`/admin/developers/${id}/suspend/`, { method: "POST", body: JSON.stringify({ reason }) }),
    reactivateDeveloper: (id) => request(`/admin/developers/${id}/reactivate/`, { method: "POST" }),
    deleteDeveloper: (id) => request(`/admin/developers/${id}/`, { method: "DELETE" }),
    sendMessageToDeveloper: (id, payload) =>
      request(`/admin/developers/${id}/messages/`, { method: "POST", body: JSON.stringify(payload) }),
    sendMessageToAllDevelopers: (payload) =>
      request("/admin/developers/messages/all/", { method: "POST", body: JSON.stringify(payload) }),
    broadcastPush: (payload) => request("/admin/push/broadcast/", { method: "POST", body: JSON.stringify(payload) }),
    getMessages: (box = "inbox") => getAllPages(`/admin/messages/?box=${encodeURIComponent(box)}`),
    getMessage: (id) => request(`/admin/messages/${id}/`),
    markMessageRead: (id) => request(`/admin/messages/${id}/`, { method: "PATCH", body: JSON.stringify({ read: true }) }),
    deleteMessage: (id) => request(`/admin/messages/${id}/`, { method: "DELETE" }),
    replyToMessage: (id, content) => request(`/admin/messages/${id}/reply/`, { method: "POST", body: JSON.stringify({ content }) }),

    // Fréquentation générale
    getVisitsOverview: (params = {}) => {
      const query = new URLSearchParams(params).toString();
      return request(`/admin/visits/overview/${query ? `?${query}` : ""}`);
    },
    getVisitsResults: (params = {}) => {
      const query = new URLSearchParams(params).toString();
      return request(`/admin/visits/results/${query ? `?${query}` : ""}`);
    },

    // Campagnes publicitaires
    getSponsoredCampaigns: (status = "") => getAllPages(`/admin/campaigns/${status ? `?status=${encodeURIComponent(status)}` : ""}`),
    createSponsoredCampaign: (payload) => request("/admin/campaigns/", { method: "POST", body: JSON.stringify(payload) }),
    updateSponsoredCampaign: (id, payload) => request(`/admin/campaigns/${id}/`, { method: "PATCH", body: JSON.stringify(payload) }),
    deleteSponsoredCampaign: (id) => request(`/admin/campaigns/${id}/`, { method: "DELETE" }),

    // Publications
    getPublications: (params = {}) => {
      const query = new URLSearchParams(params).toString();
      return getAllPages(`/admin/publications/${query ? `?${query}` : ""}`);
    },
    getPublication: (id) => request(`/admin/publications/${id}/`),
    getProjectRecommendation: (id) => request(`/admin/recommendations/${id}/`),
    saveProjectRecommendation: (id, payload) => request(`/admin/recommendations/${id}/`, { method: "POST", body: JSON.stringify(payload) }),
    deleteComment: (id) => request(`/admin/comments/${id}/`, { method: "DELETE" }),
    restoreComment: (id) => request(`/admin/comments/${id}/restore/`, { method: "POST" }),
    approvePublication: (id) => request(`/admin/publications/${id}/approve/`, { method: "POST" }),
    setFeatured: (id, featured) => request(`/admin/publications/${id}/feature/`, { method: "POST", body: JSON.stringify({ featured }) }),
    rejectPublication: (id, reason) =>
      request(`/admin/publications/${id}/reject/`, { method: "POST", body: JSON.stringify({ reason }) }),
    suspendPublication: (id, reason) =>
      request(`/admin/publications/${id}/suspend/`, { method: "POST", body: JSON.stringify({ reason }) }),
    deletePublication: (id, reason) =>
      request(`/admin/publications/${id}/`, { method: "DELETE", body: JSON.stringify({ reason }) }),
  };
})();
