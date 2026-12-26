document.addEventListener('DOMContentLoaded', () => {
  const searchInput = document.getElementById('search-input');
  const suggestionsContainer = document.getElementById('search-suggestions');
  const searchBtn = document.getElementById('search-btn');

  if (!searchInput || !suggestionsContainer) {
    return;
  }

  let currentSuggestions = [];

  const fetchSuggestions = async (query) => {
  if (query.length < 2) {
    suggestionsContainer.classList.remove('show');
    suggestionsContainer.innerHTML = '';
    return;
  }

  const { data: dramas } = await supabase
    .from('dramas')
    .select('id, title, year, poster_url')
    .ilike('title', `%${query}%`)
    .limit(6);

  const qLower = query.toLowerCase();
  const actors = (window.KLIST_DATA?.actors || [])
    .filter(a => (a.name || '').toLowerCase().includes(qLower))
    .slice(0, 4);

  if ((!dramas || dramas.length === 0) && actors.length === 0) {
    suggestionsContainer.innerHTML = '<div class="no-result">Tidak ditemukan drama atau aktor</div>';
    suggestionsContainer.classList.add('show');
    currentSuggestions = [];
    return;
  }

  currentSuggestions = [
    ...(dramas || []).map(d => ({ type: 'drama', id: d.id })),
    ...actors.map(a => ({ type: 'actor', id: a.id }))
  ];

  const dramaHtml = (dramas || []).length > 0 ? `
    <div class="suggestion-group-label" style="padding:6px 12px;font-size:0.72rem;font-weight:700;color:#888;text-transform:uppercase;letter-spacing:0.5px;">Drama</div>
    ${dramas.map(d => `
      <div class="suggestion-item" data-type="drama" data-id="${d.id}">
        <img src="${encodeURI(d.poster_url || 'assets/img/no-poster.jpg')}" loading="lazy" alt="${d.title || 'No Title'}">
        <div>
          <div class="suggestion-title">${d.title || 'Untitled'}</div>
          <div class="suggestion-year">${d.year || '−'}</div>
        </div>
      </div>
    `).join('')}
  ` : '';

  const actorHtml = actors.length > 0 ? `
    <div class="suggestion-group-label" style="padding:6px 12px;font-size:0.72rem;font-weight:700;color:#E50914;text-transform:uppercase;letter-spacing:0.5px;border-top:1px solid rgba(255,255,255,0.06);">Aktor & Aktris</div>
    ${actors.map(a => `
      <div class="suggestion-item" data-type="actor" data-id="${a.id}">
        <img src="${encodeURI(a.photo_url || 'assets/img/no-photo.jpg')}" loading="lazy" alt="${a.name}" style="border-radius:50%;object-fit:cover;object-position:top;">
        <div>
          <div class="suggestion-title">${a.name}</div>
          <div class="suggestion-year">${a.gender || 'Aktor'} ${a.birth_year ? `• ${a.birth_year}` : ''}</div>
        </div>
      </div>
    `).join('')}
  ` : '';

  suggestionsContainer.innerHTML = dramaHtml + actorHtml;
  suggestionsContainer.classList.add('show');
};

  searchInput.addEventListener('input', () => {
    const query = searchInput.value.trim();
    fetchSuggestions(query);
  });

  suggestionsContainer.addEventListener('click', (e) => {
    const item = e.target.closest('.suggestion-item');
    if (!item) return;
    if (item.dataset.type === 'actor') {
      window.location.href = `actor-detail.html?id=${item.dataset.id}`;
    } else {
      window.location.href = `drama-detail.html?id=${item.dataset.id}`;
    }
  });

  const goFirst = () => {
    if (currentSuggestions.length > 0) {
      const first = currentSuggestions[0];
      window.location.href = first.type === 'actor'
        ? `actor-detail.html?id=${first.id}`
        : `drama-detail.html?id=${first.id}`;
    }
  };

  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      goFirst();
    }
  });

  if (searchBtn) searchBtn.addEventListener('click', goFirst);

  searchInput.addEventListener('focus', () => {
    if (searchInput.value.trim().length >= 2 && currentSuggestions.length > 0) {
      suggestionsContainer.classList.add('show');
    }
  });

  document.addEventListener('click', (e) => {
    if (!searchInput.contains(e.target) && !suggestionsContainer.contains(e.target)) {
      suggestionsContainer.classList.remove('show');
    }
  });
});

