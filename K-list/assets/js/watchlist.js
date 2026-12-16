// K-List Universal Watchlist Handler
// Allows adding/updating status (Watching, Watched/Completed, Want to Watch, Stalled, Dropped) anywhere!

(function () {
  const STATUS_OPTIONS = [
    { key: 'watching', label: 'Watching', sub: 'Sedang Ditonton', dot: 'dot-watching' },
    { key: 'completed', label: 'Watched', sub: 'Selesai Ditonton', dot: 'dot-completed' },
    { key: 'planning', label: 'Want to Watch', sub: 'Ingin Ditonton', dot: 'dot-planning' },
    { key: 'stalled', label: 'Stalled', sub: 'Ditunda', dot: 'dot-stalled' },
    { key: 'dropped', label: 'Dropped', sub: 'Didrop', dot: 'dot-dropped' }
  ];

  const STATUS_CLASSES = ['status-watching', 'status-completed', 'status-planning', 'status-stalled', 'status-dropped'];

  const CHECK_ICON_SM = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
  const CHECK_ICON_XS = '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

  // 1. Toast Notification Utility
  function showWatchlistToast(title, message, type = 'success') {
    let container = document.getElementById('klist-toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'klist-toast-container';
      container.className = 'klist-toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `klist-toast toast-${type}`;
    toast.innerHTML = `
      <div class="klist-toast-content">
        <div class="klist-toast-title">${title}</div>
        <div class="klist-toast-msg">${message}</div>
      </div>
      <a href="watchlist.html" class="klist-toast-link">Buka Watchlist →</a>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(15px)';
      setTimeout(() => toast.remove(), 350);
    }, 3200);
  }

  // 2. Close active popover
  function closeStatusPopover() {
    const existing = document.getElementById('klist-status-popover');
    if (existing) existing.remove();
  }

  // 3. Update all buttons matching drama IDs on the page
  async function updateAllButtonsState() {
    const user = (typeof db !== 'undefined' && db.getUser) ? db.getUser() : null;
    const allBtns = document.querySelectorAll('button[data-drama-id]');
    if (allBtns.length === 0) return;

    if (!user) {
      allBtns.forEach(btn => {
        if (btn.classList.contains('no-auto-state')) return;
        btn.classList.remove('added', ...STATUS_CLASSES);
        if (btn.classList.contains('btn-hero-watchlist')) {
          btn.textContent = '+ Tambah ke Watchlist';
        } else {
          btn.textContent = '+';
        }
        btn.title = 'Login untuk menambahkan ke Watchlist';
      });
      return;
    }

    try {
      const items = await db.getWatchlist(user.id);
      const itemMap = new Map();
      (items || []).forEach(w => {
        itemMap.set(parseInt(w.drama_id, 10), w);
      });

      allBtns.forEach(btn => {
        if (btn.classList.contains('no-auto-state')) return;
        const id = parseInt(btn.dataset.dramaId, 10);
        const item = itemMap.get(id);

        btn.classList.remove('added', ...STATUS_CLASSES);

        if (item) {
          const st = (item.status || 'watching').toLowerCase();
          const opt = STATUS_OPTIONS.find(o => o.key === st) || STATUS_OPTIONS[0];
          btn.classList.add('added', `status-${st}`);
          if (btn.classList.contains('btn-hero-watchlist')) {
            btn.innerHTML = `${CHECK_ICON_SM} <span>${opt.label}</span>`;
          } else {
            btn.innerHTML = CHECK_ICON_SM;
          }
          btn.title = `${opt.label} (${opt.sub}) — Klik untuk ubah`;
        } else {
          if (btn.classList.contains('btn-hero-watchlist')) {
            btn.textContent = '+ Tambah ke Watchlist';
          } else {
            btn.textContent = '+';
          }
          btn.title = 'Tambah ke Watchlist';
        }
      });
    } catch (e) {
      console.error('Failed to sync watchlist buttons:', e);
    }
  }

  // 4. Open Quick Status Popover anchored to clicked button
  async function openStatusPopover(btn, dramaId, user) {
    // Toggle off if clicking the same button while popover is open
    const existing = document.getElementById('klist-status-popover');
    if (existing && existing.dataset.anchorDramaId === String(dramaId) && existing._anchorBtn === btn) {
      closeStatusPopover();
      return;
    }
    closeStatusPopover();

    const allDramas = window.KLIST_DATA?.dramas || [];
    const drama = allDramas.find(d => d.id === dramaId) || {};
    const dramaTitle = drama.title || `Drama #${dramaId}`;

    const currentItem = await db.getWatchlistItem(dramaId, user.id);
    const currentStatus = currentItem ? (currentItem.status || 'watching').toLowerCase() : null;
    const currentScore = currentItem ? parseInt(currentItem.score || 0, 10) : 0;
    let currentEp = currentItem ? parseInt(currentItem.progress || 0, 10) : 0;
    const totalEps = currentItem ? parseInt(currentItem.total_episodes || 16, 10) : 16;

    const popover = document.createElement('div');
    popover.id = 'klist-status-popover';
    popover.className = 'klist-status-popover';
    popover.dataset.anchorDramaId = String(dramaId);
    popover._anchorBtn = btn;

    const optionsHtml = STATUS_OPTIONS.map(opt => {
      const isActive = currentStatus === opt.key;
      return `
        <button type="button" class="klist-popover-option ${isActive ? 'active' : ''}" data-status-pick="${opt.key}">
          <span class="klist-status-dot ${opt.dot}"></span>
          <span>${opt.label}</span>
          ${isActive ? `<span class="klist-popover-check">${CHECK_ICON_XS}</span>` : ''}
        </button>
      `;
    }).join('');

    const scoreOptionsHtml = [0, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map(s => {
      const label = s === 0 ? '− Nilai −' : `★ ${s}`;
      return `<option value="${s}" ${currentScore === s ? 'selected' : ''}>${label}</option>`;
    }).join('');

    popover.innerHTML = `
      <div class="klist-popover-header">
        <div class="klist-popover-title" title="${dramaTitle}">${dramaTitle}</div>
        <div class="klist-popover-subtitle">${currentItem ? 'Ubah status, episode, atau skor' : 'Pilih status untuk menambahkan'}</div>
      </div>
      <div class="klist-popover-list">
        ${optionsHtml}
      </div>
      <div class="klist-popover-divider"></div>
      <div class="klist-popover-ep">
        <label>Episode</label>
        <div class="klist-popover-ep-ctrl">
          <button type="button" class="klist-ep-btn" id="klist-popover-ep-dec">−</button>
          <span class="klist-ep-val"><strong id="klist-popover-ep-num">${currentEp}</strong>/${totalEps}</span>
          <button type="button" class="klist-ep-btn" id="klist-popover-ep-inc">+</button>
        </div>
      </div>
      <div class="klist-popover-score">
        <label>Skor Pribadi</label>
        <select id="klist-popover-score-select">
          ${scoreOptionsHtml}
        </select>
      </div>
      ${currentItem ? `<button type="button" class="klist-popover-remove" id="klist-popover-remove">Hapus dari Watchlist</button>` : ''}
    `;

    document.documentElement.appendChild(popover);

    // Position popover near button: stay anchored near the clicked card without jumping far above
    const rect = btn.getBoundingClientRect();
    const popRect = popover.getBoundingClientRect();
    const pad = 12;
    const minTop = 78;

    const maxTop = Math.max(minTop, window.innerHeight - popRect.height - pad);
    let top = rect.bottom + 8;
    if (top > maxTop) {
      top = maxTop;
    }
    top = Math.max(minTop, top);

    let left = rect.right - popRect.width;
    if (left < pad) left = rect.left;
    if (left + popRect.width > window.innerWidth - pad) {
      left = window.innerWidth - popRect.width - pad;
    }

    popover.style.top = `${top}px`;
    popover.style.left = `${left}px`;
    popover._openScrollY = window.scrollY;

    // Prevent clicks inside popover from closing immediately or bubbling to card
    popover.addEventListener('click', (ev) => ev.stopPropagation());
    popover.addEventListener('mousedown', (ev) => ev.stopPropagation());

    // Status option click
    popover.querySelectorAll('[data-status-pick]').forEach(optBtn => {
      optBtn.onclick = async () => {
        const pickedStatus = optBtn.dataset.statusPick;
        const scoreSel = document.getElementById('klist-popover-score-select');
        const pickedScore = scoreSel ? parseInt(scoreSel.value, 10) : currentScore;
        let progress = currentEp;
        if (pickedStatus === 'completed' && progress === 0) {
          progress = totalEps;
        }

        await db.setWatchlistStatus({
          dramaId,
          userId: user.id,
          status: pickedStatus,
          score: pickedScore,
          progress,
          total_episodes: totalEps
        });

        const optInfo = STATUS_OPTIONS.find(o => o.key === pickedStatus);
        closeStatusPopover();
        await updateAllButtonsState();
        showWatchlistToast(`✓ ${optInfo?.label || pickedStatus}`, `"${dramaTitle}" disimpan ke status ${optInfo?.label || pickedStatus}.`, 'success');
      };
    });

    // Episode +/- buttons inside popover
    const handleEpDelta = async (delta) => {
      if (!currentItem) {
        currentEp = Math.max(0, Math.min(currentEp + delta, totalEps));
        await db.setWatchlistStatus({
          dramaId,
          userId: user.id,
          status: currentEp === totalEps ? 'completed' : 'watching',
          score: parseInt(document.getElementById('klist-popover-score-select')?.value || '0', 10),
          progress: currentEp,
          total_episodes: totalEps
        });
      } else {
        const updated = await db.updateWatchlistProgress(dramaId, user.id, delta);
        if (updated) currentEp = updated.progress;
      }
      const epNumEl = document.getElementById('klist-popover-ep-num');
      if (epNumEl) epNumEl.textContent = currentEp;
      await updateAllButtonsState();
    };

    document.getElementById('klist-popover-ep-dec')?.addEventListener('click', () => handleEpDelta(-1));
    document.getElementById('klist-popover-ep-inc')?.addEventListener('click', () => handleEpDelta(1));

    // Score dropdown change
    const scoreSel = document.getElementById('klist-popover-score-select');
    if (scoreSel) {
      scoreSel.onchange = async () => {
        const pickedScore = parseInt(scoreSel.value, 10);
        const statusToSave = currentStatus || 'watching';
        const totalEps = currentItem?.total_episodes || 16;
        let progress = currentItem?.progress || 0;
        if (statusToSave === 'completed' && progress === 0) progress = totalEps;

        await db.setWatchlistStatus({
          dramaId,
          userId: user.id,
          status: statusToSave,
          score: pickedScore,
          progress,
          total_episodes: totalEps
        });

        await updateAllButtonsState();
        showWatchlistToast('★ Skor Disimpan', `"${dramaTitle}" diberi skor ${pickedScore}/10.`, 'success');
      };
    }

    // Remove button click
    const removeBtn = document.getElementById('klist-popover-remove');
    if (removeBtn) {
      removeBtn.onclick = async () => {
        await db.removeFromWatchlist(dramaId, user.id);
        closeStatusPopover();
        await updateAllButtonsState();
        showWatchlistToast('Dihapus dari Watchlist', `"${dramaTitle}" telah dihapus dari daftarmu.`, 'removed');
      };
    }
  }

  // 5. Global Event Delegation: Click on any button[data-drama-id]
  document.addEventListener('click', async (e) => {
    const insidePopover = e.target.closest('#klist-status-popover');
    if (insidePopover) return;

    const btn = e.target.closest('button[data-drama-id]');
    if (!btn || btn.classList.contains('no-auto-click')) {
      closeStatusPopover();
      return;
    }

    // Do not interfere if user is clicking on remove-btn in watchlist.html
    if (btn.classList.contains('remove-btn') && location.pathname.includes('watchlist.html')) return;

    e.preventDefault();
    e.stopPropagation();

    const user = (typeof db !== 'undefined' && db.getUser) ? db.getUser() : null;
    if (!user) {
      showWatchlistToast('Perlu Login', 'Silakan login terlebih dahulu untuk menyimpan watchlist kamu!', 'removed');
      if (await klistConfirm('Kamu belum login. Mau login sekarang untuk menyimpan daftar tontonan?', { title: 'Perlu Login', confirmText: 'Login Sekarang', variant: 'info' })) {
        location.href = 'login.html';
      }
      return;
    }

    const dramaId = parseInt(btn.dataset.dramaId, 10);
    if (!dramaId) return;

    await openStatusPopover(btn, dramaId, user);
  });

  // Close popover only on significant scroll (> 50px) or Escape key
  window.addEventListener('scroll', () => {
    const pop = document.getElementById('klist-status-popover');
    if (pop && Math.abs(window.scrollY - (pop._openScrollY || 0)) > 50) {
      closeStatusPopover();
    }
  }, { passive: true });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeStatusPopover();
  });

  // 6. Lifecycle Listeners
  window.initWatchlistButtons = updateAllButtonsState;
  window.showWatchlistToast = showWatchlistToast;

  document.addEventListener('DOMContentLoaded', updateAllButtonsState);

  if (typeof supabase !== 'undefined' && supabase.auth) {
    supabase.auth.onAuthStateChange(() => {
      setTimeout(updateAllButtonsState, 200);
    });
  }

  window.addEventListener('pageshow', updateAllButtonsState);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') updateAllButtonsState();
  });
})();
