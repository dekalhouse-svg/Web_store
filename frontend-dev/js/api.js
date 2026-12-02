

const WebStoreDevAPI = (() => {

const API_BASE_URL = (window.WEBSTORE_API_BASE_URL || "http://127.0.0.1:8000/api").replace(/\/+$/, "");
  const TOKEN_KEY = "webstore_dev_token";
  // Migre une session déjà ouverte depuis sessionStorage vers le stockage persistant.
  try {
    const legacyToken = sessionStorage.getItem(TOKEN_KEY);
    if (legacyToken && !localStorage.getItem(TOKEN_KEY)) {
      localStorage.setItem(TOKEN_KEY, legacyToken);
    }
    sessionStorage.removeItem(TOKEN_KEY);
  } catch (_) {}

  function getToken() {
    try { return localStorage.getItem(TOKEN_KEY); } catch (_) { return null; }
  }

  function setToken(token) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
    } catch (_) {}
  }

  async function request(path, options = {}) {
    const token = getToken();
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    const response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...options,
    });

    if (response.status === 401) {
      setToken(null);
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
    isAuthenticated: () => Boolean(getToken()),
    logout: async () => {
      try {
        if (getToken()) {
          await request("/dev/logout/", { method: "POST" });
        }
      } finally {
        // Efface toujours le jeton local, même si le serveur est momentanément indisponible.
        setToken(null);
      }
    },

    // Authentification
    register: (payload) =>
      request("/dev/register/", { method: "POST", body: JSON.stringify(payload) }),
    verifyEmail: async (payload) => {
      const data = await request("/dev/verify-email/", { method: "POST", body: JSON.stringify(payload) });
      if (data?.token) setToken(data.token);
      return data;
    },
    resendVerificationCode: (email) =>
      request("/dev/resend-code/", { method: "POST", body: JSON.stringify({ email }) }),
    login: async (payload) => {
      const data = await request("/dev/login/", { method: "POST", body: JSON.stringify(payload) });
      if (data?.token) setToken(data.token);
      else if (data?.suspended) setToken(null);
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
    getProjects: () => request("/dev/projects/"),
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
    getProjectComments: (id) => request(`/dev/projects/${id}/comments/`),
    getStatisticsSummary: (params = {}) => {
      if (params.current && params.previous) {
        return request("/dev/statistics/summary/", { method: "POST", body: JSON.stringify(params) });
      }
      const query = new URLSearchParams(params).toString();
      return request(`/dev/statistics/summary/${query ? `?${query}` : ""}`);
    },
    getAllProjectComments: () => request("/dev/comments/"),

    // Messagerie
    getMessages: () => request("/dev/messages/"),
    getMessage: (id) => request(`/dev/messages/${id}/`),
    markMessageRead: (id) =>
      request(`/dev/messages/${id}/`, { method: "PATCH", body: JSON.stringify({ read: true }) }),
    deleteMessage: (id) => request(`/dev/messages/${id}/`, { method: "DELETE" }),
    replyToMessage: (id, content) =>
      request(`/dev/messages/${id}/reply/`, { method: "POST", body: JSON.stringify({ content }) }),

    // Notifications persistantes et Web Push
    getNotifications: () => request("/dev/notifications/"),
    markNotificationRead: (id) => request("/dev/notifications/", { method: "PATCH", body: JSON.stringify({ id }) }),
    markAllNotificationsRead: () => request("/dev/notifications/", { method: "PATCH", body: JSON.stringify({ mark_all_read: true }) }),
    getPushPublicKey: () => request("/dev/push/public-key/"),
    savePushSubscription: (subscription) => request("/dev/push/subscriptions/", { method: "POST", body: JSON.stringify(subscription) }),
    removePushSubscription: (endpoint) => request("/dev/push/subscriptions/", { method: "DELETE", body: JSON.stringify({ endpoint }) }),
  };
})();
        
