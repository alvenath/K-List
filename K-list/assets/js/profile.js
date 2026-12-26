// K-List Custom Profile & Anime-Planet Style Statistics Page

let currentUser = null;
let profileData = null;
let watchlistItems = [];
let activeListFilter = 'all';

async function initProfilePage() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    location.href = 'login.html';
    return;
  }
  currentUser = user;

  await loadAllProfileData();
  setupTabs();
  setupModal();
  setupActorPickerModal();
  setupCollectionsModals();
  setupSettingsTab();
}

async function loadAllProfileData() {
  const [profRes, wl] = await Promise.all([
    db.getUserProfile(currentUser.id),
    db.getWatchlist(currentUser.id)
  ]);

  profileData = profRes;
  watchlistItems = wl;

  renderProfileHeader();
  if (typeof updateUI === 'function' && typeof db !== 'undefined') {
    updateUI(db.getUser());
  }
  renderAnimePlanetStats();
  renderFavoritesTab();
  renderDramalistTab();
  renderReviewsTab();
  renderScoreDistributionTab();
  renderActivityTab();
  renderCollectionsTab();
}

// 1. RENDER PROFILE HEADER
function renderProfileHeader() {
  const prof = profileData?.profile || {};

  const bannerEl = document.getElementById('profile-banner');
  if (bannerEl) {
    const bannerUrl = prof.banner || 'assets/img/poster/Vincenzo.jpg';
    bannerEl.style.backgroundImage = `url('${bannerUrl}')`;
  }

  const avatarImg = document.getElementById('profile-avatar-img');
  if (avatarImg) {
    avatarImg.src = prof.avatar || 'assets/img/Avatar.jpg';
  }

  const usernameEl = document.getElementById('profile-username');
  if (usernameEl) {
    usernameEl.textContent = prof.username || currentUser.username || 'K-Drama Fan';
  }

  const badgeEl = document.getElementById('profile-badge-pill');
  if (badgeEl) {
    badgeEl.textContent = prof.badge || 'K-Drama Enthusiast';
  }

  const bioEl = document.getElementById('profile-bio');
  if (bioEl) {
    bioEl.textContent = prof.bio || 'K-Drama enthusiast exploring the best stories.';
  }

  const joinedEl = document.getElementById('profile-joined');
  if (joinedEl && prof.created_at) {
    const yr = new Date(prof.created_at).getFullYear();
    joinedEl.textContent = `Bergabung ${yr || 2025}`;
  }
}

// 2. RENDER ANIME-PLANET BREAKDOWN BAR & STATS
function renderAnimePlanetStats() {
  const stats = profileData?.stats || db.getUserStats(currentUser.id);
  const counts = stats.counts || { watching: 0, completed: 0, planning: 0, stalled: 0, dropped: 0 };
  const pcts = stats.percentages || { watching: 0, completed: 0, planning: 0, stalled: 0, dropped: 0 };

  // Update segmented bar
  const setSeg = (cls, pct, title) => {
    const el = document.querySelector(`.ap-bar-segment.${cls}`);
    if (el) {
      el.style.width = `${pct}%`;
      el.title = `${title}: ${pct}%`;
    }
  };

  setSeg('seg-watching', pcts.watching, 'Watching');
  setSeg('seg-completed', pcts.completed, 'Completed');
  setSeg('seg-planning', pcts.planning, 'Want to Watch');
  setSeg('seg-stalled', pcts.stalled, 'Stalled');
  setSeg('seg-dropped', pcts.dropped, 'Dropped');

  // Update Legend
  const setLeg = (idCount, idPct, count, pct) => {
    const elC = document.getElementById(idCount);
    const elP = document.getElementById(idPct);
    if (elC) elC.textContent = count;
    if (elP) elP.textContent = `(${pct}%)`;
  };

  setLeg('stat-count-watching', 'stat-pct-watching', counts.watching, pcts.watching);
  setLeg('stat-count-completed', 'stat-pct-completed', counts.completed, pcts.completed);
  setLeg('stat-count-planning', 'stat-pct-planning', counts.planning, pcts.planning);
  setLeg('stat-count-stalled', 'stat-pct-stalled', counts.stalled, pcts.stalled);
  setLeg('stat-count-dropped', 'stat-pct-dropped', counts.dropped, pcts.dropped);

  // Update quick metrics
  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setVal('metric-total-dramas', stats.total || 0);
  setVal('metric-total-eps', stats.episodesWatched || 0);
  setVal('metric-days-spent', stats.daysWatched || '0.0');
  setVal('metric-mean-score', stats.meanScore || '0.0');
}

