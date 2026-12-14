/* SupportOps dashboard — camada visual sobre a API FastAPI.
   Sem dependências externas. */

const API = '';
// Mesmo texto de database/seeds/generate_open_tickets.py, usado para renovar a demo.
const GENERATOR_MARKER = 'Gerado por generate_open_tickets.py';
const STATUS_LABEL = {
  New: 'Novo',
  Assigned: 'Atribuído',
  'In Progress': 'Em andamento',
  Resolved: 'Resolvido',
  Closed: 'Fechado',
};
const SLA_LABEL = {
  met: 'Cumprido',
  breached: 'Vencido',
  at_risk: 'Em risco',
  on_track: 'Em dia',
  no_policy: 'Sem política',
};
// Nomes dos dados de exemplo, traduzidos só na tela: banco e API seguem em inglês.
// Valor sem tradução (ex.: digitado pelo usuário) aparece como está.
const TITLE_LABEL = {
  'Email not working': 'E-mail não funciona',
  'Password Reset': 'Redefinição de senha',
  'Printer Error': 'Erro na impressora',
  'Slow Performance': 'Lentidão',
  'VPN Issue': 'Falha na VPN',
};
const CATEGORY_LABEL = { Access: 'Acesso', Hardware: 'Hardware', Network: 'Rede', Software: 'Software' };
const PRIORITY_LABEL = { High: 'Alta', Medium: 'Média', Low: 'Baixa' };
const titleText = (value) => TITLE_LABEL[value] || value;
const categoryText = (value) => CATEGORY_LABEL[value] || value;
const priorityText = (value) => PRIORITY_LABEL[value] || value;

const plain = (value) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** A busca roda no banco: converte um termo em português no título gravado. */
function searchTerm(term) {
  const wanted = plain(term.trim());
  const matches = Object.entries(TITLE_LABEL).filter(([, label]) => wanted && plain(label).includes(wanted));
  return matches.length === 1 ? matches[0][0] : term;
}

const QUEUE_GROUPS = [
  { state: 'breached', label: 'Vencidos', hint: 'passaram do prazo' },
  { state: 'at_risk', label: 'Em risco', hint: '80% ou mais do prazo usado' },
  { state: 'on_track', label: 'Em dia', hint: 'dentro do prazo' },
];
const STATE = { page: 1, pageSize: 20, total: 0, filters: {}, backlog: [], trend: [], queueFilter: null, queueLoadedAt: null };

/* ------------------------------ helpers ------------------------------ */

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

/** Erro com texto próprio para a tela. O detalhe técnico fica só no console. */
class UserError extends Error {}

const ERROR_TEXT = {
  offline: 'Sem conexão com o sistema. Verifique a rede e tente de novo.',
  404: 'Este chamado não foi encontrado. Atualize a tela.',
  409: 'O chamado mudou enquanto você editava. Feche, atualize e tente de novo.',
  422: 'Confira os campos preenchidos e tente de novo.',
  generic: 'Algo deu errado do nosso lado. Tente de novo em instantes.',
};

