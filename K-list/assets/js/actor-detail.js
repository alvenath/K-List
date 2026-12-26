// K-List Actor Detail & Filmography Page

async function initActorDetail() {
  const params = new URLSearchParams(window.location.search);
  const actorId = parseInt(params.get('id'), 10);

  if (!actorId) {
    if (typeof klistAlert === 'function') {
      await klistAlert('ID aktor tidak ditemukan.', { title: 'Tidak Ditemukan', variant: 'danger' });
    }
    location.href = 'actor.html';
    return;
  }

  const actor = db.getActorById(actorId);
  if (!actor) {
    if (typeof klistAlert === 'function') {
      await klistAlert('Data aktor tidak ditemukan.', { title: 'Tidak Ditemukan', variant: 'danger' });
    }
    location.href = 'actor.html';
    return;
  }

  document.title = `${actor.name} - K-list`;
  const photo = encodeURI(actor.photo_url || 'assets/img/no-photo.jpg');
  document.getElementById('actor-photo').src = photo;
  document.getElementById('actor-backdrop').style.backgroundImage = `url('${photo}')`;
  document.getElementById('actor-name').textContent = actor.name;
  document.getElementById('actor-birth').textContent = actor.birth_year ? `Lahir ${actor.birth_year}` : 'Tahun lahir -';
  document.getElementById('actor-gender').textContent = actor.gender || '-';
  document.getElementById('actor-drama-count').textContent = `${actor.dramas.length} Drama`;
  document.getElementById('actor-bio').textContent = actor.bio || 'Belum ada biografi untuk aktor ini.';

  // Favorite button
  const favBtn = document.getElementById('btn-actor-detail-fav');
  const favLabel = document.getElementById('actor-fav-label');

  const syncFavState = () => {
    const user = db.getUser();
    const isFav = user ? db.isFavorite(user.id, 'actor', actor.id) : false;
    favBtn.classList.toggle('favorited', isFav);
    favLabel.textContent = isFav ? 'Aktor Favorit' : 'Tambah ke Favorit';
  };
  syncFavState();

  favBtn.onclick = async () => {
    const user = db.getUser();
    if (!user) {
      if (await klistConfirm('Login terlebih dahulu untuk menambahkan aktor favorit?', { title: 'Perlu Login', confirmText: 'Login Sekarang', variant: 'info' })) {
        location.href = 'login.html';
      }
      return;
    }
    const res = await db.toggleFavorite(user.id, 'actor', actor.id);
    const nowFav = !!res?.isFavorited;
    syncFavState();
    if (typeof window.showWatchlistToast === 'function') {
      window.showWatchlistToast(
        nowFav ? '♥ Aktor Favorit' : 'Dihapus dari Favorit',
        nowFav ? `${actor.name} ditambahkan ke daftar favoritmu.` : `${actor.name} dihapus dari aktor favorit.`,
        nowFav ? 'success' : 'removed'
      );
    }
  };

  // Filmography grid
  const grid = document.getElementById('filmography-grid');
  if (!actor.dramas || actor.dramas.length === 0) {
    grid.innerHTML = '<p style="grid-column:1/-1;color:#888;text-align:center;padding:3rem;font-style:italic;">Belum ada data filmografi untuk aktor ini.</p>';
    return;
  }

  grid.innerHTML = actor.dramas.map(d => `
    <div class="filmo-card" onclick="if(!event.target.closest('button[data-drama-id], .klist-status-popover')) location.href='drama-detail.html?id=${d.id}'">
      <button type="button" class="watchlist-add" data-drama-id="${d.id}" aria-label="Tambah ke Watchlist">+</button>
      <img src="${encodeURI(d.poster_url || 'assets/img/no-poster.jpg')}" alt="${d.title}" loading="lazy" onerror="this.onerror=null;this.src='assets/img/no-poster.jpg'">
      <div class="filmo-info">
        <h3 title="${d.title}">${d.title}</h3>
        <div class="filmo-meta">${d.year || '?'} • ★ ${d.rating || 'N/A'}</div>
        <div class="filmo-role">Sebagai: ${d.character_name || 'Pemeran'}</div>
        ${d.is_lead ? '<span class="lead-badge">Lead Role</span>' : ''}
      </div>
    </div>
  `).join('');

  if (typeof window.initWatchlistButtons === 'function') {
    window.initWatchlistButtons();
  }
}

document.addEventListener('DOMContentLoaded', initActorDetail);