// 3. RENDER FAVORITES TAB
function renderFavoritesTab() {
  const dramasGrid = document.getElementById('fav-dramas-grid');
  const actorsGrid = document.getElementById('fav-actors-grid');
  const favDramas = profileData?.favoritesData?.dramas || [];
  const favActors = profileData?.favoritesData?.actors || [];

  if (dramasGrid) {
    if (favDramas.length === 0) {
      dramasGrid.innerHTML = `
        <div style="grid-column: 1/-1; color: #777; font-style: italic; padding: 1.5rem 0;">
          Belum ada drama favorit. Buka detail drama dan klik tombol "Favorit" untuk menambahkannya ke sini!
        </div>`;
    } else {
      dramasGrid.innerHTML = favDramas.map(d => `
        <div class="fav-card" onclick="location.href='drama-detail.html?id=${d.id}'">
          <button class="btn-remove-fav" data-fav-type="drama" data-id="${d.id}" title="Hapus dari Favorit">✕</button>
          <img src="${d.poster_url || 'assets/img/no-poster.jpg'}" alt="${d.title}" loading="lazy">
          <div class="fav-card-info">
            <h4 title="${d.title}">${d.title}</h4>
            <p>${d.year || ''} • ⭐ ${d.rating || 'N/A'}</p>
          </div>
        </div>
      `).join('');
    }
  }

  if (actorsGrid) {
    if (favActors.length === 0) {
      actorsGrid.innerHTML = `
        <div style="grid-column: 1/-1; color: #777; font-style: italic; padding: 1.5rem 0;">
          Belum ada aktor favorit yang disematkan.
        </div>`;
    } else {
      actorsGrid.innerHTML = favActors.map(a => `
        <div class="fav-card" onclick="if(!event.target.closest('.btn-remove-fav')) location.href='actor-detail.html?id=${a.id}'">
          <button class="btn-remove-fav" data-fav-type="actor" data-id="${a.id}" title="Hapus dari Favorit">✕</button>
          <img src="${a.photo_url || 'assets/img/no-photo.jpg'}" alt="${a.name}" loading="lazy">
          <div class="fav-card-info">
            <h4 title="${a.name}">${a.name}</h4>
            <p>${a.gender === 'Female' ? 'Aktris' : 'Aktor'}</p>
          </div>
        </div>
      `).join('');
    }
  }

  // Handle remove from favorites
  document.querySelectorAll('.btn-remove-fav').forEach(btn => {
    btn.onclick = async (e) => {
      e.stopPropagation();
      const type = btn.dataset.favType;
      const id = parseInt(btn.dataset.id, 10);
      await db.toggleFavorite(currentUser.id, type, id);
      await loadAllProfileData();
    };
  });
}