// ==================== CEK APAKAH INI HOMEPAGE ====================
const isHomePage = document.body.classList.contains('page-transition') && 
                   (location.pathname.includes('index.html') || 
                    location.pathname === '/' || 
                    document.getElementById('hero-title'));

// ==================== HERO SLIDES (Hanya di homepage) ====================
if (isHomePage) {
  const heroSlides = [
    { id: 1, title: "Bon Appétit, Your Majesty", genres: ["Romance", "Comedy", "Historical"], desc: "Lita, a cheerful modern woman, suddenly finds herself in a royal palace and becomes the personal chef for Emperor Raynard.", bg: "assets/img/poster/bon appetit.jpg" },
    { id: 2, title: "Vincenzo", genres: ["Action", "Crime", "Comedy"], desc: "An Italian-Korean lawyer working for the mafia returns to Seoul to seek revenge, but his mission becomes even more dangerous when he gets entangled with a corrupt law firm.", bg: "assets/img/poster/Vincenzo.jpg" },
    { id: 3, title: "Crash Landing on You", genres: ["Romance", "Drama"], desc: "A wealthy chaebol heiress accidentally crash-lands in North Korea and unexpectedly falls in love with an army captain who risks everything to protect her.", bg: "assets/img/poster/cloy.jpg" }
  ];

  let currentSlide = 0;
  let isTransitioning = false;
  let heroInterval = null;

  async function updateHeroButtons(dramaId) {
    const detailLink = document.getElementById('hero-detail-link');
    const wlBtn = document.getElementById('hero-watchlist-btn');
    if (detailLink) detailLink.href = `drama-detail.html?id=${dramaId}`;
    if (wlBtn) {
      wlBtn.dataset.dramaId = dramaId;
      if (typeof window.initWatchlistButtons === 'function') {
        await window.initWatchlistButtons();
      }
    }
  }

  function changeSlide(targetIndex, instant = false) {
    const slide = heroSlides[targetIndex];
    if (!slide) return;

    const titleEl = document.getElementById('hero-title');
    const genresEl = document.getElementById('hero-genres');
    const descEl = document.getElementById('hero-desc');
    const heroImg = document.getElementById('hero-bg-img');
    const heroInfo = document.querySelector('.hero-info');

    if (!titleEl || !genresEl || !descEl || !heroImg) return;

    if (instant) {
      currentSlide = targetIndex;
      titleEl.textContent = slide.title;
      genresEl.innerHTML = slide.genres.map(g => `<span>${g}</span>`).join('');
      descEl.textContent = slide.desc;
      updateHeroButtons(slide.id);
      heroImg.src = encodeURI(slide.bg);
      heroImg.classList.add('loaded');
      heroImg.classList.remove('fading');
      if (heroInfo) heroInfo.classList.remove('fading');
      document.querySelectorAll('.dot').forEach((dot, i) => {
        dot.classList.toggle('active', i === currentSlide);
      });
      return;
    }

    if (isTransitioning) return;
    isTransitioning = true;

    // 1. FADE OUT
    if (heroInfo) heroInfo.classList.add('fading');
    if (heroImg) heroImg.classList.add('fading');

    setTimeout(() => {
      currentSlide = targetIndex;
      titleEl.textContent = slide.title;
      genresEl.innerHTML = slide.genres.map(g => `<span>${g}</span>`).join('');
      descEl.textContent = slide.desc;
      updateHeroButtons(slide.id);

      document.querySelectorAll('.dot').forEach((dot, i) => {
        dot.classList.toggle('active', i === currentSlide);
      });

      // Preload next image to avoid flicker
      const imgLoader = new Image();
      imgLoader.src = encodeURI(slide.bg);

      const finishFadeIn = () => {
        heroImg.src = imgLoader.src;
        // 2. FADE IN
        setTimeout(() => {
          if (heroInfo) heroInfo.classList.remove('fading');
          if (heroImg) heroImg.classList.remove('fading');
          isTransitioning = false;
        }, 50);
      };

      imgLoader.onload = finishFadeIn;
      imgLoader.onerror = () => {
        heroImg.src = "https://via.placeholder.com/1920x1080/333/fff?text=GAMBAR+HILANG";
        finishFadeIn();
      };
    }, 450); // Match CSS transition duration
  }

  function startAutoSlide() {
    if (heroInterval) clearInterval(heroInterval);
    heroInterval = setInterval(() => {
      const nextIndex = (currentSlide + 1) % heroSlides.length;
      changeSlide(nextIndex);
    }, 6000);
  }

  function renderDots() {
    const container = document.getElementById('hero-dots');
    if (!container) return;
    container.innerHTML = heroSlides.map((_, i) => 
      `<span class="dot" data-slide="${i}"></span>`
    ).join('');

    container.querySelectorAll('.dot').forEach(dot => {
      dot.addEventListener('click', () => {
        const nextSlide = parseInt(dot.dataset.slide, 10);
        if (nextSlide !== currentSlide) {
          changeSlide(nextSlide);
          startAutoSlide(); // Reset timer when user manually changes slide
        }
      });
    });
  }

  renderDots();
  changeSlide(0, true);
  startAutoSlide();
}

