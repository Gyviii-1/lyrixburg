(() => {
  'use strict';

  /* ==================== КОНФИГУРАЦИЯ ==================== */
  const FIREBASE_CONFIG = {
    apiKey: 'AIzaSyCwRA7EFCpcusdBajUnz0DMXfD9SMtwKUk',
    authDomain: 'luriksburg-constitution.firebaseapp.com',
    projectId: 'luriksburg-constitution',
    storageBucket: 'luriksburg-constitution.firebasestorage.app',
    messagingSenderId: '553762266039',
    appId: '1:553762266039:web:0881ade562b9f1092b2632',
    measurementId: 'G-GH938KC1YL',
  };

  const MAYOR_NICK = 'kustik589';
  const OWNER_NICKS = ['gyviii_'];
  const TELEGRAM_INVITE_URL = 'https://t.me/+EHebJtwQS5hiYjgy';

  const THEMES = ['end', 'nether', 'gold', 'sakura', 'light'];
  const THEME_META = {
    end: { icon: '🌌', name: 'Эпоха Края', color: '#08050f' },
    nether: { icon: '🔥', name: 'Эпоха Ада', color: '#120406' },
    gold: { icon: '✨', name: 'Золотая', color: '#0d0d0d' },
    sakura: { icon: '🌸', name: 'Сакура', color: '#1a0d14' },
    light: { icon: '☀️', name: 'Светлая', color: '#f5f2f9' },
  };

  const PAGE_META = {
    laws: {
      hero: 'Устав и Свод Законов<br>города Луриксбург',
      title: 'Устав города Луриксбург',
    },
    economy: {
      hero: 'Экономика<br>города Луриксбург',
      title: 'Экономика города Луриксбург',
    },
    community: {
      hero: 'Жители, Чёрный список и Оценки<br>города Луриксбург',
      title: 'Сообщество города Луриксбург',
    },
  };

  const TOC_ITEMS = [
    { page: 'laws', id: 'part1', icon: '📜', label: 'Устав города' },
    { page: 'laws', id: 'part2', icon: '⚖️', label: 'Билль о правах' },
    { page: 'laws', id: 'part3', icon: '📋', label: 'Кодекс штрафов' },
    { page: 'economy', id: 'part4', icon: '🏦', label: 'Экономический кодекс' },
    { page: 'economy', id: 'oath', icon: '🤝', label: 'Клятва верности' },
    { page: 'community', id: 'projects', icon: '🏗️', label: 'Сбор ресурсов' },
    { page: 'community', id: 'citizens', icon: '🏘️', label: 'Жители' },
    { page: 'community', id: 'blacklist', icon: '🚫', label: 'Чёрный список' },
    { page: 'community', id: 'ratings', icon: '⭐', label: 'Оценка города' },
  ];

  const TOC_PAGE_LABELS = { laws: 'Законы', economy: 'Экономика', community: 'Сообщество' };

  const POST_LABELS = {
    mayor: '👑 Мэр',
    deputy: '⭐ Зам',
    sheriff: '🔰 Шериф',
    judge: '⚖️ Судья',
    citizen: '🛡️ Житель',
  };
  const POST_ORDER = { mayor: 0, deputy: 1, sheriff: 2, judge: 3, citizen: 4 };

  /* ==================== ИНИЦИАЛИЗАЦИЯ FIREBASE ==================== */
  firebase.initializeApp(FIREBASE_CONFIG);
  const auth = firebase.auth();
  const db = firebase.firestore();

  /* ==================== СОСТОЯНИЕ ==================== */
  const state = {
    currentPage: 'laws',
    currentUser: null,
    currentUserData: null,
    authMode: 'register',
    pickedStars: 0,
    ratings: [],
    citizens: [],
    blacklist: [],
    siteSettings: {
      cities: [],
      serverIp: '',
      serverVersion: '',
      announcement: '',
      recruitmentOpen: true,
      links: { channel: '', map: '', discord: '' },
    },
    onlineNicks: null,
    lastOnlineIp: '',
    lawOverrides: {},
    editingLawKey: null,
    usersCache: {},
    roleUsers: [],
    roleFilter: 'all',
    selectedTagColor: '#b06cff',
    settingsTab: 'account',
    supportViewAll: false,
    lastAuthAttempt: 0,
    lastRatingSubmit: 0,
    lastTicketSubmit: 0,
    lastPledgeSubmit: 0,
    projects: [],
    pledgeTarget: null,
    editingProjectId: null,
    ticketUnsub: null,
    ticketMsgsUnsub: null,
    searchIndex: [],
    searchResults: [],
    skinViewer: null,
  };

  /* ==================== УТИЛИТЫ ==================== */
  const $ = (id) => document.getElementById(id);

  function esc(value) {
    const div = document.createElement('div');
    div.textContent = String(value ?? '');
    return div.innerHTML;
  }

  function starStr(count) {
    const n = Math.max(0, Math.min(5, Math.round(count)));
    return '★'.repeat(n) + '☆'.repeat(5 - n);
  }

  function fmtDate(date) {
    if (!date) return '';
    try {
      return (
        date.toLocaleDateString('ru-RU', { day: '2-digit', month: 'short', year: 'numeric' }) +
        ' ' +
        date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
      );
    } catch {
      return '';
    }
  }

  function toMillis(ts) {
    if (!ts) return 0;
    if (typeof ts.toMillis === 'function') return ts.toMillis();
    if (typeof ts.seconds === 'number') return ts.seconds * 1000;
    return 0;
  }

  function plural(n, one, few, many) {
    const m10 = n % 10;
    const m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
    return many;
  }

  let toastTimer = null;
  function showToast(message, isError = false) {
    const el = $('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.toggle('error', isError);
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  function hideLoading() {
    const el = $('loadingOverlay');
    if (el) el.classList.add('hidden');
  }

  function writeLog(action, details = '') {
    try {
      db.collection('logs').add({
        action,
        details,
        user: state.currentUser ? getDisplayName() : 'Гость',
        uid: state.currentUser ? state.currentUser.uid : null,
        timestamp: firebase.firestore.FieldValue.serverTimestamp(),
      });
    } catch (err) {
      console.warn('[Log Error]', err);
    }
  }

  /* ==================== РОЛИ И ПРАВА ==================== */
  function getDisplayName() {
    if (state.currentUserData?.username) return state.currentUserData.username;
    if (state.currentUserData?.displayName) return state.currentUserData.displayName;
    if (state.currentUser?.displayName) return state.currentUser.displayName;
    if (state.currentUser?.email) return state.currentUser.email.split('@')[0];
    return 'Гражданин';
  }

  function isOwner() {
    return Boolean(state.currentUser) && OWNER_NICKS.includes(getDisplayName().toLowerCase());
  }

  function isMayor() {
    return Boolean(state.currentUser) && getDisplayName().toLowerCase() === MAYOR_NICK;
  }

  function isDeputy() {
    return state.currentUserData?.role === 'deputy';
  }

  function isSheriff() {
    return state.currentUserData?.role === 'sheriff';
  }

  function isAdmin() {
    return state.currentUserData?.role === 'admin';
  }

  function hasMayorRights() {
    return isMayor() || isDeputy() || isOwner();
  }

  function isStaff() {
    return isAdmin() || hasMayorRights();
  }

  function getRoleLabel() {
    if (isMayor()) return '👑 Мэр Луриксбурга';
    if (isOwner()) return '⭐ Зам мэра (полные права)';
    if (isDeputy()) return '⭐ Зам мэра';
    if (isSheriff()) return '🔰 Шериф';
    if (state.currentUserData?.role === 'admin') return '⚔ Администратор';
    return '🛡️ Гражданин';
  }

  function isCitizen(username) {
    const needle = String(username || '').toLowerCase();
    return state.citizens.some((c) => c.name.toLowerCase() === needle);
  }

  function isBlacklisted(username) {
    const needle = String(username || '').toLowerCase();
    return state.blacklist.some((b) => b.name.toLowerCase() === needle);
  }

  function getCustomTagHtml(username) {
    const u = state.usersCache[String(username || '').toLowerCase()];
    if (!u || !u.customTag) return '';
    const color = /^#[0-9a-fA-F]{3,6}$/.test(u.customTagColor || '') ? u.customTagColor : '#b06cff';
    return `<span class="role-badge" style="background:${color}22;border:1px solid ${color}66;color:${color};">${esc(u.customTag)}</span>`;
  }

  /* ==================== МОДАЛКИ ==================== */
  function openModal(id) {
    const el = $(id);
    if (el) el.classList.add('open');
  }

  function destroySkinViewer() {
    if (state.skinViewer) {
      try { state.skinViewer.dispose(); } catch {}
      state.skinViewer = null;
    }
  }

  function stopTicketWatch() {
    if (state.ticketUnsub) { try { state.ticketUnsub(); } catch {} state.ticketUnsub = null; }
    if (state.ticketMsgsUnsub) { try { state.ticketMsgsUnsub(); } catch {} state.ticketMsgsUnsub = null; }
  }

  function closeModal(id) {
    const el = $(id);
    if (el) el.classList.remove('open');
    if (id === 'citizenModal') destroySkinViewer();
    if (id === 'settingsModal') stopTicketWatch();
    if (id === 'authModal') {
      $('authError').textContent = '';
      $('inpUser').value = '';
      $('inpPass').value = '';
    }
  }

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });

  document.querySelectorAll('.modal').forEach((modal) => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal(modal.id);
    });
  });

  /* ==================== НАВИГАЦИЯ И ВКЛАДКИ ==================== */
  function closeSidebar() {
    $('navLinks').classList.remove('open');
    $('burger').classList.remove('open');
    $('navOverlay').classList.remove('open');
    document.body.style.overflow = '';
  }

  function switchPage(pageName, scrollTop = true) {
    if (!PAGE_META[pageName] || pageName === state.currentPage) return;

    const oldPage = $('page-' + state.currentPage);
    const newPage = $('page-' + pageName);
    const heroTitle = $('heroMainTitle');

    document.querySelectorAll('.nav-page-link').forEach((link) => {
      link.classList.toggle('active', link.dataset.page === pageName);
    });

    if (heroTitle) {
      heroTitle.classList.remove('title-swap');
      void heroTitle.offsetWidth;
      heroTitle.classList.add('title-swap');
      setTimeout(() => {
        heroTitle.innerHTML = PAGE_META[pageName].hero;
      }, 220);
    }

    document.title = PAGE_META[pageName].title;
    state.currentPage = pageName;
    history.replaceState(null, '', '#' + pageName);

    if (oldPage) {
      oldPage.classList.add('page-out');
    }

    setTimeout(() => {
      Object.keys(PAGE_META).forEach((p) => {
        const el = $('page-' + p);
        if (!el) return;
        el.hidden = p !== pageName;
        el.classList.remove('page-out');
      });
      if (newPage) {
        newPage.style.animation = 'none';
        void newPage.offsetWidth;
        newPage.style.animation = '';
      }
    }, 180);

    closeSidebar();
    if (scrollTop) window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  document.querySelectorAll('.nav-page-link').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      switchPage(link.dataset.page);
    });
  });

  $('burger').addEventListener('click', () => {
    const isOpen = $('navLinks').classList.toggle('open');
    $('burger').classList.toggle('open', isOpen);
    $('navOverlay').classList.toggle('open', isOpen);
    document.body.style.overflow = isOpen ? 'hidden' : '';
  });

  $('navOverlay').addEventListener('click', closeSidebar);
  $('scrollDownBtn').addEventListener('click', () => {
    document.querySelector('.footer')?.scrollIntoView({ behavior: 'smooth' });
  });
  $('scrollTopFooterBtn').addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  $('backToTop').addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    $('navbar').classList.toggle('scrolled', y > 100);
    $('backToTop').classList.toggle('visible', y > 600);
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docHeight > 0 ? Math.min((y / docHeight) * 100, 100) : 0;
    $('progressFill').style.width = pct + '%';
  });

  /* ==================== ПЛАВАЮЩЕЕ ОГЛАВЛЕНИЕ ==================== */
  function buildToc() {
    const list = $('tocPanelList');
    if (!list) return;
    list.innerHTML = TOC_ITEMS.map(
      (it) =>
        `<button class="toc-panel-item" type="button" data-toc-page="${it.page}" data-toc-id="${it.id}">` +
        `<span>${it.icon}</span><span>${esc(it.label)}</span>` +
        `<span class="toc-page">${TOC_PAGE_LABELS[it.page] || ''}</span></button>`
    ).join('');
  }

  $('tocFab').addEventListener('click', () => $('tocPanel').classList.toggle('open'));
  $('tocPanelList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-toc-page]');
    if (!btn) return;
    $('tocPanel').classList.remove('open');
    const targetPage = btn.dataset.tocPage;
    const targetId = btn.dataset.tocId;
    const same = targetPage === state.currentPage;
    if (!same) switchPage(targetPage, false);
    setTimeout(() => {
      $(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, same ? 40 : 280);
  });

  document.addEventListener('click', (e) => {
    const panel = $('tocPanel');
    if (!panel.classList.contains('open')) return;
    if (!panel.contains(e.target) && !$('tocFab').contains(e.target)) {
      panel.classList.remove('open');
    }
  });

  /* ==================== ТЕМЫ ==================== */
  function normalizeTheme(t) {
    if (THEMES.includes(t)) return t;
    if (t === 'purple') return 'end';
    return 'end';
  }

  function setTheme(theme) {
    const normalized = normalizeTheme(theme);
    document.documentElement.setAttribute('data-theme', normalized);
    localStorage.setItem('lb_theme', normalized);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_META[normalized].color);
    renderThemeGrid();
  }

  function renderThemeGrid() {
    const grid = $('themeGrid');
    if (!grid) return;
    const current = normalizeTheme(document.documentElement.getAttribute('data-theme'));
    grid.innerHTML = THEMES.map((t) => {
      const m = THEME_META[t];
      return (
        `<button class="theme-card${t === current ? ' selected' : ''}" type="button" data-theme-pick="${t}">` +
        `<span class="theme-swatch swatch-${t}"></span>` +
        `<span class="theme-card-name">${m.icon} ${m.name}</span></button>`
      );
    }).join('');
  }

  $('themeGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-theme-pick]');
    if (btn) setTheme(btn.dataset.themePick);
  });

  function setFontSize(size) {
    const valid = ['compact', 'normal', 'large'];
    const s = valid.includes(size) ? size : 'normal';
    document.documentElement.setAttribute('data-font-size', s);
    localStorage.setItem('lb_font', s);
    document.querySelectorAll('#fontSizeGrid [data-font-size]').forEach((b) => {
      b.classList.toggle('active', b.dataset.fontSize === s);
    });
  }

  $('fontSizeGrid')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-font-size]');
    if (btn) setFontSize(btn.dataset.fontSize);
  });

  /* ==================== ЧАСТИЦЫ ==================== */
  function createParticles() {
    const container = $('particles');
    if (!container) return;
    const count = window.innerWidth < 768 ? 14 : 28;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      const p = document.createElement('div');
      p.className = 'particle';
      const size = (1 + Math.random() * 2.2).toFixed(1) + 'px';
      p.style.width = size;
      p.style.height = size;
      p.style.left = Math.random() * 100 + '%';
      p.style.animationDelay = (Math.random() * 6).toFixed(2) + 's';
      p.style.animationDuration = (4 + Math.random() * 4.5).toFixed(2) + 's';
      frag.appendChild(p);
    }
    container.appendChild(frag);
  }

  /* ==================== КОПИРОВАНИЕ КЛЯТВЫ ==================== */
  $('btnCopyOath').addEventListener('click', async () => {
    const btn = $('btnCopyOath');
    const text = $('oathText').innerText;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    btn.classList.add('copied');
    btn.textContent = '✅ Скопировано!';
    showToast('📋 Текст клятвы скопирован!');
    setTimeout(() => {
      btn.classList.remove('copied');
      btn.textContent = '📋 Скопировать текст клятвы';
    }, 2400);
  });

  /* ==================== ПОИСК (CTRL+K) ==================== */
  function buildSearchIndex() {
    const sectionMeta = {
      part1: { name: 'Часть I — Устав города', page: 'laws' },
      part2: { name: 'Часть II — Билль о правах', page: 'laws' },
      part3: { name: 'Часть III — Кодекс штрафов', page: 'laws' },
      part4: { name: 'Часть IV — Экономический кодекс', page: 'economy' },
      oath: { name: 'Клятва верности', page: 'economy' },
      citizens: { name: 'Жители Луриксбурга', page: 'community' },
      blacklist: { name: 'Чёрный список', page: 'community' },
      ratings: { name: 'Оценка города', page: 'community' },
    };

    const index = [];
    document.querySelectorAll('.section[id]').forEach((sec) => {
      const meta = sectionMeta[sec.id] || { name: sec.id, page: 'laws' };
      sec.querySelectorAll('.card').forEach((card) => {
        const cardTitle = card.querySelector('.card-title')?.textContent.trim() || meta.name;
        const labels = card.querySelectorAll('.article-label');
        const violations = card.querySelectorAll('.violation-item');
        if (labels.length) {
          labels.forEach((label) => {
            let text = label.textContent.trim();
            let next = label.nextElementSibling;
            while (next && !next.classList.contains('article-label')) {
              text += ' ' + next.textContent.trim();
              next = next.nextElementSibling;
            }
            index.push({ page: meta.page, section: meta.name, sectionId: sec.id, title: label.textContent.trim(), text, element: label });
          });
        } else if (!violations.length) {
          index.push({ page: meta.page, section: meta.name, sectionId: sec.id, title: cardTitle, text: card.textContent.trim(), element: card });
        }

        violations.forEach((vi) => {
          const title = vi.querySelector('.violation-name')?.textContent.trim() || '';
          const body = vi.querySelector('.violation-penalty')?.textContent.trim() || '';
          index.push({ page: meta.page, section: meta.name, sectionId: sec.id, title, text: `${title} ${body}`, element: vi });
        });
      });
    });
    state.searchIndex = index;
  }

  function openSearch() {
    if (!state.searchIndex.length) buildSearchIndex();
    openModal('searchOverlay');
    document.body.style.overflow = 'hidden';
    setTimeout(() => $('searchInput').focus(), 80);
  }

  function closeSearch() {
    closeModal('searchOverlay');
    document.body.style.overflow = '';
    $('searchInput').value = '';
    $('searchResults').innerHTML =
      '<div class="search-hint">Начните вводить для поиска по всем разделам Устава<br><br><kbd>Esc</kbd> — закрыть &nbsp; <kbd>Ctrl+K</kbd> — открыть</div>';
  }

  $('openSearchBtn').addEventListener('click', openSearch);
  $('searchCloseBtn').addEventListener('click', closeSearch);
  $('searchOverlay').addEventListener('click', (e) => {
    if (e.target === $('searchOverlay')) closeSearch();
  });

  $('searchInput').addEventListener('input', function () {
    const q = this.value.trim().toLowerCase();
    const out = $('searchResults');
    if (q.length < 2) {
      out.innerHTML =
        '<div class="search-hint">Начните вводить для поиска по всем разделам Устава<br><br><kbd>Esc</kbd> — закрыть &nbsp; <kbd>Ctrl+K</kbd> — открыть</div>';
      return;
    }

    const found = state.searchIndex
      .filter((it) => it.text.toLowerCase().includes(q) || it.title.toLowerCase().includes(q))
      .slice(0, 12);
    state.searchResults = found;

    if (!found.length) {
      out.innerHTML = `<div class="search-no-results">🔍 Ничего не найдено по запросу «${esc(q)}»</div>`;
      return;
    }

    out.innerHTML = found
      .map((it, idx) => {
        const lower = it.text.toLowerCase();
        const pos = lower.indexOf(q);
        let snippet;
        if (pos >= 0) {
          const start = Math.max(0, pos - 55);
          const end = Math.min(it.text.length, pos + q.length + 55);
          snippet =
            (start > 0 ? '…' : '') +
            esc(it.text.slice(start, pos)) +
            `<mark>${esc(it.text.slice(pos, pos + q.length))}</mark>` +
            esc(it.text.slice(pos + q.length, end)) +
            (end < it.text.length ? '…' : '');
        } else {
          snippet = esc(it.text.slice(0, 110)) + '…';
        }
        return (
          `<button class="search-result-item" type="button" data-search-idx="${idx}">` +
          `<div class="search-result-section">${esc(it.section)}</div>` +
          `<div class="search-result-title">${esc(it.title)}</div>` +
          `<div class="search-result-snippet">${snippet}</div></button>`
        );
      })
      .join('');
  });

  $('searchResults').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-search-idx]');
    if (!btn) return;
    const item = state.searchResults[Number(btn.dataset.searchIdx)];
    if (!item) return;
    closeSearch();

    const same = item.page === state.currentPage;
    if (!same) switchPage(item.page, false);

    setTimeout(() => {
      const parentDetails = item.element?.closest('details');
      if (parentDetails) parentDetails.open = true;
      (item.element || $(item.sectionId))?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (item.element) {
        item.element.classList.add('search-highlight');
        setTimeout(() => item.element.classList.remove('search-highlight'), 2400);
      }
    }, same ? 50 : 280);
  });

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openSearch();
    } else if (e.key === 'Escape') {
      closeSearch();
      closeModal('authModal');
      closeModal('settingsModal');
      closeModal('roleModal');
      closeModal('citizenModal');
      closeModal('lawEditModal');
      $('tocPanel').classList.remove('open');
    }
  });

  /* ==================== АВТОРИЗАЦИЯ ==================== */
  function setAuthMode(mode) {
    state.authMode = mode;
    const isReg = mode === 'register';
    $('authTitle').textContent = isReg ? 'Регистрация' : 'Вход';
    $('authSub').textContent = isReg
      ? 'Станьте гражданином, чтобы оценить город'
      : 'С возвращением, гражданин Луриксбурга';
    $('authSubmit').textContent = isReg ? 'Зарегистрироваться' : 'Войти';
    $('authSwitch').innerHTML = isReg
      ? 'Уже гражданин? <button type="button" data-auth-switch="login">Войти</button>'
      : 'Нет аккаунта? <button type="button" data-auth-switch="register">Зарегистрироваться</button>';
    $('authError').textContent = '';
  }

  function openAuth(mode = 'register') {
    setAuthMode(mode);
    openModal('authModal');
    setTimeout(() => $('inpUser').focus(), 80);
  }

  $('authSwitch').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-auth-switch]');
    if (btn) setAuthMode(btn.dataset.authSwitch);
  });

  async function fetchClientIp() {
    try {
      const resp = await fetch('https://api64.ipify.org?format=json', { cache: 'no-store' });
      if (!resp.ok) return null;
      const data = await resp.json();
      return data.ip || null;
    } catch {
      return null;
    }
  }

  async function doAuth() {
    const login = $('inpUser').value.trim();
    const password = $('inpPass').value;
    const errEl = $('authError');
    const btn = $('authSubmit');
    errEl.textContent = '';

    if ($('hpField').value.trim() !== '') {
      writeLog('bot_blocked', 'Honeypot');
      closeModal('authModal');
      return;
    }

    const now = Date.now();
    if (now - state.lastAuthAttempt < 3000) {
      errEl.textContent = '⏳ Слишком часто — подождите пару секунд';
      return;
    }
    state.lastAuthAttempt = now;

    if (login.length < 3) { errEl.textContent = 'Ник должен быть не короче 3 символов'; return; }
    if (!/^[A-Za-z0-9_]+$/.test(login)) { errEl.textContent = 'Ник: только латиница, цифры и _'; return; }
    if (password.length < 6) { errEl.textContent = 'Пароль — минимум 6 символов'; return; }

    btn.disabled = true;
    btn.innerHTML = '<span class="loading-spinner"></span> Подождите...';
    const formalEmail = `${login.toLowerCase()}@luriksburg.local`;

    try {
      if (state.authMode === 'register') {
        const userIp = await fetchClientIp();
        if (userIp) {
          const dup = await db.collection('users').where('ipAddress', '==', userIp).get();
          if (!dup.empty) {
            throw new Error('С вашего IP-адреса уже зарегистрирован аккаунт.');
          }
        }
        const cred = await auth.createUserWithEmailAndPassword(formalEmail, password);
        await cred.user.updateProfile({ displayName: login });
        const payload = { username: login, role: 'user', createdAt: firebase.firestore.FieldValue.serverTimestamp() };
        if (userIp) payload.ipAddress = userIp;
        await db.collection('users').doc(cred.user.uid).set(payload);
        closeModal('authModal');
        showToast(`🎉 Добро пожаловать, ${login}!`);
        writeLog('register', `Новый аккаунт: ${login}`);
      } else {
        await auth.signInWithEmailAndPassword(formalEmail, password);
        closeModal('authModal');
        showToast('👋 Успешный вход!');
        writeLog('login', `Вход: ${login}`);
      }
    } catch (err) {
      const msg =
        err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password' || err.code === 'auth/user-not-found'
          ? 'Неверный ник или пароль'
          : err.code === 'auth/email-already-in-use'
            ? 'Этот ник уже зарегистрирован'
            : err.message || `Ошибка: ${err.code || 'unknown'}`;
      errEl.textContent = msg;
      writeLog(state.authMode === 'register' ? 'register_fail' : 'login_fail', `${login}: ${err.code || err.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = state.authMode === 'register' ? 'Зарегистрироваться' : 'Войти';
    }
  }

  $('authSubmit').addEventListener('click', doAuth);
  $('inpUser').addEventListener('keydown', (e) => { if (e.key === 'Enter') doAuth(); });
  $('inpPass').addEventListener('keydown', (e) => { if (e.key === 'Enter') doAuth(); });

  async function logout() {
    await auth.signOut();
    state.currentUser = null;
    state.currentUserData = null;
    state.pickedStars = 0;
    refreshAllUi();
    writeLog('logout', 'Выход из аккаунта');
    showToast('Вы вышли из аккаунта');
  }

  $('navAuthBtn').addEventListener('click', () => {
    if (state.currentUser) openSettings('account');
    else openAuth('login');
  });

  function updateNavButtons() {
    const authBtn = $('navAuthBtn');
    if (state.currentUser) {
      const name = getDisplayName();
      authBtn.classList.add('logged-in');
      authBtn.innerHTML = `<div class="nav-user-avatar">${esc(name.slice(0, 2).toUpperCase())}</div><span class="auth-text">${esc(name)}</span>`;
    } else {
      authBtn.classList.remove('logged-in');
      authBtn.innerHTML = '<span class="auth-icon">👤</span><span class="auth-text">Войти</span>';
    }
    $('staffUsersBtn').hidden = !(state.currentUser && isStaff());
    const cityTab = $('settingsCityTab');
    if (cityTab) cityTab.hidden = !(state.currentUser && isStaff());
    const logsTab = $('settingsLogsTab');
    if (logsTab) logsTab.hidden = !(state.currentUser && hasMayorRights());
  }

  /* ==================== ЖИТЕЛИ (REAL-TIME) ==================== */
  function isSafeDataUri(uri) {
    return typeof uri === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(uri);
  }

  function renderCitizenAvatar(c, imgClass = 'citizen-avatar-img', fallbackClass = 'citizen-avatar') {
    if (isSafeDataUri(c.avatarData)) {
      const pix = c.avatarSource === 'skin' ? ' pixelated' : '';
      return `<img class="${imgClass}${pix}" src="${c.avatarData}" alt="${esc(c.name)}" loading="lazy">`;
    }
    return `<div class="${fallbackClass}">${esc(c.name.slice(0, 2).toUpperCase())}</div>`;
  }

  function drawSkinView(canvas, img, isBack) {
    const scale = 6;
    canvas.width = 16 * scale;
    canvas.height = 32 * scale;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const drawPart = (sx, sy, sw, sh, dx, dy, flipX = false) => {
      if (!flipX) {
        ctx.drawImage(img, sx, sy, sw, sh, dx * scale, dy * scale, sw * scale, sh * scale);
        return;
      }
      ctx.save();
      ctx.translate((dx + sw) * scale, dy * scale);
      ctx.scale(-1, 1);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw * scale, sh * scale);
      ctx.restore();
    };

    const has64 = img.height >= 64;
    if (!isBack) {
      // Голова + шлем
      drawPart(8, 8, 8, 8, 4, 0);
      drawPart(40, 8, 8, 8, 4, 0);
      // Тело + куртка
      drawPart(20, 20, 8, 12, 4, 8);
      if (has64) drawPart(20, 36, 8, 12, 4, 8);
      // Правая рука
      drawPart(44, 20, 4, 12, 0, 8);
      if (has64) drawPart(44, 36, 4, 12, 0, 8);
      // Левая рука
      if (has64) {
        drawPart(36, 52, 4, 12, 12, 8);
        drawPart(52, 52, 4, 12, 12, 8);
      } else {
        drawPart(44, 20, 4, 12, 12, 8, true);
      }
      // Правая нога
      drawPart(4, 20, 4, 12, 4, 20);
      if (has64) drawPart(4, 36, 4, 12, 4, 20);
      // Левая нога
      if (has64) {
        drawPart(20, 52, 4, 12, 8, 20);
        drawPart(4, 52, 4, 12, 8, 20);
      } else {
        drawPart(4, 20, 4, 12, 8, 20, true);
      }
    } else {
      // Задний вид: голова + шлем
      drawPart(24, 8, 8, 8, 4, 0);
      drawPart(56, 8, 8, 8, 4, 0);
      // Тело + куртка
      drawPart(32, 20, 8, 12, 4, 8);
      if (has64) drawPart(32, 36, 8, 12, 4, 8);
      // Левая рука (справа на экране) / Правая рука (слева)
      if (has64) {
        drawPart(44, 52, 4, 12, 0, 8);
        drawPart(60, 52, 4, 12, 0, 8);
      } else {
        drawPart(52, 20, 4, 12, 0, 8, true);
      }
      drawPart(52, 20, 4, 12, 12, 8);
      if (has64) drawPart(52, 36, 4, 12, 12, 8);
      // Ноги
      if (has64) {
        drawPart(28, 52, 4, 12, 4, 20);
        drawPart(12, 52, 4, 12, 4, 20);
      } else {
        drawPart(12, 20, 4, 12, 4, 20, true);
      }
      drawPart(12, 20, 4, 12, 8, 20);
      if (has64) drawPart(12, 36, 4, 12, 8, 20);
    }
  }

  function openCitizenModal(citizenId) {
    const c = state.citizens.find((it) => it.id === citizenId);
    if (!c) return;
    destroySkinViewer();
    const body = $('citizenModalBody');
    const roleLabel = POST_LABELS[c.post] || '🛡️ Житель';
    const hasSkin = isSafeDataUri(c.skinData);
    const canUse3D = hasSkin && Boolean(window.skinview3d?.SkinViewer);

    const avatarHtml = isSafeDataUri(c.avatarData)
      ? `<img class="citizen-modal-avatar${c.avatarSource === 'skin' ? ' pixelated' : ''}" src="${c.avatarData}" alt="${esc(c.name)}">`
      : `<div class="citizen-modal-avatar-fallback">${esc(c.name.slice(0, 2).toUpperCase())}</div>`;

    const isSelf = Boolean(state.currentUser) && getDisplayName().toLowerCase() === c.name.toLowerCase();

    const skinArea = canUse3D
      ? `<div class="skin-3d-wrap">` +
        `<canvas class="skin-3d-canvas" id="skin3dCanvas"></canvas>` +
        `<span class="skin-3d-hint">Потяни, чтобы крутить • колесо для зума</span></div>`
      : `<div class="skin-preview-grid">` +
        `<div class="skin-view"><canvas class="skin-canvas" id="skinFront"></canvas><span>Спереди</span></div>` +
        `<div class="skin-view"><canvas class="skin-canvas" id="skinBack"></canvas><span>Сзади</span></div></div>`;

    body.innerHTML =
      `<div class="citizen-modal-head">${avatarHtml}` +
      `<div class="modal-title" id="citizenModalName">${esc(c.name)}</div>` +
      `<div class="modal-sub" style="margin-bottom:0;">${roleLabel}</div></div>` +
      (hasSkin
        ? skinArea +
          (isSelf
            ? `<div class="row-gap" style="justify-content:center;">` +
              `<a class="btn-gold" href="${c.skinData}" download="${esc(c.name)}.png">⬇️ Скачать скин PNG</a>` +
              `<a class="btn-gold ghost" href="https://t.me/lyrkaa_bot?start=skin" target="_blank" rel="noopener noreferrer">🎨 Обновить</a></div>`
            : '')
        : isSelf
          ? `<div class="settings-note">Скин ещё не загружен. Загрузить свой PNG-скин (64×64 или 64×32) можно через бота.</div>` +
            `<a class="btn-gold" href="https://t.me/lyrkaa_bot?start=skin" target="_blank" rel="noopener noreferrer">🎨 Загрузить скин в боте</a>`
          : `<div class="settings-note">Скин ещё не загружен</div>`);

    openModal('citizenModal');

    if (canUse3D) {
      const canvas = $('skin3dCanvas');
      if (canvas) {
        try {
          const viewer = new window.skinview3d.SkinViewer({
            canvas,
            width: 280,
            height: 320,
            skin: c.skinData,
          });
          viewer.autoRotate = false;
          viewer.zoom = 0.85;
          viewer.controls.enablePan = false;
          viewer.controls.enableDamping = true;
          if (window.skinview3d.IdleAnimation) {
            viewer.animation = new window.skinview3d.IdleAnimation();
          }
          state.skinViewer = viewer;
          return;
        } catch (err) {
          console.warn('[skinview3d fallback]', err);
        }
      }
    }

    if (hasSkin) {
      const img = new Image();
      img.onload = () => {
        const front = $('skinFront');
        const back = $('skinBack');
        if (front) drawSkinView(front, img, false);
        if (back) drawSkinView(back, img, true);
      };
      img.src = c.skinData;
    }
  }

  function renderCitizens() {
    const el = $('citizensList');
    const wrap = $('addCitizenWrap');
    if (wrap) wrap.hidden = !isAdmin() && !hasMayorRights();

    if (!state.citizens.length) {
      el.innerHTML = '<div class="citizens-empty">Пока нет зарегистрированных жителей</div>';
      return;
    }

    const canManage = isAdmin() || hasMayorRights();
    const sorted = state.citizens.slice().sort((a, b) => {
      const oa = POST_ORDER[a.post] ?? 4;
      const ob = POST_ORDER[b.post] ?? 4;
      return oa - ob || a.name.localeCompare(b.name);
    });

    const onlineSet = state.onlineNicks;
    const onlineBadge = $('onlineCountBadge');
    if (onlineBadge) {
      if (onlineSet) {
        const cnt = sorted.filter((c) => onlineSet.has(c.name.toLowerCase())).length;
        onlineBadge.hidden = false;
        onlineBadge.textContent = `● В сети: ${cnt}`;
      } else {
        onlineBadge.hidden = true;
      }
    }

    el.innerHTML =
      '<div class="citizens-grid">' +
      sorted
        .map((c) => {
          const isOnline = onlineSet && onlineSet.has(c.name.toLowerCase());
          return (
            `<div class="citizen-card${isSafeDataUri(c.skinData) ? ' has-skin' : ''}" data-open-citizen="${esc(c.id)}">` +
            renderCitizenAvatar(c) +
            `<div class="citizen-meta"><div class="citizen-name">${esc(c.name)}${isOnline ? '<span class="citizen-online-dot" title="Онлайн на сервере"></span>' : ''}</div>` +
            `<div class="citizen-role">${POST_LABELS[c.post] || '🛡️ Житель'}</div>` +
            (isSafeDataUri(c.skinData) ? '<span class="citizen-skin-badge">🎨 скин</span>' : '') +
            `</div>` +
            (canManage ? `<button class="citizen-remove" type="button" data-del-citizen="${esc(c.id)}" data-name="${esc(c.name)}" title="Удалить">✕</button>` : '') +
            `</div>`
          );
        })
        .join('') +
      '</div>';
  }

  async function addCitizen() {
    if (!isAdmin() && !hasMayorRights()) { showToast('⛔ Только для администрации', true); return; }
    const name = $('newCitizenName').value.trim();
    const post = $('newCitizenPost').value;
    if (name.length < 2) { showToast('⚠️ Введите ник (мин. 2 символа)', true); return; }
    try {
      await db.collection('citizens').add({
        name,
        post,
        addedAt: firebase.firestore.FieldValue.serverTimestamp(),
        addedBy: getDisplayName(),
      });
      $('newCitizenName').value = '';
      $('newCitizenPost').value = 'citizen';
      showToast(`✅ ${name} добавлен в реестр!`);
      writeLog('add_citizen', `${name} (${post})`);
    } catch (e) {
      showToast(`❌ Ошибка: ${e.message || e.code}`, true);
    }
  }

  $('addCitizenBtn').addEventListener('click', addCitizen);
  $('newCitizenName').addEventListener('keydown', (e) => { if (e.key === 'Enter') addCitizen(); });
  $('citizensList').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-del-citizen]');
    if (btn) {
      if (!isAdmin() && !hasMayorRights()) return;
      const id = btn.dataset.delCitizen;
      const name = btn.dataset.name;
      if (!confirm(`Удалить ${name} из жителей?`)) return;
      try {
        await db.collection('citizens').doc(id).delete();
        showToast(`🗑️ ${name} удалён`);
        writeLog('remove_citizen', name);
      } catch (err) {
        showToast(`❌ Ошибка: ${err.message || err.code}`, true);
      }
      return;
    }
    const card = e.target.closest('[data-open-citizen]');
    if (card) openCitizenModal(card.dataset.openCitizen);
  });

  /* ==================== ЧЁРНЫЙ СПИСОК (REAL-TIME) ==================== */
  function renderBlacklist() {
    const el = $('blacklistList');
    const wrap = $('addBlacklistWrap');
    if (wrap) wrap.hidden = !isAdmin() && !hasMayorRights();

    if (!state.blacklist.length) {
      el.innerHTML = '<div class="citizens-empty">Чёрный список пуст — так держать!</div>';
      return;
    }

    const canManage = isAdmin() || hasMayorRights();
    el.innerHTML =
      '<div class="citizens-grid">' +
      state.blacklist
        .map(
          (b) =>
            `<div class="blacklist-card">` +
            `<div class="blacklist-avatar">${esc(b.name.slice(0, 2).toUpperCase())}</div>` +
            `<div><div class="blacklist-name">${esc(b.name)}</div>` +
            `<div class="blacklist-reason">${b.reason ? `Причина: ${esc(b.reason)}` : 'Без указания причины'}</div></div>` +
            (canManage ? `<button class="citizen-remove" type="button" data-del-bl="${esc(b.id)}" data-name="${esc(b.name)}" title="Убрать из ЧС">✕</button>` : '') +
            `</div>`
        )
        .join('') +
      '</div>';
  }

  async function addToBlacklist() {
    if (!isAdmin() && !hasMayorRights()) { showToast('⛔ Только для администрации', true); return; }
    const name = $('blacklistName').value.trim();
    const reason = $('blacklistReason').value.trim();
    if (name.length < 2) { showToast('⚠️ Введите ник (мин. 2 символа)', true); return; }
    try {
      await db.collection('blacklist').add({
        name,
        reason,
        addedAt: firebase.firestore.FieldValue.serverTimestamp(),
        addedBy: getDisplayName(),
      });
      $('blacklistName').value = '';
      $('blacklistReason').value = '';
      showToast(`🚫 ${name} добавлен в чёрный список`);
      writeLog('add_blacklist', `${name}${reason ? ` — ${reason}` : ''}`);
    } catch (e) {
      showToast(`❌ Ошибка: ${e.message || e.code}`, true);
    }
  }

  $('addBlacklistBtn').addEventListener('click', addToBlacklist);
  $('blacklistName').addEventListener('keydown', (e) => { if (e.key === 'Enter') addToBlacklist(); });
  $('blacklistList').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-del-bl]');
    if (!btn || (!isAdmin() && !hasMayorRights())) return;
    const id = btn.dataset.delBl;
    const name = btn.dataset.name;
    if (!confirm(`Убрать ${name} из чёрного списка?`)) return;
    try {
      await db.collection('blacklist').doc(id).delete();
      showToast(`✅ ${name} убран из чёрного списка`);
      writeLog('remove_blacklist', name);
    } catch (err) {
      showToast(`❌ Ошибка: ${err.message || err.code}`, true);
    }
  });

  /* ==================== ОЦЕНКИ И ОТЗЫВЫ ==================== */
  function renderAuthBar() {
    const bar = $('authBar');
    if (state.currentUser) {
      const badge = isMayor()
        ? '<span class="role-badge badge-mayor">👑 Мэр</span>'
        : isOwner() || isDeputy()
          ? '<span class="role-badge badge-deputy">⭐ Зам</span>'
          : isSheriff()
            ? '<span class="role-badge badge-sheriff">🔰 Шериф</span>'
            : state.currentUserData?.role === 'admin'
              ? '<span class="role-badge badge-admin">⚔ Админ</span>'
              : '';
      bar.innerHTML =
        `<div class="auth-user">👤 Вы вошли как <span class="uname">${esc(getDisplayName())}</span> ${badge}</div>` +
        `<button class="btn-gold ghost" type="button" data-action="logout">Выйти</button>`;
    } else {
      bar.innerHTML =
        `<div class="auth-user">🔒 Вы не авторизованы — оценку оставить нельзя</div>` +
        `<div class="row-gap"><button class="btn-gold" type="button" data-action="open-register">Регистрация</button>` +
        `<button class="btn-gold ghost" type="button" data-action="open-login">Вход</button></div>`;
    }
  }

  $('authBar').addEventListener('click', (e) => {
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (action === 'logout') logout();
    if (action === 'open-register') openAuth('register');
    if (action === 'open-login') openAuth('login');
  });

  function renderSummary() {
    const n = state.ratings.length;
    const counts = [0, 0, 0, 0, 0];
    let sum = 0;
    state.ratings.forEach((r) => {
      const s = Number(r.stars) || 0;
      if (s >= 1 && s <= 5) {
        sum += s;
        counts[s - 1]++;
      }
    });
    const avg = n ? sum / n : 0;
    $('avgScore').textContent = n ? avg.toFixed(1) : '—';
    $('avgStars').textContent = starStr(avg);
    $('avgCount').textContent = n ? `На основе ${n} ${plural(n, 'оценки', 'оценок', 'оценок')}` : 'Пока нет оценок';

    let html = '';
    for (let s = 5; s >= 1; s--) {
      const pct = n ? (counts[s - 1] / n) * 100 : 0;
      html += `<div class="bar-row"><div class="lbl">${s}★</div><div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div><div class="cnt">${counts[s - 1]}</div></div>`;
    }
    $('bars').innerHTML = html;
  }

  function hintFor(v) {
    return ['Выберите количество звёзд', '⭐ Ужасно', '⭐⭐ Слабо', '⭐⭐⭐ Нормально', '⭐⭐⭐⭐ Хорошо', '⭐⭐⭐⭐⭐ Превосходно!'][v] || '';
  }

  function renderRateArea() {
    const area = $('rateArea');
    if (!state.currentUser) {
      area.innerHTML =
        `<div class="locked-note"><span class="lock-ico">🔐</span>` +
        `Чтобы оставить оценку города, необходимо <strong class="highlight-text">зарегистрироваться</strong> или войти в аккаунт.<br><br>` +
        `<button class="btn-gold" type="button" data-rate-action="register">Зарегистрироваться</button></div>`;
      return;
    }

    if (isBlacklisted(getDisplayName())) {
      area.innerHTML =
        `<div class="banned-note"><span class="ban-ico">🚫</span>` +
        `Вы находитесь в <strong>чёрном списке</strong> и не можете оставлять оценки.<br><br>` +
        `<a href="${TELEGRAM_INVITE_URL}" target="_blank" rel="noopener noreferrer" class="btn-gold">💬 Написать в Telegram</a></div>`;
      return;
    }

    const mine = state.ratings.find((r) => r.oderId === state.currentUser.uid);
    if (mine && state.pickedStars === 0) state.pickedStars = mine.stars;

    const stars = [1, 2, 3, 4, 5]
      .map((i) => `<span class="star${i <= state.pickedStars ? ' on' : ''}" data-star="${i}">★</span>`)
      .join('');

    area.innerHTML =
      `<div class="stars-input" id="starsInput">${stars}</div>` +
      `<div class="stars-hint" id="starsHint">${hintFor(state.pickedStars)}</div>` +
      `<div class="field"><label for="revText">Комментарий (необязательно)</label>` +
      `<textarea id="revText" rows="3" maxlength="400" placeholder="Что вы думаете о городе Луриксбург?">${mine ? esc(mine.text || '') : ''}</textarea></div>` +
      `<div class="card-centered"><button class="btn-gold" id="submitRatingBtn" type="button" data-rate-action="submit">` +
      `${mine ? '✏️ Обновить мою оценку' : '📩 Отправить оценку'}</button></div>`;
  }

  $('rateArea').addEventListener('click', (e) => {
    const star = e.target.closest('[data-star]');
    if (star) {
      state.pickedStars = Number(star.dataset.star);
      document.querySelectorAll('#starsInput .star').forEach((s) => {
        s.classList.toggle('on', Number(s.dataset.star) <= state.pickedStars);
      });
      $('starsHint').textContent = hintFor(state.pickedStars);
      return;
    }
    const act = e.target.closest('[data-rate-action]')?.dataset.rateAction;
    if (act === 'register') openAuth('register');
    if (act === 'submit') submitRating();
  });

  async function submitRating() {
    if (!state.currentUser) { openAuth('register'); return; }
    if (isBlacklisted(getDisplayName())) { showToast('🚫 Вы в чёрном списке', true); return; }
    if (!state.pickedStars) { showToast('⚠️ Сначала выберите количество звёзд', true); return; }

    const now = Date.now();
    if (now - state.lastRatingSubmit < 8000) {
      showToast('⏳ Подождите пару секунд перед повторной отправкой', true);
      return;
    }
    state.lastRatingSubmit = now;

    const btn = $('submitRatingBtn');
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="loading-spinner"></span> Сохранение...'; }
    const text = ($('revText')?.value || '').trim();
    const existing = state.ratings.find((r) => r.oderId === state.currentUser.uid);

    try {
      const payload = {
        oderId: state.currentUser.uid,
        user: getDisplayName(),
        stars: state.pickedStars,
        text,
        date: firebase.firestore.FieldValue.serverTimestamp(),
        role: state.currentUserData?.role || 'user',
      };
      if (existing) {
        payload.edited = true;
        await db.collection('ratings').doc(existing.id).update(payload);
        showToast('✅ Оценка обновлена!');
      } else {
        await db.collection('ratings').add(payload);
        showToast('✅ Спасибо за вашу оценку!');
      }
    } catch (e) {
      showToast(`❌ Ошибка сохранения: ${e.message || e.code}`, true);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function findUsernameByUid(uid) {
    const r = state.ratings.find((it) => it.oderId === uid);
    return r ? r.user : String(uid).slice(0, 8) + '…';
  }

  function renderReviews() {
    const list = $('reviewList');
    if (!state.ratings.length) {
      list.innerHTML = '<div class="empty-note">Пока никто не оценил город. Будьте первым!</div>';
      return;
    }

    const staff = isStaff();
    const myUid = state.currentUser?.uid || null;

    list.innerHTML = state.ratings
      .slice()
      .sort((a, b) => toMillis(b.date) - toMillis(a.date))
      .map((r) => {
        const canDel = staff || (myUid && r.oderId === myUid);
        const authorLower = String(r.user || '').toLowerCase();
        let roleBadge = '<span class="role-badge badge-guest">Гость</span>';
        if (authorLower === MAYOR_NICK) roleBadge = '<span class="role-badge badge-mayor">👑 Мэр</span>';
        else if (r.role === 'deputy' || OWNER_NICKS.includes(authorLower)) roleBadge = '<span class="role-badge badge-deputy">⭐ Зам</span>';
        else if (r.role === 'admin') roleBadge = '<span class="role-badge badge-admin">⚔ Админ</span>';
        else if (r.role === 'sheriff') roleBadge = '<span class="role-badge badge-sheriff">🔰 Шериф</span>';
        else if (isBlacklisted(r.user)) roleBadge = '<span class="role-badge badge-banned">🚫 Заблокирован</span>';
        else if (isCitizen(r.user)) roleBadge = '<span class="role-badge badge-citizen">🛡️ Житель</span>';

        const upArr = Array.isArray(r.upvotes) ? r.upvotes : [];
        const downArr = Array.isArray(r.downvotes) ? r.downvotes : [];
        const score = upArr.length - downArr.length;
        const scoreClass = score > 0 ? 'positive' : score < 0 ? 'negative' : 'zero';
        const scoreText = score > 0 ? `+${score}` : String(score);

        let votesHtml =
          `<div class="review-votes">` +
          `<button class="vote-btn up${myUid && upArr.includes(myUid) ? ' active' : ''}" type="button" data-vote="${esc(r.id)}" data-dir="up" title="За">▲</button>` +
          `<span class="vote-score ${scoreClass}">${scoreText}</span>` +
          `<button class="vote-btn down${myUid && downArr.includes(myUid) ? ' active' : ''}" type="button" data-vote="${esc(r.id)}" data-dir="down" title="Против">▼</button>` +
          `</div>`;

        if (staff && (upArr.length || downArr.length)) {
          votesHtml += '<div class="vote-details">';
          if (upArr.length) {
            votesHtml += `<div class="vote-details-label up-label">▲ За (${upArr.length}):</div>`;
            votesHtml += upArr
              .map(
                (uid) =>
                  `<span class="vote-user-tag">${esc(findUsernameByUid(uid))} ` +
                  `<button class="vote-user-remove" type="button" data-rm-vote="${esc(r.id)}" data-uid="${esc(uid)}" data-dir="up" title="Удалить голос">✕</button></span>`
              )
              .join('');
          }
          if (downArr.length) {
            votesHtml += `<div class="vote-details-label down-label">▼ Против (${downArr.length}):</div>`;
            votesHtml += downArr
              .map(
                (uid) =>
                  `<span class="vote-user-tag">${esc(findUsernameByUid(uid))} ` +
                  `<button class="vote-user-remove" type="button" data-rm-vote="${esc(r.id)}" data-uid="${esc(uid)}" data-dir="down" title="Удалить голос">✕</button></span>`
              )
              .join('');
          }
          votesHtml += '</div>';
        }

        let replyHtml = '';
        if (r.adminReply) {
          const actions = staff
            ? `<span class="admin-reply-actions">` +
              `<button type="button" data-edit-reply="${esc(r.id)}" title="Изменить ответ">✏️</button>` +
              `<button type="button" data-del-reply="${esc(r.id)}" title="Удалить ответ">🗑️</button></span>`
            : '';
          replyHtml =
            `<div class="review-admin-reply">` +
            `<div class="review-admin-reply-label">💬 Ответ ${esc(r.adminReplyBy || 'Администрации')}${actions}</div>` +
            `<div class="review-admin-reply-text">${esc(r.adminReply)}</div></div>`;
        } else if (staff) {
          replyHtml =
            `<div class="review-reply-form">` +
            `<textarea id="rreply-${esc(r.id)}" placeholder="Ответить на отзыв..."></textarea>` +
            `<button class="btn-gold" type="button" data-send-reply="${esc(r.id)}">💬 Ответить</button></div>`;
        }

        const matchedCitizen = state.citizens.find((c) => c.name.toLowerCase() === authorLower);
        const revAvatar =
          matchedCitizen && isSafeDataUri(matchedCitizen.avatarData)
            ? `<img class="review-avatar${matchedCitizen.avatarSource === 'skin' ? ' pixelated' : ''}" src="${matchedCitizen.avatarData}" alt="" loading="lazy">`
            : '';

        const dateStr = r.date ? fmtDate(new Date(toMillis(r.date))) : 'Только что';
        return (
          `<div class="review-item"><div class="review-head">` +
          revAvatar +
          `<span class="review-author">${esc(r.user)}</span>` +
          roleBadge +
          getCustomTagHtml(r.user) +
          `<span class="review-stars">${starStr(r.stars)}</span>` +
          (r.edited ? '<span class="review-edited">(ред.)</span>' : '') +
          `<span class="review-date">${dateStr}</span>` +
          (canDel ? `<button class="btn-del" type="button" data-del-rating="${esc(r.id)}">Удалить</button>` : '') +
          `</div>` +
          (r.text ? `<div class="review-text">${esc(r.text)}</div>` : '') +
          replyHtml +
          votesHtml +
          `</div>`
        );
      })
      .join('');
  }

  $('reviewList').addEventListener('click', async (e) => {
    const delBtn = e.target.closest('[data-del-rating]');
    if (delBtn) {
      const id = delBtn.dataset.delRating;
      const target = state.ratings.find((r) => r.id === id);
      if (!target || !confirm(`Удалить оценку от ${target.user}?`)) return;
      try {
        await db.collection('ratings').doc(id).delete();
        if (target.oderId === state.currentUser?.uid) state.pickedStars = 0;
        showToast('🗑️ Оценка удалена');
        writeLog('delete_rating', target.user);
      } catch (err) {
        showToast(`❌ Ошибка: ${err.message || err.code}`, true);
      }
      return;
    }

    const voteBtn = e.target.closest('[data-vote]');
    if (voteBtn) {
      if (!state.currentUser) { showToast('⚠️ Войдите, чтобы голосовать', true); return; }
      const id = voteBtn.dataset.vote;
      const dir = voteBtn.dataset.dir;
      const review = state.ratings.find((r) => r.id === id);
      if (!review) return;
      const uid = state.currentUser.uid;
      const up = Array.isArray(review.upvotes) ? review.upvotes.slice() : [];
      const down = Array.isArray(review.downvotes) ? review.downvotes.slice() : [];
      if (dir === 'up') {
        const di = down.indexOf(uid); if (di !== -1) down.splice(di, 1);
        const ui = up.indexOf(uid); if (ui !== -1) up.splice(ui, 1); else up.push(uid);
      } else {
        const ui = up.indexOf(uid); if (ui !== -1) up.splice(ui, 1);
        const di = down.indexOf(uid); if (di !== -1) down.splice(di, 1); else down.push(uid);
      }
      try {
        await db.collection('ratings').doc(id).update({ upvotes: up, downvotes: down });
      } catch {
        showToast('❌ Ошибка голосования', true);
      }
      return;
    }

    const rmVoteBtn = e.target.closest('[data-rm-vote]');
    if (rmVoteBtn && isStaff()) {
      const id = rmVoteBtn.dataset.rmVote;
      const uid = rmVoteBtn.dataset.uid;
      const dir = rmVoteBtn.dataset.dir;
      const review = state.ratings.find((r) => r.id === id);
      if (!review) return;
      const up = Array.isArray(review.upvotes) ? review.upvotes.filter((x) => x !== uid || dir !== 'up') : [];
      const down = Array.isArray(review.downvotes) ? review.downvotes.filter((x) => x !== uid || dir !== 'down') : [];
      await db.collection('ratings').doc(id).update({ upvotes: up, downvotes: down });
      showToast('✅ Голос удалён');
      return;
    }

    const sendReplyBtn = e.target.closest('[data-send-reply]');
    if (sendReplyBtn && isStaff()) {
      const id = sendReplyBtn.dataset.sendReply;
      const text = ($('rreply-' + id)?.value || '').trim();
      if (!text) { showToast('⚠️ Введите ответ', true); return; }
      await db.collection('ratings').doc(id).update({
        adminReply: text,
        adminReplyBy: getDisplayName(),
        adminReplyAt: firebase.firestore.FieldValue.serverTimestamp(),
      });
      showToast('💬 Ответ опубликован');
      writeLog('admin_reply', id);
      return;
    }

    const editReplyBtn = e.target.closest('[data-edit-reply]');
    if (editReplyBtn && isStaff()) {
      const id = editReplyBtn.dataset.editReply;
      const review = state.ratings.find((r) => r.id === id);
      if (!review) return;
      const next = prompt('Изменить ответ администрации:', review.adminReply || '');
      if (next === null || !next.trim()) return;
      await db.collection('ratings').doc(id).update({
        adminReply: next.trim(),
        adminReplyBy: getDisplayName(),
        adminReplyAt: firebase.firestore.FieldValue.serverTimestamp(),
      });
      showToast('✏️ Ответ изменён');
      return;
    }

    const delReplyBtn = e.target.closest('[data-del-reply]');
    if (delReplyBtn && isStaff() && confirm('Удалить ответ администрации?')) {
      await db.collection('ratings').doc(delReplyBtn.dataset.delReply).update({
        adminReply: firebase.firestore.FieldValue.delete(),
        adminReplyBy: firebase.firestore.FieldValue.delete(),
        adminReplyAt: firebase.firestore.FieldValue.delete(),
      });
      showToast('🗑️ Ответ удалён');
    }
  });

  /* ==================== НАСТРОЙКИ И ОБРАЩЕНИЯ ==================== */
  function openSettings(tab = 'account') {
    state.settingsTab = tab;
    openModal('settingsModal');
    switchSettingsTab(tab);
  }

  function switchSettingsTab(tab) {
    if (tab === 'city' && !isStaff()) tab = 'account';
    if (tab === 'logs' && !hasMayorRights()) tab = 'account';
    state.settingsTab = tab;
    document.querySelectorAll('.settings-tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    ['account', 'theme', 'support', 'city', 'logs'].forEach((t) => {
      const pane = $('settings-' + t);
      if (pane) pane.hidden = t !== tab;
    });
    if (tab === 'account') renderSettingsAccount();
    if (tab === 'theme') renderThemeGrid();
    if (tab === 'support') renderSupport();
    if (tab === 'city') renderSettingsCity();
    if (tab === 'logs') renderSettingsLogs();
  }

  let logsCache = [];

  async function renderSettingsLogs() {
    const root = $('settingsLogsRoot');
    if (!root || !hasMayorRights()) return;
    root.innerHTML =
      `<div class="logs-toolbar">` +
      `<input type="text" id="logsFilterInput" placeholder="🔍 Фильтр (ник, действие...)">` +
      `<button class="btn-gold ghost btn-sm" type="button" id="logsRefreshBtn">🔄</button></div>` +
      `<div class="logs-scroll" id="logsList"><div class="settings-note"><span class="loading-spinner"></span> Загрузка логов...</div></div>`;

    $('logsRefreshBtn')?.addEventListener('click', renderSettingsLogs);
    $('logsFilterInput')?.addEventListener('input', drawLogsList);

    try {
      const snap = await db.collection('logs').orderBy('timestamp', 'desc').limit(100).get();
      logsCache = snap.docs.map((d) => ({ id: d.id, ...(d.data() || {}) }));
      drawLogsList();
    } catch (err) {
      const list = $('logsList');
      if (list) list.innerHTML = `<div class="settings-note">Ошибка загрузки: ${esc(err.message || err.code)}</div>`;
    }
  }

  function drawLogsList() {
    const list = $('logsList');
    if (!list) return;
    const q = ($('logsFilterInput')?.value || '').trim().toLowerCase();
    const items = q
      ? logsCache.filter((l) =>
          `${l.action || ''} ${l.user || ''} ${l.details || ''}`.toLowerCase().includes(q)
        )
      : logsCache;
    if (!items.length) {
      list.innerHTML = '<div class="settings-note">Записей нет</div>';
      return;
    }
    list.innerHTML = items
      .map((l) => {
        const dt = l.timestamp ? fmtDate(new Date(toMillis(l.timestamp))) : '';
        return (
          `<div class="log-row">` +
          `<div class="log-row-head"><span class="log-action">${esc(l.action || '—')}</span>` +
          `<span class="log-user">${esc(l.user || 'Гость')}</span>` +
          `<span class="log-time">${esc(dt)}</span></div>` +
          (l.details ? `<div class="log-details">${esc(l.details)}</div>` : '') +
          `</div>`
        );
      })
      .join('');
  }

  const DIM_LABELS = { overworld: 'Обычный мир', nether: 'Незер', end: 'Энд' };

  async function copyText(text, msg) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    showToast(msg || '📋 Скопировано!');
  }

  async function pollServerOnline() {
    const ip = String(state.siteSettings?.serverIp || '').trim();
    if (!ip) {
      state.onlineNicks = null;
      state.lastOnlineIp = '';
      renderCitizens();
      return;
    }
    try {
      const resp = await fetch(`https://api.mcsrvstat.us/3/${encodeURIComponent(ip)}`, { cache: 'no-store' });
      if (!resp.ok) return;
      const data = await resp.json();
      const list = data?.players?.list;
      if (data?.online && Array.isArray(list)) {
        state.onlineNicks = new Set(
          list.map((p) => String(typeof p === 'string' ? p : p.name || '').trim().toLowerCase()).filter(Boolean)
        );
      } else if (data?.online && data?.players?.online === 0) {
        state.onlineNicks = new Set();
      } else {
        state.onlineNicks = null;
      }
      renderCitizens();
    } catch {
      state.onlineNicks = null;
    }
  }

  function isSafeHttpUrl(url) {
    return typeof url === 'string' && /^https?:\/\/.+/i.test(url.trim());
  }

  function renderSiteSettingsPublic() {
    const s = state.siteSettings || {};
    const annEl = $('siteAnnouncement');
    const ann = String(s.announcement || '').trim();
    if (annEl) {
      annEl.hidden = !ann;
      annEl.textContent = ann ? `📢 ${ann}` : '';
    }

    const recOpen = s.recruitmentOpen !== false;
    const recBadge = $('recruitBadge');
    const becomeBtn = $('becomeCitizenBtn');
    if (recBadge) {
      recBadge.hidden = false;
      recBadge.className = `recruit-badge ${recOpen ? 'open' : 'closed'}`;
      recBadge.textContent = recOpen ? '🟢 Набор открыт' : '🔴 Набор закрыт';
    }
    if (becomeBtn) becomeBtn.hidden = !recOpen;

    const sec = $('locations');
    const metaRow = $('serverMetaRow');
    const list = $('locationsList');
    const cities = Array.isArray(s.cities) ? s.cities : [];
    const ip = String(s.serverIp || '').trim();
    const ver = String(s.serverVersion || '').trim();
    const links = s.links || {};

    if (ip !== state.lastOnlineIp) {
      state.lastOnlineIp = ip;
      pollServerOnline();
    }

    const chips = [];
    if (ip) {
      chips.push(
        `<div class="server-chip">IP: <code>${esc(ip)}</code>` +
        `<button class="server-chip-btn" type="button" data-copy-val="${esc(ip)}" data-copy-msg="📋 IP скопирован">Копировать</button></div>`
      );
    }
    if (ver) {
      chips.push(`<div class="server-chip">Версия: <code>${esc(ver)}</code></div>`);
    }
    if (isSafeHttpUrl(links.channel)) {
      chips.push(`<a class="server-chip" href="${esc(links.channel)}" target="_blank" rel="noopener noreferrer">📢 Канал</a>`);
    }
    if (isSafeHttpUrl(links.map)) {
      chips.push(`<a class="server-chip" href="${esc(links.map)}" target="_blank" rel="noopener noreferrer">🗺️ Карта</a>`);
    }
    if (isSafeHttpUrl(links.discord)) {
      chips.push(`<a class="server-chip" href="${esc(links.discord)}" target="_blank" rel="noopener noreferrer">💬 Discord</a>`);
    }

    if (!sec || !metaRow || !list) return;
    if (!cities.length && !chips.length) {
      sec.hidden = true;
      return;
    }
    sec.hidden = false;

    metaRow.hidden = !chips.length;
    metaRow.innerHTML = chips.join('');

    list.innerHTML = cities
      .map((ct) => {
        const coords = `${ct.x} ${ct.y} ${ct.z}`;
        const dim = DIM_LABELS[ct.dimension] || 'Обычный мир';
        const note = String(ct.note || '').trim();
        return (
          `<div class="location-card">` +
          `<div class="location-head"><span class="location-name">${esc(ct.name)}</span><span class="location-dim">${esc(dim)}</span></div>` +
          `<div class="coords-mono">${esc(coords)}</div>` +
          (note ? `<div class="location-note">${esc(note)}</div>` : '') +
          `<button class="location-copy" type="button" data-copy-val="${esc(coords)}" data-copy-msg="📋 Координаты скопированы">📋 Копировать</button>` +
          `</div>`
        );
      })
      .join('');
  }

  $('locations')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-copy-val]');
    if (btn) copyText(btn.dataset.copyVal, btn.dataset.copyMsg);
  });

  function renderSettingsCity() {
    const root = $('settingsCityRoot');
    if (!root || !isStaff()) return;
    const s = state.siteSettings || {};
    const cities = Array.isArray(s.cities) ? s.cities : [];
    const links = s.links || {};
    const recOpen = s.recruitmentOpen !== false;

    const citiesHtml = cities.length
      ? cities
          .map(
            (ct, i) =>
              `<div class="city-row">` +
              `<div class="city-row-info"><strong>${esc(ct.name)}</strong> · <code>${esc(ct.x)} ${esc(ct.y)} ${esc(ct.z)}</code> · ${esc(DIM_LABELS[ct.dimension] || 'Обычный мир')}${ct.note ? `<br><span style="color:var(--text-muted);font-size:0.78rem;">${esc(ct.note)}</span>` : ''}</div>` +
              `<button class="reg-action danger" type="button" data-del-city="${i}" title="Удалить">🗑️</button></div>`
          )
          .join('')
      : '<div class="settings-note" style="padding:10px;">Координаты городов пока не добавлены</div>';

    root.innerHTML =
      `<div class="settings-section-label">🌐 Сервер, набор и объявление</div>` +
      `<label class="recruit-toggle-row"><span>Набор жителей открыт</span><input type="checkbox" id="setRecruitOpen"${recOpen ? ' checked' : ''}></label>` +
      `<div class="field"><label for="setServerIp">IP сервера</label><input type="text" id="setServerIp" maxlength="80" placeholder="Например: play.lyramc.ru" value="${esc(s.serverIp || '')}"></div>` +
      `<div class="field"><label for="setServerVer">Версия</label><input type="text" id="setServerVer" maxlength="40" placeholder="Например: 1.21.4" value="${esc(s.serverVersion || '')}"></div>` +
      `<div class="field"><label for="setAnnouncement">Объявление вверху сайта (пусто — скрыто)</label><input type="text" id="setAnnouncement" maxlength="200" placeholder="Например: Набор жителей открыт" value="${esc(s.announcement || '')}"></div>` +
      `<div class="settings-section-label">🔗 Ссылки на ресурсы</div>` +
      `<div class="field"><label for="setLinkChannel">Канал города</label><input type="text" id="setLinkChannel" maxlength="200" placeholder="https://t.me/..." value="${esc(links.channel || '')}"></div>` +
      `<div class="field"><label for="setLinkMap">Карта мира (Dynmap / BlueMap)</label><input type="text" id="setLinkMap" maxlength="200" placeholder="https://..." value="${esc(links.map || '')}"></div>` +
      `<div class="field"><label for="setLinkDiscord">Discord</label><input type="text" id="setLinkDiscord" maxlength="200" placeholder="https://discord.gg/..." value="${esc(links.discord || '')}"></div>` +
      `<button class="btn-gold btn-full" type="button" data-city-act="save-meta">💾 Сохранить параметры</button>` +
      `<div class="settings-section-label">📍 Города и координаты (${cities.length}/5)</div>` +
      citiesHtml +
      (cities.length < 5
        ? `<div class="admin-divider">` +
          `<div class="field"><label for="cityNewName">Название города</label><input type="text" id="cityNewName" maxlength="32" placeholder="Например: Луриксбург"></div>` +
          `<div class="city-coords-grid">` +
          `<input type="text" id="cityNewX" inputmode="numeric" placeholder="X">` +
          `<input type="text" id="cityNewY" inputmode="numeric" placeholder="Y">` +
          `<input type="text" id="cityNewZ" inputmode="numeric" placeholder="Z"></div>` +
          `<div class="field"><select id="cityNewDim" class="settings-select">` +
          `<option value="overworld">Обычный мир</option><option value="nether">Незер</option><option value="end">Энд</option></select></div>` +
          `<div class="field"><label for="cityNewNote">Заметка (необязательно)</label><input type="text" id="cityNewNote" maxlength="80" placeholder="Например: главный склад"></div>` +
          `<div class="modal-error" id="cityError"></div>` +
          `<button class="btn-gold btn-full" type="button" data-city-act="add-city">➕ Добавить координаты</button></div>`
        : '<div class="settings-note" style="padding:10px;">Достигнут лимит: 5 городов</div>');
  }

  $('settingsCityRoot')?.addEventListener('click', async (e) => {
    if (!isStaff()) return;
    const act = e.target.closest('[data-city-act]')?.dataset.cityAct;
    if (act === 'save-meta') {
      const cleanUrl = (v) => (isSafeHttpUrl(v) ? v.trim() : '');
      try {
        await db.collection('site_settings').doc('main').set(
          {
            recruitmentOpen: Boolean($('setRecruitOpen')?.checked),
            serverIp: $('setServerIp').value.trim(),
            serverVersion: $('setServerVer').value.trim(),
            announcement: $('setAnnouncement').value.trim(),
            links: {
              channel: cleanUrl($('setLinkChannel').value),
              map: cleanUrl($('setLinkMap').value),
              discord: cleanUrl($('setLinkDiscord').value),
            },
          },
          { merge: true }
        );
        showToast('✅ Настройки сохранены');
        writeLog('site_settings', 'Обновлены параметры сайта');
      } catch (err) {
        showToast(`❌ Ошибка: ${err.message || err.code}`, true);
      }
      return;
    }
    if (act === 'add-city') {
      const name = $('cityNewName').value.trim();
      const x = parseInt($('cityNewX').value.trim(), 10);
      const y = parseInt($('cityNewY').value.trim(), 10);
      const z = parseInt($('cityNewZ').value.trim(), 10);
      const dimension = $('cityNewDim').value;
      const note = $('cityNewNote').value.trim().slice(0, 80);
      const errEl = $('cityError');
      errEl.textContent = '';
      if (!name) { errEl.textContent = 'Введите название города'; return; }
      if ([x, y, z].some((n) => Number.isNaN(n))) { errEl.textContent = 'X, Y, Z должны быть числами'; return; }
      const cities = Array.isArray(state.siteSettings.cities) ? state.siteSettings.cities.slice() : [];
      if (cities.length >= 5) { errEl.textContent = 'Лимит: максимум 5 городов'; return; }
      cities.push({ name, x, y, z, dimension, note });
      try {
        await db.collection('site_settings').doc('main').set({ cities }, { merge: true });
        showToast(`📍 Город «${name}» добавлен`);
        writeLog('city_add', `${name}: ${x} ${y} ${z}`);
      } catch (err) {
        errEl.textContent = err.message || err.code;
      }
      return;
    }
    const delBtn = e.target.closest('[data-del-city]');
    if (delBtn) {
      const idx = Number(delBtn.dataset.delCity);
      const cities = Array.isArray(state.siteSettings.cities) ? state.siteSettings.cities.slice() : [];
      const removed = cities.splice(idx, 1)[0];
      if (!removed || !confirm(`Удалить город «${removed.name}»?`)) return;
      try {
        await db.collection('site_settings').doc('main').set({ cities }, { merge: true });
        showToast(`🗑️ Город «${removed.name}» удалён`);
        writeLog('city_del', removed.name);
      } catch (err) {
        showToast(`❌ Ошибка: ${err.message || err.code}`, true);
      }
    }
  });

  $('openSettingsBtn').addEventListener('click', () => openSettings('account'));
  document.querySelectorAll('.settings-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchSettingsTab(btn.dataset.tab));
  });

  function renderSettingsAccount() {
    const el = $('settings-account');
    if (!state.currentUser) {
      el.innerHTML =
        `<div class="settings-note">Войдите в аккаунт, чтобы управлять профилем и писать администрации.</div>` +
        `<button class="btn-gold btn-full" type="button" data-acc-act="login">👤 Войти</button>`;
      return;
    }
    const name = getDisplayName();
    el.innerHTML =
      `<div class="settings-account-head">` +
      `<div class="nav-user-avatar">${esc(name.slice(0, 2).toUpperCase())}</div>` +
      `<div><div class="settings-account-name">${esc(name)}</div><div class="settings-account-role">${getRoleLabel()}</div></div></div>` +
      `<div class="settings-section-label">🔐 Смена пароля</div>` +
      `<div class="field"><input type="password" id="setPass1" placeholder="Новый пароль (мин. 6)" maxlength="40"></div>` +
      `<div class="field"><input type="password" id="setPass2" placeholder="Повторите пароль" maxlength="40"></div>` +
      `<div class="modal-error" id="setPassError"></div><div class="modal-success" id="setPassSuccess"></div>` +
      `<button class="btn-gold btn-full" type="button" data-acc-act="pass">🔑 Сохранить пароль</button>` +
      `<div class="settings-section-label">⚙️ Прочее</div>` +
      `<button class="btn-gold ghost btn-full" type="button" data-acc-act="logout">🚪 Выйти из аккаунта</button>` +
      `<div class="settings-section-label admin-form-label-danger">⚠️ Опасная зона</div>` +
      `<div class="settings-danger"><p>Удаление аккаунта необратимо: профиль и доступ будут стёрты.</p>` +
      `<div class="field"><input type="password" id="setDeletePass" placeholder="Введите пароль для подтверждения" maxlength="40"></div>` +
      `<div class="modal-error" id="setDeleteError"></div>` +
      `<button class="btn-gold btn-danger btn-full" type="button" data-acc-act="delete">🗑️ Удалить аккаунт</button></div>`;
  }

  $('settings-account').addEventListener('click', async (e) => {
    const act = e.target.closest('[data-acc-act]')?.dataset.accAct;
    if (!act) return;
    if (act === 'login') { closeModal('settingsModal'); openAuth('login'); return; }
    if (act === 'logout') { closeModal('settingsModal'); await logout(); return; }
    if (act === 'pass') {
      const p1 = $('setPass1').value;
      const p2 = $('setPass2').value;
      $('setPassError').textContent = '';
      $('setPassSuccess').textContent = '';
      if (p1.length < 6) { $('setPassError').textContent = 'Пароль не короче 6 символов'; return; }
      if (p1 !== p2) { $('setPassError').textContent = 'Пароли не совпадают'; return; }
      try {
        await auth.currentUser.updatePassword(p1);
        $('setPass1').value = '';
        $('setPass2').value = '';
        $('setPassSuccess').textContent = '✅ Пароль обновлён!';
        showToast('🔑 Пароль изменён');
      } catch (err) {
        $('setPassError').textContent = err.code === 'auth/requires-recent-login'
          ? 'Выйдите и войдите заново для смены пароля'
          : err.message || err.code;
      }
      return;
    }
    if (act === 'delete') {
      const pass = $('setDeletePass').value;
      $('setDeleteError').textContent = '';
      if (pass.length < 6) { $('setDeleteError').textContent = 'Введите пароль для подтверждения'; return; }
      if (!confirm('Удалить аккаунт НАВСЕГДА?')) return;
      try {
        const cred = firebase.auth.EmailAuthProvider.credential(state.currentUser.email, pass);
        await state.currentUser.reauthenticateWithCredential(cred);
        await db.collection('users').doc(state.currentUser.uid).delete();
        await auth.currentUser.delete();
        writeLog('account_delete', 'Пользователь удалил свой аккаунт');
        closeModal('settingsModal');
        showToast('🗑️ Аккаунт удалён');
      } catch (err) {
        $('setDeleteError').textContent = err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential'
          ? 'Неверный пароль'
          : err.message || err.code;
      }
    }
  });

  function renderSupport() {
    stopTicketWatch();
    const root = $('supportRoot');
    if (!state.currentUser) {
      root.innerHTML =
        `<div class="settings-note">Войдите в аккаунт, чтобы написать администрации.</div>` +
        `<button class="btn-gold btn-full" type="button" data-sup="login">👤 Войти</button>`;
      return;
    }
    root.innerHTML =
      `<div class="support-head"><button class="btn-gold" type="button" data-sup="new">✉️ Новое обращение</button>` +
      (isStaff() ? `<button class="btn-gold ghost" type="button" data-sup="toggle">${state.supportViewAll ? '👤 Мои обращения' : '📋 Все обращения'}</button>` : '') +
      `</div><div id="supportList"><div class="settings-note"><span class="loading-spinner"></span> Загрузка...</div></div>`;
    loadTicketList();
  }

  async function loadTicketList() {
    const list = $('supportList');
    if (!list) return;
    const useAll = isStaff() && state.supportViewAll;
    const query = useAll
      ? db.collection('tickets').orderBy('updatedAt', 'desc').limit(100)
      : db.collection('tickets').where('userId', '==', state.currentUser.uid);
    try {
      const snap = await query.get();
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      if (!useAll) items.sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
      if (!items.length) {
        list.innerHTML = '<div class="settings-note">Обращений пока нет</div>';
        return;
      }
      list.innerHTML = items
        .map(
          (t) =>
            `<button class="ticket-row" type="button" data-open-ticket="${esc(t.id)}">` +
            `<span class="ticket-type">${t.type === 'bug' ? '🐞' : '💡'}</span>` +
            `<span class="ticket-main"><span class="ticket-title">${esc(t.title)}</span>` +
            `<span class="ticket-meta">${useAll ? `${esc(t.username)} • ` : ''}${t.status === 'closed' ? '🔒 Закрыто' : '🟢 Открыто'} • ${t.messageCount || 1} сообщ.</span></span>` +
            `<span class="ticket-when">${t.updatedAt ? fmtDate(new Date(toMillis(t.updatedAt))) : ''}</span></button>`
        )
        .join('');
    } catch (err) {
      list.innerHTML = `<div class="settings-note">Ошибка загрузки: ${esc(err.message || err.code)}</div>`;
    }
  }

  function openNewTicket() {
    $('supportRoot').innerHTML =
      `<button class="link-back" type="button" data-sup="list">← Назад</button>` +
      `<div class="field"><label for="ticketType">Тип обращения</label>` +
      `<select id="ticketType" class="settings-select"><option value="bug">🐞 Ошибка</option><option value="suggestion">💡 Предложение</option></select></div>` +
      `<div class="field"><label for="ticketTitle">Кратко</label><input type="text" id="ticketTitle" maxlength="80" placeholder="Например: не работает кнопка"></div>` +
      `<div class="field"><label for="ticketText">Описание</label><textarea id="ticketText" rows="4" maxlength="1000" placeholder="Опишите подробнее..."></textarea></div>` +
      `<div class="modal-error" id="ticketError"></div>` +
      `<button class="btn-gold btn-full" type="button" data-sup="create">Отправить</button>`;
  }

  function renderTicketThread(id) {
    stopTicketWatch();
    const root = $('supportRoot');
    root.innerHTML = `<button class="link-back" type="button" data-sup="list">← Назад</button><div id="ticketThread"><div class="settings-note"><span class="loading-spinner"></span> Загрузка...</div></div>`;
    const thread = $('ticketThread');
    let ticketData = null;
    let msgsData = [];

    function paint() {
      if (!thread || !document.body.contains(thread)) { stopTicketWatch(); return; }
      if (!ticketData) return;
      const closed = ticketData.status === 'closed';
      const myUid = state.currentUser?.uid;
      const prevReply = $('ticketReply')?.value || '';
      const hadFocus = document.activeElement?.id === 'ticketReply';

      const msgsHtml = msgsData
        .map((d) =>
          `<div class="ticket-msg${d.senderId === myUid ? ' me' : ''}${d.isStaff ? ' staff' : ''}">` +
          `<div class="ticket-msg-author">${esc(d.senderName)}${d.isStaff ? ' 👑' : ''}${d.source === 'telegram' ? ' <span class="ticket-meta">(TG)</span>' : ''}</div>` +
          `<div class="ticket-msg-text">${esc(d.text)}</div></div>`
        )
        .join('');

      thread.innerHTML =
        `<div class="ticket-thread-head"><div class="ticket-thread-title">${ticketData.type === 'bug' ? '🐞' : '💡'} ${esc(ticketData.title)}</div>` +
        `<div class="ticket-meta">${esc(ticketData.username)} • ${closed ? '🔒 Закрыто' : '🟢 Открыто'}</div></div>` +
        `<div class="ticket-msgs">${msgsHtml}</div>` +
        (closed
          ? `<div class="settings-note">Обращение закрыто</div>` +
            (isStaff() ? `<button class="btn-gold ghost btn-full" type="button" data-ticket-status="${esc(id)}" data-status="open">Переоткрыть</button>` : '')
          : `<div class="field"><textarea id="ticketReply" rows="3" maxlength="1000" placeholder="Ваш ответ..."></textarea></div>` +
            `<div class="modal-error" id="ticketError"></div>` +
            `<div class="row-gap"><button class="btn-gold flex-1" type="button" data-ticket-reply="${esc(id)}">Отправить</button>` +
            (isStaff() ? `<button class="btn-gold ghost" type="button" data-ticket-status="${esc(id)}" data-status="closed">Закрыть</button>` : '') +
            `</div>`);
      const box = thread.querySelector('.ticket-msgs');
      if (box) box.scrollTop = box.scrollHeight;
      if (prevReply && $('ticketReply')) {
        $('ticketReply').value = prevReply;
        if (hadFocus) $('ticketReply').focus();
      }
    }

    state.ticketUnsub = db.collection('tickets').doc(id).onSnapshot(
      (doc) => {
        if (!doc.exists) { thread.innerHTML = '<div class="settings-note">Обращение не найдено</div>'; return; }
        ticketData = doc.data();
        paint();
      },
      (err) => { thread.innerHTML = `<div class="settings-note">Ошибка: ${esc(err.message || err.code)}</div>`; }
    );
    state.ticketMsgsUnsub = db.collection('tickets').doc(id).collection('messages').orderBy('createdAt', 'asc').onSnapshot(
      (snap) => {
        msgsData = snap.docs.map((m) => m.data());
        paint();
      },
      (err) => console.error('[Ticket messages listener]', err)
    );
  }

  $('supportRoot').addEventListener('click', async (e) => {
    const sup = e.target.closest('[data-sup]')?.dataset.sup;
    if (sup === 'login') { closeModal('settingsModal'); openAuth('login'); return; }
    if (sup === 'new') { openNewTicket(); return; }
    if (sup === 'toggle') { state.supportViewAll = !state.supportViewAll; renderSupport(); return; }
    if (sup === 'list') { renderSupport(); return; }
    if (sup === 'create') {
      const now = Date.now();
      if (now - state.lastTicketSubmit < 15000) { $('ticketError').textContent = '⏳ Подождите немного'; return; }
      const type = $('ticketType').value;
      const title = $('ticketTitle').value.trim();
      const text = $('ticketText').value.trim();
      if (title.length < 3) { $('ticketError').textContent = 'Введите тему (мин. 3 символа)'; return; }
      if (text.length < 5) { $('ticketError').textContent = 'Опишите проблему (мин. 5 символов)'; return; }
      state.lastTicketSubmit = now;
      const name = getDisplayName();
      const ref = await db.collection('tickets').add({
        userId: state.currentUser.uid,
        username: name,
        type,
        title,
        status: 'open',
        messageCount: 1,
        lastMessage: text.slice(0, 100),
        lastSender: 'user',
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      });
      await db.collection('tickets').doc(ref.id).collection('messages').add({
        senderId: state.currentUser.uid,
        senderName: name,
        isStaff: false,
        text,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      });
      showToast('✉️ Обращение отправлено');
      renderSupport();
      return;
    }

    const openId = e.target.closest('[data-open-ticket]')?.dataset.openTicket;
    if (openId) { renderTicketThread(openId); return; }

    const replyId = e.target.closest('[data-ticket-reply]')?.dataset.ticketReply;
    if (replyId) {
      const text = ($('ticketReply')?.value || '').trim();
      if (!text) { $('ticketError').textContent = 'Введите сообщение'; return; }
      $('ticketReply').value = '';
      const staff = isStaff();
      await db.collection('tickets').doc(replyId).collection('messages').add({
        senderId: state.currentUser.uid,
        senderName: getDisplayName(),
        isStaff: staff,
        text,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      });
      const d = await db.collection('tickets').doc(replyId).get();
      await db.collection('tickets').doc(replyId).update({
        updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
        messageCount: ((d.data() || {}).messageCount || 0) + 1,
        lastMessage: text.slice(0, 100),
        lastSender: staff ? 'staff' : 'user',
      });
      return;
    }

    const stBtn = e.target.closest('[data-ticket-status]');
    if (stBtn && isStaff()) {
      const id = stBtn.dataset.ticketStatus;
      await db.collection('tickets').doc(id).update({
        status: stBtn.dataset.status,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      });
    }
  });

  /* ==================== УПРАВЛЕНИЕ ПОЛЬЗОВАТЕЛЯМИ ==================== */
  $('staffUsersBtn').addEventListener('click', () => {
    if (!isStaff()) return;
    $('roleModalTitle').textContent = hasMayorRights() ? '👑 Управление ролями' : '📋 Зарегистрированные пользователи';
    $('roleModalSub').textContent = hasMayorRights()
      ? 'Смена ролей, теги и блокировка — прямо из списка'
      : 'Просмотр списка пользователей';
    $('roleSearch').value = '';
    $('roleAssignWrap').hidden = true;
    openModal('roleModal');
    loadRegisteredUsers();
  });

  async function loadUsersCache() {
    try {
      const snap = await db.collection('users').get();
      const cache = {};
      snap.forEach((d) => {
        const data = d.data();
        const name = data.username || data.displayName || '';
        if (name) cache[name.toLowerCase()] = data;
      });
      state.usersCache = cache;
    } catch (err) {
      console.warn('[Users cache]', err);
    }
  }

  async function loadRegisteredUsers() {
    const el = $('regUsersList');
    el.innerHTML = '<div class="citizens-empty"><span class="loading-spinner"></span> Загрузка...</div>';
    try {
      const snap = await db.collection('users').get();
      const order = { mayor: 0, deputy: 1, admin: 2, sheriff: 3, user: 4, deleted: 5 };
      state.roleUsers = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            uid: d.id,
            name: data.username || data.displayName || '—',
            role: data.role || 'user',
            previousRole: data.previousRole || 'user',
            customTag: data.customTag || '',
            customTagColor: data.customTagColor || '#b06cff',
          };
        })
        .sort((a, b) => {
          const oa = a.name.toLowerCase() === MAYOR_NICK ? 0 : order[a.role] ?? 4;
          const ob = b.name.toLowerCase() === MAYOR_NICK ? 0 : order[b.role] ?? 4;
          return oa - ob || a.name.localeCompare(b.name);
        });
      renderRoleUsers();
    } catch (err) {
      el.innerHTML = `<div class="citizens-empty">Ошибка загрузки: ${esc(err.message || err.code)}</div>`;
    }
  }

  function getEffectiveRole(u) {
    const lower = u.name.toLowerCase();
    if (lower === MAYOR_NICK) return 'mayor';
    if (OWNER_NICKS.includes(lower)) return 'deputy';
    return u.role || 'user';
  }

  function renderRoleUsers() {
    const q = $('roleSearch').value.trim().toLowerCase();
    const rf = state.roleFilter || 'all';
    const canEdit = hasMayorRights();

    const c = { mayor: 0, deputy: 0, admin: 0, sheriff: 0, user: 0, deleted: 0 };
    state.roleUsers.forEach((u) => {
      const r = getEffectiveRole(u);
      c[c[r] !== undefined ? r : 'user']++;
    });

    const chip = (key, cls, label, count) =>
      `<button class="role-stat role-stat-btn ${cls}${rf === key ? ' active' : ''}" type="button" data-role-filter="${key}">${label} ${count}</button>`;

    $('roleStats').innerHTML =
      chip('all', '', '👥', state.roleUsers.length) +
      chip('mayor', 'stat-mayor', '👑', c.mayor) +
      chip('deputy', 'stat-deputy', '⭐', c.deputy) +
      chip('admin', 'stat-admin', '⚔', c.admin) +
      chip('sheriff', 'stat-sheriff', '🔰', c.sheriff) +
      chip('user', '', '👤', c.user) +
      chip('deleted', 'stat-deleted', '🚫', c.deleted);

    const filtered = state.roleUsers.filter((u) => {
      if (q && !u.name.toLowerCase().includes(q)) return false;
      if (rf !== 'all' && getEffectiveRole(u) !== rf) return false;
      return true;
    });

    if (!filtered.length) {
      $('regUsersList').innerHTML = '<div class="citizens-empty">Никого не найдено</div>';
      return;
    }

    $('regUsersList').innerHTML = filtered
      .map((u) => {
        const lowerName = u.name.toLowerCase();
        const isMyr = lowerName === MAYOR_NICK;
        const isOwn = OWNER_NICKS.includes(lowerName);
        const isBlocked = u.role === 'deleted';
        const editable = canEdit && !isMyr && !isOwn && !isBlocked;
        const tagClass = isMyr ? 'reg-tag-mayor' : isOwn ? 'reg-tag-deputy' : isBlocked ? 'reg-tag-deleted' : `reg-tag-${u.role}`;
        const tagText = isMyr ? '👑 Мэр' : isOwn ? '⭐ Зам' : isBlocked ? '🚫 Заблокирован' : u.role === 'deputy' ? '⭐ Зам' : u.role === 'admin' ? '⚔ Админ' : u.role === 'sheriff' ? '🔰 Шериф' : 'Пользователь';
        const roleCtrl = editable
          ? `<select class="inline-role-select" data-role-select="${esc(u.uid)}" data-name="${esc(u.name)}">` +
            `<option value="user"${u.role === 'user' ? ' selected' : ''}>Пользователь</option>` +
            `<option value="deputy"${u.role === 'deputy' ? ' selected' : ''}>⭐ Зам</option>` +
            `<option value="sheriff"${u.role === 'sheriff' ? ' selected' : ''}>🔰 Шериф</option>` +
            `<option value="admin"${u.role === 'admin' ? ' selected' : ''}>⚔ Админ</option></select>`
          : `<span class="reg-user-role-tag ${tagClass}">${tagText}</span>`;

        const actions = canEdit && !isMyr && !isOwn
          ? isBlocked
            ? `<button class="reg-action" type="button" data-user-act="unblock" data-uid="${esc(u.uid)}" data-name="${esc(u.name)}" data-prev="${esc(u.previousRole)}" title="Разблокировать">✅</button>` +
              `<button class="reg-action danger" type="button" data-user-act="purge" data-uid="${esc(u.uid)}" data-name="${esc(u.name)}" title="Удалить">🗑️</button>`
            : `<button class="reg-action" type="button" data-user-act="tag" data-name="${esc(u.name)}" title="Кастомный тег">✏️</button>` +
              `<button class="reg-action danger" type="button" data-user-act="block" data-uid="${esc(u.uid)}" data-name="${esc(u.name)}" data-prev="${esc(u.role)}" title="Заблокировать">🚫</button>` +
              `<button class="reg-action danger" type="button" data-user-act="purge" data-uid="${esc(u.uid)}" data-name="${esc(u.name)}" title="Удалить">🗑️</button>`
          : '';

        const customBadge = u.customTag
          ? `<span class="role-badge" style="background:${esc(u.customTagColor)}22;border:1px solid ${esc(u.customTagColor)}66;color:${esc(u.customTagColor)};">${esc(u.customTag)}</span>`
          : '';

        return (
          `<div class="reg-user-row">` +
          `<div class="reg-user-avatar-sm">${esc(u.name.slice(0, 2).toUpperCase())}</div>` +
          `<div class="reg-user-main"><div class="reg-user-name">${esc(u.name)}</div><div class="reg-user-sub">${customBadge}</div></div>` +
          roleCtrl + actions + `</div>`
        );
      })
      .join('');
  }

  $('roleSearch').addEventListener('input', renderRoleUsers);
  $('roleStats').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-role-filter]');
    if (!btn) return;
    state.roleFilter = btn.dataset.roleFilter;
    renderRoleUsers();
  });

  $('regUsersList').addEventListener('change', async (e) => {
    const sel = e.target.closest('[data-role-select]');
    if (!sel || !hasMayorRights()) return;
    const uid = sel.dataset.roleSelect;
    const name = sel.dataset.name;
    try {
      await db.collection('users').doc(uid).update({ role: sel.value });
      showToast(`👑 ${name} → ${sel.value}`);
      writeLog('assign_role', `${name} → ${sel.value}`);
      loadRegisteredUsers();
    } catch (err) {
      showToast(`❌ Ошибка: ${err.message || err.code}`, true);
    }
  });

  $('regUsersList').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-user-act]');
    if (!btn || !hasMayorRights()) return;
    const { userAct, uid, name, prev } = btn.dataset;
    if (userAct === 'tag') {
      $('tagNick').value = name;
      $('tagText').value = '';
      $('tagError').textContent = '';
      $('tagSuccess').textContent = '';
      $('roleAssignWrap').hidden = false;
      $('tagText').focus();
      return;
    }
    if (userAct === 'block' && confirm(`Заблокировать аккаунт «${name}»?`)) {
      await db.collection('users').doc(uid).set({ username: name, role: 'deleted', previousRole: prev || 'user', deletedAt: firebase.firestore.FieldValue.serverTimestamp(), deletedBy: getDisplayName() }, { merge: true });
      const snap = await db.collection('ratings').where('oderId', '==', uid).get();
      if (!snap.empty) { const b = db.batch(); snap.forEach((d) => b.delete(d.ref)); await b.commit(); }
      showToast(`🚫 ${name} заблокирован`);
      loadRegisteredUsers();
    } else if (userAct === 'unblock' && confirm(`Разблокировать аккаунт «${name}»?`)) {
      await db.collection('users').doc(uid).update({ role: prev || 'user', previousRole: firebase.firestore.FieldValue.delete(), deletedAt: firebase.firestore.FieldValue.delete(), deletedBy: firebase.firestore.FieldValue.delete() });
      showToast(`✅ ${name} разблокирован`);
      loadRegisteredUsers();
    } else if (userAct === 'purge' && confirm(`Удалить документ «${name}» из Firestore?`)) {
      await db.collection('users').doc(uid).delete();
      const snap = await db.collection('ratings').where('oderId', '==', uid).get();
      if (!snap.empty) { const b = db.batch(); snap.forEach((d) => b.delete(d.ref)); await b.commit(); }
      showToast(`🗑️ ${name} удалён`);
      loadRegisteredUsers();
    }
  });

  $('tagColors').addEventListener('click', (e) => {
    const btn = e.target.closest('.tag-color-btn');
    if (!btn) return;
    document.querySelectorAll('.tag-color-btn').forEach((b) => b.classList.remove('selected'));
    btn.classList.add('selected');
    state.selectedTagColor = btn.dataset.color;
  });

  $('assignTagBtn').addEventListener('click', async () => {
    if (!hasMayorRights()) return;
    const nick = $('tagNick').value.trim();
    const text = $('tagText').value.trim();
    $('tagError').textContent = '';
    $('tagSuccess').textContent = '';
    if (nick.length < 2 || !text) { $('tagError').textContent = 'Заполните ник и текст тега'; return; }
    const snap = await db.collection('users').where('username', '==', nick).get();
    if (snap.empty) { $('tagError').textContent = `Игрок «${nick}» не найден`; return; }
    await db.collection('users').doc(snap.docs[0].id).update({ customTag: text, customTagColor: state.selectedTagColor });
    $('tagSuccess').textContent = `✅ Тег «${text}» назначен`;
    await loadUsersCache();
    loadRegisteredUsers();
    renderReviews();
  });

  $('removeTagBtn').addEventListener('click', async () => {
    if (!hasMayorRights()) return;
    const nick = $('tagNick').value.trim();
    const snap = await db.collection('users').where('username', '==', nick).get();
    if (snap.empty) { $('tagError').textContent = `Игрок «${nick}» не найден`; return; }
    await db.collection('users').doc(snap.docs[0].id).update({
      customTag: firebase.firestore.FieldValue.delete(),
      customTagColor: firebase.firestore.FieldValue.delete(),
    });
    $('tagSuccess').textContent = `✅ Тег убран у ${nick}`;
    await loadUsersCache();
    loadRegisteredUsers();
    renderReviews();
  });

  /* ==================== РЕДАКТИРОВАНИЕ УСТАВА (АДМИНЫ) ==================== */
  const originalLawCards = {};

  function initLawCards() {
    document.querySelectorAll('#page-laws .section[id] .card, #page-economy .section[id] .card').forEach((card, idx) => {
      const secId = card.closest('.section[id]')?.id || 'sec';
      const key = `${secId}-${idx}`;
      card.dataset.lawKey = key;
      originalLawCards[key] = card.innerHTML;
    });
  }

  function formatSafeLawBody(text) {
    return esc(text)
      .replace(/\*\*(.+?)\*\*/g, '<strong class="highlight-text">$1</strong>')
      .split(/\n{2,}/)
      .map((para) => `<p>${para.replace(/\n/g, '<br>')}</p>`)
      .join('');
  }

  function applyLawOverrides() {
    const staff = isStaff();
    document.querySelectorAll('.card[data-law-key]').forEach((card) => {
      const key = card.dataset.lawKey;
      const ov = state.lawOverrides[key];
      if (ov && (ov.title || ov.bodyText)) {
        card.innerHTML =
          `<div class="card-title">${esc(ov.title || '')}</div>` +
          `<div class="law-override-body">${formatSafeLawBody(ov.bodyText || '')}</div>`;
      } else if (originalLawCards[key]) {
        card.innerHTML = originalLawCards[key];
      }
      if (staff) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'law-edit-btn';
        btn.dataset.editLaw = key;
        btn.textContent = '✏️ Изменить';
        card.appendChild(btn);
      }
    });
    state.searchIndex = [];
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-edit-law]');
    if (!btn || !isStaff()) return;
    const key = btn.dataset.editLaw;
    const card = document.querySelector(`.card[data-law-key="${key}"]`);
    if (!card) return;
    const ov = state.lawOverrides[key];
    state.editingLawKey = key;
    const titleText = ov?.title || card.querySelector('.card-title')?.textContent.trim() || '';
    const clone = card.cloneNode(true);
    clone.querySelector('.law-edit-btn')?.remove();
    clone.querySelector('.card-title')?.remove();
    const bodyText = ov?.bodyText || clone.innerText.trim();
    $('lawEditTitle').value = titleText;
    $('lawEditBody').value = bodyText;
    $('lawEditError').textContent = '';
    openModal('lawEditModal');
  });

  $('lawEditSaveBtn')?.addEventListener('click', async () => {
    const key = state.editingLawKey;
    if (!key || !isStaff()) return;
    const title = $('lawEditTitle').value.trim();
    const bodyText = $('lawEditBody').value.trim();
    if (!title || !bodyText) {
      $('lawEditError').textContent = 'Заполните заголовок и текст.';
      return;
    }
    try {
      await db.collection('laws_overrides').doc(key).set({
        title,
        bodyText,
        updatedBy: getDisplayName(),
        updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      });
      closeModal('lawEditModal');
      showToast('✅ Раздел Устава обновлён');
      writeLog('law_edit', key);
    } catch (err) {
      $('lawEditError').textContent = err.message || err.code;
    }
  });

  $('lawEditResetBtn')?.addEventListener('click', async () => {
    const key = state.editingLawKey;
    if (!key || !isStaff()) return;
    if (!confirm('Вернуть исходный текст этого раздела?')) return;
    try {
      await db.collection('laws_overrides').doc(key).delete();
      closeModal('lawEditModal');
      showToast('↩️ Восстановлен исходный текст');
      writeLog('law_reset', key);
    } catch (err) {
      $('lawEditError').textContent = err.message || err.code;
    }
  });

  /* ==================== ПУБЛИЧНЫЙ СБОР РЕСУРСОВ ==================== */
  function renderProjects() {
    const el = $('projectsList');
    const addBtn = $('addProjectBtn');
    if (addBtn) addBtn.hidden = !isStaff();
    if (!el) return;

    if (!state.projects.length) {
      el.innerHTML = '<div class="citizens-empty">Активных сборов пока нет</div>';
      return;
    }

    const staff = isStaff();
    const sorted = [...state.projects].sort((a, b) => {
      if ((a.status === 'done') !== (b.status === 'done')) return a.status === 'done' ? 1 : -1;
      return toMillis(b.updatedAt) - toMillis(a.updatedAt);
    });

    el.innerHTML =
      '<div class="projects-grid">' +
      sorted.map((p) => {
        const items = Array.isArray(p.items) ? p.items : [];
        const totalNeed = items.reduce((s, it) => s + Math.max(0, Number(it.need) || 0), 0);
        const totalHave = items.reduce((s, it) => s + Math.min(Math.max(0, Number(it.have) || 0), Math.max(0, Number(it.need) || 0)), 0);
        const pct = totalNeed > 0 ? Math.min(100, Math.round((totalHave / totalNeed) * 100)) : 0;
        const done = p.status === 'done' || (totalNeed > 0 && totalHave >= totalNeed);

        const itemsHtml = items.length
          ? items.map((it) => {
              const need = Math.max(1, Number(it.need) || 1);
              const have = Math.max(0, Number(it.have) || 0);
              const ipct = Math.min(100, Math.round((have / need) * 100));
              const idDone = done || have >= need;
              return (
                `<div class="proj-item">` +
                `<div class="proj-item-row">` +
                `<span class="proj-item-name" title="${esc(it.name)}">${esc(it.name)}</span>` +
                `<span class="proj-item-right">` +
                `<span class="proj-item-count">${have} / ${need}</span>` +
                (!idDone ? `<button class="proj-help-btn" type="button" data-pledge-proj="${esc(p.id)}" data-pledge-item="${esc(it.id)}">Помочь</button>` : '') +
                `</span></div>` +
                `<div class="proj-bar"><div class="proj-bar-fill${idDone ? ' done' : ''}" style="width:${ipct}%"></div></div>` +
                `</div>`
              );
            }).join('')
          : '<div class="ticket-meta">Список ресурсов ещё не заполнен</div>';

        const adminHtml = staff
          ? `<div class="project-admin-row">` +
            `<button class="btn-gold ghost btn-sm flex-1" type="button" data-edit-proj="${esc(p.id)}">✏️ Изменить</button>` +
            `<button class="btn-gold btn-danger btn-sm" type="button" data-del-proj="${esc(p.id)}" data-name="${esc(p.title)}" title="Удалить проект">🗑️</button>` +
            `</div>`
          : '';

        return (
          `<div class="project-card${done ? ' is-done' : ''}">` +
          `<div class="project-head">` +
          `<div><div class="project-title">${esc(p.title)}</div>` +
          (p.note ? `<div class="project-note">${esc(p.note)}</div>` : '') +
          `</div>` +
          `<span class="project-badge${done ? ' done' : ''}">${done ? '✅ Готово' : '🔨 Сбор'}</span>` +
          `</div>` +
          (totalNeed > 0
            ? `<div class="project-overall"><div class="project-overall-meta"><span>Общий прогресс</span><span>${pct}%</span></div>` +
              `<div class="proj-bar"><div class="proj-bar-fill${done ? ' done' : ''}" style="width:${pct}%"></div></div></div>`
            : '') +
          `<div class="proj-items">${itemsHtml}</div>` +
          adminHtml +
          `</div>`
        );
      }).join('') +
      '</div>';
  }

  function openPledgeModal(projectId, itemId) {
    const proj = state.projects.find((p) => p.id === projectId);
    if (!proj) return;
    const item = (proj.items || []).find((it) => it.id === itemId);
    if (!item) return;
    const rem = Math.max(1, (Number(item.need) || 0) - (Number(item.have) || 0));
    state.pledgeTarget = { projectId, projectTitle: proj.title, itemId, itemName: item.name, rem };
    $('pledgeModalSub').textContent = `${proj.title} — ${item.name} (осталось ${rem})`;
    $('pledgeNick').value = state.currentUser ? getDisplayName() : (localStorage.getItem('lb_guest_nick') || '');
    $('pledgeAmount').value = String(rem);
    $('pledgeContact').value = '';
    $('pledgeNote').value = '';
    $('pledgeHp').value = '';
    $('pledgeError').textContent = '';
    openModal('pledgeModal');
  }

  function addProjEditorRow(item) {
    const editor = $('projItemsEditor');
    if (!editor) return;
    if (editor.children.length >= 15) {
      $('projEditError').textContent = 'Максимум 15 ресурсов на проект';
      return;
    }
    const row = document.createElement('div');
    row.className = 'proj-editor-row';
    row.dataset.itemId = item?.id || `i${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
    row.innerHTML =
      `<input type="text" class="pe-name" maxlength="60" placeholder="Ресурс (напр. Камень)" value="${esc(item?.name || '')}">` +
      `<input type="number" class="pe-have" min="0" max="100000" step="1" placeholder="Есть" value="${esc(String(item?.have ?? 0))}">` +
      `<input type="number" class="pe-need" min="1" max="100000" step="1" placeholder="Нужно" value="${esc(String(item?.need ?? 64))}">` +
      `<button class="proj-editor-del" type="button" title="Убрать">✕</button>`;
    editor.appendChild(row);
  }

  function openProjectEditModal(projectId) {
    if (!isStaff()) return;
    const proj = projectId ? state.projects.find((p) => p.id === projectId) : null;
    state.editingProjectId = proj ? proj.id : null;
    $('projectEditTitle').textContent = proj ? '✏️ Редактировать проект' : '🏗️ Новый проект';
    $('projTitleInput').value = proj?.title || '';
    $('projNoteInput').value = proj?.note || '';
    $('projStatusInput').value = proj?.status === 'done' ? 'done' : 'active';
    $('projEditError').textContent = '';
    const editor = $('projItemsEditor');
    editor.innerHTML = '';
    const items = Array.isArray(proj?.items) && proj.items.length ? proj.items : [{ name: '', have: 0, need: 64 }];
    items.forEach(addProjEditorRow);
    openModal('projectEditModal');
  }

  $('addProjectBtn')?.addEventListener('click', () => openProjectEditModal(null));
  $('projAddItemBtn')?.addEventListener('click', () => addProjEditorRow({ name: '', have: 0, need: 64 }));
  $('projItemsEditor')?.addEventListener('click', (e) => {
    const del = e.target.closest('.proj-editor-del');
    if (del) del.closest('.proj-editor-row')?.remove();
  });

  $('projSaveBtn')?.addEventListener('click', async () => {
    if (!isStaff()) return;
    const title = $('projTitleInput').value.trim();
    const note = $('projNoteInput').value.trim().slice(0, 200);
    const status = $('projStatusInput').value === 'done' ? 'done' : 'active';
    if (title.length < 2) { $('projEditError').textContent = 'Введите название (мин. 2 символа)'; return; }
    const rows = [...$('projItemsEditor').querySelectorAll('.proj-editor-row')];
    const items = [];
    for (const r of rows) {
      const name = r.querySelector('.pe-name').value.trim();
      const have = Math.max(0, Math.min(100000, parseInt(r.querySelector('.pe-have').value, 10) || 0));
      const need = Math.max(1, Math.min(100000, parseInt(r.querySelector('.pe-need').value, 10) || 0));
      if (!name) continue;
      items.push({ id: r.dataset.itemId, name: name.slice(0, 60), have, need });
    }
    if (!items.length) { $('projEditError').textContent = 'Добавьте хотя бы один ресурс'; return; }

    try {
      const payload = {
        title: title.slice(0, 80),
        note,
        status,
        items,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      };
      if (state.editingProjectId) {
        await db.collection('projects').doc(state.editingProjectId).update(payload);
        showToast('✅ Проект обновлён');
        writeLog('project_edit', title);
      } else {
        payload.createdAt = firebase.firestore.FieldValue.serverTimestamp();
        await db.collection('projects').add(payload);
        showToast('✅ Проект добавлен');
        writeLog('project_add', title);
      }
      closeModal('projectEditModal');
    } catch (err) {
      $('projEditError').textContent = err.message || err.code;
    }
  });

  $('projectsList')?.addEventListener('click', async (e) => {
    const helpBtn = e.target.closest('[data-pledge-proj]');
    if (helpBtn) {
      openPledgeModal(helpBtn.dataset.pledgeProj, helpBtn.dataset.pledgeItem);
      return;
    }
    const editBtn = e.target.closest('[data-edit-proj]');
    if (editBtn && isStaff()) {
      openProjectEditModal(editBtn.dataset.editProj);
      return;
    }
    const delBtn = e.target.closest('[data-del-proj]');
    if (delBtn && isStaff()) {
      if (!confirm(`Удалить проект «${delBtn.dataset.name}»?`)) return;
      try {
        await db.collection('projects').doc(delBtn.dataset.delProj).delete();
        showToast('🗑️ Проект удалён');
        writeLog('project_delete', delBtn.dataset.name);
      } catch (err) {
        showToast(`❌ Ошибка: ${err.message || err.code}`, true);
      }
    }
  });

  $('pledgeSubmitBtn')?.addEventListener('click', async () => {
    const target = state.pledgeTarget;
    if (!target) return;
    if ($('pledgeHp').value.trim()) { closeModal('pledgeModal'); return; }
    const now = Date.now();
    if (now - state.lastPledgeSubmit < 15000) {
      $('pledgeError').textContent = '⏳ Подождите немного перед повторной отправкой';
      return;
    }
    const helperNick = $('pledgeNick').value.trim();
    const amount = parseInt($('pledgeAmount').value, 10);
    const contact = $('pledgeContact').value.trim().slice(0, 64);
    const note = $('pledgeNote').value.trim().slice(0, 160);
    if (helperNick.length < 2 || helperNick.length > 24) {
      $('pledgeError').textContent = 'Укажите ник (2–24 символа)';
      return;
    }
    if (!Number.isInteger(amount) || amount < 1 || amount > 100000) {
      $('pledgeError').textContent = 'Количество должно быть от 1 до 100000';
      return;
    }
    state.lastPledgeSubmit = now;
    try {
      const payload = {
        projectId: target.projectId,
        projectTitle: String(target.projectTitle || '').slice(0, 80),
        itemId: target.itemId,
        itemName: String(target.itemName || '').slice(0, 60),
        amount,
        helperNick,
        status: 'pending',
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      };
      if (contact) payload.contact = contact;
      if (note) payload.note = note;
      await db.collection('project_pledges').add(payload);
      if (!state.currentUser) localStorage.setItem('lb_guest_nick', helperNick);
      closeModal('pledgeModal');
      showToast('📦 Заявка отправлена администрации!');
    } catch (err) {
      $('pledgeError').textContent = `Ошибка: ${err.message || err.code}`;
    }
  });

  /* ==================== ОБНОВЛЕНИЕ UI И REAL-TIME ==================== */
  function refreshAllUi() {
    updateNavButtons();
    renderSiteSettingsPublic();
    renderProjects();
    renderCitizens();
    renderBlacklist();
    renderSummary();
    renderRateArea();
    renderReviews();
    applyLawOverrides();
    renderAuthBar();
  }

  function startListeners() {
    db.collection('site_settings').doc('main').onSnapshot(
      (doc) => {
        const d = doc.exists ? doc.data() || {} : {};
        state.siteSettings = {
          cities: Array.isArray(d.cities) ? d.cities : [],
          serverIp: String(d.serverIp || ''),
          serverVersion: String(d.serverVersion || ''),
          announcement: String(d.announcement || ''),
          recruitmentOpen: d.recruitmentOpen !== false,
          links: {
            channel: String((d.links || {}).channel || ''),
            map: String((d.links || {}).map || ''),
            discord: String((d.links || {}).discord || ''),
          },
        };
        renderSiteSettingsPublic();
        if (state.settingsTab === 'city' && $('settingsModal')?.classList.contains('open')) {
          renderSettingsCity();
        }
      },
      (err) => console.error('[Site settings listener]', err)
    );

    db.collection('laws_overrides').onSnapshot(
      (snap) => {
        const map = {};
        snap.forEach((d) => { map[d.id] = d.data() || {}; });
        state.lawOverrides = map;
        applyLawOverrides();
      },
      (err) => console.error('[Laws overrides listener]', err)
    );
    db.collection('citizens').onSnapshot(
      (snap) => {
        state.citizens = snap.docs.map((d) => {
          const data = d.data() || {};
          return {
            id: d.id,
            name: String(data.name || '').trim(),
            post: String(data.post || 'citizen').trim() || 'citizen',
            avatarData: data.avatarData || '',
            avatarSource: data.avatarSource || '',
            skinData: data.skinData || '',
          };
        }).filter((c) => c.name);
        renderCitizens();
        renderReviews();
      },
      (err) => console.error('[Citizens listener]', err)
    );

    db.collection('projects').onSnapshot(
      (snap) => {
        state.projects = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        renderProjects();
      },
      (err) => console.error('[Projects listener]', err)
    );

    db.collection('blacklist').onSnapshot(
      (snap) => {
        state.blacklist = snap.docs.map((d) => ({
          id: d.id,
          name: String(d.data().name || '').trim(),
          reason: String(d.data().reason || '').trim(),
        })).filter((b) => b.name);
        renderBlacklist();
        renderRateArea();
        renderReviews();
      },
      (err) => console.error('[Blacklist listener]', err)
    );

    db.collection('ratings').orderBy('date', 'desc').onSnapshot(
      (snap) => {
        state.ratings = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        renderSummary();
        renderRateArea();
        renderReviews();
      },
      (err) => {
        console.error('[Ratings listener]', err);
        $('reviewList').innerHTML = `<div class="empty-note">⚠️ Ошибка загрузки отзывов: ${esc(err.message || err.code)}</div>`;
      }
    );
  }

  auth.onAuthStateChanged(async (user) => {
    state.currentUser = user;
    if (user) {
      try {
        const doc = await db.collection('users').doc(user.uid).get();
        if (doc.exists && doc.data().role === 'deleted') {
          await auth.signOut();
          state.currentUser = null;
          state.currentUserData = null;
          showToast('🚫 Ваш аккаунт заблокирован администрацией', true);
        } else if (doc.exists) {
          state.currentUserData = doc.data();
        } else {
          const fallback = user.displayName || (user.email ? user.email.split('@')[0] : 'Гражданин');
          state.currentUserData = { username: fallback, role: 'user' };
          await db.collection('users').doc(user.uid).set({
            username: fallback,
            role: 'user',
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
          });
        }
      } catch (err) {
        console.error('[Auth profile load]', err);
        state.currentUserData = { username: user.displayName || 'Гражданин', role: 'user' };
      }
    } else {
      state.currentUserData = null;
    }
    refreshAllUi();
    hideLoading();
  });

  /* ==================== СТАРТ ==================== */
  setTheme(localStorage.getItem('lb_theme') || 'end');
  setFontSize(localStorage.getItem('lb_font') || 'normal');
  initLawCards();
  buildToc();
  createParticles();
  loadUsersCache();
  startListeners();
  setInterval(pollServerOnline, 60000);

  const initialHash = location.hash.replace('#', '');
  if (PAGE_META[initialHash]) {
    switchPage(initialHash, false);
  }

  setTimeout(hideLoading, 4500);
})();
