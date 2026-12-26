// K-List Admin Dashboard Logic (Uses Native db.js CRUD Overlay)

let currentAdmin = null;

async function initAdminPanel() {
  const user = db.getUser();
  if (!user) {
    await klistAlert('Silakan login dengan akun Admin (admin@klist.com) terlebih dahulu.', { title: 'Akses Admin', variant: 'info' });
    location.href = 'login.html';
    return;
  }

  if (user.role !== 'admin' && user.email !== 'admin@klist.com') {
    await klistAlert('Halaman ini khusus Admin (login menggunakan admin@klist.com).', { title: 'Akses Ditolak', variant: 'danger' });
    location.href = 'index.html';
    return;
  }

  currentAdmin = user;
  const greet = document.getElementById('admin-greeting');
  if (greet) greet.textContent = `Halo, ${user.username || user.email} 👑 — Kelola drama, aktor, dan review K-List.`;

  setupTabs();
  setupModals();
  refreshAll();
}

function refreshAll() {
  const dramas = window.KLIST_DATA?.dramas || [];
  const actors = window.KLIST_DATA?.actors || [];
  const reviews = db.getAllReviews();

  document.getElementById('stat-dramas').textContent = dramas.length;
  document.getElementById('stat-actors').textContent = actors.length;
  document.getElementById('stat-reviews').textContent = reviews.length;

  renderDramasTable(document.getElementById('admin-search-drama')?.value || '');
  renderActorsTable(document.getElementById('admin-search-actor')?.value || '');
  renderReviewsTable();
}

function renderDramasTable(query = '') {
  const tbody = document.getElementById('admin-drama-tbody');
  if (!tbody) return;
  const q = query.toLowerCase().trim();
  const list = (window.KLIST_DATA?.dramas || []).filter(d => !q || (d.title || '').toLowerCase().includes(q));

  tbody.innerHTML = list.map(d => `
    <tr>
      <td><img class="admin-thumb" src="${encodeURI(d.poster_url || 'assets/img/no-poster.jpg')}" onerror="this.src='assets/img/no-poster.jpg'"></td>
      <td><strong style="color:#fff;">${d.title}</strong></td>
      <td>${d.year || '-'}</td>
      <td style="color:#f5c518;font-weight:700;">★ ${d.rating || 'N/A'}</td>
      <td style="color:#aaa;font-size:0.82rem;">${(d.genreNames || []).join(', ') || '-'}</td>
      <td>
        <button class="admin-action-btn" data-edit-drama="${d.id}">Edit</button>
        <button class="admin-action-btn danger" data-del-drama="${d.id}" data-title="${(d.title || '').replace(/"/g, '&quot;')}">Hapus</button>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('[data-edit-drama]').forEach(btn => {
    btn.onclick = () => {
      const d = (window.KLIST_DATA?.dramas || []).find(x => Number(x.id) === Number(btn.dataset.editDrama));
      if (!d) return;
      document.getElementById('drama-modal-title').textContent = 'Edit Drama';
      document.getElementById('form-drama-id').value = d.id;
      document.getElementById('form-drama-title').value = d.title || '';
      document.getElementById('form-drama-year').value = d.year || '';
      document.getElementById('form-drama-rating').value = d.rating || '';
      document.getElementById('form-drama-genres').value = (d.genreNames || []).join(', ');
      document.getElementById('form-drama-poster').value = d.poster_url || '';
      document.getElementById('form-drama-trailer').value = d.trailer_url || '';
      document.getElementById('form-drama-desc').value = d.description || '';
      document.getElementById('admin-drama-modal').style.display = 'flex';
    };
  });

  tbody.querySelectorAll('[data-del-drama]').forEach(btn => {
    btn.onclick = async () => {
      if (!(await klistConfirm(`Hapus drama "${btn.dataset.title}"?`, { title: 'Hapus Drama', confirmText: 'Hapus' }))) return;
      db.deleteDrama(btn.dataset.delDrama);
      refreshAll();
    };
  });
}

function renderActorsTable(query = '') {
  const tbody = document.getElementById('admin-actor-tbody');
  if (!tbody) return;
  const q = query.toLowerCase().trim();
  const list = (window.KLIST_DATA?.actors || []).filter(a => !q || (a.name || '').toLowerCase().includes(q));

  tbody.innerHTML = list.map(a => `
    <tr>
      <td><img class="admin-thumb round" src="${encodeURI(a.photo_url || 'assets/img/no-photo.jpg')}" onerror="this.src='assets/img/no-photo.jpg'"></td>
      <td><strong style="color:#fff;">${a.name}</strong></td>
      <td>${a.birth_year || '-'}</td>
      <td>${a.gender || '-'}</td>
      <td>
        <button class="admin-action-btn" data-edit-actor="${a.id}">Edit</button>
        <button class="admin-action-btn danger" data-del-actor="${a.id}" data-name="${(a.name || '').replace(/"/g, '&quot;')}">Hapus</button>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('[data-edit-actor]').forEach(btn => {
    btn.onclick = () => {
      const a = (window.KLIST_DATA?.actors || []).find(x => Number(x.id) === Number(btn.dataset.editActor));
      if (!a) return;
      document.getElementById('actor-modal-title').textContent = 'Edit Aktor';
      document.getElementById('form-actor-id').value = a.id;
      document.getElementById('form-actor-name').value = a.name || '';
      document.getElementById('form-actor-birth').value = a.birth_year || '';
      document.getElementById('form-actor-gender').value = a.gender || 'Pria';
      document.getElementById('form-actor-photo').value = a.photo_url || '';
      document.getElementById('form-actor-bio').value = a.bio || '';
      document.getElementById('admin-actor-modal').style.display = 'flex';
    };
  });

  tbody.querySelectorAll('[data-del-actor]').forEach(btn => {
    btn.onclick = async () => {
      if (!(await klistConfirm(`Hapus aktor "${btn.dataset.name}"?`, { title: 'Hapus Aktor', confirmText: 'Hapus' }))) return;
      db.deleteActor(btn.dataset.delActor);
      refreshAll();
    };
  });
}

