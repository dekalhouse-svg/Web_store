/* WEB STORE — client API */
(() => {
  const API_BASE_URL = String(window.WEBSTORE_API_BASE_URL || 'http://127.0.0.1:8000/api').replace(/\/+$/, '');
  async function request(path, options = {}) {
    const normalized = path.startsWith('/') ? path : `/${path}`;
    const headers = new Headers(options.headers || {});
    if (consentAccepted()) headers.set('X-Privacy-Consent', 'accepted');
    if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    const method = String(options.method || 'GET').toUpperCase();
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) headers.set('X-Requested-With', 'XMLHttpRequest');
    const response = await fetch(`${API_BASE_URL}${normalized}`, {
      ...options, headers, credentials: 'include',
    });
    if (response.status === 204) return null;
    const type = response.headers.get('content-type') || '';
    const data = type.includes('application/json') ? await response.json() : null;
    if (!response.ok) throw new Error(data?.detail || `Erreur API (${response.status})`);
    return data;
  }
  const PUBLIC_CACHE_PREFIX = 'webstore_public_cache_v2:';
  const PUBLIC_CACHE_TTL = 6 * 60 * 60 * 1000;
  const refreshJobs = new Map();
  function readPublicCache(key) {
    try { const item = JSON.parse(localStorage.getItem(PUBLIC_CACHE_PREFIX + key) || 'null'); return item && item.value !== undefined ? item : null; }
    catch (_) { return null; }
  }
  function writePublicCache(key, value) {
    try { localStorage.setItem(PUBLIC_CACHE_PREFIX + key, JSON.stringify({ value, savedAt: Date.now() })); } catch (_) {}
  }
  async function cachedPublicGet(key, fetcher) {
    const cached = readPublicCache(key);
    if (cached) {
      const savedAt = Number(cached.savedAt || 0);
      const isExpired = !savedAt || (Date.now() - savedAt) >= PUBLIC_CACHE_TTL;
      // Cache valide : ne sollicite pas l'API à chaque ouverture de page.
      if (!isExpired) return cached.value;
      // Cache expiré : sert immédiatement l'ancienne valeur et ne lance
      // qu'un seul rafraîchissement en arrière-plan pour cette clé.
      if (!refreshJobs.has(key)) {
        const job = Promise.resolve().then(fetcher).then(value => {
          writePublicCache(key, value);
          window.dispatchEvent(new CustomEvent('webstore:public-data-updated', { detail: { key, value } }));
          return value;
        }).catch(() => cached.value).finally(() => refreshJobs.delete(key));
        refreshJobs.set(key, job);
      }
      return cached.value;
    }
    const value = await fetcher();
    writePublicCache(key, value);
    return value;
  }
  const CONSENT_KEY = 'webstore_terms_acceptance';
  const CONSENT_VERSION = '2026-11-13-v2';
  function consentAccepted() {
    try { return JSON.parse(localStorage.getItem(CONSENT_KEY) || 'null')?.version === CONSENT_VERSION; }
    catch (_) { return false; }
  }
  // Migration unique des anciens jetons localStorage vers un cookie HttpOnly.
  function legacyVisitorHeader() {
    return localStorage.getItem('webstore_visitor_token') || '';
  }
  let visitorReadyPromise = null;
  async function trackVisitor() {
    if (!consentAccepted()) return null;
    if (visitorReadyPromise) return visitorReadyPromise;
    const legacy = legacyVisitorHeader();
    visitorReadyPromise = request('/visitors/track/', {
      method: 'POST',
      headers: legacy ? { 'X-Visitor-Token': legacy } : {},
    }).then(async data => {
      localStorage.removeItem('webstore_visitor_token');
      localStorage.removeItem('webstore_visitor_id');
      let legacyComments = {};
      try { legacyComments = JSON.parse(localStorage.getItem('webstore_comment_tokens') || '{}') || {}; } catch (_) {}
      if (legacyComments && typeof legacyComments === 'object' && Object.keys(legacyComments).length) {
        const entries = Object.entries(legacyComments);
        for (let index = 0; index < entries.length; index += 100) {
          await request('/visitors/migrate-comment-tokens/', {
            method: 'POST',
            body: JSON.stringify({ tokens: Object.fromEntries(entries.slice(index, index + 100)) }),
          });
        }
        localStorage.removeItem('webstore_comment_tokens');
      }
      return data;
    }).catch(error => {
      visitorReadyPromise = null;
      throw error;
    });
    return visitorReadyPromise;
  }
  const visitorHeaders = () => ({});
  window.WebStoreAPI = {
    request, trackVisitor,
    trackActivity: async payload => {
      if (!consentAccepted()) return null;
      try { await trackVisitor(); return await request("/visitors/activity/", { method: "POST", headers: visitorHeaders(), body: JSON.stringify(payload) }); }
      catch (_) { return null; }
    },
    getCategories: () => cachedPublicGet('categories', () => request('/categories/')), 
    getRecommendations: async () => {
      if (!consentAccepted()) return [];
      try { await trackVisitor(); return await request("/recommendations/", { headers: visitorHeaders() }); } catch (_) { return []; }
    },
    getSponsoredCampaigns: async () => {
      if (!consentAccepted()) return [];
      try { await trackVisitor(); return await request("/sponsored-campaign/", { headers: visitorHeaders() }); } catch (_) { return []; }
    },
    trackSponsoredEvent: async (id, type) => {
      if (!consentAccepted()) return null;
      try { await trackVisitor(); return await request(`/sponsored-campaign/${encodeURIComponent(id)}/event/`, { method: "POST", headers: visitorHeaders(), body: JSON.stringify({ type }) }); } catch (_) { return null; }
    },
    getProjectsPage: (params = {}, page = 1) => {
      const base = new URLSearchParams(params);
      const query = new URLSearchParams(base);
      query.set('page', String(Math.max(1, Number(page) || 1)));
      query.set('page_size', '30');
      const cacheKey = 'projects:' + query.toString();
      return cachedPublicGet(cacheKey, async () => {
        const batch = await request(`/projects/?${query.toString()}`);
        if (!Array.isArray(batch)) throw new Error('Réponse du catalogue invalide.');
        return batch;
      });
    },
    getProjects: (params = {}) => {
      const base = new URLSearchParams(params);
      const cacheKey = 'projects:all:' + base.toString();
      return cachedPublicGet(cacheKey, async () => {
        const all = [];
        for (let page = 1; page <= 100; page++) {
          const query = new URLSearchParams(base);
          query.set('page', String(page));
          query.set('page_size', '30');
          const batch = await request(`/projects/?${query.toString()}`);
          if (!Array.isArray(batch)) throw new Error('Réponse du catalogue invalide.');
          all.push(...batch);
          if (batch.length < 30) break;
        }
        return all;
      });
    },
    getFavoriteStatuses: async slugs => {
      if (consentAccepted()) await trackVisitor().catch(() => null);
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
    updateComment: (slug, id, token, payload) => request(`/projects/${encodeURIComponent(slug)}/comments/${id}/`, { method: 'PATCH', headers: token ? { 'X-Comment-Token': token } : {}, body: JSON.stringify(payload) }),
    deleteComment: (slug, id, token) => request(`/projects/${encodeURIComponent(slug)}/comments/${id}/`, { method: 'DELETE', headers: token ? { 'X-Comment-Token': token } : {} }),
    reportComment: (slug, id, payload) => request(`/projects/${encodeURIComponent(slug)}/comments/${id}/reports/`, { method: 'POST', headers: visitorHeaders(), body: JSON.stringify(payload) }),
    postReport: (slug, payload) => request(`/projects/${encodeURIComponent(slug)}/reports/`, { method: 'POST', headers: visitorHeaders(), body: JSON.stringify(payload) }),
    getSimilarProjects: slug => request(`/projects/${encodeURIComponent(slug)}/similar/`),
    getDeveloper: id => request(`/developers/${id}/`),
    trackEvent: async (slug, type) => {
      if (!consentAccepted()) return null;
      try { await trackVisitor(); return await request(`/projects/${encodeURIComponent(slug)}/events/`, { method: 'POST', headers: visitorHeaders(), body: JSON.stringify({ type }) }); } catch (_) { return null; }
    },
  };
})();
