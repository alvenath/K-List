// K-List Universal Database Client (Replaces Supabase)
// Supports both Persistent Local Backend (Node.js API) & Browser Storage (LocalStorage)
// Never sleeps, never pauses, 100% offline & online ready!

(function () {
  const KLIST = window.KLIST_DATA || {
    genres: [],
    actors: [],
    dramas: [],
    drama_genres: [],
    drama_actors: [],
    reviews: []
  };

  const STORAGE_KEYS = {
    WATCHLIST: 'klist_watchlist',
    REVIEWS: 'klist_reviews',
    USER: 'klist_current_user',
    USERS: 'klist_users',
    PROFILES: 'klist_custom_profiles',
    ACTIVITY: 'klist_user_activity',
    CUSTOM_LISTS: 'klist_custom_lists',
    CUSTOM_DRAMAS: 'klist_admin_dramas',
    CUSTOM_ACTORS: 'klist_admin_actors',
    DELETED_DRAMAS: 'klist_admin_deleted_dramas',
    DELETED_ACTORS: 'klist_admin_deleted_actors',
    CLOUD_CONFIG: 'klist_cloud_config'
  };

  function applyAdminOverlays() {
    const delDramas = new Set((getLocal(STORAGE_KEYS.DELETED_DRAMAS, []) || []).map(Number));
    const customDramas = getLocal(STORAGE_KEYS.CUSTOM_DRAMAS, []) || [];
    if (Array.isArray(KLIST.dramas)) {
      const map = new Map();
      KLIST.dramas.forEach(d => { if (!delDramas.has(Number(d.id))) map.set(Number(d.id), d); });
      customDramas.forEach(d => { if (!delDramas.has(Number(d.id))) map.set(Number(d.id), d); });
      KLIST.dramas = Array.from(map.values());
    }

    const delActors = new Set((getLocal(STORAGE_KEYS.DELETED_ACTORS, []) || []).map(Number));
    const customActors = getLocal(STORAGE_KEYS.CUSTOM_ACTORS, []) || [];
    if (Array.isArray(KLIST.actors)) {
      const map = new Map();
      KLIST.actors.forEach(a => { if (!delActors.has(Number(a.id))) map.set(Number(a.id), a); });
      customActors.forEach(a => { if (!delActors.has(Number(a.id))) map.set(Number(a.id), a); });
      KLIST.actors = Array.from(map.values());
    }
  }
  applyAdminOverlays();

  async function hashPassword(password) {
    const str = String(password || '');
    if (window.crypto && window.crypto.subtle) {
      const buf = new TextEncoder().encode('klist_salt_' + str);
      const digest = await window.crypto.subtle.digest('SHA-256', buf);
      return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    // Lightweight fallback hash for non-HTTPS contexts
    let h = 5381;
    for (let i = 0; i < str.length; i++) h = ((h << 5) + h) ^ str.charCodeAt(i);
    return 'fb_' + (h >>> 0).toString(16);
  }

  function getLocal(key, fallback) {
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function setLocal(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {}
  }

  function dedupeWatchlist(list) {
    const map = new Map();
    let changed = false;
    (list || []).forEach(item => {
      if (!item || !item.drama_id) return;
      const did = Number(item.drama_id);
      const uid = String(item.user_id || 'anonymous');
      const key = `${uid}::${did}`;
      const normalized = { ...item, drama_id: did };
      if (!map.has(key)) {
        map.set(key, normalized);
      } else {
        changed = true;
        const prev = map.get(key);
        const prevScore = (prev.progress || 0) + (prev.score || 0);
        const curScore = (normalized.progress || 0) + (normalized.score || 0);
        const prevTime = new Date(prev.updated_at || prev.added_at || 0).getTime();
        const curTime = new Date(normalized.updated_at || normalized.added_at || 0).getTime();
        if (curTime > prevTime || (curTime === prevTime && curScore > prevScore)) {
          map.set(key, normalized);
        }
      }
    });
    return { list: Array.from(map.values()), changed };
  }

  // Initialize browser store with dataset reviews if empty
  if (!localStorage.getItem(STORAGE_KEYS.REVIEWS)) {
    setLocal(STORAGE_KEYS.REVIEWS, KLIST.reviews || []);
  }

  const authListeners = [];
  function notifyAuth(event, session) {
    authListeners.forEach(cb => {
      try { cb(event, session); } catch (e) { console.error(e); }
    });
  }

  // Check if local API server is reachable
  const isServerRunning = (location.protocol === 'http:' || location.protocol === 'https:') &&
                          (location.hostname === 'localhost' || location.hostname === '127.0.0.1');

  // Core Database Object
  const db = {
    // ----------------- DRAMAS -----------------
    async getDramas(filters = {}) {
      if (isServerRunning) {
        try {
          const params = new URLSearchParams(filters);
          const res = await fetch(`/api/dramas?${params.toString()}`);
          if (res.ok) {
            const json = await res.json();
            return json.data || [];
          }
        } catch (e) {}
      }

      // Local storage fallback
      let list = [...(KLIST.dramas || [])];
      if (filters.year) list = list.filter(d => String(d.year) === String(filters.year));
      if (filters.genre) list = list.filter(d => (d.genreNames || []).some(g => g.toLowerCase() === filters.genre.toLowerCase()));
      if (filters.q) {
        const q = filters.q.toLowerCase();
        list = list.filter(d => d.title.toLowerCase().includes(q) || (d.description || '').toLowerCase().includes(q));
      }
      return list;
    },

    async getDramaById(id) {
      id = parseInt(id, 10);
      if (isServerRunning) {
        try {
          const res = await fetch(`/api/dramas/${id}`);
          if (res.ok) {
            const json = await res.json();
            return json.data;
          }
        } catch (e) {}
      }

      const drama = (KLIST.dramas || []).find(d => d.id === id);
      if (!drama) return null;

      const cast = (KLIST.drama_actors || [])
        .filter(da => da.drama_id === id)
        .map(da => {
          const actor = (KLIST.actors || []).find(a => a.id === da.actor_id);
          return {
            actor_id: da.actor_id,
            character_name: da.character_name,
            is_lead: da.is_lead,
            name: actor?.name,
            photo_url: actor?.photo_url
          };
        });

      const reviews = this.getLocalReviews(id);
      return { ...drama, cast, reviews };
    },

    // ----------------- ACTORS -----------------
    async getActors(filters = {}) {
      if (isServerRunning) {
        try {
          const params = new URLSearchParams(filters);
          const res = await fetch(`/api/actors?${params.toString()}`);
          if (res.ok) {
            const json = await res.json();
            return json.data || [];
          }
        } catch (e) {}
      }

      let list = [...(KLIST.actors || [])];
      if (filters.gender) list = list.filter(a => a.gender === filters.gender);
      if (filters.q) {
        const q = filters.q.toLowerCase();
        list = list.filter(a => a.name.toLowerCase().includes(q));
      }
      return list;
    },

    // ----------------- REVIEWS -----------------
    getLocalReviews(dramaId) {
      const all = getLocal(STORAGE_KEYS.REVIEWS, KLIST.reviews || []);
      if (!dramaId) return all;
      return all.filter(r => String(r.drama_id) === String(dramaId));
    },

    async getReviews(dramaId) {
      if (isServerRunning) {
        try {
          const res = await fetch(`/api/reviews?drama_id=${dramaId || ''}`);
          if (res.ok) {
            const json = await res.json();
            return json.data || [];
          }
        } catch (e) {}
      }
      return this.getLocalReviews(dramaId);
    },

    async addReview({ drama_id, rating, review_text, username, user_id }) {
      const payload = {
        drama_id: parseInt(drama_id, 10),
        rating: parseInt(rating, 10),
        review_text: review_text || '',
        username: username || 'Anonymous',
        user_id: user_id || 'anonymous'
      };

      if (isServerRunning) {
        try {
          const res = await fetch('/api/reviews', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          if (res.ok) {
            const json = await res.json();
            return json.data;
          }
        } catch (e) {}
      }

      // Local fallback
      const all = getLocal(STORAGE_KEYS.REVIEWS, KLIST.reviews || []);
      const existingIdx = all.findIndex(r => r.drama_id === payload.drama_id && r.user_id === payload.user_id);
      let reviewResult;

      if (existingIdx !== -1) {
        all[existingIdx].rating = payload.rating;
        all[existingIdx].review_text = payload.review_text;
        all[existingIdx].updated_at = new Date().toISOString();
        reviewResult = all[existingIdx];
      } else {
        reviewResult = {
          id: all.length > 0 ? Math.max(...all.map(r => r.id || 0)) + 1 : 1,
          ...payload,
          created_at: new Date().toISOString()
        };
        all.unshift(reviewResult);
      }

      setLocal(STORAGE_KEYS.REVIEWS, all);
      return reviewResult;
    },

    deleteReview(dramaId, userId) {
      const did = parseInt(dramaId, 10);
      const uid = String(userId || '');
      let all = getLocal(STORAGE_KEYS.REVIEWS, KLIST.reviews || []);
      const before = all.length;
      all = all.filter(r => !(Number(r.drama_id) === did && String(r.user_id) === uid));
      setLocal(STORAGE_KEYS.REVIEWS, all);
      if (this.logActivity && uid && all.length < before) {
        const d = (KLIST.dramas || []).find(x => Number(x.id) === did);
        this.logActivity(uid, {
          type: 'remove',
          drama_id: did,
          title: d?.title || `Drama #${did}`,
          detail: 'Menghapus review pribadi'
        });
      }
      return all.length < before;
    },

    deleteReviewById(reviewId) {
      const rid = Number(reviewId);
      let all = getLocal(STORAGE_KEYS.REVIEWS, KLIST.reviews || []);
      all = all.filter(r => Number(r.id) !== rid);
      setLocal(STORAGE_KEYS.REVIEWS, all);
      return true;
    },

    getAllReviews() {
      return getLocal(STORAGE_KEYS.REVIEWS, KLIST.reviews || []);
    },

    // ----------------- WATCHLIST (Anime-Planet Style Tracking) -----------------
    async getWatchlist(userId, status = null) {
      if (isServerRunning && userId) {
        try {
          const params = new URLSearchParams({ user_id: userId });
          if (status && status !== 'all') params.append('status', status);
          const res = await fetch(`/api/watchlist?${params.toString()}`);
          if (res.ok) {
            const json = await res.json();
            return json.data || [];
          }
        } catch (e) {}
      }

      const raw = getLocal(STORAGE_KEYS.WATCHLIST, []);
      const deduped = dedupeWatchlist(raw);
      if (deduped.changed) {
        setLocal(STORAGE_KEYS.WATCHLIST, deduped.list);
      }
      let list = deduped.list;
      if (userId) list = list.filter(w => String(w.user_id) === String(userId));
      if (status && status !== 'all') list = list.filter(w => (w.status || 'watching').toLowerCase() === status.toLowerCase());

      return list.map(item => {
        const drama = (KLIST.dramas || []).find(d => Number(d.id) === Number(item.drama_id)) || {};
        return {
          id: item.id,
          drama_id: Number(item.drama_id),
          user_id: item.user_id,
          status: item.status || 'watching',
          score: item.score || 0,
          progress: item.progress || 0,
          total_episodes: item.total_episodes || 16,
          notes: item.notes || '',
          added_at: item.added_at || new Date().toISOString(),
          updated_at: item.updated_at || item.added_at,
          drama: {
            id: drama.id,
            title: drama.title,
            year: drama.year,
            poster_url: drama.poster_url,
            description: drama.description,
            genreNames: drama.genreNames || [],
            rating: drama.rating
          }
        };
      });
    },

    async getWatchlistItem(dramaId, userId) {
      dramaId = parseInt(dramaId, 10);
      if (!userId) return null;
      const list = await this.getWatchlist(userId);
      return list.find(w => Number(w.drama_id) === dramaId) || null;
    },

    async setWatchlistStatus({ dramaId, userId, status = 'watching', score = 0, progress = 0, total_episodes = 16, notes = '' }) {
      dramaId = parseInt(dramaId, 10);
      score = parseInt(score, 10) || 0;
      progress = parseInt(progress, 10) || 0;
      total_episodes = parseInt(total_episodes, 10) || 16;

      if (status === 'completed' && progress === 0) {
        progress = total_episodes;
      }

      if (isServerRunning) {
        try {
          const res = await fetch('/api/watchlist', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ drama_id: dramaId, user_id: userId, status, score, progress, total_episodes, notes })
          });
          if (res.ok) {
            const json = await res.json();
            return json.item;
          }
        } catch (e) {}
      }

      let list = dedupeWatchlist(getLocal(STORAGE_KEYS.WATCHLIST, [])).list;
      const idx = list.findIndex(w => Number(w.drama_id) === dramaId && String(w.user_id) === String(userId));
      let item;

      if (idx !== -1) {
        list[idx] = {
          ...list[idx],
          status,
          score,
          progress,
          total_episodes,
          notes,
          updated_at: new Date().toISOString()
        };
        item = list[idx];
      } else {
        item = {
          id: Date.now(),
          drama_id: dramaId,
          user_id: userId,
          status,
          score,
          progress,
          total_episodes,
          notes,
          added_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
        list.push(item);
      }

      setLocal(STORAGE_KEYS.WATCHLIST, list);
      if (this.logActivity && userId) {
        const d = (KLIST.dramas || []).find(x => Number(x.id) === dramaId);
        const statusLabels = { watching: 'Watching', completed: 'Watched', planning: 'Want to Watch', stalled: 'Stalled', dropped: 'Dropped' };
        this.logActivity(userId, {
          type: 'watchlist',
          drama_id: dramaId,
          title: d?.title || `Drama #${dramaId}`,
          detail: `Status: ${statusLabels[status] || status}${progress ? ` • Ep ${progress}/${total_episodes}` : ''}${score ? ` • Skor ${score}/10` : ''}`
        });
      }
      return item;
    },

    async updateWatchlistProgress(dramaId, userId, delta) {
      dramaId = parseInt(dramaId, 10);
      delta = parseInt(delta, 10);

      if (isServerRunning) {
        try {
          const res = await fetch('/api/watchlist/progress', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ drama_id: dramaId, user_id: userId, delta })
          });
          if (res.ok) {
            const json = await res.json();
            return json.item;
          }
        } catch (e) {}
      }

      let list = getLocal(STORAGE_KEYS.WATCHLIST, []);
      const item = list.find(w => Number(w.drama_id) === dramaId && String(w.user_id) === String(userId));
      if (!item) return null;

      const total = item.total_episodes || 16;
      let newProgress = Math.max(0, Math.min((item.progress || 0) + delta, total));
      item.progress = newProgress;
      item.updated_at = new Date().toISOString();
      if (newProgress === total && item.status !== 'completed') {
        item.status = 'completed';
      }

      setLocal(STORAGE_KEYS.WATCHLIST, list);
      if (this.logActivity && userId) {
        const d = (KLIST.dramas || []).find(x => Number(x.id) === dramaId);
        this.logActivity(userId, {
          type: 'progress',
          drama_id: dramaId,
          title: d?.title || `Drama #${dramaId}`,
          detail: `Update progress ke Ep ${newProgress}/${total}${newProgress === total ? ' (Selesai!)' : ''}`
        });
      }
      return item;
    },

    async addToWatchlist(dramaId, userId) {
      return this.setWatchlistStatus({ dramaId, userId, status: 'watching', progress: 0 });
    },

    async removeFromWatchlist(dramaId, userId) {
      dramaId = parseInt(dramaId, 10);
      if (isServerRunning) {
        try {
          await fetch(`/api/watchlist?drama_id=${dramaId}&user_id=${userId}`, {
            method: 'DELETE'
          });
        } catch (e) {}
      }

      let list = getLocal(STORAGE_KEYS.WATCHLIST, []);
      list = list.filter(w => !(Number(w.drama_id) === dramaId && String(w.user_id) === String(userId)));
      setLocal(STORAGE_KEYS.WATCHLIST, list);
      if (this.logActivity && userId) {
        const d = (KLIST.dramas || []).find(x => Number(x.id) === dramaId);
        this.logActivity(userId, {
          type: 'remove',
          drama_id: dramaId,
          title: d?.title || `Drama #${dramaId}`,
          detail: 'Dihapus dari daftar Watchlist'
        });
      }
      return true;
    },

    // ----------------- PROFILE & ANIME-PLANET STATS -----------------
    getUserStats(userId) {
      const list = getLocal(STORAGE_KEYS.WATCHLIST, []).filter(w => String(w.user_id) === String(userId));
      const counts = { watching: 0, completed: 0, planning: 0, stalled: 0, dropped: 0 };
      let episodesWatched = 0;
      let scoreSum = 0;
      let scoreCount = 0;
      const scoreDist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0 };

      list.forEach(item => {
        const st = (item.status || 'watching').toLowerCase();
        if (counts[st] !== undefined) counts[st]++;
        else counts.watching++;

        const eps = parseInt(item.progress || 0, 10);
        episodesWatched += isNaN(eps) ? 0 : eps;

        const score = parseInt(item.score || 0, 10);
        if (score >= 1 && score <= 10) {
          scoreSum += score;
          scoreCount++;
          scoreDist[score]++;
        }
      });

      const total = list.length;
      const percentages = {
        watching: total ? Math.round((counts.watching / total) * 100) : 0,
        completed: total ? Math.round((counts.completed / total) * 100) : 0,
        planning: total ? Math.round((counts.planning / total) * 100) : 0,
        stalled: total ? Math.round((counts.stalled / total) * 100) : 0,
        dropped: total ? Math.round((counts.dropped / total) * 100) : 0
      };

      const daysWatched = ((episodesWatched * 60) / (24 * 60)).toFixed(1);
      const meanScore = scoreCount > 0 ? (scoreSum / scoreCount).toFixed(1) : '0.0';

      return {
        total,
        counts,
        percentages,
        episodesWatched,
        daysWatched,
        meanScore,
        scoreDistribution: scoreDist
      };
    },

    async getUserProfile(userId) {
      if (isServerRunning && userId) {
        try {
          const res = await fetch(`/api/profile?user_id=${userId}`);
          if (res.ok) {
            const json = await res.json();
            return json;
          }
        } catch (e) {}
      }

      const profiles = getLocal(STORAGE_KEYS.PROFILES, {});
      const curUser = this.getUser();
      const prof = profiles[userId] || {
        id: userId,
        username: curUser?.username || 'KListFan',
        email: curUser?.email || '',
        bio: 'K-Drama enthusiast exploring the best stories.',
        avatar: curUser?.avatar || 'assets/img/Avatar.jpg',
        banner: 'assets/img/poster/Vincenzo.jpg',
        badge: 'K-Drama Enthusiast',
        favorites: { dramas: [2, 3], actors: [18, 12] },
        created_at: curUser?.created_at || new Date().toISOString()
      };

      const favDramas = (prof.favorites?.dramas || []).map(id => (KLIST.dramas || []).find(d => d.id === id)).filter(Boolean);
      const favActors = (prof.favorites?.actors || []).map(id => (KLIST.actors || []).find(a => a.id === id)).filter(Boolean);
      const userReviews = (getLocal(STORAGE_KEYS.REVIEWS, KLIST.reviews || [])).filter(r => String(r.user_id) === String(userId));

      return {
        profile: prof,
        favoritesData: {
          dramas: favDramas,
          actors: favActors
        },
        reviews: userReviews,
        stats: this.getUserStats(userId)
      };
    },

    async updateUserProfile(userId, profileData) {
      if (isServerRunning && userId) {
        try {
          const res = await fetch('/api/profile', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_id: userId, ...profileData })
          });
          if (res.ok) {
            const json = await res.json();
            const curUser = this.getUser();
            if (curUser && String(curUser.id) === String(userId)) {
              if (profileData.username) curUser.username = profileData.username;
              if (profileData.avatar) curUser.avatar = profileData.avatar;
              setLocal(STORAGE_KEYS.USER, curUser);
            }
            return json;
          }
        } catch (e) {}
      }

      const profiles = getLocal(STORAGE_KEYS.PROFILES, {});
      const cur = profiles[userId] || {
        id: userId,
        created_at: new Date().toISOString(),
        favorites: { dramas: [], actors: [] }
      };

      const updated = {
        ...cur,
        ...profileData,
        updated_at: new Date().toISOString()
      };

      profiles[userId] = updated;
      setLocal(STORAGE_KEYS.PROFILES, profiles);

      const curUser = this.getUser();
      if (curUser && String(curUser.id) === String(userId)) {
        if (profileData.username) curUser.username = profileData.username;
        if (profileData.avatar) curUser.avatar = profileData.avatar;
        setLocal(STORAGE_KEYS.USER, curUser);
      }

      return {
        success: true,
        profile: updated,
        stats: this.getUserStats(userId)
      };
    },

    async toggleFavorite(userId, type, itemId) {
      itemId = parseInt(itemId, 10);
      const favType = type === 'actor' ? 'actors' : 'dramas';

      if (isServerRunning && userId) {
        try {
          const res = await fetch('/api/profile/favorite', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_id: userId, type: favType, id: itemId })
          });
          if (res.ok) {
            return await res.json();
          }
        } catch (e) {}
      }

      const profiles = getLocal(STORAGE_KEYS.PROFILES, {});
      let prof = profiles[userId];
      if (!prof) {
        const curUser = this.getUser();
        prof = {
          id: userId,
          username: curUser?.username || 'KListFan',
          favorites: { dramas: [], actors: [] }
        };
      }

      if (!prof.favorites) prof.favorites = { dramas: [], actors: [] };
      if (!Array.isArray(prof.favorites[favType])) prof.favorites[favType] = [];

      const idx = prof.favorites[favType].indexOf(itemId);
      let isFavorited = false;
      if (idx !== -1) {
        prof.favorites[favType].splice(idx, 1);
        isFavorited = false;
      } else {
        prof.favorites[favType].push(itemId);
        isFavorited = true;
      }

      profiles[userId] = prof;
      setLocal(STORAGE_KEYS.PROFILES, profiles);
      if (this.logActivity && userId) {
        const entity = favType === 'actors'
          ? (KLIST.actors || []).find(a => Number(a.id) === itemId)
          : (KLIST.dramas || []).find(d => Number(d.id) === itemId);
        this.logActivity(userId, {
          type: 'favorite',
          drama_id: favType === 'dramas' ? itemId : null,
          actor_id: favType === 'actors' ? itemId : null,
          title: entity?.title || entity?.name || `${type} #${itemId}`,
          detail: isFavorited ? `Ditambahkan ke ${favType === 'actors' ? 'Aktor' : 'Drama'} Favorit` : `Dihapus dari ${favType === 'actors' ? 'Aktor' : 'Drama'} Favorit`
        });
      }
      return { success: true, isFavorited, favorites: prof.favorites };
    },

    isFavorite(userId, type, itemId) {
      itemId = parseInt(itemId, 10);
      const favType = type === 'actor' ? 'actors' : 'dramas';
      const profiles = getLocal(STORAGE_KEYS.PROFILES, {});
      const prof = profiles[userId];
      if (!prof || !prof.favorites || !Array.isArray(prof.favorites[favType])) return false;
      return prof.favorites[favType].includes(itemId);
    },

    // ----------------- ACTIVITY LOG -----------------
    logActivity(userId, entry) {
      if (!userId || !entry) return;
      const all = getLocal(STORAGE_KEYS.ACTIVITY, {});
      if (!Array.isArray(all[userId])) all[userId] = [];
      all[userId].unshift({
        id: Date.now() + Math.floor(Math.random() * 1000),
        type: entry.type || 'update',
        drama_id: entry.drama_id || null,
        actor_id: entry.actor_id || null,
        title: entry.title || '',
        detail: entry.detail || '',
        created_at: new Date().toISOString()
      });
      all[userId] = all[userId].slice(0, 60);
      setLocal(STORAGE_KEYS.ACTIVITY, all);
    },

    getUserActivity(userId, limit = 30) {
      if (!userId) return [];
      const all = getLocal(STORAGE_KEYS.ACTIVITY, {});
      return (Array.isArray(all[userId]) ? all[userId] : []).slice(0, limit);
    },

    // ----------------- ACTOR DETAIL & SIMILAR DRAMAS -----------------
    getActorById(actorId) {
      const id = parseInt(actorId, 10);
      const actor = (KLIST.actors || []).find(a => Number(a.id) === id);
      if (!actor) return null;

      const roles = (KLIST.drama_actors || []).filter(da => Number(da.actor_id) === id);
      const dramas = roles.map(da => {
        const d = (KLIST.dramas || []).find(item => Number(item.id) === Number(da.drama_id));
        if (!d) return null;
        return {
          ...d,
          character_name: da.character_name,
          is_lead: da.is_lead
        };
      }).filter(Boolean).sort((a, b) => (b.year || 0) - (a.year || 0));

      return { ...actor, dramas };
    },

    getSimilarDramas(dramaId, limit = 6) {
      const id = parseInt(dramaId, 10);
      const target = (KLIST.dramas || []).find(d => Number(d.id) === id);
      if (!target) return [];

      const targetGenres = new Set((target.genreNames || []).map(g => g.toLowerCase()));
      const targetActors = new Set(
        (KLIST.drama_actors || []).filter(da => Number(da.drama_id) === id).map(da => Number(da.actor_id))
      );

      return (KLIST.dramas || [])
        .filter(d => Number(d.id) !== id)
        .map(d => {
          const sharedGenres = (d.genreNames || []).filter(g => targetGenres.has(g.toLowerCase())).length;
          const dActors = (KLIST.drama_actors || []).filter(da => Number(da.drama_id) === Number(d.id));
          const sharedActors = dActors.filter(da => targetActors.has(Number(da.actor_id))).length;
          const matchScore = sharedGenres * 2 + sharedActors * 3;
          return { ...d, matchScore, sharedGenres, sharedActors };
        })
        .filter(d => d.matchScore > 0)
        .sort((a, b) => b.matchScore - a.matchScore || (parseFloat(b.rating) || 0) - (parseFloat(a.rating) || 0))
        .slice(0, limit);
    },

    // ----------------- BACKUP / RESTORE (JSON) -----------------
    exportUserBackup(userId) {
      const uid = String(userId || '');
      const profiles = getLocal(STORAGE_KEYS.PROFILES, {});
      const watchlist = dedupeWatchlist(getLocal(STORAGE_KEYS.WATCHLIST, [])).list.filter(w => String(w.user_id) === uid);
      const reviews = getLocal(STORAGE_KEYS.REVIEWS, []).filter(r => String(r.user_id) === uid);
      const activity = this.getUserActivity(uid, 60);
      const customLists = this.getCustomLists(uid);

      return {
        app: 'K-List',
        version: 3,
        exported_at: new Date().toISOString(),
        user_id: uid,
        profile: profiles[uid] || null,
        watchlist,
        reviews,
        activity,
        customLists
      };
    },

    importUserBackup(userId, backup) {
      if (!backup || typeof backup !== 'object' || backup.app !== 'K-List') {
        throw new Error('File backup tidak valid. Pastikan file berasal dari Export Backup K-List.');
      }
      const uid = String(userId);

      // 1. Profile
      if (backup.profile && typeof backup.profile === 'object') {
        const profiles = getLocal(STORAGE_KEYS.PROFILES, {});
        profiles[uid] = { ...backup.profile, id: uid, updated_at: new Date().toISOString() };
        setLocal(STORAGE_KEYS.PROFILES, profiles);
        const curUser = getLocal(STORAGE_KEYS.USER, null);
        if (curUser && String(curUser.id) === uid) {
          if (profiles[uid].username) curUser.username = profiles[uid].username;
          if (profiles[uid].avatar) curUser.avatar = profiles[uid].avatar;
          setLocal(STORAGE_KEYS.USER, curUser);
        }
      }

      // 2. Watchlist (merge & dedupe)
      let importedWl = 0;
      if (Array.isArray(backup.watchlist)) {
        const existingWl = getLocal(STORAGE_KEYS.WATCHLIST, []);
        const normalized = backup.watchlist.map(w => ({
          ...w,
          user_id: uid,
          drama_id: Number(w.drama_id)
        }));
        const merged = dedupeWatchlist([...existingWl, ...normalized]).list;
        setLocal(STORAGE_KEYS.WATCHLIST, merged);
        importedWl = normalized.length;
      }

      // 3. Reviews (merge by drama_id + user_id)
      let importedRev = 0;
      if (Array.isArray(backup.reviews)) {
        const existingRev = getLocal(STORAGE_KEYS.REVIEWS, []);
        backup.reviews.forEach(r => {
          const did = Number(r.drama_id);
          const idx = existingRev.findIndex(x => Number(x.drama_id) === did && String(x.user_id) === uid);
          const item = { ...r, drama_id: did, user_id: uid };
          if (idx !== -1) existingRev[idx] = item;
          else existingRev.unshift(item);
          importedRev++;
        });
        setLocal(STORAGE_KEYS.REVIEWS, existingRev);
      }

      // 4. Activity
      if (Array.isArray(backup.activity)) {
        const allAct = getLocal(STORAGE_KEYS.ACTIVITY, {});
        allAct[uid] = backup.activity.slice(0, 60);
        setLocal(STORAGE_KEYS.ACTIVITY, allAct);
      }

      // 5. Custom Lists
      if (Array.isArray(backup.customLists)) {
        const allLists = getLocal(STORAGE_KEYS.CUSTOM_LISTS, {});
        allLists[uid] = backup.customLists;
        setLocal(STORAGE_KEYS.CUSTOM_LISTS, allLists);
      }

      this.logActivity(uid, {
        type: 'backup',
        title: 'Restore Backup JSON',
        detail: `Mengimpor ${importedWl} drama & ${importedRev} review.`
      });

      return { importedWatchlist: importedWl, importedReviews: importedRev };
    },

    // ----------------- PASSWORD MANAGEMENT -----------------
    async changePassword(userId, oldPassword, newPassword) {
      if (!newPassword || newPassword.length < 6) {
        return { success: false, error: 'Password baru minimal 6 karakter.' };
      }
      const curUser = this.getUser();
      if (!curUser) return { success: false, error: 'Kamu belum login.' };

      const users = getLocal(STORAGE_KEYS.USERS, {});
      const key = String(curUser.email || userId).toLowerCase();
      const record = users[key];

      if (record && record.passwordHash) {
        const oldHash = await hashPassword(oldPassword || '');
        if (oldHash !== record.passwordHash) {
          return { success: false, error: 'Password lama tidak sesuai.' };
        }
      }

      const newHash = await hashPassword(newPassword);
      users[key] = {
        email: curUser.email,
        user_id: String(userId),
        passwordHash: newHash,
        updated_at: new Date().toISOString()
      };
      setLocal(STORAGE_KEYS.USERS, users);

      this.logActivity(userId, {
        type: 'security',
        title: 'Password Diperbarui',
        detail: 'Password akun berhasil diubah.'
      });

      return { success: true };
    },

    hasCustomPassword(email) {
      const users = getLocal(STORAGE_KEYS.USERS, {});
      const record = users[String(email || '').toLowerCase()];
      return !!(record && record.passwordHash);
    },

    // ----------------- CUSTOM LISTS (Anime-Planet Collections) -----------------
    getCustomLists(userId) {
      if (!userId) return [];
      const all = getLocal(STORAGE_KEYS.CUSTOM_LISTS, {});
      return Array.isArray(all[String(userId)]) ? all[String(userId)] : [];
    },

    createCustomList(userId, { name, description = '' }) {
      const uid = String(userId || '');
      const cleanName = String(name || '').trim();
      if (!uid || !cleanName) return null;
      const all = getLocal(STORAGE_KEYS.CUSTOM_LISTS, {});
      if (!Array.isArray(all[uid])) all[uid] = [];
      const newList = {
        id: 'list-' + Date.now(),
        name: cleanName,
        description: String(description || '').trim(),
        drama_ids: [],
        created_at: new Date().toISOString()
      };
      all[uid].unshift(newList);
      setLocal(STORAGE_KEYS.CUSTOM_LISTS, all);
      this.logActivity(uid, {
        type: 'watchlist',
        title: `Koleksi Baru: ${cleanName}`,
        detail: 'Membuat custom list baru'
      });
      return newList;
    },

    deleteCustomList(userId, listId) {
      const uid = String(userId || '');
      const all = getLocal(STORAGE_KEYS.CUSTOM_LISTS, {});
      if (!Array.isArray(all[uid])) return false;
      all[uid] = all[uid].filter(l => l.id !== listId);
      setLocal(STORAGE_KEYS.CUSTOM_LISTS, all);
      return true;
    },

    toggleDramaInCustomList(userId, listId, dramaId) {
      const uid = String(userId || '');
      const did = Number(dramaId);
      const all = getLocal(STORAGE_KEYS.CUSTOM_LISTS, {});
      const list = (all[uid] || []).find(l => l.id === listId);
      if (!list) return null;
      if (!Array.isArray(list.drama_ids)) list.drama_ids = [];
      const idx = list.drama_ids.map(Number).indexOf(did);
      let added = false;
      if (idx !== -1) {
        list.drama_ids.splice(idx, 1);
      } else {
        list.drama_ids.push(did);
        added = true;
      }
      setLocal(STORAGE_KEYS.CUSTOM_LISTS, all);
      return { added, list };
    },

    // ----------------- ADMIN CRUD (PERSISTENT OVERLAY) -----------------
    saveDrama(dramaData) {
      const custom = getLocal(STORAGE_KEYS.CUSTOM_DRAMAS, []);
      const isEdit = Boolean(dramaData.id);
      const id = isEdit
        ? Number(dramaData.id)
        : Math.max(0, ...(KLIST.dramas || []).map(d => Number(d.id) || 0)) + 1;
      const genres = Array.isArray(dramaData.genreNames)
        ? dramaData.genreNames
        : String(dramaData.genres || '').split(',').map(s => s.trim()).filter(Boolean);
      const entry = {
        id,
        title: String(dramaData.title || '').trim(),
        year: parseInt(dramaData.year, 10) || 2025,
        rating: parseFloat(dramaData.rating) || 8.0,
        poster_url: String(dramaData.poster_url || 'assets/img/no-poster.jpg').trim(),
        description: String(dramaData.description || '').trim(),
        trailer_url: String(dramaData.trailer_url || '').trim(),
        genreNames: genres
      };
      const idx = custom.findIndex(d => Number(d.id) === id);
      if (idx !== -1) custom[idx] = entry;
      else custom.push(entry);
      setLocal(STORAGE_KEYS.CUSTOM_DRAMAS, custom);

      const del = (getLocal(STORAGE_KEYS.DELETED_DRAMAS, []) || []).filter(x => Number(x) !== id);
      setLocal(STORAGE_KEYS.DELETED_DRAMAS, del);
      applyAdminOverlays();
      return entry;
    },

    deleteDrama(dramaId) {
      const id = Number(dramaId);
      const del = getLocal(STORAGE_KEYS.DELETED_DRAMAS, []) || [];
      if (!del.map(Number).includes(id)) del.push(id);
      setLocal(STORAGE_KEYS.DELETED_DRAMAS, del);
      applyAdminOverlays();
      return true;
    },

    saveActor(actorData) {
      const custom = getLocal(STORAGE_KEYS.CUSTOM_ACTORS, []);
      const isEdit = Boolean(actorData.id);
      const id = isEdit
        ? Number(actorData.id)
        : Math.max(0, ...(KLIST.actors || []).map(a => Number(a.id) || 0)) + 1;
      const entry = {
        id,
        name: String(actorData.name || '').trim(),
        birth_year: parseInt(actorData.birth_year, 10) || null,
        gender: actorData.gender || 'Pria',
        photo_url: String(actorData.photo_url || 'assets/img/no-photo.jpg').trim(),
        bio: String(actorData.bio || '').trim()
      };
      const idx = custom.findIndex(a => Number(a.id) === id);
      if (idx !== -1) custom[idx] = entry;
      else custom.push(entry);
      setLocal(STORAGE_KEYS.CUSTOM_ACTORS, custom);

      const del = (getLocal(STORAGE_KEYS.DELETED_ACTORS, []) || []).filter(x => Number(x) !== id);
      setLocal(STORAGE_KEYS.DELETED_ACTORS, del);
      applyAdminOverlays();
      return entry;
    },

    deleteActor(actorId) {
      const id = Number(actorId);
      const del = getLocal(STORAGE_KEYS.DELETED_ACTORS, []) || [];
      if (!del.map(Number).includes(id)) del.push(id);
      setLocal(STORAGE_KEYS.DELETED_ACTORS, del);
      applyAdminOverlays();
      return true;
    },

    // ----------------- CLOUD SYNC ADAPTER (Firebase / REST JSON) -----------------
    getCloudConfig() {
      return getLocal(STORAGE_KEYS.CLOUD_CONFIG, { endpoint: '', authToken: '' });
    },

    saveCloudConfig(cfg) {
      const clean = {
        endpoint: String(cfg?.endpoint || '').trim().replace(/\/+$/, ''),
        authToken: String(cfg?.authToken || '').trim()
      };
      setLocal(STORAGE_KEYS.CLOUD_CONFIG, clean);
      return clean;
    },

    _buildCloudUrl(userId, cfg) {
      if (!cfg?.endpoint) throw new Error('URL Cloud Sync belum diisi.');
      const safeKey = String(userId).replace(/[^a-zA-Z0-9_-]/g, '_');
      if (cfg.endpoint.includes('firebaseio.com') || cfg.endpoint.includes('firebasedatabase.app')) {
        const authQuery = cfg.authToken ? `?auth=${encodeURIComponent(cfg.authToken)}` : '';
        return `${cfg.endpoint}/klist_users/${safeKey}.json${authQuery}`;
      }
      return `${cfg.endpoint}/klist_users/${safeKey}`;
    },

    async pushToCloud(userId) {
      const cfg = this.getCloudConfig();
      const url = this._buildCloudUrl(userId, cfg);
      const backup = this.exportUserBackup(userId);
      const headers = { 'Content-Type': 'application/json' };
      if (cfg.authToken && !cfg.endpoint.includes('firebase')) {
        headers['Authorization'] = `Bearer ${cfg.authToken}`;
      }
      const res = await fetch(url, { method: 'PUT', headers, body: JSON.stringify(backup) });
      if (!res.ok) throw new Error(`Gagal sync ke cloud (HTTP ${res.status}).`);
      this.logActivity(userId, { type: 'backup', title: 'Cloud Sync (Push)', detail: 'Data berhasil dikirim ke database cloud.' });
      return true;
    },

    async pullFromCloud(userId) {
      const cfg = this.getCloudConfig();
      const url = this._buildCloudUrl(userId, cfg);
      const headers = {};
      if (cfg.authToken && !cfg.endpoint.includes('firebase')) {
        headers['Authorization'] = `Bearer ${cfg.authToken}`;
      }
      const res = await fetch(url, { method: 'GET', headers });
      if (!res.ok) throw new Error(`Gagal mengambil data dari cloud (HTTP ${res.status}).`);
      const data = await res.json();
      if (!data) throw new Error('Belum ada data tersimpan untuk akun ini di cloud.');
      return this.importUserBackup(userId, data);
    },

    // ----------------- AUTHENTICATION -----------------
    _mergeProfileIntoUser(user) {
      if (!user) return null;
      const profiles = getLocal(STORAGE_KEYS.PROFILES, {});
      const prof = profiles[user.id];
      return {
        ...user,
        username: prof?.username || user.username,
        avatar: prof?.avatar || user.avatar || 'assets/img/Avatar.jpg'
      };
    },

    getUser() {
      const u = getLocal(STORAGE_KEYS.USER, null);
      return this._mergeProfileIntoUser(u);
    },

    async login(email, password) {
      const emailKey = String(email || '').toLowerCase();
      const users = getLocal(STORAGE_KEYS.USERS, {});
      const record = users[emailKey];
      if (record && record.passwordHash) {
        const checkHash = await hashPassword(password || '');
        if (checkHash !== record.passwordHash) {
          return { user: null, error: { message: 'Email atau password salah. Silakan coba lagi.' } };
        }
      }

      if (isServerRunning) {
        try {
          const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
          });
          if (res.ok) {
            const json = await res.json();
            const merged = this._mergeProfileIntoUser(json.user);
            setLocal(STORAGE_KEYS.USER, merged);
            notifyAuth('SIGNED_IN', { user: merged });
            return { user: merged, error: null };
          }
        } catch (e) {}
      }

      const rawUser = {
        id: 'user-' + btoa(email || 'demo').substring(0, 10),
        email: email || 'demo@klist.com',
        username: email ? email.split('@')[0] : 'DemoUser',
        role: email === 'admin@klist.com' ? 'admin' : 'user',
        created_at: new Date().toISOString()
      };
      const user = this._mergeProfileIntoUser(rawUser);
      setLocal(STORAGE_KEYS.USER, user);
      notifyAuth('SIGNED_IN', { user });
      return { user, error: null };
    },

    async register(email, password) {
      const emailKey = String(email || '').toLowerCase();
      if (password && password.length >= 6) {
        const users = getLocal(STORAGE_KEYS.USERS, {});
        users[emailKey] = {
          email: email,
          passwordHash: await hashPassword(password),
          created_at: new Date().toISOString()
        };
        setLocal(STORAGE_KEYS.USERS, users);
      }

      if (isServerRunning) {
        try {
          const res = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
          });
          if (res.ok) {
            const json = await res.json();
            setLocal(STORAGE_KEYS.USER, json.user);
            notifyAuth('SIGNED_IN', { user: json.user });
            return { user: json.user, error: null };
          }
        } catch (e) {}
      }

      const user = {
        id: 'user-' + Date.now(),
        email: email,
        username: email.split('@')[0],
        role: 'user',
        created_at: new Date().toISOString()
      };
      setLocal(STORAGE_KEYS.USER, user);
      notifyAuth('SIGNED_IN', { user });
      return { user, error: null };
    },

    async loginWithGoogle(customEmail, customName) {
      let email = customEmail;
      let username = customName;

      // If no custom email is passed, prompt or default to Google Demo Account
      if (!email) {
        const input = prompt("Masukkan alamat Gmail Anda (atau klik OK untuk akun Google Demo):", "user.google@gmail.com");
        if (input === null) return null; // user clicked cancel
        email = input.trim() || "user.google@gmail.com";
        username = email.split('@')[0];
      }

      if (isServerRunning) {
        try {
          const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, username, provider: 'google' })
          });
          if (res.ok) {
            const json = await res.json();
            setLocal(STORAGE_KEYS.USER, json.user);
            notifyAuth('SIGNED_IN', { user: json.user });
            return json.user;
          }
        } catch (e) {}
      }

      const googleUser = {
        id: 'google-' + btoa(email).substring(0, 10),
        email: email,
        username: username || email.split('@')[0],
        role: 'user',
        provider: 'google',
        avatar: 'assets/img/Avatar.jpg',
        created_at: new Date().toISOString()
      };
      setLocal(STORAGE_KEYS.USER, googleUser);
      notifyAuth('SIGNED_IN', { user: googleUser });
      return googleUser;
    },

    async logout() {
      setLocal(STORAGE_KEYS.USER, null);
      notifyAuth('SIGNED_OUT', null);
      return { error: null };
    },

    onAuthChange(callback) {
      if (typeof callback === 'function') {
        authListeners.push(callback);
        const cur = this.getUser();
        setTimeout(() => callback('INITIAL_SESSION', cur ? { user: cur } : null), 0);
      }
      return {
        data: {
          subscription: {
            unsubscribe() {
              const i = authListeners.indexOf(callback);
              if (i !== -1) authListeners.splice(i, 1);
            }
          }
        }
      };
    }
  };

  // -------------------------------------------------------------
  // Backward-Compatibility Query Builder Engine for existing code
  // -------------------------------------------------------------
  class CompatQueryBuilder {
    constructor(tableName) {
      this.tableName = tableName;
      this.selectFields = '*';
      this.filters = [];
      this.limitCount = null;
      this.orderCol = null;
      this.orderAsc = true;
      this.isSingle = false;
      this.isMaybeSingle = false;
      this.pendingInsert = null;
      this.pendingUpdate = null;
      this.pendingDelete = false;
    }

    select(fields = '*') {
      this.selectFields = fields;
      return this;
    }

    eq(column, value) {
      this.filters.push({ type: 'eq', column, value });
      return this;
    }

    match(obj = {}) {
      Object.keys(obj).forEach(key => {
        this.filters.push({ type: 'eq', column: key, value: obj[key] });
      });
      return this;
    }

    ilike(column, pattern) {
      this.filters.push({ type: 'ilike', column, pattern });
      return this;
    }

    or(orString) {
      this.filters.push({ type: 'or', orString });
      return this;
    }

    order(column, options = {}) {
      this.orderCol = column;
      this.orderAsc = options.ascending !== false;
      return this;
    }

    limit(n) {
      this.limitCount = n;
      return this;
    }

    single() {
      this.isSingle = true;
      return this._execute();
    }

    maybeSingle() {
      this.isMaybeSingle = true;
      return this._execute();
    }

    insert(data) {
      this.pendingInsert = Array.isArray(data) ? data : [data];
      return this._execute();
    }

    update(data) {
      this.pendingUpdate = data;
      return this._execute();
    }

    delete() {
      this.pendingDelete = true;
      return this._execute();
    }

    then(resolve, reject) {
      return this._execute().then(resolve, reject);
    }

    async _execute() {
      try {
        let rows = this._getTableRows(this.tableName);

        // Handle INSERT
        if (this.pendingInsert) {
          const inserted = [];
          for (const item of this.pendingInsert) {
            if (this.tableName === 'watchlist' && item.drama_id !== undefined) {
              const did = Number(item.drama_id);
              const uid = String(item.user_id || '');
              const existingIdx = rows.findIndex(r => Number(r.drama_id) === did && String(r.user_id) === uid);
              if (existingIdx !== -1) {
                rows[existingIdx] = { ...rows[existingIdx], ...item, drama_id: did, updated_at: new Date().toISOString() };
                inserted.push(rows[existingIdx]);
                continue;
              }
            }
            const newItem = {
              id: item.id || Date.now() + Math.floor(Math.random() * 1000),
              created_at: new Date().toISOString(),
              ...item
            };
            if (this.tableName === 'watchlist' && newItem.drama_id !== undefined) {
              newItem.drama_id = Number(newItem.drama_id);
            }
            rows.push(newItem);
            inserted.push(newItem);
          }
          this._saveTableRows(this.tableName, rows);
          return { data: inserted, error: null };
        }

        // Apply filters
        let filtered = rows.filter(row => {
          for (const f of this.filters) {
            if (f.type === 'eq') {
              if (String(row[f.column]) !== String(f.value)) return false;
            } else if (f.type === 'ilike') {
              const val = String(row[f.column] || '').toLowerCase();
              const term = f.pattern.replace(/%/g, '').toLowerCase();
              if (!val.includes(term)) return false;
            } else if (f.type === 'or') {
              const parts = f.orString.split(',');
              const orMatch = parts.some(part => {
                const sub = part.split('.ilike.');
                if (sub.length === 2) {
                  const col = sub[0].trim();
                  const term = sub[1].replace(/%/g, '').toLowerCase().trim();
                  const val = String(row[col] || '').toLowerCase();
                  return val.includes(term);
                }
                return false;
              });
              if (!orMatch) return false;
            }
          }
          return true;
        });

        // Handle DELETE
        if (this.pendingDelete) {
          const toDeleteIds = new Set(filtered.map(r => r.id));
          rows = rows.filter(r => !toDeleteIds.has(r.id));
          this._saveTableRows(this.tableName, rows);
          return { data: filtered, error: null };
        }

        // Handle UPDATE
        if (this.pendingUpdate) {
          filtered.forEach(r => Object.assign(r, this.pendingUpdate));
          this._saveTableRows(this.tableName, rows);
          return { data: filtered, error: null };
        }

        // Handle ORDER
        if (this.orderCol) {
          filtered.sort((a, b) => {
            const va = a[this.orderCol];
            const vb = b[this.orderCol];
            if (va < vb) return this.orderAsc ? -1 : 1;
            if (va > vb) return this.orderAsc ? 1 : -1;
            return 0;
          });
        }

        // Handle LIMIT
        if (this.limitCount && this.limitCount > 0) {
          filtered = filtered.slice(0, this.limitCount);
        }

        // Handle RELATIONS & PROJECTIONS
        const results = filtered.map(row => this._projectRow(this.tableName, row, this.selectFields));

        if (this.isSingle) {
          if (results.length === 0) {
            return { data: null, error: { message: 'Row not found' } };
          }
          return { data: results[0], error: null };
        }

        if (this.isMaybeSingle) {
          return { data: results.length > 0 ? results[0] : null, error: null };
        }

        return { data: results, error: null };
      } catch (err) {
        console.error('Database Query Error:', err);
        return { data: null, error: err };
      }
    }

    _getTableRows(table) {
      if (table === 'dramas') return [...(KLIST.dramas || [])];
      if (table === 'actors') return [...(KLIST.actors || [])];
      if (table === 'genres') return [...(KLIST.genres || [])];
      if (table === 'drama_genres') return [...(KLIST.drama_genres || [])];
      if (table === 'drama_actors') return [...(KLIST.drama_actors || [])];
      if (table === 'reviews') return getLocal(STORAGE_KEYS.REVIEWS, KLIST.reviews || []);
      if (table === 'watchlist') {
        const items = getLocal(STORAGE_KEYS.WATCHLIST, []);
        return items.map(w => ({
          status: 'watching',
          score: 0,
          progress: 0,
          total_episodes: 16,
          notes: '',
          ...w
        }));
      }
      if (table === 'profiles') {
        const curUser = getLocal(STORAGE_KEYS.USER, null);
        const profiles = getLocal(STORAGE_KEYS.PROFILES, {});
        if (curUser && profiles[curUser.id]) {
          return [profiles[curUser.id]];
        }
        return [
          {
            id: curUser?.id || 'user-admin',
            username: curUser?.username || 'Admin',
            email: curUser?.email || 'admin@klist.com',
            role: curUser?.role || 'admin',
            avatar: curUser?.avatar || 'assets/img/Avatar.jpg',
            banner: 'assets/img/poster/Vincenzo.jpg',
            bio: 'K-Drama enthusiast exploring the best stories.',
            badge: 'K-Drama Enthusiast',
            favorites: { dramas: [2, 3], actors: [18, 12] }
          }
        ];
      }
      return [];
    }

    _saveTableRows(table, rows) {
      if (table === 'reviews') setLocal(STORAGE_KEYS.REVIEWS, rows);
      else if (table === 'watchlist') setLocal(STORAGE_KEYS.WATCHLIST, rows);
      else if (table === 'profiles') {
        const profiles = getLocal(STORAGE_KEYS.PROFILES, {});
        rows.forEach(r => { if (r.id) profiles[r.id] = r; });
        setLocal(STORAGE_KEYS.PROFILES, profiles);
      }
    }

    _projectRow(table, row, fields) {
      const copy = { ...row };

      if (table === 'dramas' && fields.includes('drama_genres')) {
        copy.drama_genres = (KLIST.drama_genres || []).filter(item => item.drama_id === row.id);
      }

      if (table === 'watchlist' && fields.includes('dramas')) {
        const drama = (KLIST.dramas || []).find(d => String(d.id) === String(row.drama_id));
        if (drama) {
          const dramaCopy = { ...drama };
          dramaCopy.drama_genres = (KLIST.drama_genres || []).filter(item => item.drama_id === drama.id);
          copy.dramas = dramaCopy;
        }
      }

      if (table === 'drama_actors') {
        if (!copy.actors && copy.actor_id) {
          const actor = (KLIST.actors || []).find(a => a.id === copy.actor_id);
          if (actor) {
            copy.actors = { name: actor.name, photo_url: actor.photo_url };
          }
        }
      }

      return copy;
    }
  }

  // Compat Client for seamless replacement of supabase
  db.compat = {
    auth: {
      async getUser() {
        const user = db.getUser();
        return { data: { user }, error: null };
      },
      async getSession() {
        const user = db.getUser();
        return { data: { session: user ? { user, access_token: 'local-token' } : null }, error: null };
      },
      async signInWithPassword({ email, password }) {
        const res = await db.login(email, password);
        return { data: { user: res.user, session: { user: res.user } }, error: res.error };
      },
      async signUp({ email, password }) {
        const res = await db.register(email, password);
        return { data: { user: res.user, session: { user: res.user } }, error: res.error };
      },
      async signInWithOAuth({ provider }) {
        if (provider === 'google') {
          const user = await db.loginWithGoogle();
          if (user) {
            return { data: { user, session: { user } }, error: null };
          }
          return { data: null, error: { message: 'Google login canceled' } };
        }
        return { data: null, error: { message: 'Provider not supported' } };
      },
      async signOut() {
        await db.logout();
        return { error: null };
      },
      onAuthStateChange(callback) {
        return db.onAuthChange(callback);
      }
    },
    from(tableName) {
      return new CompatQueryBuilder(tableName);
    }
  };

  // Custom Dark K-List Dialogs (replaces native browser confirm & alert)
  function showKlistDialog({
    title = 'Konfirmasi',
    message = '',
    confirmText = 'Ya, Lanjutkan',
    cancelText = 'Batal',
    variant = 'danger',
    isAlert = false
  }) {
    return new Promise((resolve) => {
      const existing = document.getElementById('klist-dialog-backdrop');
      if (existing) existing.remove();

      const icons = {
        danger: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>`,
        info: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>`,
        success: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" /></svg>`
      };

      const backdrop = document.createElement('div');
      backdrop.id = 'klist-dialog-backdrop';
      backdrop.className = 'klist-dialog-backdrop';
      backdrop.innerHTML = `
        <div class="klist-dialog" role="dialog" aria-modal="true">
          <div class="klist-dialog-icon icon-${variant}">
            ${icons[variant] || icons.info}
          </div>
          <div class="klist-dialog-title">${title}</div>
          <div class="klist-dialog-message">${message}</div>
          <div class="klist-dialog-actions">
            ${isAlert ? '' : `<button type="button" class="klist-dialog-btn btn-cancel" id="klist-dialog-cancel">${cancelText}</button>`}
            <button type="button" class="klist-dialog-btn btn-confirm ${variant === 'success' ? 'variant-success' : ''}" id="klist-dialog-ok">${confirmText}</button>
          </div>
        </div>
      `;

      const cleanup = (result) => {
        document.removeEventListener('keydown', onKey);
        backdrop.remove();
        resolve(result);
      };

      const onKey = (e) => {
        if (e.key === 'Escape') cleanup(false);
        if (e.key === 'Enter') cleanup(true);
      };

      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) cleanup(isAlert ? true : false);
      });

      document.addEventListener('keydown', onKey);
      document.documentElement.appendChild(backdrop);

      document.getElementById('klist-dialog-ok')?.addEventListener('click', () => cleanup(true));
      document.getElementById('klist-dialog-cancel')?.addEventListener('click', () => cleanup(false));
      document.getElementById('klist-dialog-ok')?.focus();
    });
  }

  window.klistConfirm = (message, options = {}) => showKlistDialog({
    title: options.title || 'Konfirmasi',
    message,
    confirmText: options.confirmText || 'Ya, Lanjutkan',
    cancelText: options.cancelText || 'Batal',
    variant: options.variant || 'danger',
    isAlert: false
  });

  window.klistAlert = (message, options = {}) => showKlistDialog({
    title: options.title || 'Informasi',
    message,
    confirmText: options.confirmText || 'Mengerti',
    variant: options.variant || 'info',
    isAlert: true
  });

  // Expose global database services
  window.db = db;
  window.supabase = db.compat;

  console.log('✨ K-List Native Database Engine initialized! (Supabase replaced with zero-pause local database)');
})();
