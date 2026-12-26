console.log("auth.js dimuat");

let isAdminChecked = false;

// FUNGSI UTAMA: UPDATE UI
async function updateUI(user) {
  const userDropdown = document.getElementById("user-dropdown");

  if (user) {
    document.querySelectorAll('a[href*="login.html"], a[href*="register.html"]')
      .forEach(el => el.style.display = "none");

    const logoutBtn = document.getElementById("logout-link");
    if (logoutBtn) logoutBtn.style.display = "block";

    document.querySelectorAll(".watchlist-btn").forEach(btn => {
      btn.href = "watchlist.html";
      btn.classList.remove("need-login");
    });

    if (userDropdown) {
      let profileLink = document.getElementById("profile-link");
      if (!profileLink) {
        profileLink = document.createElement("a");
        profileLink.id = "profile-link";
        profileLink.href = "profile.html";
        profileLink.innerHTML = "👤 Profil Saya";
        userDropdown.insertBefore(profileLink, logoutBtn || userDropdown.firstChild);
      }
      profileLink.style.display = "block";

      let watchlistLink = document.getElementById("dropdown-watchlist-link");
      if (!watchlistLink) {
        watchlistLink = document.createElement("a");
        watchlistLink.id = "dropdown-watchlist-link";
        watchlistLink.href = "watchlist.html";
        watchlistLink.innerHTML = "📋 Watchlist";
        userDropdown.insertBefore(watchlistLink, logoutBtn || userDropdown.firstChild);
      }
      watchlistLink.style.display = "block";
    }

    const userBtn = document.getElementById("user-btn");
    if (userBtn) {
      const avatarSrc = user.avatar || "assets/img/Avatar.jpg";
      userBtn.classList.add("has-avatar");
      userBtn.innerHTML = `<img src="${avatarSrc}" alt="Avatar" onerror="this.onerror=null;this.src='assets/img/Avatar.jpg';" />`;
    }

    if (userDropdown && (user.role === "admin" || user.email === "admin@klist.com")) {
      let adminLink = document.getElementById("admin-link");
      if (!adminLink) {
        adminLink = document.createElement("a");
        adminLink.id = "admin-link";
        adminLink.href = "admin.html";
        adminLink.innerHTML = "⚙️ Admin Panel";
        userDropdown.insertBefore(adminLink, logoutBtn || userDropdown.firstChild);
      }
      adminLink.style.display = "block";
    } else {
      const adminLink = document.getElementById("admin-link");
      if (adminLink) adminLink.remove();
    }

  // JIKA USER LOGOUT / BELUM LOGIN
  } else {
    const userBtn = document.getElementById("user-btn");
    if (userBtn) {
      userBtn.classList.remove("has-avatar");
      userBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" width="20" height="20"><path stroke-linecap="round" stroke-linejoin="round" d="M17.982 18.725A7.488 7.488 0 0 0 12 15.75a7.488 7.488 0 0 0-5.982 2.975m11.963 0a9 9 0 1 0-11.963 0m11.963 0A8.966 8.966 0 0 1 12 21a8.966 8.966 0 0 1-5.982-2.275M15 9.75a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" /></svg>`;
    }
    document.querySelectorAll('a[href*="login.html"], a[href*="register.html"]')
      .forEach(el => el.style.display = "block");

    const logoutBtn = document.getElementById("logout-link");
    if (logoutBtn) logoutBtn.style.display = "none";

    const profileLink = document.getElementById("profile-link");
    if (profileLink) profileLink.style.display = "none";

    const watchlistLink = document.getElementById("dropdown-watchlist-link");
    if (watchlistLink) watchlistLink.style.display = "none";

    const adminLink = document.getElementById("admin-link");
    if (adminLink) adminLink.remove();
  }
}


supabase.auth.onAuthStateChange((event, session) => {
  console.log("Auth Event:", event);
  updateUI(session?.user || null);
});


(async () => {
  const { data: { session } } = await supabase.auth.getSession();
  updateUI(session?.user || null);
})();

// LOGOUT
document.addEventListener("click", async (e) => {
  if (e.target && e.target.id === "logout-link") {
    e.preventDefault();
    const { error } = await supabase.auth.signOut();
    if (!error) location.href = "login.html";
  }
});

// PWA Service Worker Registration
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}