// ==================== CARD CREATOR (Hanya dipakai di homepage) ====================
function createCard(d) {
  const genreText = Array.isArray(d.genre) ? d.genre.join(', ') : 'No Genre';
  const ratingText = d.rating && d.rating !== '0.0' ? d.rating : 'N/A';

  return `
   <div class="drama-card" onclick="if(!event.target.closest('button[data-drama-id], .klist-status-popover')) location.href='drama-detail.html?id=${d.id}'" style="cursor:pointer;">
      <img src="${d.img || 'assets/img/no-poster.jpg'}" 
           alt="${d.title}"
           onerror="this.onerror=null;this.src='assets/img/no-poster.jpg'">
      
      <button type="button" class="watchlist-add home-watchlist-btn" data-drama-id="${d.id}" aria-label="Tambah ke Watchlist">
        +
      </button>

      <div class="card-info">
        <h3>${d.title}</h3>
        <div class="card-genre">${Array.isArray(d.genre) ? d.genre.join(', ') : 'No Genre'}</div>
        <div class="card-rating">★★★★★ ${d.rating && d.rating !== '0.0' ? d.rating : 'N/A'}</div>
      </div>
    </div>
  `;
}

// ==================== FETCH DRAMA UNTUK HOMEPAGE (Hanya di homepage) ====================
let fetchHomeDramas = () => {};
if (isHomePage) {
  fetchHomeDramas = async function() {
    const currentYear = new Date().getFullYear();

    // Ambil semua drama
    const { data: dramasData } = await supabase
      .from('dramas')
      .select('id, title, year, poster_url, drama_genres(genres(name))');

    // Ambil semua review
    const { data: allReviews } = await supabase
      .from('reviews')
      .select('drama_id, rating');

    // Hitung rating
    const ratingMap = {};
    allReviews?.forEach(r => {
      if (!ratingMap[r.drama_id]) ratingMap[r.drama_id] = { sum: 0, count: 0 };
      ratingMap[r.drama_id].sum += r.rating;
      ratingMap[r.drama_id].count += 1;
    });

    const dramasWithRating = (dramasData || []).map(d => {
      const stats = ratingMap[d.id];
      const avg = stats?.count > 0 ? (stats.sum / stats.count).toFixed(1) : 'N/A';
      return {
        id: d.id,
        title: d.title || 'Unknown',
        year: d.year || '?',
        img: d.poster_url || 'https://via.placeholder.com/300x450/222/fff?text=No+Poster',
        rating: avg,
        genre: d.drama_genres?.map(g => g.genres.name) || []
      };
    });
    // Filter & sort per section
    let topAiring = dramasWithRating
      .filter(d => d.year >= 2024)
      .sort((a, b) => parseFloat(b.rating || 0) - parseFloat(a.rating || 0))
      .slice(0, 10);
    if (topAiring.length === 0) topAiring = [...dramasWithRating].slice(0, 10);

    const mostPopular = [...dramasWithRating]
      .sort((a, b) => parseFloat(b.rating || 0) - parseFloat(a.rating || 0))
      .slice(0, 10);

    let trending2025 = dramasWithRating
      .filter(d => d.year == 2025)
      .sort((a, b) => parseFloat(b.rating || 0) - parseFloat(a.rating || 0))
      .slice(0, 10);
    if (trending2025.length === 0) trending2025 = [...dramasWithRating].filter(d => d.year >= 2024).slice(0, 10);

    let upcoming = dramasWithRating
      .filter(d => d.year >= 2025)
      .sort((a, b) => a.year - b.year)
      .slice(0, 10);
    if (upcoming.length === 0) upcoming = [...dramasWithRating].slice(0, 10);

    const dramaSections = {
      "top-airing": topAiring,
      "most-popular": mostPopular,
      "trending-2025": trending2025,
      "upcoming": upcoming
    };

    renderAll(dramaSections);
  }

  document.addEventListener('DOMContentLoaded', fetchHomeDramas);
}

  function renderAll(dramas) {
    const renderGrid = (id, items) => {
      const grid = document.getElementById(id);
      if (!grid) return;
      grid.innerHTML = items.length > 0 
        ? items.map(createCard).join('') 
        : '<p style="color:#aaa;text-align:center;padding:2rem;">Tidak ada data.</p>';
    };

    renderGrid("top-airing", dramas["top-airing"]);
    renderGrid("most-popular", dramas["most-popular"]);
    renderGrid("trending-2025", dramas["trending-2025"]);
    renderGrid("upcoming", dramas["upcoming"]);

    async function updateHomeWatchlistButtons() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    document.querySelectorAll('.home-watchlist-btn').forEach(btn => {
      btn.textContent = '+';
      btn.classList.remove('added');
    });
    return;
  }

  const { data: items } = await supabase
    .from('watchlist')
    .select('drama_id')
    .eq('user_id', user.id);

  const watchedIds = new Set(items?.map(i => i.drama_id) || []);

  document.querySelectorAll('.home-watchlist-btn').forEach(btn => {
    const id = parseInt(btn.dataset.dramaId);
    const isAdded = watchedIds.has(id);

    if (isAdded) {
      btn.textContent = '✓';
      btn.classList.add('added');
      btn.style.background = '#fd0e0eff';
      btn.style.transform = 'scale(1.2)';
    } else {
      btn.textContent = '+';
      btn.classList.remove('added');
      btn.style.background = '';
      btn.style.transform = '';
    }
  });
}