async function api(path, options = {}) {
  let response;
  try {
    response = await fetch(API + path, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
  } catch (cause) {
    console.error(path, cause);
    throw new UserError(ERROR_TEXT.offline);
  }
  const text = await response.text();
  let payload = null;
  try { payload = text ? JSON.parse(text) : null; } catch { payload = text; }
  if (!response.ok) {
    console.error(path, response.status, payload);
    throw new UserError(ERROR_TEXT[response.status] || ERROR_TEXT.generic);
  }
  return payload;
}

function userMessage(err) {
  if (err instanceof UserError) return err.message;
  console.error(err);
  return ERROR_TEXT.generic;
}

const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const num = (value) =>
  value === null || value === undefined ? '—' : Number(value).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const hours = (value) => (value === null || value === undefined ? '—' : `${num(value)} h`);
const plural = (n, one, many) => `${num(n)} ${n === 1 ? one : many}`;

function duration(value) {
  const h = Math.abs(value);
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} min`;
  if (h < 48) return `${Math.round(h)} h`;
  return `${Math.round(h / 24)} dias`;
}

function dueText(remaining) {
  if (remaining === null || remaining === undefined) return 'sem prazo';
  return remaining < 0 ? `${duration(remaining)} de atraso` : `restam ${duration(remaining)}`;
}

/** Fração do prazo já consumida, de 0 a 1. */
function consumed(remaining, limit) {
  if (remaining === null || remaining === undefined || !limit) return 0;
  return Math.min(Math.max(1 - remaining / limit, 0), 1);
}

function groove(fill, riskMark = true) {
  return `<div class="groove${riskMark ? ' risk-mark' : ''}" style="--fill:${fill.toFixed(3)}" aria-hidden="true"><i></i></div>`;
}

function fmtDate(iso) {
  if (!iso) return '—';
  // A API serializa os timestamps UTC do banco sem offset.
  const timestamp = /(?:Z|[+-]\d{2}:\d{2})$/i.test(iso) ? iso : `${iso}Z`;
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: '2-digit',
    hour: '2-digit', minute: '2-digit',
  });
}

function toast(message, kind = 'ok') {
  const el = $('#toast');
  el.textContent = message;
  el.className = `toast glass ${kind}`;
  // popover: o aviso entra na top layer e fica acima dos diálogos abertos.
  if (el.matches(':popover-open')) el.hidePopover();
  el.showPopover();
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => el.hidePopover(), 4200);
}

const slaState = (state) =>
  `<span class="state state-${esc(state || 'no_policy')}">${esc(SLA_LABEL[state] || 'Sem política')}</span>`;
const statusTag = (status) => `<span class="tag">${esc(STATUS_LABEL[status] || status)}</span>`;

/* ------------------------------ fila ------------------------------ */

function renderSituation({ tickets, breached, open_count: open }) {
  $('#situation').textContent = open
    ? `${plural(open, 'chamado aberto', 'chamados abertos')}`
    : 'Fila vazia.';

  const next = tickets.find((t) => t.remaining_hours !== null && t.remaining_hours >= 0);
  let text = '';
  if (next) {
    text = `O próximo prazo vence em ${esc(duration(next.remaining_hours))}:
      <button type="button" class="link" data-detail="${next.id}">#${next.id} · ${esc(titleText(next.issue_type))}</button>`;
  } else if (breached) {
    text = 'Todos os chamados abertos já passaram do prazo.';
  }
  $('#situation-next').innerHTML = text;
}

function renderQueue() {
  const tickets = STATE.backlog;
  const filter = STATE.queueFilter;
  const shown = filter ? tickets.filter((t) => t.sla_state === filter) : tickets;

  $('#summary').hidden = !tickets.length;
  $('#summary').innerHTML = QUEUE_GROUPS.map((g) => `
    <button type="button" class="tile raised is-${g.state}" data-queue="${g.state}" aria-pressed="${filter === g.state}">
      <strong>${tickets.filter((t) => t.sla_state === g.state).length}</strong>
      <span class="state state-${g.state}">${g.label}</span>
      <small>${g.hint}</small>
    </button>`).join('');

  const group = QUEUE_GROUPS.find((g) => g.state === filter);
  $('#queue-title').textContent = group ? group.label : 'Backlog atual';
  $('#backlog-count').textContent = shown.length;
  $('#queue-all').hidden = !filter;

  const emptyText = filter
    ? 'Nenhum chamado nesta situação.'
    : 'Nenhum chamado aberto. Use “Novo incidente” para registrar um.';

  $('#backlog-list').innerHTML = shown.length
    ? shown.map((t) => {
      const used = consumed(t.remaining_hours, t.sla_limit_hours);
      const usedText = !t.sla_limit_hours ? 'sem prazo definido'
        : t.sla_state === 'breached' ? ''
          : `${Math.floor(used * 100)}% do prazo usado`;
      return `
      <li class="item is-${esc(t.sla_state)}">
        <div class="item-main">
          <div class="item-title"><button type="button" class="link" data-detail="${t.id}">${esc(titleText(t.issue_type))}</button></div>
          <div class="meta">#${t.id} · ${esc(t.priority ? `Prioridade ${priorityText(t.priority).toLowerCase()}` : 'sem prioridade')} · ${esc(categoryText(t.category || '—'))} · ${esc(t.agent || 'sem agente')} · ${esc(STATUS_LABEL[t.status] || t.status)}</div>
        </div>
        <div class="progress">${groove(used)}${usedText ? `<span class="meta">${usedText}</span>` : ''}</div>
        <div class="due"><span class="sr-only">${esc(SLA_LABEL[t.sla_state])}: </span>${esc(dueText(t.remaining_hours))}</div>
        <button type="button" class="btn btn-sm" data-transition="${t.id}" aria-label="Alterar status do chamado #${t.id}">Alterar status</button>
      </li>`;
    }).join('')
    : `<li class="empty">${emptyText}</li>`;
}

