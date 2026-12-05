/* WEB STORE — client API */
(() => {
  const API_BASE_URL = String(window.WEBSTORE_API_BASE_URL || 'http://127.0.0.1:8000/api').replace(/\/+$/, '');
  async function request(path, options = {}) {
    const normalized = path.startsWith('/') ? path : `/${path}`;
    const headers = new Headers(options.headers || {});
    if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    const response = await fetch(`${API_BASE_URL}${normalized}`, {
      ...options, headers, credentials: 'omit',
    });
    if (response.status === 204) return null;
    const type = response.headers.get('content-type') || '';
    const data = type.includes('application/json') ? await response.json() : null;
    if (!response.ok) throw new Error(data?.detail || `Erreur API (${response.status})`);
    return data;
  }
  function visitorToken() { return localStorage.getItem('webstore_visitor_token') || ''; }
  async function trackVisitor() {
    const token = visitorToken();
    const data = await request('/visitors/track/', { method: 'POST', headers: token ? { 'X-Visitor-Token': token } : {} });
    if (data?.visitor_token) localStorage.setItem('webstore_visitor_token', data.visitor_token);
    // L'ancien identifiant n'était pas un secret et ne doit plus être envoyé.
    localStorage.removeItem('webstore_visitor_id');
    return data;
  }
  const visitorHeaders = () => ({ 'X-Visitor-Token': visitorToken() });
  window.WebStoreAPI = {
    request, trackVisitor,
    trackActivity: payload => request("/visitors/activity/", { method: "POST", headers: visitorHeaders(), body: JSON.stringify(payload) }).catch(() => null),
    getCategories: () => request('/categories/'),
    getRecommendations: () => request("/recommendations/", { headers: visitorHeaders() }),
    getSponsoredCampaigns: () => request("/sponsored-campaign/", { headers: visitorHeaders() }),
    trackSponsoredEvent: (id, type) => request(`/sponsored-campaign/${encodeURIComponent(id)}/event/`, { method: "POST", headers: visitorHeaders(), body: JSON.stringify({ type }) }).catch(() => null),
    getProjects: async (params = {}) => {
      const base = new URLSearchParams(params);
      const pageSize = 100;
      const fetchPage = async page => {
        const query = new URLSearchParams(base);
        query.set('page', String(page));
        query.set('page_size', String(pageSize));
        const batch = await request(`/projects/?${query.toString()}`);
        if (!Array.isArray(batch)) throw new Error('Réponse du catalogue invalide.');
        return batch;
      };
      const first = await fetchPage(1);
      const all = [...first];
      if (first.length < pageSize) return all;
      // Charge plusieurs pages en parallèle au lieu d'attendre chaque aller-retour réseau.
      for (let start = 2; start <= 100; start += 4) {
        const pages = await Promise.all([0, 1, 2, 3].map(offset => fetchPage(start + offset)));
        for (const batch of pages) {
          all.push(...batch);
          if (batch.length < pageSize) return all;
        }
      }
      return all;
    },
    getFavoriteStatuses: async slugs => {
      const unique = [...new Set((Array.isArray(slugs) ? slugs : []).filter(x => typeof x === 'string'))];
      const chunks = [];
      for (let i = 0; i < unique.length; i += 500) chunks.push(unique.slice(i, i + 500));
      const favorites = [];
      for (let i = 0; i < chunks.length; i += 4) {
        const batches = await Promise.all(chunks.slice(i, i + 4).map(slugs => request('/favorites/status/', {
          method: 'POST', headers: visitorHeaders(), body: JSON.stringify({ slugs })
        })));
        batches.forEach(batch => { if (Array.isArray(batch?.favorites)) favorites.push(...batch.favorites); });
      }
      return favorites;
    },
    getProject: slug => request(`/projects/${encodeURIComponent(slug)}/`),
    getAssetUrl: path => /^(https?:\/\/|data:)/i.test(path || '') ? path : `${API_BASE_URL}${String(path || '').startsWith('/') ? '' : '/'}${path || ''}`,
    getFavorite: slug => request(`/projects/${encodeURIComponent(slug)}/favorite/`, { headers: visitorHeaders() }),
    toggleFavorite: slug => request(`/projects/${encodeURIComponent(slug)}/favorite/`, { method: 'POST', headers: visitorHeaders() }),
    postComment: (slug, payload) => request(`/projects/${encodeURIComponent(slug)}/comments/`, { method: 'POST', headers: visitorHeaders(), body: JSON.stringify(payload) }),
    getComments: (slug, before = null) => {
      const query = new URLSearchParams({ limit: '100' });
      if (before) query.set('before', String(before));
      return request(`/projects/${encodeURIComponent(slug)}/comments/?${query.toString()}`);
    },
    updateComment: (slug, id, token, payload) => request(`/projects/${encodeURIComponent(slug)}/comments/${id}/`, { method: 'PATCH', headers: { 'X-Comment-Token': token }, body: JSON.stringify(payload) }),
    deleteComment: (slug, id, token) => request(`/projects/${encodeURIComponent(slug)}/comments/${id}/`, { method: 'DELETE', headers: { ...visitorHeaders(), 'X-Comment-Token': token } }),
    reportComment: (slug, id, payload) => request(`/projects/${encodeURIComponent(slug)}/comments/${id}/reports/`, { method: 'POST', headers: visitorHeaders(), body: JSON.stringify(payload) }),
    postReport: (slug, payload) => request(`/projects/${encodeURIComponent(slug)}/reports/`, { method: 'POST', headers: visitorHeaders(), body: JSON.stringify(payload) }),
    getSimilarProjects: slug => request(`/projects/${encodeURIComponent(slug)}/similar/`),
    getDeveloper: id => request(`/developers/${id}/`),
    trackEvent: (slug, type) => request(`/projects/${encodeURIComponent(slug)}/events/`, { method: 'POST', headers: visitorHeaders(), body: JSON.stringify({ type }) }).catch(() => null),
  };
})();
