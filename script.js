(() => {
  const STORAGE_KEYS = {
    USERS: "sp_green_users_v1",
    SESSION: "sp_green_session_v1",
    PROFILES: "sp_green_profiles_v1"
  };

  const DEFAULT_AVATAR = "https://placehold.co/160x160/dcfce7/14532d?text=Foto";
  const MAX_FILE_SIZE_BYTES = 1.5 * 1024 * 1024; // Batas aman 1.5 MB untuk localStorage

  const state = {
    users: [],
    session: null,
    profiles: [],
    currentRoute: "home",
    selectedProfileId: null,
    draftSkills: [],
    draftPhotoData: "",
    draftCertData: "",
    draftCertName: "",
    draftPortfolioData: "",
    draftPortfolioName: ""
  };

  // Utilitas penyimpanan & keamanan dasar
  const loadJSON = (key, fallback) => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  };

  const saveJSON = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      showToast("Penyimpanan browser penuh. Gunakan gambar berukuran lebih kecil (< 500 KB).");
      return false;
    }
  };

  const escapeHTML = (str = "") =>
    String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const showToast = (msg) => {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => toast.classList.remove("show"), 3200);
  };

  // Inisialisasi data awal
  const initState = () => {
    state.users = loadJSON(STORAGE_KEYS.USERS, []);
    state.session = loadJSON(STORAGE_KEYS.SESSION, null);
    state.profiles = loadJSON(STORAGE_KEYS.PROFILES, []);

    const yearEl = document.getElementById("footer-year");
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());
  };

  // Navigasi halaman
  const navigateTo = (route, profileId = null) => {
    state.currentRoute = route;
    if (profileId) state.selectedProfileId = profileId;

    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    const targetView = document.getElementById(`view-${route}`);
    if (targetView) targetView.classList.add("active");

    document.querySelectorAll(".nav-link").forEach((link) => {
      link.classList.toggle("active", link.dataset.route === route);
    });

    const navMenu = document.getElementById("nav-menu");
    const navToggle = document.getElementById("nav-toggle");
    if (navMenu && navMenu.classList.contains("open")) {
      navMenu.classList.remove("open");
      navToggle?.setAttribute("aria-expanded", "false");
    }

    if (route === "home") renderHome();
    if (route === "directory") {
      populateFilterOptions();
      renderDirectory();
    }
    if (route === "editor") renderEditorAccess();
    if (route === "detail") renderProfileDetail(state.selectedProfileId);

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Render status autentikasi
  const renderAuthUI = () => {
    const loggedOutBox = document.getElementById("auth-controls");
    const loggedInBox = document.getElementById("user-controls");
    const badge = document.getElementById("active-user-badge");

    if (state.session) {
      loggedOutBox?.classList.add("hidden");
      loggedInBox?.classList.remove("hidden");
      if (badge) badge.textContent = state.session.name || state.session.email;
    } else {
      loggedOutBox?.classList.remove("hidden");
      loggedInBox?.classList.add("hidden");
    }
  };

  // Modal Autentikasi
  const openAuthModal = (mode = "login") => {
    const modal = document.getElementById("auth-modal");
    const tabLogin = document.getElementById("tab-login");
    const tabReg = document.getElementById("tab-register");
    const formLogin = document.getElementById("login-form");
    const formReg = document.getElementById("register-form");

    const loginErr = document.getElementById("login-err");
    const regErr = document.getElementById("reg-err");
    if (loginErr) loginErr.textContent = "";
    if (regErr) regErr.textContent = "";

    const isLogin = mode === "login";
    tabLogin?.classList.toggle("active", isLogin);
    tabReg?.classList.toggle("active", !isLogin);
    formLogin?.classList.toggle("hidden", !isLogin);
    formReg?.classList.toggle("hidden", isLogin);

    modal?.classList.add("open");
    modal?.setAttribute("aria-hidden", "false");
  };

  const closeAuthModal = () => {
    const modal = document.getElementById("auth-modal");
    modal?.classList.remove("open");
    modal?.setAttribute("aria-hidden", "true");
  };

  // Registrasi & Login
  const handleRegister = (e) => {
    e.preventDefault();
    const nameEl = document.getElementById("reg-name");
    const emailEl = document.getElementById("reg-email");
    const passEl = document.getElementById("reg-password");
    const errEl = document.getElementById("reg-err");

    const name = nameEl.value.trim();
    const email = emailEl.value.trim().toLowerCase();
    const password = passEl.value;
    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

    if (!name || !emailValid || password.length < 6) {
      errEl.textContent = "Isi nama lengkap, email valid, dan kata sandi minimal 6 karakter.";
      return;
    }
    if (state.users.some((u) => u.email === email)) {
      errEl.textContent = "Email sudah terdaftar. Silakan masuk.";
      return;
    }

    const newUser = {
      id: `usr_${Date.now()}`,
      name,
      email,
      password
    };
    state.users.push(newUser);
    saveJSON(STORAGE_KEYS.USERS, state.users);

    state.session = { userId: newUser.id, name: newUser.name, email: newUser.email };
    saveJSON(STORAGE_KEYS.SESSION, state.session);

    errEl.textContent = "";
    e.target.reset();
    closeAuthModal();
    renderAuthUI();
    showToast("Registrasi berhasil. Selamat datang di StudentProfile!");
    if (state.currentRoute === "editor") renderEditorAccess();
  };

  const handleLogin = (e) => {
    e.preventDefault();
    const email = document.getElementById("login-email").value.trim().toLowerCase();
    const password = document.getElementById("login-password").value;
    const errEl = document.getElementById("login-err");

    const user = state.users.find((u) => u.email === email && u.password === password);
    if (!user) {
      errEl.textContent = "Email atau kata sandi tidak sesuai.";
      return;
    }

    state.session = { userId: user.id, name: user.name, email: user.email };
    saveJSON(STORAGE_KEYS.SESSION, state.session);
    errEl.textContent = "";
    e.target.reset();
    closeAuthModal();
    renderAuthUI();
    showToast(`Berhasil masuk sebagai ${user.name}.`);
    if (state.currentRoute === "editor") renderEditorAccess();
  };

  const handleLogout = () => {
    state.session = null;
    localStorage.removeItem(STORAGE_KEYS.SESSION);
    renderAuthUI();
    showToast("Anda telah keluar dari akun.");
    if (state.currentRoute === "editor") renderEditorAccess();
    if (state.currentRoute === "detail") renderProfileDetail(state.selectedProfileId);
  };

  // Render Home & Statistik
  const renderHome = () => {
    const published = state.profiles.filter((p) => p.isPublished);
    const universities = new Set(
      published.map((p) => (p.university || "").trim().toLowerCase()).filter(Boolean)
    );

    const totalStudentsEl = document.getElementById("stat-total-students");
    const totalUnivEl = document.getElementById("stat-total-universities");
    const totalPubEl = document.getElementById("stat-total-published");

    if (totalStudentsEl) totalStudentsEl.textContent = String(state.profiles.length);
    if (totalUnivEl) totalUnivEl.textContent = String(universities.size);
    if (totalPubEl) totalPubEl.textContent = String(published.length);

    const latestGrid = document.getElementById("latest-profiles-grid");
    if (!latestGrid) return;

    const latestThree = [...published]
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      .slice(0, 3);

    if (!latestThree.length) {
      latestGrid.innerHTML = `
        <div class="student-card">
          <p class="student-bio">Belum ada profil mahasiswa yang dipublikasikan. Masuk dan buat profil pertama Anda melalui menu <strong>Buat Profil</strong>.</p>
        </div>`;
      return;
    }

    latestGrid.innerHTML = latestThree.map(renderStudentCardHTML).join("");
  };

  // Kartu mahasiswa
  const renderStudentCardHTML = (p) => {
    const isOwner = state.session && p.ownerId === state.session.userId;
    const statusBadge = p.isPublished
      ? `<span class="status-badge status-pub">Dipublikasikan</span>`
      : `<span class="status-badge status-draft">Draf</span>`;

    return `
      <article class="student-card">
        <div class="student-card-top">
          <img src="${p.photoData || DEFAULT_AVATAR}" alt="Foto ${escapeHTML(p.fullName)}" class="student-avatar" />
          <div>
            <h3 class="student-name">${escapeHTML(p.fullName)}</h3>
            <div class="student-nim">NIM: ${escapeHTML(p.nim)}</div>
          </div>
        </div>
        <div class="student-meta">
          <div><i class="fa-solid fa-university"></i> ${escapeHTML(p.university)}</div>
          <div><i class="fa-solid fa-book"></i> ${escapeHTML(p.major)} • Angkatan ${escapeHTML(p.batch)}</div>
        </div>
        <p class="student-bio">${escapeHTML(p.bio)}</p>
        <div class="student-card-footer">
          ${isOwner ? statusBadge : `<span></span>`}
          <button type="button" class="btn btn-outline btn-sm" data-view-profile="${escapeHTML(p.id)}">
            Lihat Profil
          </button>
        </div>
      </article>
    `;
  };

  // Direktori, Filter & Pencarian
  const populateFilterOptions = () => {
    const published = state.profiles.filter((p) => p.isPublished);
    const univSelect = document.getElementById("filter-university");
    const majorSelect = document.getElementById("filter-major");
    const batchSelect = document.getElementById("filter-batch");
    if (!univSelect || !majorSelect || !batchSelect) return;

    const prevUniv = univSelect.value;
    const prevMajor = majorSelect.value;
    const prevBatch = batchSelect.value;

    const univs = [...new Set(published.map((p) => p.university).filter(Boolean))].sort();
    const majors = [...new Set(published.map((p) => p.major).filter(Boolean))].sort();
    const batches = [...new Set(published.map((p) => String(p.batch)).filter(Boolean))].sort();

    univSelect.innerHTML =
      `<option value="">Semua Universitas</option>` +
      univs.map((u) => `<option value="${escapeHTML(u)}">${escapeHTML(u)}</option>`).join("");
    majorSelect.innerHTML =
      `<option value="">Semua Program Studi</option>` +
      majors.map((m) => `<option value="${escapeHTML(m)}">${escapeHTML(m)}</option>`).join("");
    batchSelect.innerHTML =
      `<option value="">Semua Angkatan</option>` +
      batches.map((b) => `<option value="${escapeHTML(b)}">Angkatan ${escapeHTML(b)}</option>`).join("");

    univSelect.value = prevUniv;
    majorSelect.value = prevMajor;
    batchSelect.value = prevBatch;
  };

  const renderDirectory = () => {
    const query = (document.getElementById("search-name-input")?.value || "").trim().toLowerCase();
    const univ = document.getElementById("filter-university")?.value || "";
    const major = document.getElementById("filter-major")?.value || "";
    const batch = document.getElementById("filter-batch")?.value || "";
    const sortBy = document.getElementById("sort-profiles")?.value || "newest";

    let list = state.profiles.filter((p) => {
      if (!p.isPublished) return false;
      if (univ && p.university !== univ) return false;
      if (major && p.major !== major) return false;
      if (batch && String(p.batch) !== batch) return false;
      if (query) {
        const hay = `${p.fullName} ${p.nim} ${p.university} ${p.major} ${(p.skills || []).join(" ")}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    if (sortBy === "newest") {
      list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    } else if (sortBy === "name-asc") {
      list.sort((a, b) => a.fullName.localeCompare(b.fullName, "id"));
    } else if (sortBy === "name-desc") {
      list.sort((a, b) => b.fullName.localeCompare(a.fullName, "id"));
    }

    const countEl = document.getElementById("directory-result-count");
    if (countEl) {
      countEl.textContent = `Menampilkan ${list.length} profil mahasiswa yang dipublikasikan.`;
    }

    const grid = document.getElementById("directory-profiles-grid");
    if (!grid) return;

    if (!list.length) {
      grid.innerHTML = `<div class="student-card"><p class="student-bio">Tidak ada profil mahasiswa yang cocok dengan kriteria pencarian atau filter.</p></div>`;
      return;
    }

    grid.innerHTML = list.map(renderStudentCardHTML).join("");
  };

  // Editor Buat / Edit Profil
  const renderSkillsChips = () => {
    const container = document.getElementById("skills-tags-list");
    if (!container) return;

    container.innerHTML = state.draftSkills
      .map(
        (sk, idx) => `
        <span class="tag-chip">
          ${escapeHTML(sk)}
          <button type="button" data-remove-skill="${idx}" aria-label="Hapus keahlian ${escapeHTML(sk)}">&times;</button>
        </span>`
      )
      .join("");
  };

  const clearValidationErrors = () => {
    document.querySelectorAll("#profile-form .err").forEach((el) => {
      el.textContent = "";
    });
  };

  const fillEditorForm = (profile) => {
    clearValidationErrors();

    document.getElementById("profile-id").value = profile ? profile.id : "";
    document.getElementById("field-is-published").checked = profile ? Boolean(profile.isPublished) : true;
    document.getElementById("field-show-email").checked = profile ? Boolean(profile.showEmail) : false;
    document.getElementById("field-show-phone").checked = profile ? Boolean(profile.showPhone) : false;
    document.getElementById("field-show-address").checked = profile ? Boolean(profile.showAddress) : false;

    state.draftPhotoData = profile?.photoData || "";
    state.draftCertData = profile?.certData || "";
    state.draftCertName = profile?.certName || "";
    state.draftPortfolioData = profile?.portfolioData || "";
    state.draftPortfolioName = profile?.portfolioName || "";
    state.draftSkills = profile?.skills ? [...profile.skills] : [];

    document.getElementById("avatar-preview").src = state.draftPhotoData || DEFAULT_AVATAR;
    document.getElementById("field-photo-file").value = "";
    document.getElementById("field-cert-file").value = "";
    document.getElementById("field-portfolio-file").value = "";

    document.getElementById("field-fullname").value = profile?.fullName || state.session?.name || "";
    document.getElementById("field-birthplace").value = profile?.birthPlace || "";
    document.getElementById("field-birthdate").value = profile?.birthDate || "";
    document.getElementById("field-gender").value = profile?.gender || "";
    document.getElementById("field-email").value = profile?.email || state.session?.email || "";
    document.getElementById("field-phone").value = profile?.phone || "";
    document.getElementById("field-address").value = profile?.address || "";

    document.getElementById("field-nim").value = profile?.nim || "";
    document.getElementById("field-university").value = profile?.university || "";
    document.getElementById("field-faculty").value = profile?.faculty || "";
    document.getElementById("field-major").value = profile?.major || "";
    document.getElementById("field-semester").value = profile?.semester || "";
    document.getElementById("field-batch").value = profile?.batch || "";

    document.getElementById("field-bio").value = profile?.bio || "";
    document.getElementById("field-hobbies").value = (profile?.hobbies || []).join(", ");
    document.getElementById("field-interests").value = (profile?.interests || []).join(", ");
    document.getElementById("field-education").value = profile?.education || "";
    document.getElementById("field-organization").value = profile?.organization || "";
    document.getElementById("field-achievements").value = profile?.achievements || "";
    document.getElementById("field-cert-title").value = profile?.certTitle || "";
    document.getElementById("field-portfolio-title").value = profile?.portfolioTitle || "";
    document.getElementById("field-portfolio-desc").value = profile?.portfolioDesc || "";

    renderSkillsChips();

    const deleteBtn = document.getElementById("delete-profile-btn");
    const heading = document.getElementById("editor-heading");
    const tag = document.getElementById("editor-mode-tag");

    if (profile) {
      heading.textContent = "Edit Profil Mahasiswa";
      tag.textContent = "Kelola Profil Saya";
      deleteBtn.classList.remove("hidden");
    } else {
      heading.textContent = "Buat Profil Mahasiswa";
      tag.textContent = "Formulir Profil";
      deleteBtn.classList.add("hidden");
    }
  };

  const renderEditorAccess = () => {
    const notice = document.getElementById("editor-auth-notice");
    const form = document.getElementById("profile-form");
    if (!notice || !form) return;

    if (!state.session) {
      notice.classList.remove("hidden");
      form.classList.add("hidden");
      return;
    }

    notice.classList.add("hidden");
    form.classList.remove("hidden");

    const existing = state.profiles.find((p) => p.ownerId === state.session.userId) || null;
    fillEditorForm(existing);
  };

  const validateProfileForm = () => {
    const fields = [
      { id: "field-fullname", errId: "err-fullname", msg: "Nama lengkap wajib diisi." },
      { id: "field-birthplace", errId: "err-birthplace", msg: "Tempat lahir wajib diisi." },
      { id: "field-birthdate", errId: "err-birthdate", msg: "Tanggal lahir wajib diisi." },
      { id: "field-gender", errId: "err-gender", msg: "Jenis kelamin wajib dipilih." },
      { id: "field-email", errId: "err-email", msg: "Email wajib diisi." },
      { id: "field-phone", errId: "err-phone", msg: "Nomor telepon wajib diisi." },
      { id: "field-address", errId: "err-address", msg: "Alamat wajib diisi." },
      { id: "field-nim", errId: "err-nim", msg: "NIM wajib diisi." },
      { id: "field-university", errId: "err-university", msg: "Nama universitas wajib diisi." },
      { id: "field-faculty", errId: "err-faculty", msg: "Fakultas wajib diisi." },
      { id: "field-major", errId: "err-major", msg: "Program studi wajib diisi." },
      { id: "field-semester", errId: "err-semester", msg: "Semester wajib diisi." },
      { id: "field-batch", errId: "err-batch", msg: "Tahun angkatan wajib diisi." },
      { id: "field-bio", errId: "err-bio", msg: "Deskripsi diri wajib diisi." }
    ];

    let valid = true;
    fields.forEach(({ id, errId, msg }) => {
      const el = document.getElementById(id);
      const errEl = document.getElementById(errId);
      if (!el || !errEl) return;

      if (!el.value.trim()) {
        errEl.textContent = msg;
        valid = false;
      } else {
        errEl.textContent = "";
      }
    });

    const emailEl = document.getElementById("field-email");
    const emailErr = document.getElementById("err-email");
    if (emailEl && emailEl.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailEl.value.trim())) {
      emailErr.textContent = "Format email tidak valid.";
      valid = false;
    }

    return valid;
  };

  const collectFormData = (forcePublish = null) => {
    const existingId = document.getElementById("profile-id").value;
    const existing = state.profiles.find((p) => p.id === existingId);
    const splitCSV = (id) =>
      document
        .getElementById(id)
        .value.split(",")
        .map((s) => s.trim())
        .filter(Boolean);

    const publishFlag =
      typeof forcePublish === "boolean"
        ? forcePublish
        : document.getElementById("field-is-published").checked;

    return {
      id: existing ? existing.id : `prof_${Date.now()}`,
      ownerId: state.session.userId,
      isPublished: publishFlag,
      showEmail: document.getElementById("field-show-email").checked,
      showPhone: document.getElementById("field-show-phone").checked,
      showAddress: document.getElementById("field-show-address").checked,
      photoData: state.draftPhotoData,
      fullName: document.getElementById("field-fullname").value.trim(),
      birthPlace: document.getElementById("field-birthplace").value.trim(),
      birthDate: document.getElementById("field-birthdate").value,
      gender: document.getElementById("field-gender").value,
      email: document.getElementById("field-email").value.trim(),
      phone: document.getElementById("field-phone").value.trim(),
      address: document.getElementById("field-address").value.trim(),
      nim: document.getElementById("field-nim").value.trim(),
      university: document.getElementById("field-university").value.trim(),
      faculty: document.getElementById("field-faculty").value.trim(),
      major: document.getElementById("field-major").value.trim(),
      semester: document.getElementById("field-semester").value.trim(),
      batch: document.getElementById("field-batch").value.trim(),
      bio: document.getElementById("field-bio").value.trim(),
      hobbies: splitCSV("field-hobbies"),
      interests: splitCSV("field-interests"),
      skills: [...state.draftSkills],
      education: document.getElementById("field-education").value.trim(),
      organization: document.getElementById("field-organization").value.trim(),
      achievements: document.getElementById("field-achievements").value.trim(),
      certTitle: document.getElementById("field-cert-title").value.trim(),
      certData: state.draftCertData,
      certName: state.draftCertName,
      portfolioTitle: document.getElementById("field-portfolio-title").value.trim(),
      portfolioDesc: document.getElementById("field-portfolio-desc").value.trim(),
      portfolioData: state.draftPortfolioData,
      portfolioName: state.draftPortfolioName,
      updatedAt: Date.now()
    };
  };

  const persistProfile = (forcePublish = null, toastMsg = "Profil berhasil disimpan.") => {
    if (!state.session) {
      openAuthModal("login");
      return;
    }
    if (!validateProfileForm()) {
      showToast("Periksa kembali kolom wajib yang bertanda bintang (*).");
      return;
    }

    const data = collectFormData(forcePublish);
    document.getElementById("field-is-published").checked = data.isPublished;

    const idx = state.profiles.findIndex((p) => p.ownerId === state.session.userId);
    if (idx >= 0) {
      state.profiles[idx] = data;
    } else {
      state.profiles.push(data);
    }

    if (saveJSON(STORAGE_KEYS.PROFILES, state.profiles)) {
      document.getElementById("profile-id").value = data.id;
      document.getElementById("editor-heading").textContent = "Edit Profil Mahasiswa";
      document.getElementById("editor-mode-tag").textContent = "Kelola Profil Saya";
      document.getElementById("delete-profile-btn").classList.remove("hidden");
      showToast(toastMsg);
    }
  };

  // Render lampiran gambar atau PDF
  const renderAttachmentMarkup = (dataUrl, fileName, altText) => {
    if (!dataUrl) return "";
    if (dataUrl.startsWith("data:image/")) {
      return `<img src="${dataUrl}" alt="${escapeHTML(altText)}" class="doc-preview-img" />`;
    }
    const label = escapeHTML(fileName || "Dokumen Lampiran (PDF)");
    return `<p style="margin-top:8px;"><a href="${dataUrl}" download="${label}" class="btn btn-outline btn-sm"><i class="fa-solid fa-file-arrow-down"></i> Unduh ${label}</a></p>`;
  };

  // Render Detail & Pratinjau Profil
  const buildProfileDetailMarkup = (p, isPreview = false) => {
    const isOwner = state.session && p.ownerId === state.session.userId;

    const contactLines = [];
    if (p.showEmail && p.email) contactLines.push(`Email: ${escapeHTML(p.email)}`);
    if (p.showPhone && p.phone) contactLines.push(`Telepon: ${escapeHTML(p.phone)}`);
    if (p.showAddress && p.address) contactLines.push(`Alamat: ${escapeHTML(p.address)}`);

    const contactText = contactLines.length
      ? contactLines.join("\n")
      : "Kontak pribadi disembunyikan oleh pemilik profil.";

    const skillsHTML = (p.skills || []).length
      ? `<div class="tags-container">${p.skills.map((s) => `<span class="tag-chip">${escapeHTML(s)}</span>`).join("")}</div>`
      : `<p>-</p>`;

    const certAttachment = renderAttachmentMarkup(p.certData, p.certName, "Sertifikat");
    const portAttachment = renderAttachmentMarkup(p.portfolioData, p.portfolioName, "Portofolio");

    const ownerButtons =
      !isPreview && isOwner
        ? `
          <div class="detail-actions">
            <button type="button" class="btn btn-outline btn-sm" id="detail-edit-btn">
              <i class="fa-solid fa-pen"></i> Edit Profil
            </button>
            <button type="button" class="btn btn-danger-outline btn-sm" id="detail-delete-btn" data-delete-id="${escapeHTML(p.id)}">
              <i class="fa-solid fa-trash"></i> Hapus Profil
            </button>
          </div>`
        : "";

    return `
      <div class="detail-card">
        <div class="detail-top">
          <div class="detail-identity">
            <img src="${p.photoData || DEFAULT_AVATAR}" alt="Foto ${escapeHTML(p.fullName)}" class="detail-avatar" />
            <div>
              <h2>${escapeHTML(p.fullName)}</h2>
              <p><strong>NIM:</strong> ${escapeHTML(p.nim)} • <strong>Angkatan:</strong> ${escapeHTML(p.batch)} (Semester ${escapeHTML(p.semester)})</p>
              <p><strong>${escapeHTML(p.major)}</strong> — ${escapeHTML(p.faculty)}, ${escapeHTML(p.university)}</p>
              <p><strong>TTL / Gender:</strong> ${escapeHTML(p.birthPlace)}, ${escapeHTML(p.birthDate)} • ${escapeHTML(p.gender)}</p>
            </div>
          </div>
          ${ownerButtons}
        </div>

        <div class="detail-grid">
          <div class="detail-block">
            <h3>Deskripsi Diri</h3>
            <p>${escapeHTML(p.bio)}</p>
          </div>

          <div class="detail-block">
            <h3>Hobi &amp; Minat</h3>
            <p><strong>Hobi:</strong> ${escapeHTML((p.hobbies || []).join(", ") || "-")}\n<strong>Minat:</strong> ${escapeHTML((p.interests || []).join(", ") || "-")}</p>
          </div>

          <div class="detail-block">
            <h3>Riwayat Pendidikan</h3>
            <p>${escapeHTML(p.education || "-")}</p>
          </div>

          <div class="detail-block">
            <h3>Keahlian</h3>
            ${skillsHTML}
          </div>

          <div class="detail-block">
            <h3>Pengalaman Organisasi</h3>
            <p>${escapeHTML(p.organization || "-")}</p>
          </div>

          <div class="detail-block">
            <h3>Prestasi</h3>
            <p>${escapeHTML(p.achievements || "-")}</p>
          </div>

          <div class="detail-block">
            <h3>Sertifikat</h3>
            <p>${escapeHTML(p.certTitle || (p.certData ? "Dokumen Sertifikat Terunggah" : "-"))}</p>
            ${certAttachment}
          </div>

          <div class="detail-block">
            <h3>Portofolio &amp; Kontak</h3>
            <p><strong>${escapeHTML(p.portfolioTitle || "Portofolio")}</strong>\n${escapeHTML(p.portfolioDesc || "-")}\n\n${contactText}</p>
            ${portAttachment}
          </div>
        </div>
      </div>
    `;
  };

  const renderProfileDetail = (profileId) => {
    const container = document.getElementById("profile-detail-content");
    if (!container) return;

    const profile = state.profiles.find((p) => p.id === profileId);

    if (!profile) {
      container.innerHTML = `<div class="detail-card"><p>Profil mahasiswa tidak ditemukan.</p></div>`;
      return;
    }

    const isOwner = state.session && profile.ownerId === state.session.userId;
    if (!profile.isPublished && !isOwner) {
      container.innerHTML = `<div class="detail-card"><p>Profil ini bersifat privat / belum dipublikasikan.</p></div>`;
      return;
    }

    container.innerHTML = buildProfileDetailMarkup(profile, false);

    document.getElementById("detail-edit-btn")?.addEventListener("click", () => navigateTo("editor"));
    document.getElementById("detail-delete-btn")?.addEventListener("click", (e) => {
      const targetId = e.currentTarget.getAttribute("data-delete-id");
      if (targetId) deleteProfileById(targetId);
    });
  };

  const deleteProfileById = (profileId) => {
    if (!state.session) return;
    const target = state.profiles.find((p) => p.id === profileId);
    if (!target || target.ownerId !== state.session.userId) {
      showToast("Anda hanya dapat menghapus profil milik akun Anda sendiri.");
      return;
    }

    state.profiles = state.profiles.filter((p) => p.id !== profileId);
    saveJSON(STORAGE_KEYS.PROFILES, state.profiles);
    showToast("Profil mahasiswa berhasil dihapus.");
    navigateTo("directory");
  };

  // Pembaca file unggahan dengan pengecekan ukuran
  const readFileAsDataURL = (file, callback) => {
    if (!file) return;
    if (file.size > MAX_FILE_SIZE_BYTES) {
      showToast("Ukuran file terlalu besar (maksimal 1.5 MB). Silakan kompres file terlebih dahulu.");
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === "string") callback(ev.target.result, file.name);
    };
    reader.readAsDataURL(file);
  };

  // Menambah keahlian ke daftar
  const addDraftSkill = () => {
    const input = document.getElementById("skill-input");
    if (!input) return;
    const val = input.value.trim();
    if (!val) return;
    if (!state.draftSkills.some((s) => s.toLowerCase() === val.toLowerCase())) {
      state.draftSkills.push(val);
    }
    input.value = "";
    renderSkillsChips();
  };

  // Event Listeners
  const bindEvents = () => {
    document.getElementById("nav-toggle")?.addEventListener("click", (e) => {
      const menu = document.getElementById("nav-menu");
      const open = menu.classList.toggle("open");
      e.currentTarget.setAttribute("aria-expanded", String(open));
    });

    document.querySelectorAll("[data-route]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        navigateTo(el.dataset.route);
      });
    });

    document.getElementById("hero-create-btn")?.addEventListener("click", () => navigateTo("editor"));
    document.getElementById("hero-explore-btn")?.addEventListener("click", () => navigateTo("directory"));
    document.getElementById("view-all-students-btn")?.addEventListener("click", () => navigateTo("directory"));
    document.getElementById("back-to-directory-btn")?.addEventListener("click", () => navigateTo("directory"));

    document.getElementById("open-login-btn")?.addEventListener("click", () => openAuthModal("login"));
    document.getElementById("open-register-btn")?.addEventListener("click", () => openAuthModal("register"));
    document.getElementById("notice-login-btn")?.addEventListener("click", () => openAuthModal("login"));
    document.getElementById("notice-register-btn")?.addEventListener("click", () => openAuthModal("register"));
    document.getElementById("edit-my-profile-btn")?.addEventListener("click", () => navigateTo("editor"));
    document.getElementById("logout-btn")?.addEventListener("click", handleLogout);

    document.getElementById("tab-login")?.addEventListener("click", () => openAuthModal("login"));
    document.getElementById("tab-register")?.addEventListener("click", () => openAuthModal("register"));
    document.getElementById("auth-close")?.addEventListener("click", closeAuthModal);
    document.getElementById("auth-backdrop")?.addEventListener("click", closeAuthModal);

    document.getElementById("login-form")?.addEventListener("submit", handleLogin);
    document.getElementById("register-form")?.addEventListener("submit", handleRegister);

    // Filter direktori
    document.getElementById("search-name-input")?.addEventListener("input", renderDirectory);
    ["filter-university", "filter-major", "filter-batch", "sort-profiles"].forEach((id) => {
      document.getElementById(id)?.addEventListener("change", renderDirectory);
    });

    document.getElementById("reset-filters-btn")?.addEventListener("click", () => {
      document.getElementById("search-name-input").value = "";
      document.getElementById("filter-university").value = "";
      document.getElementById("filter-major").value = "";
      document.getElementById("filter-batch").value = "";
      document.getElementById("sort-profiles").value = "newest";
      renderDirectory();
    });

    // Klik kartu mahasiswa & hapus tag keahlian (delegasi)
    document.addEventListener("click", (e) => {
      const viewBtn = e.target.closest("[data-view-profile]");
      if (viewBtn) {
        navigateTo("detail", viewBtn.getAttribute("data-view-profile"));
        return;
      }

      const remSkill = e.target.closest("[data-remove-skill]");
      if (remSkill) {
        const idx = Number(remSkill.getAttribute("data-remove-skill"));
        if (!Number.isNaN(idx)) {
          state.draftSkills.splice(idx, 1);
          renderSkillsChips();
        }
      }
    });

    // Tambah keahlian via tombol atau Enter
    document.getElementById("add-skill-btn")?.addEventListener("click", addDraftSkill);
    document.getElementById("skill-input")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        addDraftSkill();
      }
    });

    // Unggah foto & dokumen
    document.getElementById("field-photo-file")?.addEventListener("change", (e) => {
      readFileAsDataURL(e.target.files?.[0], (url) => {
        state.draftPhotoData = url;
        document.getElementById("avatar-preview").src = url;
      });
    });

    document.getElementById("remove-photo-btn")?.addEventListener("click", () => {
      state.draftPhotoData = "";
      document.getElementById("field-photo-file").value = "";
      document.getElementById("avatar-preview").src = DEFAULT_AVATAR;
    });

    document.getElementById("field-cert-file")?.addEventListener("change", (e) => {
      readFileAsDataURL(e.target.files?.[0], (url, name) => {
        state.draftCertData = url;
        state.draftCertName = name;
        showToast(`Sertifikat "${name}" siap disimpan.`);
      });
    });

    document.getElementById("field-portfolio-file")?.addEventListener("change", (e) => {
      readFileAsDataURL(e.target.files?.[0], (url, name) => {
        state.draftPortfolioData = url;
        state.draftPortfolioName = name;
        showToast(`Portofolio "${name}" siap disimpan.`);
      });
    });

    // Aksi formulir profil
    document.getElementById("profile-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      persistProfile(null, "Profil berhasil disimpan.");
    });

    document.getElementById("update-profile-btn")?.addEventListener("click", () => {
      persistProfile(null, "Perubahan profil berhasil diperbarui.");
    });

    document.getElementById("publish-profile-btn")?.addEventListener("click", () => {
      persistProfile(true, "Profil berhasil dipublikasikan ke Daftar Mahasiswa.");
    });

    document.getElementById("delete-profile-btn")?.addEventListener("click", () => {
      const id = document.getElementById("profile-id").value;
      if (id) deleteProfileById(id);
    });

    document.getElementById("preview-profile-btn")?.addEventListener("click", () => {
      if (!state.session) {
        openAuthModal("login");
        return;
      }
      const previewData = collectFormData(null);
      document.getElementById("preview-modal-body").innerHTML = buildProfileDetailMarkup(previewData, true);
      const pModal = document.getElementById("preview-modal");
      pModal.classList.add("open");
      pModal.setAttribute("aria-hidden", "false");
    });

    const closePreviewModal = () => {
      const pModal = document.getElementById("preview-modal");
      pModal?.classList.remove("open");
      pModal?.setAttribute("aria-hidden", "true");
    };

    document.getElementById("preview-close")?.addEventListener("click", closePreviewModal);
    document.getElementById("preview-backdrop")?.addEventListener("click", closePreviewModal);

    // Tutup modal dengan tombol Escape
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeAuthModal();
        closePreviewModal();
      }
    });
  };

  initState();
  bindEvents();
  renderAuthUI();
  renderHome();
})();