async function loadQueue() {
  try {
    const backlog = await api('/analytics/backlog');
    STATE.backlog = backlog.tickets || [];
    STATE.queueLoadedAt = new Date();
    $('#queue').hidden = false;
    $('#queue-notice').hidden = true;
    renderSituation(backlog);
    renderQueue();
    return true;
  } catch (err) {
    const notice = $('#queue-notice');
    notice.hidden = false;
    if (STATE.queueLoadedAt) {
      // mantém o que já está na tela, avisando que pode estar desatualizado
      const time = STATE.queueLoadedAt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      $('#queue-notice-text').textContent = `${userMessage(err)} Mostrando os dados das ${time}.`;
    } else {
      $('#situation').textContent = 'A fila não carregou.';
      $('#situation-next').textContent = '';
      $('#queue').hidden = true;
      $('#queue-notice-text').textContent = userMessage(err);
    }
    return false;
  }
}

/* ------------------------------ indicadores ------------------------------ */

function meter(label, fill, value, { tone = '', note = '', riskMark = false } = {}) {
  return `<div class="meter ${tone}">
    <span>${esc(label)}</span>${groove(fill, riskMark)}<strong>${esc(value)}</strong>
    ${note ? `<small>${esc(note)}</small>` : ''}
  </div>`;
}

function volumeMeters(node, rows, labelKey, valueKey, labelText = (v) => v) {
  if (!rows.length) { node.innerHTML = '<p class="empty">Sem dados.</p>'; return; }
  const max = Math.max(...rows.map((r) => r[valueKey]), 1);
  node.innerHTML = rows.map((r) => meter(labelText(r[labelKey]), r[valueKey] / max, num(r[valueKey]))).join('');
}

function complianceMeters(node, rows) {
  if (!rows.length) { node.innerHTML = '<p class="empty">Sem dados.</p>'; return; }
  node.innerHTML = rows.map((r) => {
    const rate = r.compliance_rate_percent;
    const tone = rate >= 90 ? 'is-ok' : rate >= 70 ? 'is-warn' : 'is-bad';
    return meter(priorityText(r.priority), rate / 100, `${num(rate)}%`, {
      tone,
      note: `${num(r.breached)} de ${num(r.resolved)} fora do prazo de ${num(r.sla_limit_hours)} h`,
    });
  }).join('');
}

