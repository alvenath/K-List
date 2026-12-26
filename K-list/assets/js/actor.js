let allActors = [];
let favActorIds = new Set();

async function loadFavoriteActors() {
  const user = (typeof db !== 'undefined' && db.getUser) ? db.getUser() : null;
  if (!user) {
    favActorIds = new Set();
    return;
  }
  try {
    const profRes = await db.getUserProfile(user.id);
    const list = profRes?.profile?.favorites?.actors || [];
    favActorIds = new Set(list.map(id => parseInt(id, 10)));
  } catch (e) {
    favActorIds = new Set();
  }
}

async function fetchActors() {
  await loadFavoriteActors();
  const { data, error } = await supabase
    .from('actors')
    .select('id, name, birth_year, gender, photo_url, bio')
    .order('name');

  if (error) {
    console.error('Error fetching actors:', error);
    document.getElementById('actor-grid').innerHTML = '<p style="color:#aaa;text-align:center;padding:4rem;">Gagal memuat aktor.</p>';
    return;
  }

  allActors = data || [];
  renderActors(allActors);
}

function renderActors(actors) {
  const grid = document.getElementById('actor-grid');
  if (!grid) return;

  if (actors.length === 0) {
    grid.innerHTML = '<p style="color:#aaa; text-align:center; padding:4rem;">Tidak ada aktor yang sesuai filter.</p>';
    return;
  }

  grid.innerHTML = actors.map(actor => {
    const birthYear = actor.birth_year;
    let yearDisplay = 'Tahun tidak diketahui';
    let yearRange = '';

    if (birthYear) {
      yearDisplay = birthYear;
      if (birthYear >= 1980 && birthYear <= 1989) yearRange = '1980s';
      else if (birthYear >= 1990 && birthYear <= 1999) yearRange = '1990s';
      else if (birthYear >= 2000) yearRange = '2000s';
    }

    const isFav = favActorIds.has(parseInt(actor.id, 10));

    return `
      <div class="actor-card"
           data-birth-range="${yearRange}"
           data-gender="${actor.gender || ''}"
           onclick="if(!event.target.closest('button[data-fav-actor-id]')) location.href='actor-detail.html?id=${actor.id}'"
           style="cursor:pointer;">
        <img src="${actor.photo_url || 'https://via.placeholder.com/280x380/222/666?text=No+Image'}" 
             alt="${actor.name}"
             onerror="this.src='https://via.placeholder.com/280x380/222/666?text=${encodeURIComponent(actor.name)}'">
        <div class="actor-info">
          <h3>${actor.name}</h3>
          <div class="actor-birth">${yearDisplay}</div>
          <p class="description">${actor.bio || 'Belum ada bio.'}</p>
          <button type="button" class="btn-actor-fav ${isFav ? 'favorited' : ''}" data-fav-actor-id="${actor.id}" data-actor-name="${actor.name}">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
            <span>${isFav ? 'Aktor Favorit' : 'Tambah ke Favorit'}</span>
          </button>
        </div>
      </div>
    `;
  }).join('');

  grid.querySelectorAll('[data-fav-actor-id]').forEach(btn => {
    btn.onclick = async () => {
      const user = (typeof db !== 'undefined' && db.getUser) ? db.getUser() : null;
      if (!user) {
        if (await klistConfirm('Login terlebih dahulu untuk menambahkan aktor favorit?', { title: 'Perlu Login', confirmText: 'Login Sekarang', variant: 'info' })) {
          location.href = 'login.html';
        }
        return;
      }

      const actorId = parseInt(btn.dataset.favActorId, 10);
      const actorName = btn.dataset.actorName || 'Aktor';
      const res = await db.toggleFavorite(user.id, 'actor', actorId);
      const nowFav = !!res?.isFavorited;

      if (nowFav) favActorIds.add(actorId);
      else favActorIds.delete(actorId);

      btn.classList.toggle('favorited', nowFav);
      const span = btn.querySelector('span');
      if (span) span.textContent = nowFav ? 'Aktor Favorit' : 'Tambah ke Favorit';

      if (typeof window.showWatchlistToast === 'function') {
        window.showWatchlistToast(
          nowFav ? '♥ Ditambahkan ke Favorit' : 'Dihapus dari Favorit',
          nowFav ? `${actorName} ditambahkan ke daftar aktor favoritmu.` : `${actorName} dihapus dari aktor favorit.`,
          nowFav ? 'success' : 'removed'
        );
      }
    };
  });
}

// Filter hanya jalan saat klik "Terapkan"
function applyFilters() {
  const checkedYears = Array.from(document.querySelectorAll('.filter-group input[value*="s"]:checked'))
    .map(cb => cb.value);

  const checkedGenders = Array.from(
  document.querySelectorAll('.filter-group input[type="checkbox"]:checked')
)
  .map(cb => cb.value)
  .filter(v => v === "Pria" || v === "Wanita");

  const filtered = allActors.filter(actor => {
    const yearOk = checkedYears.length === 0 || checkedYears.some(range => {
      if (!actor.birth_year) return false;
      if (range === '1980s') return actor.birth_year >= 1980 && actor.birth_year <= 1989;
      if (range === '1990s') return actor.birth_year >= 1990 && actor.birth_year <= 1999;
      if (range === '2000s') return actor.birth_year >= 2000;
    });

    const genderOk = checkedGenders.length === 0 || checkedGenders.includes(actor.gender);

    return yearOk && genderOk;
  });

  renderActors(filtered);
}

function resetFilters() {
  document.querySelectorAll('.sidebar input[type="checkbox"]').forEach(cb => cb.checked = false);
  renderActors(allActors);
}

// Jalankan saat halaman dibuka
document.addEventListener('DOMContentLoaded', () => {
  fetchActors();

  document.getElementById('apply-filters')?.addEventListener('click', applyFilters);
  document.getElementById('reset-filters')?.addEventListener('click', resetFilters);
});