// Jalankan setelah render grid & setiap login/logout
if (typeof renderAll === 'function') {
  const oldRenderAll = renderAll;
  renderAll = function(dramas) {
    oldRenderAll(dramas);
    updateHomeWatchlistButtons();
  };
}

// Jalankan saat auth berubah
supabase.auth.onAuthStateChange(() => {
  setTimeout(updateHomeWatchlistButtons, 300);
});

    // Scroll buttons
    document.querySelectorAll('.scroll-btn').forEach(btn => {
      btn.onclick = () => {
        const grid = btn.closest('section')?.querySelector('.drama-grid-horizontal');
        if (grid) grid.scrollBy({ left: btn.classList.contains('left-btn') ? -400 : 400, behavior: 'smooth' });
      };
    });

    // Watchlist buttons aktif
    if (typeof initWatchlistButtons === 'function') initWatchlistButtons();
  }

  document.addEventListener('DOMContentLoaded', fetchHomeDramas);


document.addEventListener('DOMContentLoaded', () => {
  const currentPath = location.pathname.toLowerCase().split('/').pop() || 'index.html';

  document.querySelectorAll('.nav-links a').forEach(link => {
    link.classList.remove('active');
    const linkHref = link.getAttribute('href').toLowerCase().split('/').pop() || 'index.html';

    if (linkHref === currentPath ||
        (['index.html', ''].includes(linkHref) && ['index.html', ''].includes(currentPath)) ||
        (linkHref === 'drama.html' && currentPath === 'drama.html')) {
      link.classList.add('active');
    }
  });
});

// Dropdown user
document.addEventListener('DOMContentLoaded', () => {
  const userBtn = document.getElementById('user-btn');
  const dropdown = document.getElementById('user-dropdown');
  if (userBtn && dropdown) {
    userBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      dropdown.classList.toggle('show');
    });
    document.addEventListener('click', () => dropdown.classList.remove('show'));
  }
});

// Page fade-in
document.addEventListener('DOMContentLoaded', () => {
  document.body.classList.add('show');
});

// Watchlist buttons
if (typeof initWatchlistButtons === 'function') {
  document.addEventListener('DOMContentLoaded', initWatchlistButtons);
  supabase.auth.onAuthStateChange(() => setTimeout(initWatchlistButtons, 200));
}