function weekly(series) {
  const weeks = new Map();
  for (const point of series) {
    if (!point.day) continue;
    const date = new Date(`${point.day.slice(0, 10)}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7)); // segunda-feira
    const key = date.toISOString().slice(0, 10);
    const week = weeks.get(key) || { week: key, opened: 0, resolved: 0 };
    week.opened += point.opened;
    week.resolved += point.resolved;
    weeks.set(key, week);
  }
  return [...weeks.values()].sort((a, b) => a.week.localeCompare(b.week));
}

const isCurrentWeek = (monday) => Date.now() - Date.parse(`${monday}T00:00:00Z`) < 7 * 864e5;

/** Desenhado na largura real do contêiner, para o texto não encolher no celular. */
function renderTrend() {
  const node = $('#chart-trend');
  const width = node.clientWidth;
  if (!width) return;
  const points = weekly(STATE.trend);
  if (points.length < 2) { node.innerHTML = '<p class="empty">Dados insuficientes para a série semanal.</p>'; return; }

  const height = 220, left = 34, right = 8, top = 10, bottom = 28;
  const plotW = width - left - right, plotH = height - top - bottom;
  const max = Math.max(...points.flatMap((p) => [p.opened, p.resolved]), 1);
  const x = (i) => left + (i * plotW) / (points.length - 1);
  const y = (v) => top + plotH - (v / max) * plotH;
  const path = (key) => points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[key]).toFixed(1)}`).join('');
  const label = (iso) => `${iso.slice(8)}/${iso.slice(5, 7)}`;

  const ticks = [0, 0.5, 1].map((ratio) => {
    const gy = top + plotH - ratio * plotH;
    return `<line class="grid-line" x1="${left}" y1="${gy}" x2="${width - right}" y2="${gy}"/>
      <text class="axis-text" x="${left - 8}" y="${gy + 4}" text-anchor="end">${Math.round(ratio * max)}</text>`;
  }).join('');

  const every = Math.ceil(points.length / Math.max(2, Math.floor(plotW / 70)));
  const xLabels = points.map((p, i) => {
    const last = i === points.length - 1;
    if (!last && (i % every || points.length - 1 - i < every)) return '';
    const anchor = last ? 'end' : i === 0 ? 'start' : 'middle';
    return `<text class="axis-text" x="${x(i)}" y="${height - 8}" text-anchor="${anchor}">${label(p.week)}</text>`;
  }).join('');

  const total = points.reduce((acc, p) => ({ opened: acc.opened + p.opened, resolved: acc.resolved + p.resolved }), { opened: 0, resolved: 0 });
  node.innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="img"
      aria-label="Série semanal: ${total.opened} chamados abertos e ${total.resolved} resolvidos em ${points.length} semanas">
      ${ticks}
      <path class="line line-opened" d="${path('opened')}"/>
      <path class="line line-resolved" d="${path('resolved')}"/>
      ${xLabels}
    </svg>
    <p class="legend"><span>Abertos</span><span>Resolvidos</span></p>
    ${isCurrentWeek(points[points.length - 1].week) ? '<p class="meta">A última semana ainda está em andamento.</p>' : ''}`;
}

function renderOverview(o) {
  $('#compliance').textContent = `${num(o.compliance_rate_percent)}% resolvidos dentro do prazo.`;
  $('#compliance-note').textContent =
    `${num(o.breached_tickets)} chamados venceram o prazo do SLA. A base tem ${num(o.total_volume)} chamados, ${num(o.open_volume)} em aberto.`;

  const times = [
    ['Tempo médio de resolução', hours(o.avg_resolution_time_hrs)],
    ['Mediana de resolução', hours(o.median_resolution_time_hrs)],
    ['P90: 9 em cada 10 resolvem em até', hours(o.p90_resolution_time_hrs)],
    ['Primeira resposta (Novo até Em andamento)', hours(o.avg_first_response_time_hrs)],
  ];
  $('#times').innerHTML = times
    .map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`)
    .join('');
}

async function loadIndicators() {
  try {
    const [overview, category, sla, trend, agent] = await Promise.all([
      api('/analytics/overview'),
      api('/analytics/by-category'),
      api('/analytics/sla-compliance'),
      api('/analytics/trend'),
      api('/analytics/by-agent'),
    ]);
    renderOverview(overview);
    complianceMeters($('#chart-sla'), sla);
    volumeMeters($('#chart-category'), category, 'category', 'tickets', categoryText);
    volumeMeters($('#chart-agent'), agent, 'agent', 'tickets_handled');
    STATE.trend = trend;
    renderTrend();
    return true;
  } catch (err) {
    $('#compliance').textContent = 'Os indicadores não carregaram.';
    $('#compliance-note').textContent = userMessage(err);
    return false;
  }
}

/* ------------------------------ tickets ------------------------------ */

function currentQuery() {
  const params = new URLSearchParams(STATE.filters);
  if (STATE.filters.search) params.set('search', searchTerm(STATE.filters.search));
  params.set('page', STATE.page);
  params.set('page_size', STATE.pageSize);
  return params.toString();
}