function renderReviewsTable() {
  const tbody = document.getElementById('admin-reviews-tbody');
  if (!tbody) return;
  const reviews = db.getAllReviews();
  const dramas = window.KLIST_DATA?.dramas || [];

  tbody.innerHTML = reviews.map(r => {
    const d = dramas.find(x => Number(x.id) === Number(r.drama_id));
    return `
      <tr>
        <td>${d?.title || `Drama #${r.drama_id}`}</td>
        <td><strong style="color:#fff;">${r.username || 'Anonymous'}</strong></td>
        <td style="color:#f5c518;font-weight:700;">★ ${r.rating}/10</td>
        <td style="color:#bbb;max-width:340px;">${r.review_text || '-'}</td>
        <td><button class="admin-action-btn danger" data-del-review="${r.id}">Hapus</button></td>
      </tr>
    `;
  }).join('');

  tbody.querySelectorAll('[data-del-review]').forEach(btn => {
    btn.onclick = async () => {
      if (!(await klistConfirm('Hapus review ini?', { title: 'Moderasi Review', confirmText: 'Hapus' }))) return;
      db.deleteReviewById(btn.dataset.delReview);
      refreshAll();
    };
  });
}

function setupTabs() {
  document.querySelectorAll('.admin-tab-btn').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('.admin-tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.admin-pane').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`pane-${btn.dataset.adminTab}`)?.classList.add('active');
    };
  });
  document.getElementById('admin-search-drama')?.addEventListener('input', (e) => renderDramasTable(e.target.value));
  document.getElementById('admin-search-actor')?.addEventListener('input', (e) => renderActorsTable(e.target.value));
}

function setupModals() {
  const dModal = document.getElementById('admin-drama-modal');
  document.getElementById('btn-add-drama').onclick = () => {
    document.getElementById('drama-modal-title').textContent = 'Tambah Drama Baru';
    ['form-drama-id', 'form-drama-title', 'form-drama-year', 'form-drama-rating', 'form-drama-genres', 'form-drama-poster', 'form-drama-trailer', 'form-drama-desc'].forEach(id => {
      document.getElementById(id).value = '';
    });
    dModal.style.display = 'flex';
  };
  document.getElementById('btn-cancel-drama-modal').onclick = () => dModal.style.display = 'none';
  document.getElementById('btn-save-drama-modal').onclick = async () => {
    const title = document.getElementById('form-drama-title').value.trim();
    if (!title) return await klistAlert('Judul drama wajib diisi.', { title: 'Data Belum Lengkap', variant: 'info' });
    db.saveDrama({
      id: document.getElementById('form-drama-id').value || null,
      title,
      year: document.getElementById('form-drama-year').value,
      rating: document.getElementById('form-drama-rating').value,
      genres: document.getElementById('form-drama-genres').value,
      poster_url: document.getElementById('form-drama-poster').value,
      trailer_url: document.getElementById('form-drama-trailer').value,
      description: document.getElementById('form-drama-desc').value
    });
    dModal.style.display = 'none';
    refreshAll();
  };

  const aModal = document.getElementById('admin-actor-modal');
  document.getElementById('btn-add-actor').onclick = () => {
    document.getElementById('actor-modal-title').textContent = 'Tambah Aktor Baru';
    ['form-actor-id', 'form-actor-name', 'form-actor-birth', 'form-actor-photo', 'form-actor-bio'].forEach(id => {
      document.getElementById(id).value = '';
    });
    document.getElementById('form-actor-gender').value = 'Pria';
    aModal.style.display = 'flex';
  };
  document.getElementById('btn-cancel-actor-modal').onclick = () => aModal.style.display = 'none';
  document.getElementById('btn-save-actor-modal').onclick = async () => {
    const name = document.getElementById('form-actor-name').value.trim();
    if (!name) return await klistAlert('Nama aktor wajib diisi.', { title: 'Data Belum Lengkap', variant: 'info' });
    db.saveActor({
      id: document.getElementById('form-actor-id').value || null,
      name,
      birth_year: document.getElementById('form-actor-birth').value,
      gender: document.getElementById('form-actor-gender').value,
      photo_url: document.getElementById('form-actor-photo').value,
      bio: document.getElementById('form-actor-bio').value
    });
    aModal.style.display = 'none';
    refreshAll();
  };
}

document.addEventListener('DOMContentLoaded', initAdminPanel);
