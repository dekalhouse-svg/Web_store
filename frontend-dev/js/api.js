

const WebStoreDevAPI = (() => {

const API_BASE_URL = (window.WEBSTORE_API_BASE_URL || "http://127.0.0.1:8000/api").replace(/\/+$/, "");
  const AUTH_MARKER = "webstore_dev_authenticated";
  try { localStorage.removeItem("webstore_dev_token"); sessionStorage.removeItem("webstore_dev_token"); } catch (_) {}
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
          await request("/dev/logout/", { method: "POST" });
        }
      } finally {
        // Efface toujours le jeton local, même si le serveur est momentanément indisponible.
        setAuthenticated(false);
      }
    },

    // Authentification
    register: (payload) =>
      request("/dev/register/", { method: "POST", body: JSON.stringify(payload) }),
    verifyEmail: async (payload) => {
      const data = await request("/dev/verify-email/", { method: "POST", body: JSON.stringify(payload) });
      if (data?.user) setAuthenticated(true);
      return data;
    },
    resendVerificationCode: (email) =>
      request("/dev/resend-code/", { method: "POST", body: JSON.stringify({ email }) }),
    googleLogin: async (credential) => {
      const data = await request("/dev/google-auth/", {
        method: "POST",
        body: JSON.stringify({ credential }),
      });
      if (data?.user) setAuthenticated(true);
      else if (data?.suspended) setAuthenticated(false);
      return data;
    },
    login: async (payload) => {
      const data = await request("/dev/login/", { method: "POST", body: JSON.stringify(payload) });
      if (data?.user) setAuthenticated(true);
      else if (data?.suspended) setAuthenticated(false);
      return data;
    },
    submitSuspensionAppeal: (payload) => request("/dev/suspension/appeal/", { method: "POST", body: JSON.stringify(payload) }),
    requestPasswordReset: (email) =>
      request("/dev/password-reset/", { method: "POST", body: JSON.stringify({ email }) }),
    confirmPasswordReset: (payload) =>
      request("/dev/password-reset/confirm/", { method: "POST", body: JSON.stringify(payload) }),

    // Profil
    getMe: () => request("/dev/me/"),
    updateMe: (payload) => request("/dev/me/", { method: "POST", body: JSON.stringify(payload) }),
    changePassword: (payload) => request("/dev/password/change/", { method: "POST", body: JSON.stringify(payload) }),

    // Vue générale
    getDashboardStats: () => request("/dev/dashboard/"),

    // Projets
    getProjects: () => getAllPages("/dev/projects/"),
    getProject: (id) => request(`/dev/projects/${id}/`),
    createProject: (payload) =>
      request("/dev/projects/", { method: "POST", body: JSON.stringify(payload) }),
    updateProject: (id, payload) =>
      request(`/dev/projects/${id}/`, { method: "PUT", body: JSON.stringify(payload) }),
    deleteProject: (id) => request(`/dev/projects/${id}/`, { method: "DELETE" }),
    getProjectStats: (id, params = {}) => {
      const query = new URLSearchParams(params).toString();
      return request(`/dev/projects/${id}/stats/${query ? `?${query}` : ""}`);
    },
    getProjectComments: (id) => getAllPages(`/dev/projects/${id}/comments/`),
    getStatisticsSummary: (params = {}) => {
      if (params.current && params.previous) {
        return request("/dev/statistics/summary/", { method: "POST", body: JSON.stringify(params) });
      }
      const query = new URLSearchParams(params).toString();
      return request(`/dev/statistics/summary/${query ? `?${query}` : ""}`);
    },
    getAllProjectComments: () => getAllPages("/dev/comments/"),

    // Messagerie
    getMessages: () => getAllPages("/dev/messages/"),
    getMessage: (id) => request(`/dev/messages/${id}/`),
    markMessageRead: (id) =>
      request(`/dev/messages/${id}/`, { method: "PATCH", body: JSON.stringify({ read: true }) }),
    deleteMessage: (id) => request(`/dev/messages/${id}/`, { method: "DELETE" }),
    replyToMessage: (id, content) =>
      request(`/dev/messages/${id}/reply/`, { method: "POST", body: JSON.stringify({ content }) }),

    // Notifications persistantes et Web Push
    getNotifications: () => getAllPages("/dev/notifications/", 500),
    markNotificationRead: (id) => request("/dev/notifications/", { method: "PATCH", body: JSON.stringify({ id }) }),
    markAllNotificationsRead: () => request("/dev/notifications/", { method: "PATCH", body: JSON.stringify({ mark_all_read: true }) }),
    getPushPublicKey: () => request("/dev/push/public-key/"),
    savePushSubscription: (subscription) => request("/dev/push/subscriptions/", { method: "POST", body: JSON.stringify(subscription) }),
    removePushSubscription: (endpoint) => request("/dev/push/subscriptions/", { method: "DELETE", body: JSON.stringify({ endpoint }) }),
  };
})();
