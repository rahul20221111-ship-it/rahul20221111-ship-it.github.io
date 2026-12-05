/* ==========================================================================
   Rahul Das: site.js
   Navigation, search (Ctrl/Cmd + K), find-in-page, language menu,
   copy buttons, lightbox, gallery and other small behaviours.
   Shared by index.html and Next_Page.html.
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var PAGE = document.body.getAttribute('data-page') || 'home';   // "home" or "research"
  var HOME = 'index.html', RESEARCH = 'Next_Page.html';
  var EMAIL = 'rahul_20221111@students.iisertirupati.ac.in';

  /* ---------- Everything the search palette can jump to -------------------
     Add a line here when you add a section, document or profile. */
  var ENTRIES = [
    { g: 'Home', label: 'About', href: HOME + '#about', k: 'bio introduction' },
    { g: 'Home', label: 'Research interests', href: HOME + '#interests', k: 'topics' },
    { g: 'Home', label: 'Current positions', href: HOME + '#now', k: 'now tu dortmund iit tirupati' },
    { g: 'Home', label: 'Selected project: ultracold atoms in a harmonic trap', href: HOME + '#projects', k: 'simulation quench maxwell boltzmann youtube github' },
    { g: 'Home', label: 'Publications and preprints', href: HOME + '#publications', k: 'papers zenodo tc ii technetium ozone mot doi' },
    { g: 'Home', label: 'Corrections to reference sources', href: HOME + '#contributions', k: 'review scholarly contributions griffiths nist erratum' },
    { g: 'Home', label: 'CV, documents and profiles', href: HOME + '#contact', k: 'contact email cv courses orcid scholar researchgate github' },
    { g: 'Home', label: 'With support from', href: HOME + '#support', k: 'funding iiser isf humboldt' },
    { g: 'Research', label: 'Research overview', href: RESEARCH + '#top', k: 'research page' },
    { g: 'Research', label: 'IISER Thiruvananthapuram: ozone dissociation dynamics', href: RESEARCH + '#iiser-tvm', k: 'gope dea dissociative electron attachment ozone' },
    { g: 'Research', label: 'Bar-Ilan University: magneto-optical trap components', href: RESEARCH + '#bar-ilan', k: 'khaykovich mot lithium helmholtz antenna rf gui israel' },
    { g: 'Research', label: 'IIT Tirupati: relativistic atomic structure with FAC', href: RESEARCH + '#iit-tirupati', k: 'gangwar fac flexible atomic code oscillator strengths' },
    { g: 'Research', label: 'TU Dortmund: 2D laser collimation of an NH beam', href: RESEARCH + '#tu-dortmund', k: 'narevicius ms thesis nh molecular beam swap cooling franck condon lif' },
    { g: 'Research', label: 'Gallery', href: RESEARCH + '#gallery', k: 'photos pictures' },
    { g: 'Documents', label: 'Download CV (PDF)', href: 'cv.pdf', ext: true, k: 'resume' },
    { g: 'Documents', label: 'Download list of courses (PDF)', href: '排序后的成绩单.pdf', ext: true, k: 'transcript courses grades' },
    { g: 'Profiles', label: 'Google Scholar', href: 'https://scholar.google.com/citations?user=RLBk-zsAAAAJ&hl=en&authuser=1', ext: true, k: 'citations' },
    { g: 'Profiles', label: 'ORCID 0009-0001-7070-9029', href: 'https://orcid.org/0009-0001-7070-9029', ext: true },
    { g: 'Profiles', label: 'ResearchGate', href: 'https://www.researchgate.net/profile/Rahul-Das-52', ext: true },
    { g: 'Profiles', label: 'GitHub', href: 'https://github.com/rahul20221111-ship-it', ext: true, k: 'code' },
    { g: 'Actions', label: 'Copy email address', action: 'copy-email', k: 'mail contact' },
    { g: 'Actions', label: 'Email Rahul', href: 'mailto:' + EMAIL, k: 'mail contact' }
  ];

  var ICONS = {
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>',
    hash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M5 9h15M4 15h15M10 3 8 21M16 3l-2 18"/></svg>',
    doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 13h6M9 17h6"/></svg>',
    out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
    find: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 6h10M4 11h7M4 16h6"/><circle cx="16.5" cy="14.5" r="3.5"/><path d="m19 17 2.5 2.5"/></svg>'
  };

  /* ---------- Toast ---------- */
  var toastEl, toastTimer;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); toastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-on'); }, 1800);
  }

  function copyText(text, done) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast(done); } catch (e) { toast('Copy failed: select the text and copy it manually'); }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(function () { toast(done); }, fallback);
    else fallback();
  }

  /* ---------- Nav: scrolled state, progress line, active section ---------- */
  var nav = $('.nav');
  var toTop = $('.to-top');
  var ring = toTop && $('.ring circle', toTop);
  var RING_LEN = 2 * Math.PI * 23;
  if (ring) { ring.style.strokeDasharray = RING_LEN; ring.style.strokeDashoffset = RING_LEN; }
  var ticking = false;
  function onScroll() {
    ticking = false;
    var y = window.scrollY || window.pageYOffset;
    var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    var p = Math.min(1, y / max);
    if (nav) {
      nav.classList.toggle('is-scrolled', y > 24);
      nav.style.setProperty('--progress', p.toFixed(4));
    }
    if (toTop) {
      toTop.classList.toggle('is-visible', y > window.innerHeight * 0.8);
      if (ring) ring.style.strokeDashoffset = (RING_LEN * (1 - p)).toFixed(2);
    }
    updateBeamline();
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener('resize', onScroll);

  if (toTop) toTop.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' });
  });

  // highlight the nav link of the section in view
  var navLinks = $$('.nav__links a[href^="#"]');
  if (navLinks.length && 'IntersectionObserver' in window) {
    var map = {};
    navLinks.forEach(function (a) { var t = document.getElementById(a.getAttribute('href').slice(1)); if (t) map[t.id] = a; });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        navLinks.forEach(function (l) { l.classList.remove('is-active'); });
        if (map[en.target.id]) map[en.target.id].classList.add('is-active');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main > section[id]').forEach(function (sec) { spy.observe(sec); });
  }

  /* ---------- Research page: beamline fill + lit stations ---------- */
  var beamline = $('.beamline'), fill = beamline && $('.beamline__fill', beamline), stations = $$('.station');
  function updateBeamline() {
    if (!beamline) return;
    var r = beamline.getBoundingClientRect(), vh = window.innerHeight;
    var f = Math.min(1, Math.max(0, (vh * 0.55 - r.top) / r.height));
    if (fill) fill.style.setProperty('--fill', f.toFixed(4));
    stations.forEach(function (s) { s.classList.toggle('is-lit', s.getBoundingClientRect().top < vh * 0.55); });
  }

  /* ---------- Mobile menu sheet ---------- */
  var sheet = $('#sheet'), sheetBtn = $('[data-sheet-toggle]');
  function setSheet(open) {
    if (!sheet || sheet.hidden === !open) return;
    sheet.hidden = !open;
    if (sheetBtn) sheetBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    document.documentElement.style.overflow = open ? 'hidden' : '';
    if (open) { var f = $('a,button', sheet); if (f) f.focus(); } else if (sheetBtn) sheetBtn.focus();
  }
  if (sheetBtn) sheetBtn.addEventListener('click', function () { setSheet(sheet.hidden); });
  if (sheet) {
    sheet.addEventListener('click', function (e) {
      if (e.target.closest('[data-sheet-close]') || e.target.closest('a')) setSheet(false);
    });
  }

  /* ---------- Copy buttons ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-copy]');
    if (b) { copyText(b.getAttribute('data-copy'), b.getAttribute('data-copied') || 'Copied'); return; }
    var bib = e.target.closest('[data-bibtex]');
    if (bib) {
      var tpl = document.getElementById(bib.getAttribute('data-bibtex'));
      if (tpl) copyText(tpl.textContent.trim(), 'BibTeX copied');
    }
  });

  /* ---------- Last updated (uses the file's real modification date, not today's date) ---------- */
  $$('[data-last-updated]').forEach(function (el) {
    var d = new Date(document.lastModified);
    if (isNaN(d)) return;
    el.textContent = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    el.setAttribute('datetime', d.toISOString().slice(0, 10));
  });

  /* ---------- Wallpaper: use a portrait version on phones if you upload one ----------
     Upload e.g. "Website_Wallpaper_mobile.png" next to the original and it is
     picked up automatically on portrait screens. Nothing breaks if it is missing. */
  $$('.wallpaper__img[data-portrait]').forEach(function (el) {
    var desktop = el.getAttribute('data-landscape'), portrait = el.getAttribute('data-portrait');
    var mq = window.matchMedia('(orientation: portrait)'), ok = null;
    function apply() {
      if (mq.matches && ok === null) {
        var probe = new Image();
        probe.onload = function () { ok = true; apply(); };
        probe.onerror = function () { ok = false; };
        probe.src = portrait;
        return;
      }
      el.style.backgroundImage = 'url("' + (mq.matches && ok ? portrait : desktop) + '")';
    }
    if (mq.addEventListener) mq.addEventListener('change', apply); else if (mq.addListener) mq.addListener(apply);
    apply();
  });

  /* ---------- Language menu (Google Translate under the hood) ---------- */
  var LANGS = [['en', 'English', 'original'], ['de', 'Deutsch', ''], ['hi', 'हिन्दी', ''], ['zh-CN', '中文（简体）', ''], ['ru', 'Русский', ''], ['iw', 'עברית', '']];
  function currentLang() {
    var m = document.cookie.match(/(?:^|;\s*)googtrans=\/[^/]*\/([^;]+)/);
    return m ? decodeURIComponent(m[1]) : 'en';
  }
  function clearTransCookie() {
    var exp = '; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    document.cookie = 'googtrans=' + exp;
    document.cookie = 'googtrans=' + exp + '; domain=' + location.hostname;
    document.cookie = 'googtrans=' + exp + '; domain=.' + location.hostname;
  }
  function setLang(code) {
    if (code === currentLang()) return;
    if (code === 'en') { clearTransCookie(); location.reload(); return; }
    var combo = $('#google_translate_element select.goog-te-combo');
    if (combo) {
      combo.value = code;
      combo.dispatchEvent(new Event('change'));
      setTimeout(markLang, 300);
      return;
    }
    if (/^https?:/.test(location.protocol)) {
      document.cookie = 'googtrans=/en/' + code + '; path=/';
      location.reload();
    } else {
      window.open('https://translate.google.com/translate?sl=en&tl=' + encodeURIComponent(code) + '&u=' + encodeURIComponent(location.href), '_blank', 'noopener');
    }
  }
  var langBtn = $('[data-lang-toggle]'), langMenu = $('#lang-menu');
  function markLang() {
    var cur = currentLang();
    $$('[data-lang-current]').forEach(function (el) { el.textContent = cur === 'zh-CN' ? 'ZH' : cur === 'iw' ? 'HE' : cur.toUpperCase(); });
    $$('button[data-lang]').forEach(function (b) { b.setAttribute('aria-checked', b.getAttribute('data-lang') === cur ? 'true' : 'false'); });
  }
  function buildLangList(ul) {
    ul.innerHTML = LANGS.map(function (l) {
      return '<li role="none"><button type="button" role="menuitemradio" data-lang="' + l[0] + '" translate="no">' + l[1] + (l[2] ? ' <small>' + l[2] + '</small>' : '') + '</button></li>';
    }).join('');
  }
  $$('[data-lang-list]').forEach(buildLangList);
  function setLangMenu(open) {
    if (!langMenu || !langBtn) return;
    langMenu.hidden = !open;
    langBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) { var c = $('button[aria-checked="true"]', langMenu) || $('button', langMenu); if (c) c.focus(); }
  }
  if (langBtn) langBtn.addEventListener('click', function (e) { e.stopPropagation(); setLangMenu(langMenu.hidden); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-lang]');
    if (b) { setLangMenu(false); setSheet(false); setLang(b.getAttribute('data-lang')); return; }
    if (langMenu && !langMenu.hidden && !e.target.closest('.lang')) setLangMenu(false);
  });
  if (langMenu) langMenu.addEventListener('keydown', function (e) {
    var items = $$('button', langMenu), i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    if (e.key === 'Escape') { setLangMenu(false); langBtn.focus(); }
  });
  markLang();

  window.googleTranslateElementInit = function () {
    try {
      new google.translate.TranslateElement({ pageLanguage: 'en', includedLanguages: 'zh-CN,hi,de,iw,ru,en', autoDisplay: false }, 'google_translate_element');
    } catch (e) { /* translation stays available through the fallback link */ }
  };
  (function loadTranslate() {
    if (!$('#google_translate_element')) return;
    var s = document.createElement('script');
    s.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
    s.async = true;
    document.body.appendChild(s);
  })();

  /* ---------- Find in page ---------- */
  var findbar, findInput, findCount, hits = [], hitIndex = -1, lastQuery = '';
  function clearHits() {
    $$('mark.hit').forEach(function (m) {
      var p = m.parentNode; p.replaceChild(document.createTextNode(m.textContent), m); p.normalize();
    });
    hits = []; hitIndex = -1;
  }
  function highlight(q) {
    clearHits();
    lastQuery = q;
    if (!q || q.length < 2) { updateCount(); return; }
    var root = $('main') || document.body, needle = q.toLowerCase();
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        if (!n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        var p = n.parentElement;
        if (!p || p.closest('script,style,noscript,canvas,svg,template,.figbar .readout,.instrument__readout,[hidden],.sheet,.findbar')) return NodeFilter.FILTER_REJECT;
        return n.nodeValue.toLowerCase().indexOf(needle) > -1 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    var nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      var text = node.nodeValue, lower = text.toLowerCase(), frag = document.createDocumentFragment(), i = 0, j;
      while ((j = lower.indexOf(needle, i)) > -1) {
        if (j > i) frag.appendChild(document.createTextNode(text.slice(i, j)));
        var m = document.createElement('mark'); m.className = 'hit'; m.textContent = text.slice(j, j + needle.length);
        frag.appendChild(m); hits.push(m); i = j + needle.length;
      }
      if (i < text.length) frag.appendChild(document.createTextNode(text.slice(i)));
      node.parentNode.replaceChild(frag, node);
    });
    hitIndex = hits.length ? 0 : -1;
    focusHit();
  }
  function countMatches(q) {
    if (!q || q.length < 2) return 0;
    var t = (($('main') || document.body).textContent || '').toLowerCase(), n = 0, i = 0, needle = q.toLowerCase();
    while ((i = t.indexOf(needle, i)) > -1) { n++; i += needle.length; }
    return n;
  }
  function updateCount() {
    if (!findCount) return;
    findCount.textContent = !lastQuery || lastQuery.length < 2 ? '' : hits.length ? (hitIndex + 1) + ' / ' + hits.length : 'No matches';
  }
  function focusHit() {
    hits.forEach(function (h, i) { h.classList.toggle('is-current', i === hitIndex); });
    if (hitIndex > -1) hits[hitIndex].scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'center' });
    updateCount();
  }
  function moveHit(d) { if (!hits.length) return; hitIndex = (hitIndex + d + hits.length) % hits.length; focusHit(); }
  function buildFindbar() {
    findbar = document.createElement('div');
    findbar.className = 'findbar'; findbar.hidden = true; findbar.setAttribute('role', 'search');
    findbar.innerHTML =
      '<input type="search" aria-label="Find on this page" placeholder="Find on this page" autocomplete="off" spellcheck="false">' +
      '<span class="findbar__count" aria-live="polite"></span>' +
      '<button type="button" data-f="prev" aria-label="Previous match"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m6 15 6-6 6 6"/></svg></button>' +
      '<button type="button" data-f="next" aria-label="Next match"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button>' +
      '<button type="button" data-f="close" aria-label="Close find"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';
    document.body.appendChild(findbar);
    findInput = $('input', findbar); findCount = $('.findbar__count', findbar);
    var deb;
    findInput.addEventListener('input', function () { clearTimeout(deb); deb = setTimeout(function () { highlight(findInput.value.trim()); }, 160); });
    findInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        var q = findInput.value.trim();
        if (q !== lastQuery) highlight(q); else moveHit(e.shiftKey ? -1 : 1);
      }
      if (e.key === 'Escape') closeFind();
    });
    findbar.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var f = b.getAttribute('data-f');
      if (f === 'prev') moveHit(-1); else if (f === 'next') moveHit(1); else closeFind();
    });
  }
  function openFind(q) {
    if (!findbar) buildFindbar();
    findbar.hidden = false;
    findInput.value = q || '';
    highlight(findInput.value.trim());
    findInput.focus();
  }
  function closeFind() { if (!findbar) return; findbar.hidden = true; clearHits(); lastQuery = ''; }

  /* ---------- Command palette ---------- */
  var palette, pInput, pList, pItems = [], pIndex = 0;
  function pageOf(href) { return href.indexOf(RESEARCH) === 0 ? 'research' : href.indexOf(HOME) === 0 ? 'home' : null; }
  function localHref(href) {
    var pg = pageOf(href);
    if (pg && pg === PAGE && href.indexOf('#') > -1) return href.slice(href.indexOf('#'));
    return href;
  }
  function escapeHtml(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function buildPalette() {
    palette = document.createElement('dialog');
    palette.className = 'palette';
    palette.setAttribute('aria-label', 'Search the site');
    palette.innerHTML =
      '<div class="palette__field">' + ICONS.search +
      '<input class="palette__input" type="text" role="combobox" aria-expanded="true" aria-controls="palette-list" aria-autocomplete="list" placeholder="Search sections, papers, documents…" autocomplete="off" spellcheck="false"></div>' +
      '<ul class="palette__list" id="palette-list" role="listbox"></ul>' +
      '<div class="palette__foot"><span><kbd>↑</kbd> <kbd>↓</kbd> to move</span><span><kbd>Enter</kbd> to open</span><span><kbd>Esc</kbd> to close</span></div>';
    document.body.appendChild(palette);
    pInput = $('.palette__input', palette); pList = $('.palette__list', palette);
    pInput.addEventListener('input', renderPalette);
    pInput.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); selectItem(pIndex + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); selectItem(pIndex - 1); }
      else if (e.key === 'Enter') { e.preventDefault(); runItem(pItems[pIndex]); }
    });
    pList.addEventListener('click', function (e) {
      var li = e.target.closest('.palette__item'); if (!li) return;
      runItem(pItems[+li.getAttribute('data-i')]);
    });
    pList.addEventListener('mousemove', function (e) {
      var li = e.target.closest('.palette__item'); if (li) selectItem(+li.getAttribute('data-i'), true);
    });
    palette.addEventListener('click', function (e) { if (e.target === palette) palette.close(); });
  }
  function renderPalette() {
    var q = pInput.value.trim().toLowerCase(), words = q.split(/\s+/).filter(Boolean);
    pItems = [];
    if (q.length >= 2) {
      var n = countMatches(q);
      pItems.push({ g: 'On this page', label: 'Find “' + pInput.value.trim() + '” on this page', meta: n ? n + (n === 1 ? ' match' : ' matches') : 'no matches', find: pInput.value.trim(), icon: 'find' });
    }
    ENTRIES.forEach(function (en) {
      var hay = (en.label + ' ' + en.g + ' ' + (en.k || '')).toLowerCase();
      if (words.every(function (w) { return hay.indexOf(w) > -1; })) pItems.push(en);
    });
    var html = '', lastG = '';
    pItems.forEach(function (it, i) {
      if (it.g !== lastG) { html += '<li class="palette__group" role="presentation">' + escapeHtml(it.g) + '</li>'; lastG = it.g; }
      var icon = it.icon ? ICONS[it.icon] : it.action ? ICONS.copy : it.ext ? (/\.pdf$/i.test(it.href) ? ICONS.doc : ICONS.out) : ICONS.hash;
      var meta = it.meta || (it.ext && !/\.pdf$/i.test(it.href) ? 'opens in new tab' : '');
      html += '<li class="palette__item" role="option" id="pi-' + i + '" data-i="' + i + '" aria-selected="false">' + icon +
        '<span class="pi-label">' + escapeHtml(it.label) + '</span>' + (meta ? '<span class="pi-meta">' + escapeHtml(meta) + '</span>' : '') + '</li>';
    });
    if (!pItems.length) html = '<li class="palette__empty" role="presentation">Nothing matches “' + escapeHtml(pInput.value.trim()) + '”. Try a shorter word.</li>';
    pList.innerHTML = html;
    selectItem(0, true);
  }
  function selectItem(i, noScroll) {
    if (!pItems.length) return;
    pIndex = (i + pItems.length) % pItems.length;
    $$('.palette__item', pList).forEach(function (li) { li.setAttribute('aria-selected', +li.getAttribute('data-i') === pIndex ? 'true' : 'false'); });
    var cur = $('#pi-' + pIndex, pList);
    if (cur) { pInput.setAttribute('aria-activedescendant', cur.id); if (!noScroll) cur.scrollIntoView({ block: 'nearest' }); }
  }
  function runItem(it) {
    if (!it) return;
    palette.close();
    if (it.find) { openFind(it.find); return; }
    if (it.action === 'copy-email') { copyText(EMAIL, 'Email address copied'); return; }
    var href = localHref(it.href);
    if (href.charAt(0) === '#') {
      var t = document.getElementById(href.slice(1));
      if (t) { t.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' }); history.replaceState(null, '', href); }
      return;
    }
    if (it.ext) window.open(href, '_blank', 'noopener'); else location.href = href;
  }
  function openPalette(q) {
    if (!palette) buildPalette();
    if (typeof palette.showModal !== 'function') { openFind(q || ''); return; }
    setSheet(false); setLangMenu(false);
    pInput.value = q || '';
    renderPalette();
    if (!palette.open) palette.showModal();
    pInput.focus();
  }
  $$('[data-open-palette]').forEach(function (b) { b.addEventListener('click', function () { openPalette(''); }); });
  document.addEventListener('keydown', function (e) {
    var typing = /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '') || (document.activeElement && document.activeElement.isContentEditable);
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); openPalette(''); }
    else if (e.key === '/' && !typing) { e.preventDefault(); openPalette(''); }
    else if (e.key === 'Escape') { if (sheet && !sheet.hidden) setSheet(false); if (langMenu && !langMenu.hidden) setLangMenu(false); }
  });
  // show the right shortcut on Macs
  if (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) $$('[data-kbd-mod]').forEach(function (k) { k.textContent = '⌘ K'; });

  /* ---------- Tabs (simulation / video) ---------- */
  $$('[role="tablist"]').forEach(function (list) {
    var tabs = $$('[role="tab"]', list);
    function select(tab) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(t); });
      t.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (d) { e.preventDefault(); var n = tabs[(i + d + tabs.length) % tabs.length]; select(n); n.focus(); }
      });
    });
  });

  /* ---------- Lite YouTube: the player only loads when clicked ---------- */
  $$('[data-yt]').forEach(function (box) {
    var id = box.getAttribute('data-yt'), btn = $('button', box);
    if (!btn) return;
    btn.addEventListener('click', function () {
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0';
      f.title = box.getAttribute('data-title') || 'YouTube video';
      f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      f.allowFullscreen = true;
      box.replaceChild(f, btn);
    });
  });

  /* ---------- Lightbox for figures and gallery photos ---------- */
  var lb;
  function openLightbox(src, alt, caption, isPhoto) {
    if (!lb) {
      lb = document.createElement('dialog');
      lb.className = 'lightbox';
      lb.innerHTML = '<div class="lightbox__inner"><img class="lightbox__img" alt=""><p class="caption"></p></div>' +
        '<button class="tool-btn lightbox__close" type="button" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';
      document.body.appendChild(lb);
      lb.addEventListener('click', function (e) { if (e.target.closest('.lightbox__close') || !e.target.closest('img')) lb.close(); });
    }
    var img = $('.lightbox__img', lb);
    img.src = src; img.alt = alt || ''; img.classList.toggle('is-photo', !!isPhoto);
    $('.caption', lb).innerHTML = caption || '';
    if (typeof lb.showModal === 'function') lb.showModal(); else window.open(src, '_blank');
  }
  document.addEventListener('click', function (e) {
    var fr = e.target.closest('.plate__frame');
    if (fr && !fr.closest('.is-missing')) {
      var img = $('img', fr), cap = fr.parentNode.querySelector('figcaption');
      openLightbox(img.currentSrc || img.src, img.alt, cap ? cap.innerHTML : '', false);
    }
  });

  /* ---------- Gallery carousel (swipe on phones, arrows/keys on desktop) ---------- */
  $$('[data-carousel]').forEach(function (root) {
    var track = $('.carousel__track', root), slides = $$('.carousel__slide', root);
    var dotsWrap = $('.carousel__dots', root), count = $('.carousel__count', root), cap = $('[data-carousel-caption]', root);
    var bar = $('.carousel__progress', root), idx = 0, timer = 0, paused = false, t0 = 0, raf = 0, DUR = 5000;
    if (!track || !slides.length) return;
    dotsWrap.innerHTML = slides.map(function (_, i) { return '<button type="button" aria-label="Show photo ' + (i + 1) + '"></button>'; }).join('');
    var dots = $$('button', dotsWrap);
    function show(i, smooth) {
      idx = (i + slides.length) % slides.length;
      track.scrollTo({ left: idx * track.clientWidth, behavior: smooth === false || REDUCED ? 'auto' : 'smooth' });
      sync();
    }
    function sync() {
      dots.forEach(function (d, i) { d.setAttribute('aria-current', i === idx ? 'true' : 'false'); });
      if (count) count.textContent = String(idx + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0');
      if (cap) cap.textContent = slides[idx].getAttribute('data-caption') || '';
      t0 = performance.now();
    }
    var st;
    track.addEventListener('scroll', function () {
      clearTimeout(st);
      st = setTimeout(function () {
        var i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
        if (i !== idx) { idx = i; sync(); }
      }, 80);
    }, { passive: true });
    $('.carousel__btn--prev', root).addEventListener('click', function () { show(idx - 1); });
    $('.carousel__btn--next', root).addEventListener('click', function () { show(idx + 1); });
    dots.forEach(function (d, i) { d.addEventListener('click', function () { show(i); }); });
    root.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(idx - 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); show(idx + 1); }
    });
    slides.forEach(function (s) {
      var img = $('img', s);
      if (img) img.addEventListener('click', function () { if (!s.classList.contains('is-missing')) openLightbox(img.currentSrc || img.src, img.alt, s.getAttribute('data-caption') || '', true); });
    });
    ['mouseenter', 'focusin', 'touchstart'].forEach(function (ev) { root.addEventListener(ev, function () { paused = true; }, { passive: true }); });
    ['mouseleave', 'focusout'].forEach(function (ev) { root.addEventListener(ev, function () { paused = false; t0 = performance.now(); }); });
    root.addEventListener('touchend', function () { setTimeout(function () { paused = false; t0 = performance.now(); }, 4000); }, { passive: true });
    var visible = false;
    if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; t0 = performance.now(); }).observe(root);
    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (REDUCED || paused || !visible || document.hidden) { t0 = now - (bar ? parseFloat(bar.dataset.p || 0) * DUR : 0); return; }
      var p = Math.min(1, (now - t0) / DUR);
      if (bar) { bar.style.transform = 'scaleX(' + p.toFixed(4) + ')'; bar.dataset.p = p; }
      if (p >= 1) show(idx + 1);
    }
    sync();
    if (!REDUCED) raf = requestAnimationFrame(frame); else if (bar) bar.hidden = true;
    window.addEventListener('resize', function () { show(idx, false); });
  });

  onScroll();
})();