async function loadTickets() {
  const tbody = $('#tickets-table tbody');
  const message = (text) => `<tr><td colspan="8" class="empty">${esc(text)}</td></tr>`;
  if (!tbody.children.length) tbody.innerHTML = message('Carregando…');
  try {
    const data = await api(`/tickets/?${currentQuery()}`);
    STATE.total = data.total;

    tbody.innerHTML = data.items.length
      ? data.items.map((t) => `
        <tr>
          <td data-label="Número">#${t.id}</td>
          <td data-label="Incidente">${esc(titleText(t.issue_type))}</td>
          <td data-label="Categoria">${esc(categoryText(t.category))}</td>
          <td data-label="Agente">${esc(t.agent || '—')}</td>
          <td data-label="Status">${statusTag(t.status)}</td>
          <td data-label="SLA">${slaState(t.sla_state)}</td>
          <td data-label="Aberto em" class="nowrap">${fmtDate(t.date_opened)}</td>
          <td class="nowrap actions">
            <button type="button" class="btn btn-sm" data-detail="${t.id}" aria-label="Detalhe do chamado #${t.id}">Detalhe</button>
            <button type="button" class="btn btn-sm" data-transition="${t.id}" aria-label="Alterar status do chamado #${t.id}">Status</button>
          </td>
        </tr>`).join('')
      : message('Nenhum chamado com esses filtros.');

    const pages = Math.max(1, Math.ceil(data.total / STATE.pageSize));
    $('#page-info').textContent = `Página ${STATE.page} de ${pages} · ${plural(data.total, 'chamado', 'chamados')}`;
    $('#page-prev').disabled = STATE.page <= 1;
    $('#page-next').disabled = STATE.page >= pages;
    return true;
  } catch (err) {
    tbody.innerHTML = message(userMessage(err));
    return false;
  }
}

/* ------------------------------ detalhe ------------------------------ */

function openDialog(dialog) {
  if (!dialog.open) dialog.showModal();
}

async function showDetail(id) {
  try {
    const [ticket, history] = await Promise.all([
      api(`/tickets/${id}`),
      api(`/tickets/${id}/history`),
    ]);
    const sla = ticket.sla || {};
    const isOpen = !['Resolved', 'Closed'].includes(ticket.status);
    const fill = isOpen
      ? consumed(sla.remaining_hours, sla.sla_limit_hours)
      : Math.min(sla.sla_limit_hours ? sla.elapsed_hours / sla.sla_limit_hours : 0, 1);

    const panel = $('#detail-panel');
    panel.dataset.ticketId = String(ticket.id);
    $('#detail-title').textContent = `Chamado #${ticket.id}`;

    const facts = [
      ['Status', statusTag(ticket.status)],
      ['Categoria', esc(categoryText(ticket.category?.name || '—'))],
      ['Agente', esc(ticket.agent?.name || '—')],
      ['Solicitante', esc(ticket.customer?.name || '—')],
      ['Prioridade', esc(priorityText(sla.priority || '—'))],
      ['Prazo', fmtDate(sla.sla_due_at)],
      ['Aberto em', fmtDate(ticket.date_opened)],
      ['Resolvido em', fmtDate(ticket.date_resolved)],
      ['Tempo de resolução', hours(ticket.resolution_time_hours)],
      ...(ticket.description && ticket.description !== GENERATOR_MARKER ? [['Descrição', esc(ticket.description)]] : []),
    ];

    $('#ticket-detail').innerHTML = `
      <p class="detail-name">${esc(titleText(ticket.issue_type))}</p>
      <div class="detail-sla is-${esc(sla.sla_state || 'no_policy')}">
        ${slaState(sla.sla_state)}
        ${groove(fill)}
        ${isOpen ? `<div class="due">${esc(dueText(sla.remaining_hours))}</div>` : ''}
      </div>
      <dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      <h2>Histórico</h2>
      <ol class="timeline">
        ${history.map((h) => `
          <li>${statusTag(h.status)}
            <time>${fmtDate(h.changed_at)}</time>
            ${h.note ? `<p>${esc(h.note)}</p>` : ''}
          </li>`).join('')}
      </ol>
      <button type="button" class="btn btn-primary" data-transition="${ticket.id}">Alterar status</button>`;
    openDialog(panel);
  } catch (err) {
    toast(userMessage(err), 'bad');
  }
}

