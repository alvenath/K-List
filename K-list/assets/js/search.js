const resultsGrid = document.getElementById('results-grid');
const searchTitleEl = document.getElementById('search-title');
const loadingMessageEl = document.getElementById('loading-message');

document.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    const query = urlParams.get('q');

    if (query) {
        const decodedQuery = decodeURIComponent(query);
        searchTitleEl.textContent = `Hasil Pencarian untuk: "${decodedQuery}"`;
        fetchSearchResults(decodedQuery.toLowerCase());
    } else {
        searchTitleEl.textContent = 'Tidak ada kata kunci pencarian.';
        if (loadingMessageEl) loadingMessageEl.style.display = 'none';
        if (resultsGrid) resultsGrid.innerHTML = '<p style="text-align:center;padding:3rem;">Silakan masukkan kata kunci di kolom pencarian.</p>';
    }
});

async function fetchSearchResults(query) {
    if (loadingMessageEl) loadingMessageEl.textContent = 'Mencari...';
    if (resultsGrid) resultsGrid.innerHTML = ''; 
    
    if (!supabase) {
        console.error("Supabase client not initialized.");
        if (loadingMessageEl) loadingMessageEl.textContent = 'Kesalahan: Koneksi ke database gagal.';
        return;
    }

    const { data: dramas, error } = await supabase
        .from('dramas')
        .select(`
            id, 
            title, 
            year, 
            poster_url,
            description
        `)
        .or(`title.ilike.%${query}%,description.ilike.%${query}%`) 
        .limit(50);

    
    if (loadingMessageEl) loadingMessageEl.style.display = 'none';

    if (error) {
        console.error('Error fetching search results:', error);
        if (resultsGrid) resultsGrid.innerHTML = '<p style="text-align:center;color:red;padding:3rem;">Terjadi kesalahan saat mengambil data dari database.</p>';
        return;
    }

    const actors = (window.KLIST_DATA?.actors || [])
        .filter(a => (a.name || '').toLowerCase().includes(query) || (a.bio || '').toLowerCase().includes(query));

    if ((!dramas || dramas.length === 0) && actors.length === 0) {
        if (resultsGrid) resultsGrid.innerHTML = `<p style="text-align:center;padding:3rem;grid-column:1/-1;">Tidak ditemukan drama atau aktor untuk "${query}".</p>`;
        return;
    }

    renderResults(dramas || [], actors);
}

function renderResults(dramas, actors = []) {
    if (!resultsGrid) return;

    const dramaHtml = dramas.map(drama => `
        <div class="drama-card" onclick="if(!event.target.closest('button[data-drama-id], .klist-status-popover')) location.href='drama-detail.html?id=${drama.id}'" style="position:relative; cursor:pointer;">
            <img 
                src="${encodeURI(drama.poster_url || 'assets/img/no-poster.jpg')}" 
                alt="${drama.title}"
                onerror="this.onerror=null;this.src='assets/img/no-poster.jpg';"
            >
            <button type="button" class="watchlist-add" data-drama-id="${drama.id}" title="Tambah ke Watchlist">+</button>
            <div class="drama-info">
                <h3>${drama.title}</h3>
                <p class="drama-year">(${drama.year || '?'})</p>
                <p class="drama-snippet">${(drama.description || 'Tidak ada sinopsis.').substring(0, 100)}...</p>
                <a href="drama-detail.html?id=${drama.id}" class="detail-link">Lihat Detail &rarr;</a>
            </div>
        </div>
    `).join('');

    const actorHtml = actors.map(actor => `
        <div class="drama-card" onclick="location.href='actor-detail.html?id=${actor.id}'" style="position:relative; cursor:pointer; border-color: rgba(229,9,20,0.3);">
            <img 
                src="${encodeURI(actor.photo_url || 'assets/img/no-photo.jpg')}" 
                alt="${actor.name}"
                style="object-position: top;"
                onerror="this.onerror=null;this.src='assets/img/no-photo.jpg';"
            >
            <span style="position:absolute;top:10px;left:10px;background:#E50914;color:#fff;font-size:0.7rem;font-weight:700;padding:3px 9px;border-radius:20px;">AKTOR</span>
            <div class="drama-info">
                <h3>${actor.name}</h3>
                <p class="drama-year">${actor.gender || ''} ${actor.birth_year ? `• ${actor.birth_year}` : ''}</p>
                <p class="drama-snippet">${(actor.bio || 'Aktor/Aktris Korea.').substring(0, 100)}...</p>
                <a href="actor-detail.html?id=${actor.id}" class="detail-link">Lihat Profil Aktor &rarr;</a>
            </div>
        </div>
    `).join('');

    resultsGrid.innerHTML = dramaHtml + actorHtml;

    if (typeof initWatchlistButtons === 'function') {
        initWatchlistButtons();
    }
}