// 4. RENDER DRAMALIST TAB (ANIME-PLANET TABLE)
function renderDramalistTab() {
  const tbody = document.getElementById('profile-dramalist-body');
  if (!tbody) return;

  let list = [...watchlistItems];
  if (activeListFilter !== 'all') {
    list = list.filter(item => (item.status || 'watching').toLowerCase() === activeListFilter.toLowerCase());
  }

  if (list.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align:center; color:#777; padding: 3rem 0; font-style:italic;">
          Tidak ada drama dengan kategori ini di daftarmu.
        </td>
      </tr>`;
    return;
  }

  const statusColors = {
    watching: '#2ecc71',
    completed: '#3498db',
    planning: '#9b59b6',
    stalled: '#e67e22',
    dropped: '#e74c3c'
  };

  tbody.innerHTML = list.map(item => {
    const drama = item.drama || {};
    const st = (item.status || 'watching').toLowerCase();
    const curEp = parseInt(item.progress || 0, 10);
    const totalEp = parseInt(item.total_episodes || 16, 10);
    const score = parseInt(item.score || 0, 10);

    return `
      <tr>
        <td>
          <img src="${drama.poster_url || 'assets/img/no-poster.jpg'}" class="table-poster" alt="${drama.title}" />
        </td>
        <td>
          <a href="drama-detail.html?id=${item.drama_id}" class="table-title">${drama.title || 'Unknown'}</a>
          <div style="font-size:0.8rem; color:#777; margin-top:2px;">${drama.year || ''} • Komunitas: ⭐ ${drama.rating || 'N/A'}</div>
        </td>
        <td>
          <select class="card-status-select table-status-select" data-id="${item.drama_id}">
            <option value="watching" ${st === 'watching' ? 'selected' : ''}>Watching</option>
            <option value="completed" ${st === 'completed' ? 'selected' : ''}>Completed</option>
            <option value="planning" ${st === 'planning' ? 'selected' : ''}>Want to Watch</option>
            <option value="stalled" ${st === 'stalled' ? 'selected' : ''}>Stalled</option>
            <option value="dropped" ${st === 'dropped' ? 'selected' : ''}>Dropped</option>
          </select>
        </td>
        <td>
          <div class="ep-controls">
            <button class="btn-ep btn-table-ep-dec" data-id="${item.drama_id}">−</button>
            <span class="ep-display"><strong>${curEp}</strong>/${totalEp}</span>
            <button class="btn-ep btn-table-ep-inc" data-id="${item.drama_id}">+</button>
          </div>
        </td>
        <td>
          <select class="card-score-select table-score-select" data-id="${item.drama_id}">
            <option value="0" ${score === 0 ? 'selected' : ''}>− Skor −</option>
            <option value="10" ${score === 10 ? 'selected' : ''}>★ 10</option>
            <option value="9" ${score === 9 ? 'selected' : ''}>★ 9</option>
            <option value="8" ${score === 8 ? 'selected' : ''}>★ 8</option>
            <option value="7" ${score === 7 ? 'selected' : ''}>★ 7</option>
            <option value="6" ${score === 6 ? 'selected' : ''}>★ 6</option>
            <option value="5" ${score === 5 ? 'selected' : ''}>★ 5</option>
            <option value="4" ${score === 4 ? 'selected' : ''}>★ 4</option>
            <option value="3" ${score === 3 ? 'selected' : ''}>★ 3</option>
            <option value="2" ${score === 2 ? 'selected' : ''}>★ 2</option>
            <option value="1" ${score === 1 ? 'selected' : ''}>★ 1</option>
          </select>
        </td>
        <td>
          <button class="btn-text-danger btn-table-remove" data-id="${item.drama_id}">Hapus</button>
        </td>
      </tr>
    `;
  }).join('');

  attachTableEvents();
}

function attachTableEvents() {
  document.querySelectorAll('.btn-table-ep-inc').forEach(btn => {
    btn.onclick = async () => {
      const dramaId = parseInt(btn.dataset.id, 10);
      await db.updateWatchlistProgress(dramaId, currentUser.id, 1);
      await loadAllProfileData();
    };
  });

  document.querySelectorAll('.btn-table-ep-dec').forEach(btn => {
    btn.onclick = async () => {
      const dramaId = parseInt(btn.dataset.id, 10);
      await db.updateWatchlistProgress(dramaId, currentUser.id, -1);
      await loadAllProfileData();
    };
  });

  document.querySelectorAll('.table-status-select').forEach(sel => {
    sel.onchange = async () => {
      const dramaId = parseInt(sel.dataset.id, 10);
      const cur = watchlistItems.find(w => w.drama_id === dramaId) || {};
      await db.setWatchlistStatus({
        dramaId,
        userId: currentUser.id,
        status: sel.value,
        progress: cur.progress || 0,
        total_episodes: cur.total_episodes || 16,
        score: cur.score || 0
      });
      await loadAllProfileData();
    };
  });

  document.querySelectorAll('.table-score-select').forEach(sel => {
    sel.onchange = async () => {
      const dramaId = parseInt(sel.dataset.id, 10);
      const cur = watchlistItems.find(w => w.drama_id === dramaId) || {};
      await db.setWatchlistStatus({
        dramaId,
        userId: currentUser.id,
        status: cur.status || 'watching',
        progress: cur.progress || 0,
        total_episodes: cur.total_episodes || 16,
        score: parseInt(sel.value, 10)
      });
      await loadAllProfileData();
    };
  });

  document.querySelectorAll('.btn-table-remove').forEach(btn => {
    btn.onclick = async () => {
      const dramaId = parseInt(btn.dataset.id, 10);
      if (!(await klistConfirm('Hapus drama ini dari watchlist?', { title: 'Hapus dari Watchlist', confirmText: 'Hapus' }))) return;
      await db.removeFromWatchlist(dramaId, currentUser.id);
      await loadAllProfileData();
    };
  });
}

// 5. RENDER REVIEWS TAB
function renderReviewsTab() {
  const container = document.getElementById('profile-reviews-list');
  if (!container) return;

  const reviews = profileData?.reviews || [];

  if (reviews.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; color: #777; padding: 3rem 0; font-style: italic;">
        Kamu belum pernah menulis review. Tonton drama dan bagikan pendapatmu!
      </div>`;
    return;
  }

  const allDramas = window.KLIST_DATA?.dramas || [];

  container.innerHTML = reviews.map(r => {
    const drama = allDramas.find(d => d.id === r.drama_id) || {};
    const dateStr = r.created_at ? new Date(r.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

    return `
      <div class="user-review-card">
        <div class="review-card-head">
          <a href="drama-detail.html?id=${r.drama_id}" class="review-drama-name">${drama.title || 'Drama #' + r.drama_id}</a>
          <span class="review-score-stars">★ ${r.rating} / 10</span>
        </div>
        <p class="review-body-text">${r.review_text || '(Tidak ada komentar tertulis)'}</p>
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.6rem;margin-top:0.6rem;">
          <span class="review-date">${dateStr}</span>
          <div style="display:flex;gap:0.6rem;">
            <a href="drama-detail.html?id=${r.drama_id}#review-form" class="btn-review-mini">Edit</a>
            <button type="button" class="btn-review-mini danger" data-del-review-drama="${r.drama_id}">Hapus</button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  container.querySelectorAll('[data-del-review-drama]').forEach(btn => {
    btn.onclick = async () => {
      const did = parseInt(btn.dataset.delReviewDrama, 10);
      if (!(await klistConfirm('Hapus review ini dari profilmu?', { title: 'Hapus Review', confirmText: 'Hapus' }))) return;
      db.deleteReview(did, currentUser.id);
      await loadAllProfileData();
      if (typeof window.showWatchlistToast === 'function') {
        window.showWatchlistToast('Review Dihapus', 'Review kamu telah dihapus.', 'removed');
      }
    };
  });
}

// 6. RENDER SCORE DISTRIBUTION TAB
function renderScoreDistributionTab() {
  const container = document.getElementById('score-bars-container');
  if (!container) return;

  const stats = profileData?.stats || db.getUserStats(currentUser.id);
  const dist = stats.scoreDistribution || {};
  const ratedCount = Object.values(dist).reduce((sum, n) => sum + n, 0);

  const scores = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1];

  container.innerHTML = scores.map(score => {
    const count = dist[score] || 0;
    const pct = ratedCount > 0 ? Math.round((count / ratedCount) * 100) : 0;

    return `
      <div class="score-row">
        <span class="score-label">★ ${score}</span>
        <div class="score-track">
          <div class="score-fill" style="width: ${pct}%"></div>
        </div>
        <span class="score-count">${count}</span>
      </div>
    `;
  }).join('');
}

// 7. SETUP TABS INTERACTION
function setupTabs() {
  const tabBtns = document.querySelectorAll('.profile-tab-btn');
  const panes = document.querySelectorAll('.tab-pane');

  tabBtns.forEach(btn => {
    btn.onclick = () => {
      tabBtns.forEach(b => b.classList.remove('active'));
      panes.forEach(p => p.classList.remove('active'));

      btn.classList.add('active');
      const targetId = btn.dataset.tab;
      const targetPane = document.getElementById(targetId);
      if (targetPane) targetPane.classList.add('active');
    };
  });

  // Dramalist status pills
  const pills = document.querySelectorAll('#profile-list-filter .pill-btn');
  pills.forEach(p => {
    p.onclick = () => {
      pills.forEach(b => b.classList.remove('active'));
      p.classList.add('active');
      activeListFilter = p.dataset.filter;
      renderDramalistTab();
    };
  });
}

// Helper: optimize and read file as lightweight Base64 Data URL
function readFileAsOptimizedDataURL(file, maxWidth = 800, maxHeight = 800) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      return reject(new Error('File yang dipilih harus berupa gambar (PNG/JPG/WEBP).'));
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth || height > maxHeight) {
          if (width / height > maxWidth / maxHeight) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('Gagal memuat gambar'));
      img.src = e.target.result;
    };
    reader.onerror = () => reject(new Error('Gagal membaca file dari perangkat'));
    reader.readAsDataURL(file);
  });
}

// 8. SETUP EDIT PROFILE MODAL & FILE UPLOADS
function setupModal() {
  const modal = document.getElementById('edit-profile-modal');
  const openBtn1 = document.getElementById('btn-open-edit-profile');
  const openBtn2 = document.getElementById('btn-edit-profile-trigger');
  const closeBtn = document.getElementById('modal-close-btn');
  const cancelBtn = document.getElementById('btn-cancel-edit');
  const saveBtn = document.getElementById('btn-save-profile');

  const inputUsername = document.getElementById('input-edit-username');
  const inputBio = document.getElementById('input-edit-bio');
  const inputBadge = document.getElementById('input-edit-badge');
  const inputAvatarUrl = document.getElementById('input-edit-avatar-url');
  const inputBannerUrl = document.getElementById('input-edit-banner-url');

  const inputFileAvatar = document.getElementById('input-file-avatar');
  const avatarPreviewWrap = document.getElementById('avatar-file-preview-wrap');
  const avatarFilePreview = document.getElementById('avatar-file-preview');

  const inputFileBanner = document.getElementById('input-file-banner');
  const bannerPreviewWrap = document.getElementById('banner-file-preview-wrap');
  const bannerFilePreview = document.getElementById('banner-file-preview');

  const inputQuickAvatar = document.getElementById('input-quick-avatar');
  const inputQuickBanner = document.getElementById('input-quick-banner');

  const openModal = () => {
    const prof = profileData?.profile || {};
    if (inputUsername) inputUsername.value = prof.username || currentUser.username || '';
    if (inputBio) inputBio.value = prof.bio || '';
    if (inputBadge) inputBadge.value = prof.badge || 'K-Drama Enthusiast';
    if (inputAvatarUrl) inputAvatarUrl.value = prof.avatar || '';
    if (inputBannerUrl) inputBannerUrl.value = prof.banner || '';

    // Mark active preset avatar
    document.querySelectorAll('.preset-avatar').forEach(img => {
      img.classList.toggle('selected', img.dataset.url === prof.avatar);
    });

    // Mark active preset banner
    document.querySelectorAll('.preset-banner').forEach(b => {
      b.classList.toggle('selected', b.dataset.url === prof.banner);
    });

    if (avatarPreviewWrap) avatarPreviewWrap.style.display = 'none';
    if (bannerPreviewWrap) bannerPreviewWrap.style.display = 'none';

    if (modal) modal.style.display = 'flex';
  };

  const closeModal = () => {
    if (modal) modal.style.display = 'none';
  };

  if (openBtn1) openBtn1.onclick = openModal;
  if (openBtn2) openBtn2.onclick = openModal;
  if (closeBtn) closeBtn.onclick = closeModal;
  if (cancelBtn) cancelBtn.onclick = closeModal;

  // 1. File Upload Avatar inside modal
  if (inputFileAvatar) {
    inputFileAvatar.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const dataUrl = await readFileAsOptimizedDataURL(file, 400, 400);
        if (inputAvatarUrl) inputAvatarUrl.value = dataUrl;
        if (avatarFilePreview) avatarFilePreview.src = dataUrl;
        if (avatarPreviewWrap) avatarPreviewWrap.style.display = 'flex';
        document.querySelectorAll('.preset-avatar').forEach(i => i.classList.remove('selected'));
      } catch (err) {
        await klistAlert(err.message || 'Gagal memproses gambar avatar.', { title: 'Gagal Unggah', variant: 'danger' });
      }
    };
  }

  // 2. File Upload Banner inside modal
  if (inputFileBanner) {
    inputFileBanner.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const dataUrl = await readFileAsOptimizedDataURL(file, 1200, 600);
        if (inputBannerUrl) inputBannerUrl.value = dataUrl;
        if (bannerFilePreview) bannerFilePreview.src = dataUrl;
        if (bannerPreviewWrap) bannerPreviewWrap.style.display = 'flex';
        document.querySelectorAll('.preset-banner').forEach(i => i.classList.remove('selected'));
      } catch (err) {
        await klistAlert(err.message || 'Gagal memproses banner.', { title: 'Gagal Unggah', variant: 'danger' });
      }
    };
  }

  // 3. Quick Upload Avatar from Profile Header (1-click upload)
  if (inputQuickAvatar) {
    inputQuickAvatar.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const dataUrl = await readFileAsOptimizedDataURL(file, 400, 400);
        await db.updateUserProfile(currentUser.id, { avatar: dataUrl });
        await loadAllProfileData();
      } catch (err) {
        await klistAlert(err.message || 'Gagal mengubah avatar.', { title: 'Gagal', variant: 'danger' });
      }
    };
  }

  // 4. Quick Upload Banner from Profile Header (1-click upload)
  if (inputQuickBanner) {
    inputQuickBanner.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const dataUrl = await readFileAsOptimizedDataURL(file, 1200, 600);
        await db.updateUserProfile(currentUser.id, { banner: dataUrl });
        await loadAllProfileData();
      } catch (err) {
        await klistAlert(err.message || 'Gagal mengubah banner.', { title: 'Gagal', variant: 'danger' });
      }
    };
  }

  // Preset avatar click
  document.querySelectorAll('.preset-avatar').forEach(img => {
    img.onclick = () => {
      document.querySelectorAll('.preset-avatar').forEach(i => i.classList.remove('selected'));
      img.classList.add('selected');
      if (inputAvatarUrl) inputAvatarUrl.value = img.dataset.url;
      if (avatarPreviewWrap) avatarPreviewWrap.style.display = 'none';
    };
  });

  // Preset banner click
  document.querySelectorAll('.preset-banner').forEach(b => {
    b.onclick = () => {
      document.querySelectorAll('.preset-banner').forEach(i => i.classList.remove('selected'));
      b.classList.add('selected');
      if (inputBannerUrl) inputBannerUrl.value = b.dataset.url;
      if (bannerPreviewWrap) bannerPreviewWrap.style.display = 'none';
    };
  });

  // Save changes
  if (saveBtn) {
    saveBtn.onclick = async () => {
      const newUsername = inputUsername ? inputUsername.value.trim() : '';
      const newBio = inputBio ? inputBio.value.trim() : '';
      const newBadge = inputBadge ? inputBadge.value : 'K-Drama Enthusiast';
      const newAvatar = inputAvatarUrl ? inputAvatarUrl.value.trim() : '';
      const newBanner = inputBannerUrl ? inputBannerUrl.value.trim() : '';

      saveBtn.disabled = true;
      saveBtn.textContent = 'Menyimpan...';

      await db.updateUserProfile(currentUser.id, {
        username: newUsername || currentUser.username,
        bio: newBio,
        badge: newBadge,
        avatar: newAvatar || 'assets/img/Avatar.jpg',
        banner: newBanner || 'assets/img/poster/Vincenzo.jpg'
      });

      saveBtn.disabled = false;
      saveBtn.textContent = 'Simpan Perubahan';
      closeModal();
      await loadAllProfileData();
    };
  }
}

// 9. FAVORITE ACTOR PICKER MODAL
function setupActorPickerModal() {
  const modal = document.getElementById('actor-picker-modal');
  const openBtn = document.getElementById('btn-open-actor-picker');
  const closeBtn = document.getElementById('actor-picker-close-btn');
  const doneBtn = document.getElementById('btn-actor-picker-done');
  const searchInput = document.getElementById('actor-picker-search');
  const grid = document.getElementById('actor-picker-grid');

  if (!modal || !grid) return;

  const renderActorPickerGrid = (query = '') => {
    const allActors = window.KLIST_DATA?.actors || [];
    const favIds = new Set((profileData?.profile?.favorites?.actors || []).map(id => parseInt(id, 10)));
    const q = query.toLowerCase().trim();
    const list = q ? allActors.filter(a => a.name.toLowerCase().includes(q)) : allActors;

    if (list.length === 0) {
      grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;color:#888;padding:2rem;">Aktor tidak ditemukan.</div>';
      return;
    }

    grid.innerHTML = list.map(a => {
      const isFav = favIds.has(parseInt(a.id, 10));
      return `
        <div class="actor-picker-card ${isFav ? 'selected' : ''}" data-pick-actor-id="${a.id}">
          <span class="actor-picker-badge">${isFav ? '♥' : '+'}</span>
          <img src="${a.photo_url || 'assets/img/no-photo.jpg'}" alt="${a.name}" loading="lazy">
          <div class="actor-picker-name" title="${a.name}">${a.name}</div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('[data-pick-actor-id]').forEach(card => {
      card.onclick = async () => {
        const actorId = parseInt(card.dataset.pickActorId, 10);
        await db.toggleFavorite(currentUser.id, 'actor', actorId);
        await loadAllProfileData();
        renderActorPickerGrid(searchInput ? searchInput.value : '');
      };
    });
  };

  if (openBtn) {
    openBtn.onclick = () => {
      if (searchInput) searchInput.value = '';
      renderActorPickerGrid('');
      modal.style.display = 'flex';
    };
  }

  const closeModal = () => {
    modal.style.display = 'none';
  };

  if (closeBtn) closeBtn.onclick = closeModal;
  if (doneBtn) doneBtn.onclick = closeModal;
  if (searchInput) {
    searchInput.oninput = (e) => renderActorPickerGrid(e.target.value);
  }
}

// 6b. RENDER RECENT ACTIVITY TAB
function renderActivityTab() {
  const container = document.getElementById('profile-activity-list');
  if (!container) return;

  const list = db.getUserActivity ? db.getUserActivity(currentUser.id, 30) : [];
  if (!list || list.length === 0) {
    container.innerHTML = `<div style="text-align:center;color:#777;padding:2.5rem 0;font-style:italic;">Belum ada aktivitas tercatat. Coba tambahkan drama, update episode, atau favoritkan aktor!</div>`;
    return;
  }

  const iconMap = {
    watchlist: '📋',
    progress: '🎬',
    favorite: '❤️',
    remove: '🗑️',
    backup: '💾',
    security: '🔒',
    update: '✨'
  };

  container.innerHTML = list.map(item => {
    const dt = item.created_at
      ? new Date(item.created_at).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
      : '';
    const link = item.drama_id
      ? `drama-detail.html?id=${item.drama_id}`
      : (item.actor_id ? `actor-detail.html?id=${item.actor_id}` : null);
    const titleHtml = link
      ? `<a href="${link}" class="activity-title-link">${item.title}</a>`
      : `<strong class="activity-title-link">${item.title}</strong>`;

    return `
      <div class="activity-item">
        <div class="activity-icon">${iconMap[item.type] || '✨'}</div>
        <div class="activity-body">
          <div class="activity-top">
            ${titleHtml}
            <span class="activity-time">${dt}</span>
          </div>
          <div class="activity-detail">${item.detail || ''}</div>
        </div>
      </div>
    `;
  }).join('');
}

// 11. CUSTOM LISTS / COLLECTIONS
let activeCollectionId = null;

function renderCollectionsTab() {
  const grid = document.getElementById('profile-collections-grid');
  if (!grid || !db.getCustomLists) return;

  const lists = db.getCustomLists(currentUser.id);
  const allDramas = window.KLIST_DATA?.dramas || [];

  if (lists.length === 0) {
    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;color:#777;padding:3rem 0;font-style:italic;">Belum ada koleksi buatan sendiri. Klik "+ Buat Koleksi Baru" untuk mulai mengelompokkan drama favoritmu!</div>`;
    return;
  }

  grid.innerHTML = lists.map(col => {
    const dramas = (col.drama_ids || []).map(id => allDramas.find(d => Number(d.id) === Number(id))).filter(Boolean);
    const postersHtml = dramas.length > 0
      ? dramas.slice(0, 6).map(d => `<img src="${encodeURI(d.poster_url || 'assets/img/no-poster.jpg')}" alt="${d.title}" title="${d.title}" onclick="location.href='drama-detail.html?id=${d.id}'" />`).join('')
      : `<div class="collection-empty-posters">Belum ada drama</div>`;

    return `
      <div class="collection-card">
        <div class="collection-head">
          <div>
            <h4>${col.name}</h4>
            <p>${col.description || `${dramas.length} drama di koleksi ini`}</p>
          </div>
          <span class="collection-count">${dramas.length}</span>
        </div>
        <div class="collection-posters">${postersHtml}</div>
        <div class="collection-actions">
          <button type="button" class="btn-add-fav-actor" data-manage-col="${col.id}" data-col-name="${col.name.replace(/"/g, '&quot;')}">+ Tambah / Kelola Drama</button>
          <button type="button" class="btn-text-danger" data-del-col="${col.id}">Hapus</button>
        </div>
      </div>
    `;
  }).join('');

  grid.querySelectorAll('[data-manage-col]').forEach(btn => {
    btn.onclick = () => openCollectionDramaModal(btn.dataset.manageCol, btn.dataset.colName);
  });

  grid.querySelectorAll('[data-del-col]').forEach(btn => {
    btn.onclick = async () => {
      if (!(await klistConfirm('Hapus koleksi ini?', { title: 'Hapus Koleksi', confirmText: 'Hapus' }))) return;
      db.deleteCustomList(currentUser.id, btn.dataset.delCol);
      renderCollectionsTab();
    };
  });
}

function openCollectionDramaModal(listId, listName) {
  activeCollectionId = listId;
  const modal = document.getElementById('collection-drama-modal');
  const titleEl = document.getElementById('collection-drama-modal-title');
  const searchEl = document.getElementById('collection-drama-search');
  if (titleEl) titleEl.textContent = `Kelola: ${listName}`;
  if (searchEl) searchEl.value = '';
  renderCollectionDramaPicker('');
  if (modal) modal.style.display = 'flex';
}

function renderCollectionDramaPicker(query = '') {
  const grid = document.getElementById('collection-drama-grid');
  if (!grid || !activeCollectionId) return;
  const lists = db.getCustomLists(currentUser.id);
  const col = lists.find(l => l.id === activeCollectionId);
  const inList = new Set((col?.drama_ids || []).map(Number));
  const allDramas = window.KLIST_DATA?.dramas || [];
  const q = query.toLowerCase().trim();
  const filtered = q ? allDramas.filter(d => (d.title || '').toLowerCase().includes(q)) : allDramas;

  grid.innerHTML = filtered.map(d => {
    const selected = inList.has(Number(d.id));
    return `
      <div class="actor-picker-card ${selected ? 'selected' : ''}" data-pick-col-drama="${d.id}">
        <span class="actor-picker-badge">${selected ? '✓' : '+'}</span>
        <img src="${encodeURI(d.poster_url || 'assets/img/no-poster.jpg')}" alt="${d.title}" loading="lazy">
        <div class="actor-picker-name" title="${d.title}">${d.title}</div>
      </div>
    `;
  }).join('');

  grid.querySelectorAll('[data-pick-col-drama]').forEach(card => {
    card.onclick = () => {
      db.toggleDramaInCustomList(currentUser.id, activeCollectionId, Number(card.dataset.pickColDrama));
      renderCollectionDramaPicker(document.getElementById('collection-drama-search')?.value || '');
      renderCollectionsTab();
    };
  });
}

function setupCollectionsModals() {
  const createModal = document.getElementById('create-collection-modal');
  const openBtn = document.getElementById('btn-new-collection');
  const closeBtn = document.getElementById('collection-modal-close');
  const cancelBtn = document.getElementById('btn-cancel-collection');
  const saveBtn = document.getElementById('btn-save-collection');
  const nameIn = document.getElementById('input-collection-name');
  const descIn = document.getElementById('input-collection-desc');

  if (openBtn) openBtn.onclick = () => {
    if (nameIn) nameIn.value = '';
    if (descIn) descIn.value = '';
    if (createModal) createModal.style.display = 'flex';
  };
  const closeCreate = () => { if (createModal) createModal.style.display = 'none'; };
  if (closeBtn) closeBtn.onclick = closeCreate;
  if (cancelBtn) cancelBtn.onclick = closeCreate;

  if (saveBtn) saveBtn.onclick = async () => {
    const name = nameIn?.value.trim() || '';
    if (!name) return await klistAlert('Masukkan nama koleksi terlebih dahulu.', { title: 'Nama Kosong', variant: 'info' });
    db.createCustomList(currentUser.id, { name, description: descIn?.value || '' });
    closeCreate();
    renderCollectionsTab();
    renderActivityTab();
  };

  const dramaModal = document.getElementById('collection-drama-modal');
  document.getElementById('collection-drama-close')?.addEventListener('click', () => { if (dramaModal) dramaModal.style.display = 'none'; });
  document.getElementById('btn-collection-drama-done')?.addEventListener('click', () => { if (dramaModal) dramaModal.style.display = 'none'; });
  document.getElementById('collection-drama-search')?.addEventListener('input', (e) => renderCollectionDramaPicker(e.target.value));
}

// 10. SETTINGS TAB (EXPORT/IMPORT BACKUP JSON, PASSWORD, & CLOUD SYNC)
function setupSettingsTab() {
  const exportBtn = document.getElementById('btn-export-backup');
  const importInput = document.getElementById('input-import-backup');
  const oldPwGroup = document.getElementById('old-password-group');
  const oldPwInput = document.getElementById('input-old-password');
  const newPwInput = document.getElementById('input-new-password');
  const confirmPwInput = document.getElementById('input-confirm-password');
  const pwStatusDesc = document.getElementById('password-status-desc');
  const changePwBtn = document.getElementById('btn-change-password');

  const syncPasswordUI = () => {
    const hasPw = db.hasCustomPassword ? db.hasCustomPassword(currentUser.email) : false;
    if (oldPwGroup) oldPwGroup.style.display = hasPw ? 'flex' : 'none';
    if (pwStatusDesc) {
      pwStatusDesc.textContent = hasPw
        ? 'Akunmu sudah terlindungi password. Masukkan password lama untuk menggantinya.'
        : 'Akunmu belum memiliki password khusus. Atur password sekarang untuk keamanan login.';
    }
  };
  syncPasswordUI();

  if (exportBtn) {
    exportBtn.onclick = async () => {
      try {
        const backup = db.exportUserBackup(currentUser.id);
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `klist-backup-${(currentUser.username || 'user').replace(/\s+/g, '_')}-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        await klistAlert('File backup berhasil diunduh! Simpan file ini untuk memindahkan datamu ke perangkat lain.', { title: 'Backup Berhasil 💾', variant: 'success' });
      } catch (err) {
        await klistAlert(err.message || 'Gagal mengekspor backup.', { title: 'Gagal Export', variant: 'danger' });
      }
    };
  }

  if (importInput) {
    importInput.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        const res = db.importUserBackup(currentUser.id, data);
        await loadAllProfileData();
        await klistAlert(`Restore selesai! ${res.importedWatchlist} drama dan ${res.importedReviews} review berhasil dimuat.`, { title: 'Restore Berhasil ✅', variant: 'success' });
      } catch (err) {
        await klistAlert(err.message || 'Gagal membaca file backup JSON.', { title: 'Gagal Import', variant: 'danger' });
      } finally {
        importInput.value = '';
      }
    };
  }

  if (changePwBtn) {
    changePwBtn.onclick = async () => {
      const oldPw = oldPwInput ? oldPwInput.value : '';
      const newPw = newPwInput ? newPwInput.value : '';
      const confirmPw = confirmPwInput ? confirmPwInput.value : '';

      if (!newPw || newPw.length < 6) {
        return await klistAlert('Password baru minimal 6 karakter.', { title: 'Password Terlalu Pendek', variant: 'info' });
      }
      if (newPw !== confirmPw) {
        return await klistAlert('Konfirmasi password baru tidak cocok.', { title: 'Tidak Cocok', variant: 'danger' });
      }

      const res = await db.changePassword(currentUser.id, oldPw, newPw);
      if (!res.success) {
        return await klistAlert(res.error || 'Gagal memperbarui password.', { title: 'Gagal', variant: 'danger' });
      }

      if (oldPwInput) oldPwInput.value = '';
      if (newPwInput) newPwInput.value = '';
      if (confirmPwInput) confirmPwInput.value = '';
      syncPasswordUI();
      renderActivityTab();
      await klistAlert('Password akunmu berhasil disimpan! Password ini akan divalidasi saat kamu login berikutnya.', { title: 'Password Diperbarui 🔒', variant: 'success' });
    };
  }

  // Cloud Sync Adapter
  const endpointIn = document.getElementById('input-cloud-endpoint');
  const tokenIn = document.getElementById('input-cloud-token');
  const saveCloudBtn = document.getElementById('btn-cloud-save');
  const pushCloudBtn = document.getElementById('btn-cloud-push');
  const pullCloudBtn = document.getElementById('btn-cloud-pull');

  if (db.getCloudConfig) {
    const cfg = db.getCloudConfig();
    if (endpointIn) endpointIn.value = cfg.endpoint || '';
    if (tokenIn) tokenIn.value = cfg.authToken || '';
  }

  if (saveCloudBtn) saveCloudBtn.onclick = async () => {
    db.saveCloudConfig({ endpoint: endpointIn?.value || '', authToken: tokenIn?.value || '' });
    await klistAlert('Konfigurasi Cloud Sync berhasil disimpan.', { title: 'Tersimpan ☁️', variant: 'success' });
  };

  if (pushCloudBtn) pushCloudBtn.onclick = async () => {
    try {
      db.saveCloudConfig({ endpoint: endpointIn?.value || '', authToken: tokenIn?.value || '' });
      pushCloudBtn.disabled = true;
      pushCloudBtn.textContent = 'Mengirim...';
      await db.pushToCloud(currentUser.id);
      renderActivityTab();
      await klistAlert('Seluruh datamu berhasil dikirim ke database cloud!', { title: 'Push Berhasil ☁️', variant: 'success' });
    } catch (err) {
      await klistAlert(err.message || 'Gagal push ke cloud.', { title: 'Gagal Sync', variant: 'danger' });
    } finally {
      pushCloudBtn.disabled = false;
      pushCloudBtn.textContent = '↑ Push ke Cloud';
    }
  };

  if (pullCloudBtn) pullCloudBtn.onclick = async () => {
    try {
      db.saveCloudConfig({ endpoint: endpointIn?.value || '', authToken: tokenIn?.value || '' });
      pullCloudBtn.disabled = true;
      pullCloudBtn.textContent = 'Mengambil...';
      const res = await db.pullFromCloud(currentUser.id);
      await loadAllProfileData();
      await klistAlert(`Data cloud berhasil ditarik! (${res.importedWatchlist} drama & ${res.importedReviews} review).`, { title: 'Pull Berhasil ☁️', variant: 'success' });
    } catch (err) {
      await klistAlert(err.message || 'Gagal pull dari cloud.', { title: 'Gagal Sync', variant: 'danger' });
    } finally {
      pullCloudBtn.disabled = false;
      pullCloudBtn.textContent = '↓ Pull dari Cloud';
    }
  };
}

document.addEventListener('DOMContentLoaded', initProfilePage);

