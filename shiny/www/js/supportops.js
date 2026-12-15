/* SupportOps — navegação, sidebar e motion. */
(() => {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  const shell = $('#shell');
  const sidebar = $('#sidebar');
  const content = $('#content');
  const navList = $('#nav-list');
  const indicator = navList.querySelector('.indicator');
  const mobile = window.matchMedia('(max-width: 767.98px)');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const plain = (s) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

  /* ---------- indicador ativo ---------- */
  function placeIndicator() {
    const active = navList.querySelector('[aria-current="page"]');
    if (!active || !active.offsetHeight) return;
    indicator.style.height = `${active.offsetHeight}px`;
    indicator.style.transform = `translateY(${active.offsetTop}px)`;
    if (!indicator.classList.contains('is-ready')) {
      indicator.classList.add('is-ready');
      // a primeira posição não anima
      requestAnimationFrame(() => requestAnimationFrame(() => indicator.classList.add('is-animated')));
    }
  }
  new ResizeObserver(placeIndicator).observe(navList);
  window.addEventListener('resize', placeIndicator);

  /* ---------- navegação ---------- */
  function goTo(view) {
    const item = navList.querySelector(`[data-view="${view}"]`);
    if (!item) return;
    $$('.nav-item').forEach((el) => el.removeAttribute('aria-current'));
    item.setAttribute('aria-current', 'page');
    content.dataset.view = view;
    $('#view-title').textContent = item.dataset.label;
    $('#filters').hidden = view === 'methodology';
    placeIndicator();
    Shiny.setInputValue('nav', view, { priority: 'event' });
    content.scrollTop = 0;
    if (mobile.matches) setDrawer(false);
  }
  navList.addEventListener('click', (event) => {
    const item = event.target.closest('.nav-item');
    if (item) goTo(item.dataset.view);
  });

  /* ---------- recolher ---------- */
  const collapse = $('#collapse');
  let resizeFallback;
  const announceResize = () => { clearTimeout(resizeFallback); window.dispatchEvent(new Event('resize')); };
  function setCollapsed(value) {
    shell.classList.toggle('is-collapsed', value);
    collapse.setAttribute('aria-expanded', String(!value));
    collapse.setAttribute('aria-label', value ? 'Expandir menu' : 'Recolher menu');
    try { localStorage.setItem('supportops-collapsed', value ? '1' : ''); } catch {}
    // sem transição (movimento reduzido) o transitionend não dispara
    resizeFallback = setTimeout(announceResize, 320);
  }
  collapse.addEventListener('click', () => setCollapsed(!shell.classList.contains('is-collapsed')));
  sidebar.addEventListener('transitionend', (event) => {
    if (event.target === sidebar && event.propertyName === 'width') announceResize();
  });
  try { if (localStorage.getItem('supportops-collapsed')) setCollapsed(true); } catch {}

  /* ---------- drawer no celular ---------- */
  const menu = $('#menu');
  function setDrawer(open) {
    const wasOpen = shell.classList.contains('is-open');
    shell.classList.toggle('is-open', open);
    menu.setAttribute('aria-expanded', String(open));
    content.inert = open;   // mantém o foco dentro do menu
    if (open) sidebar.querySelector('[aria-current="page"]').focus({ preventScroll: true });
    else if (wasOpen) menu.focus({ preventScroll: true });
  }
  menu.addEventListener('click', () => setDrawer(true));
  $('#overlay').addEventListener('click', () => setDrawer(false));
  mobile.addEventListener('change', () => setDrawer(false));

  /* ---------- busca ---------- */
  const search = $('#nav-search');
  const searchBox = search.closest('.search');
  if (/Mac|iPhone|iPad/.test(navigator.platform)) $('#search-kbd').textContent = '⌘K';
  function focusSearch() {
    if (mobile.matches) setDrawer(true);
    else if (shell.classList.contains('is-collapsed')) setCollapsed(false);
    setTimeout(() => search.focus(), 30);
  }
  searchBox.addEventListener('click', () => { if (shell.classList.contains('is-collapsed')) focusSearch(); });
  search.addEventListener('input', () => searchBox.classList.remove('is-missing'));
  search.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    const term = plain(search.value).replace(/^#/, '');
    if (!term) return;
    if (/^\d+$/.test(term)) {
      Shiny.setInputValue('search_ticket', Number(term), { priority: 'event' });
      return;
    }
    const item = $$('.nav-item').find((el) => plain(el.dataset.label).startsWith(term));
    if (item) { search.value = ''; goTo(item.dataset.view); item.focus(); }
    else notFound(`Nenhuma tela chamada ${search.value}.`);
  });
  function notFound(message) {
    searchBox.classList.add('is-missing');
    $('#search-status').textContent = message;
  }

  document.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      focusSearch();
    } else if (event.key === 'Escape' && shell.classList.contains('is-open')) {
      setDrawer(false);
    }
  });

  /* ---------- chips ---------- */
  document.addEventListener('click', (event) => {
    const remove = event.target.closest('[data-remove]');
    if (remove) Shiny.setInputValue('remove_filter', remove.dataset.remove, { priority: 'event' });
  });

  /* ---------- detalhe do chamado ---------- */
  const drawerEl = $('#ticket-drawer');
  let opener = null;
  document.addEventListener('click', (event) => {
    let target = event.target.closest('[data-ticket]');
    if (!target && !event.target.closest('button, a, input')) {
      const row = event.target.closest('.rt-tbody .rt-tr');
      target = row && row.querySelector('[data-ticket]');
    }
    if (!target) return;
    opener = target;
    Shiny.setInputValue('ticket_open', Number(target.dataset.ticket), { priority: 'event' });
  });
  Shiny.addCustomMessageHandler('drawer', (_open) => {
    if (mobile.matches) setDrawer(false);
    if (!drawerEl.contains(document.activeElement) && !opener?.isConnected) opener = document.activeElement;
    window.bootstrap.Offcanvas.getOrCreateInstance(drawerEl).show();
  });
  drawerEl.addEventListener('hidden.bs.offcanvas', () => {
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    opener = null;
  });
  Shiny.addCustomMessageHandler('notfound', (message) => notFound(message));

  /* ---------- vazio e erro ---------- */
  Shiny.addCustomMessageHandler('state', (state) => {
    const block = $('#state');
    block.hidden = state === 'ok';
    block.dataset.state = state;
    content.classList.toggle('has-state', state !== 'ok');
    if (state === 'error') $$('.loadable').forEach((el) => el.classList.remove('is-loading'));
  });

  /* ---------- skeleton, fade e contagem ---------- */
  function countUp(el) {
    const match = el.textContent.trim().match(/^([\d.]+(?:,(\d+))?)(.*)$/);
    if (!match || reduced.matches) return;
    const [final, target, decimals = '', suffix] = [el.textContent, Number(match[1].replace(/\./g, '').replace(',', '.')), match[2], match[3]];
    const format = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: decimals.length, maximumFractionDigits: decimals.length });
    const start = performance.now();
    const frame = (now) => {
      const p = Math.min((now - start) / 400, 1);
      el.textContent = p < 1 ? format.format(target * (1 - (1 - p) ** 3)) + suffix : final;
      if (p < 1) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  const counted = new Set();
  window.jQuery(document).on('shiny:value shiny:error', (event) => {
    const box = event.target.closest && event.target.closest('.loadable');
    if (!box) return;
    const first = box.classList.contains('is-loading');
    box.classList.remove('is-loading', 'is-fresh');
    if (!first) { void box.offsetWidth; box.classList.add('is-fresh'); }
    if (event.type === 'shiny:value' && event.target.id.startsWith('kpis_') && !counted.has(event.target.id)) {
      counted.add(event.target.id);
      // o HTML dos KPIs entra depois deste evento
      setTimeout(() => event.target.querySelectorAll('[data-count]').forEach(countUp), 0);
    }
  });

  window.SupportOps = { goTo, setDrawer, notFound, reduced };
  placeIndicator();
})();