/* ------------------------------ transição ------------------------------ */

let modalTicketId = null;

async function openTransition(id) {
  modalTicketId = id;
  const feedback = $('#modal-feedback');
  feedback.textContent = '';
  feedback.className = 'feedback';

  try {
    const [ticket, info] = await Promise.all([
      api(`/tickets/${id}`),
      api(`/tickets/${id}/transitions`),
    ]);

    $('#modal-sub').textContent =
      `#${ticket.id} · ${titleText(ticket.issue_type)} · atual: ${STATUS_LABEL[ticket.status] || ticket.status}`;

    const select = $('#modal-status');
    select.innerHTML = info.allowed.length
      ? info.allowed.map((s) => `<option value="${esc(s)}">${esc(STATUS_LABEL[s] || s)}</option>`).join('')
      : '<option value="">Nenhuma transição permitida</option>';
    select.disabled = !info.allowed.length;
    $('#modal-confirm').disabled = !info.allowed.length;
    $('#modal-note').value = '';
    openDialog($('#modal'));
  } catch (err) {
    toast(userMessage(err), 'bad');
  }
}

async function confirmTransition() {
  const id = modalTicketId;
  const status = $('#modal-status').value;
  const note = $('#modal-note').value.trim();
  const feedback = $('#modal-feedback');
  const button = $('#modal-confirm');
  if (!id || !status) return;

  button.disabled = true;
  try {
    await api(`/tickets/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(note ? { status, note } : { status }),
    });
    $('#modal').close();
    toast(`Chamado #${id} movido para ${STATUS_LABEL[status] || status}`);
    const panel = $('#detail-panel');
    if (panel.open && panel.dataset.ticketId === String(id)) showDetail(id);
    refreshAll();
  } catch (err) {
    feedback.textContent = userMessage(err);
    feedback.className = 'feedback bad';
  } finally {
    button.disabled = false;
  }
}

/* ------------------------------ formulário ------------------------------ */

async function loadLookups() {
  const [categories, agents, customers] = await Promise.all([
    api('/categories'),
    api('/agents'),
    api('/customers'),
  ]);

  const opts = (items) => items.map((i) => `<option value="${i.id}">${esc(i.name)}</option>`).join('');

  const namedCategories = categories.map((c) => ({ ...c, name: categoryText(c.name) }));
  $('#form-category').innerHTML = opts(namedCategories);
  $('#form-agent').innerHTML = '<option value="">Não atribuído</option>' + opts(agents);
  $('#form-customer').innerHTML = '<option value="">Não informado</option>' + opts(customers);
  $('#filter-category').innerHTML = '<option value="">Todas</option>' + opts(namedCategories);
  $('#filter-agent').innerHTML = '<option value="">Todos</option>' + opts(agents);
}

async function submitTicket(event) {
  event.preventDefault();
  const form = event.target;
  const feedback = $('#form-feedback');
  const button = form.querySelector('[type="submit"]');
  const data = Object.fromEntries(new FormData(form).entries());

  for (const key of ['category_id', 'agent_id', 'customer_id', 'operating_system']) {
    if (!data[key]) delete data[key];
  }

  feedback.textContent = '';
  button.disabled = true;
  try {
    const ticket = await api('/tickets/', { method: 'POST', body: JSON.stringify(data) });
    form.reset();
    $('#new-panel').close();
    toast(`Chamado #${ticket.id} registrado`);
    await showDetail(ticket.id);
    refreshAll();
  } catch (err) {
    feedback.textContent = userMessage(err);
    feedback.className = 'feedback bad';
  } finally {
    button.disabled = false;
  }
}

/* ------------------------------ navegação ------------------------------ */

const LOADERS = { fila: loadQueue, tickets: loadTickets, indicadores: loadIndicators };
const activeView = () => $('.view.is-active').id.replace('view-', '');

function switchView(name) {
  $$('.tab').forEach((t) => {
    if (t.dataset.view === name) t.setAttribute('aria-current', 'page');
    else t.removeAttribute('aria-current');
  });
  $$('.view').forEach((v) => v.classList.toggle('is-active', v.id === `view-${name}`));
  window.scrollTo(0, 0);
  LOADERS[name]();
}

async function checkHealth() {
  try {
    const health = await api('/health');
    const up = health.database === 'up';
    $('#health-dot').className = `dot ${up ? 'dot-up' : 'dot-down'}`;
    $('#health-text').textContent = up ? 'Conectado' : 'Sistema instável';
  } catch {
    $('#health-dot').className = 'dot dot-down';
    $('#health-text').textContent = 'Sem conexão';
  }
}

const refreshAll = () => LOADERS[activeView()]();

function toggleTheme() {
  const root = document.documentElement;
  const dark = root.dataset.theme
    ? root.dataset.theme === 'dark'
    : window.matchMedia('(prefers-color-scheme: dark)').matches;
  root.dataset.theme = dark ? 'light' : 'dark';
  try { localStorage.setItem('supportops-theme', root.dataset.theme); } catch {}
}

document.addEventListener('DOMContentLoaded', () => {
  $$('.tab').forEach((tab) => tab.addEventListener('click', () => switchView(tab.dataset.view)));
  $('#refresh').addEventListener('click', async () => {
    checkHealth();
    if (await refreshAll()) toast('Dados atualizados');
    else toast('Não foi possível atualizar.', 'bad');
  });
  $('#theme').addEventListener('click', toggleTheme);
  $('#ticket-form').addEventListener('submit', submitTicket);

  $('#ticket-filters').addEventListener('submit', (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target).entries());
    STATE.filters = Object.fromEntries(Object.entries(data).filter(([, v]) => v));
    STATE.page = 1;
    loadTickets();
  });
  if (window.matchMedia('(max-width: 720px)').matches) $('#filter-box').open = false;

  $('#page-prev').addEventListener('click', () => {
    if (STATE.page > 1) { STATE.page--; loadTickets(); }
  });
  $('#page-next').addEventListener('click', () => {
    STATE.page++; loadTickets();
  });

  // Ações delegadas (fila, tabela, painéis)
  document.addEventListener('click', (event) => {
    const tile = event.target.closest('[data-queue]');
    if (tile) {
      const state = tile.dataset.queue;
      STATE.queueFilter = STATE.queueFilter === state ? null : state;
      renderQueue();
      $(`[data-queue="${state}"]`).focus();
      return;
    }
    if (event.target.closest('#queue-all')) { STATE.queueFilter = null; renderQueue(); return; }
    if (event.target.closest('#queue-retry')) { loadQueue(); return; }

    const detail = event.target.closest('[data-detail]');
    if (detail) { showDetail(detail.dataset.detail); return; }

    const transition = event.target.closest('[data-transition]');
    if (transition) { openTransition(transition.dataset.transition); return; }

    if (event.target.closest('[data-new]')) {
      $('#form-feedback').textContent = '';
      openDialog($('#new-panel'));
      return;
    }

    const close = event.target.closest('[data-close]');
    if (close) { close.closest('dialog').close(); return; }

    // clique no fundo escurecido fecha o diálogo
    if (event.target.matches('dialog')) {
      const box = event.target.getBoundingClientRect();
      const inside = event.clientX >= box.left && event.clientX <= box.right
        && event.clientY >= box.top && event.clientY <= box.bottom;
      if (!inside) event.target.close();
    }
  });

  $('#modal-confirm').addEventListener('click', confirmTransition);
  $('#modal').addEventListener('close', () => { modalTicketId = null; });

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(renderTrend, 120);
  });

  checkHealth();
  loadLookups().catch((err) => toast(`As listas do formulário não carregaram. ${userMessage(err)}`, 'bad'));
  loadQueue();
  setInterval(checkHealth, 30000);
  // o prazo corre: mantém a fila atualizada enquanto a tela está visível
  setInterval(() => { if (!document.hidden && activeView() === 'fila') loadQueue(); }, 60000);
});
