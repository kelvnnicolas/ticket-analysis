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
  { state: 'breached', label: 'Vencidos', hint: 'Prazo excedido' },
  { state: 'at_risk', label: 'Em risco', hint: 'A partir de 80%' },
  { state: 'on_track', label: 'Em dia', hint: 'Abaixo de 80%' },
  { state: 'no_policy', label: 'Sem SLA', hint: 'Sem prazo definido' },
];
const STATE = { page: 1, pageSize: 20, filters: {}, backlog: [], trend: [], queueFilter: null, queueLoadedAt: null };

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

function dueText(remaining, state) {
  if (remaining === null || remaining === undefined) return 'sem prazo';
  if (state === 'breached') return `${duration(remaining)} de atraso`;
  return remaining === 0 ? 'vence agora' : `restam ${duration(remaining)}`;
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
const statusText = (status) => esc(STATUS_LABEL[status] || status);
const statusControl = (ticket) =>
  `<button class="btn btn-sm status-control" type="button" data-transition="${ticket.id}"
    aria-label="Alterar status do chamado #${ticket.id}. Status atual: ${statusText(ticket.status)}">${statusText(ticket.status)}</button>`;

/* ------------------------------ fila ------------------------------ */

function renderSituation({ tickets, breached, open_count: open }) {
  const count = open ? plural(open, 'chamado aberto', 'chamados abertos') : 'Nenhum chamado aberto';
  $('#situation-count').textContent = open && open === breached ? `${count} · todos com prazo vencido` : count;
  const next = tickets.find((t) => t.remaining_hours !== null && t.sla_state !== 'breached');
  const preview = $('#situation-next');
  preview.hidden = !next;
  if (next) {
    preview.className = `deadline-preview is-${esc(next.sla_state)}`;
    preview.innerHTML = `
      <span>Próximo vencimento</span>
      <button type="button" class="link" data-detail="${next.id}">#${next.id} · ${esc(titleText(next.issue_type))}</button>
      <strong class="due-time">${esc(dueText(next.remaining_hours, next.sla_state))}</strong>`;
  } else preview.replaceChildren();
}

function renderQueue(announce = false) {
  const tickets = STATE.backlog;
  const filter = STATE.queueFilter;
  const shown = filter ? tickets.filter((t) => t.sla_state === filter) : tickets;
  const hasNoPolicy = filter === 'no_policy' || tickets.some((t) => t.sla_state === 'no_policy');
  const groups = QUEUE_GROUPS.filter((g) => g.state !== 'no_policy' || hasNoPolicy);
  const summary = $('#summary');
  summary.hidden = !tickets.length && !filter;
  summary.classList.toggle('has-no-policy', hasNoPolicy);
  summary.innerHTML = groups.map((g) => `
    <button type="button" class="tile" data-queue="${g.state}" aria-pressed="${filter === g.state}" aria-controls="queue">
      <span class="state state-${g.state}">${g.label}</span>
      <strong>${num(tickets.filter((t) => t.sla_state === g.state).length)}</strong>
      <small>${g.hint}</small>
    </button>`).join('');

  const group = groups.find((g) => g.state === filter);
  const count = plural(shown.length, 'chamado', 'chamados');
  $('#queue-title').textContent = group ? group.label : 'Chamados abertos';
  $('#backlog-count').textContent = filter ? `${count} na fila` : 'Ordenados pelo prazo de SLA';
  $('#queue-all').hidden = !filter;
  $('#queue-columns').hidden = !shown.length;
  if (announce) $('#queue-result').textContent = group ? `${group.label}, ${count} na fila.` : `${count} na fila.`;

  const emptyText = filter
    ? 'Nenhum chamado nesta situação.'
    : 'Nenhum chamado aberto. Use “Novo incidente” para registrar um.';

  $('#backlog-list').innerHTML = shown.length
    ? shown.map((t) => {
      const used = consumed(t.remaining_hours, t.sla_limit_hours);
      return `
      <li class="item is-${esc(t.sla_state)}">
        <div class="item-main">
          <div class="item-title"><button type="button" class="link" data-detail="${t.id}">${esc(titleText(t.issue_type))}<span class="sr-only">, chamado #${t.id}</span></button></div>
          <div class="meta"><span aria-hidden="true">#${t.id} · </span>${esc(t.priority ? `Prioridade ${priorityText(t.priority).toLowerCase()}` : 'sem prioridade')} · ${esc(categoryText(t.category || '—'))} · ${esc(t.agent || 'sem agente')}</div>
        </div>
        <div class="progress">
          ${t.sla_limit_hours ? `${groove(used)}<span class="meta">${Math.floor(used * 100)}% do SLA usado</span>` : '<span class="meta">Sem prazo definido</span>'}
        </div>
        <div class="due">
          ${slaState(t.sla_state)}
          ${t.sla_limit_hours ? `<strong class="due-time">${esc(dueText(t.remaining_hours, t.sla_state))}</strong>` : ''}
        </div>
        ${statusControl(t)}
      </li>`;
    }).join('')
    : `<li class="empty">${emptyText}</li>`;
}

async function loadQueue() {
  try {
    const backlog = await api('/analytics/backlog');
    const focus = document.activeElement;
    const control = $('#view-fila').contains(focus) && ['data-queue', 'data-detail', 'data-transition']
      .find((attribute) => focus.hasAttribute(attribute));
    const focusScope = control && focus.closest('#summary, #situation-next, #backlog-list');
    STATE.backlog = (backlog.tickets || []).sort((a, b) => Number(!a.sla_due_at) - Number(!b.sla_due_at));
    STATE.queueLoadedAt = new Date();
    $('#queue').hidden = false;
    $('#queue-notice').hidden = true;
    renderSituation(backlog);
    renderQueue();
    if (focusScope && (!focus.isConnected || !focus.getClientRects().length)) {
      const selector = `[${control}="${CSS.escape(focus.getAttribute(control))}"]`;
      (focusScope.querySelector(selector) || $('#queue-title')).focus({ preventScroll: true });
    }
    return true;
  } catch (err) {
    const notice = $('#queue-notice');
    notice.hidden = false;
    if (STATE.queueLoadedAt) {
      // mantém o que já está na tela, avisando que pode estar desatualizado
      const time = STATE.queueLoadedAt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      $('#queue-notice-text').textContent = `${userMessage(err)} Mostrando os dados das ${time}.`;
    } else {
      $('#situation-count').textContent = 'A fila não carregou.';
      $('#situation-next').hidden = true;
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
    const tone = rate >= 90 ? 'is-met' : rate >= 70 ? 'is-at_risk' : 'is-breached';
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
  const evaluated = o.met_sla_tickets + o.breached_tickets;
  const rate = evaluated
    ? `${num(o.compliance_rate_percent)}% resolvidos dentro do prazo`
    : 'Nenhum chamado resolvido com SLA';
  $('#compliance-note').innerHTML = `<strong class="overview-rate">${rate}</strong>
    ${num(o.breached_tickets)} fora do prazo entre os ${num(evaluated)} resolvidos com SLA.
    ${num(o.open_volume)} em aberto de ${plural(o.total_volume, 'chamado', 'chamados')}.`;

  const times = [
    ['Tempo médio de resolução', hours(o.avg_resolution_time_hrs)],
    ['Mediana de resolução', hours(o.median_resolution_time_hrs)],
    ['Resolução de 90% dos chamados em até', hours(o.p90_resolution_time_hrs)],
    ['Primeira resposta (Novo até Em andamento)', hours(o.avg_first_response_time_hrs)],
  ];
  $('#times').innerHTML = times
    .map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`)
    .join('');
  $('#times').hidden = false;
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
    $('#indicator-board').hidden = false;
    complianceMeters($('#chart-sla'), sla);
    volumeMeters($('#chart-category'), category, 'category', 'tickets', categoryText);
    volumeMeters($('#chart-agent'), agent, 'agent', 'tickets_handled');
    STATE.trend = trend;
    renderTrend();
    return true;
  } catch (err) {
    $('#compliance-note').textContent = `Os indicadores não carregaram. ${userMessage(err)}`;
    $('#times').hidden = true;
    $('#indicator-board').hidden = true;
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

let ticketRequest = 0;

async function loadTickets() {
  const request = ++ticketRequest;
  const tbody = $('#tickets-table tbody');
  const previous = $('#page-prev');
  const next = $('#page-next');
  const info = $('#page-info');
  const message = (text) => `<tr role="row"><td role="cell" colspan="6" class="empty">${esc(text)}</td></tr>`;
  if (!tbody.children.length) tbody.innerHTML = message('Carregando…');
  tbody.setAttribute('aria-busy', 'true');
  info.textContent = 'Carregando tickets…';
  previous.disabled = true;
  next.disabled = true;
  try {
    const data = await api(`/tickets/?${currentQuery()}`);
    if (request !== ticketRequest) return false;
    tbody.innerHTML = data.items.length
      ? data.items.map((t) => `
        <tr role="row">
          <td role="cell">
            <button type="button" class="link" data-detail="${t.id}">${esc(titleText(t.issue_type))}<span class="sr-only">, chamado #${t.id}</span></button>
            <span class="meta" aria-hidden="true">#${t.id}</span>
          </td>
          <td role="cell" data-label="Categoria">${esc(categoryText(t.category) || '—')}</td>
          <td role="cell" data-label="Agente">${esc(t.agent || '—')}</td>
          <td role="cell" data-label="SLA">${slaState(t.sla_state)}</td>
          <td role="cell" data-label="Aberto em" class="nowrap">${esc(fmtDate(t.date_opened))}</td>
          <td role="cell" data-label="Status">${statusControl(t)}</td>
        </tr>`).join('')
      : message(Object.keys(STATE.filters).length
        ? 'Nenhum chamado encontrado. Ajuste ou limpe a busca e os filtros.'
        : 'Nenhum chamado cadastrado.');

    const pages = Math.max(1, Math.ceil(data.total / STATE.pageSize));
    info.textContent = data.total
      ? `Página ${STATE.page} de ${pages} · ${plural(data.total, 'chamado', 'chamados')}`
      : '0 chamados';
    previous.disabled = STATE.page <= 1;
    next.disabled = STATE.page >= pages;
    return true;
  } catch (err) {
    if (request !== ticketRequest) return false;
    tbody.innerHTML = message(userMessage(err));
    info.textContent = 'Os tickets não carregaram.';
    return false;
  } finally {
    if (request === ticketRequest) tbody.removeAttribute('aria-busy');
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
    const restoreStatusFocus = panel.contains(document.activeElement) && document.activeElement.matches('[data-transition]');
    panel.dataset.ticketId = String(ticket.id);
    $('#detail-title').textContent = `Chamado #${ticket.id}`;

    const facts = [
      ['Categoria', esc(categoryText(ticket.category?.name || '—'))],
      ['Agente', esc(ticket.agent?.name || '—')],
      ['Solicitante', esc(ticket.customer?.name || '—')],
      ['Prioridade', esc(priorityText(sla.priority || '—'))],
      ['Aberto em', esc(fmtDate(ticket.date_opened))],
      ...(!isOpen ? [
        ['Resolvido em', esc(fmtDate(ticket.date_resolved))],
        ['Tempo de resolução', hours(ticket.resolution_time_hours)],
      ] : []),
      ...(ticket.description && ticket.description !== GENERATOR_MARKER ? [['Descrição', esc(ticket.description)]] : []),
    ];

    $('#ticket-detail').innerHTML = `
      <h3 class="detail-name">${esc(titleText(ticket.issue_type))}</h3>
      <div class="detail-actions">
        <p>Status <strong>${statusText(ticket.status)}</strong></p>
        <button type="button" class="btn btn-primary" data-transition="${ticket.id}">Alterar status</button>
      </div>
      <div class="detail-sla is-${esc(sla.sla_state || 'no_policy')}">
        <div class="due">${slaState(sla.sla_state)}
          ${isOpen && sla.sla_limit_hours ? `<strong class="due-time">${esc(dueText(sla.remaining_hours, sla.sla_state))}</strong>` : ''}
        </div>
        ${sla.sla_limit_hours ? `${groove(fill, isOpen)}<p class="meta">Prazo em ${esc(fmtDate(sla.sla_due_at))} · ${Math.floor(fill * 100)}% do SLA usado</p>` : ''}
      </div>
      <dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      <h3>Histórico</h3>
      ${history.length ? `<ol class="timeline">
        ${history.map((h) => `
          <li>${statusText(h.status)}
            <time>${esc(fmtDate(h.changed_at))}</time>
            ${h.note ? `<p>${esc(h.note)}</p>` : ''}
          </li>`).join('')}
      </ol>` : '<p class="meta">Sem mudanças de status registradas.</p>'}`;
    if (!panel.open) panel.scrollTop = 0;
    openDialog(panel);
    if (restoreStatusFocus) panel.querySelector('[data-transition]').focus({ preventScroll: true });
  } catch (err) {
    toast(userMessage(err), 'bad');
  }
}

/* ------------------------------ transição ------------------------------ */

let modalTicketId = null;
let transitionRequest = 0;

async function openTransition(id) {
  const request = ++transitionRequest;
  const feedback = $('#modal-feedback');
  feedback.textContent = '';
  feedback.className = 'feedback';

  try {
    const [ticket, info] = await Promise.all([
      api(`/tickets/${id}`),
      api(`/tickets/${id}/transitions`),
    ]);
    if (request !== transitionRequest) return;

    $('#modal-sub').textContent =
      `#${ticket.id} · ${titleText(ticket.issue_type)} · atual: ${STATUS_LABEL[ticket.status] || ticket.status}`;

    const select = $('#modal-status');
    const options = info.allowed.map((s) => `<option value="${esc(s)}">${statusText(s)}</option>`).join('');
    if (info.allowed.length === 1) select.innerHTML = options;
    else select.innerHTML = `<option value="">${info.allowed.length ? 'Selecione o novo status' : 'Nenhuma transição disponível'}</option>${options}`;
    select.disabled = !info.allowed.length;
    $('#modal-confirm').disabled = !select.value;
    $('#modal-note').value = '';
    $('#modal-note').disabled = select.disabled;
    modalTicketId = id;
    openDialog($('#modal'));
  } catch (err) {
    if (request === transitionRequest) toast(userMessage(err), 'bad');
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
  button.textContent = 'Salvando…';
  $('#modal').setAttribute('aria-busy', 'true');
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
    button.textContent = 'Confirmar';
    $('#modal').removeAttribute('aria-busy');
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
  $('#form-category').innerHTML = '<option value="">Selecione a categoria</option>' + opts(namedCategories);
  $('#form-agent').innerHTML = '<option value="">Não atribuído</option>' + opts(agents);
  $('#form-customer').innerHTML = '<option value="">Não informado</option>' + opts(customers);
  $('#filter-category').innerHTML = '<option value="">Todas</option>' + opts(namedCategories);
  $('#filter-agent').innerHTML = '<option value="">Todos</option>' + opts(agents);
}

let lookupsTask;
function ensureLookups() {
  lookupsTask ??= loadLookups().catch((err) => {
    lookupsTask = null;
    throw err;
  });
  return lookupsTask;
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
  button.textContent = 'Registrando…';
  $('#new-panel').setAttribute('aria-busy', 'true');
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
    button.textContent = 'Registrar incidente';
    $('#new-panel').removeAttribute('aria-busy');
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

const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
const isDarkTheme = () => (document.documentElement.dataset.theme || (systemTheme.matches ? 'dark' : 'light')) === 'dark';
const renderThemeControl = () => $('#theme').setAttribute('aria-pressed', String(isDarkTheme()));

document.addEventListener('DOMContentLoaded', () => {
  $$('.tab').forEach((tab) => tab.addEventListener('click', () => switchView(tab.dataset.view)));
  $('#refresh').addEventListener('click', async () => {
    checkHealth();
    if (await refreshAll()) toast('Dados atualizados');
    else toast('Não foi possível atualizar.', 'bad');
  });
  $('#theme').addEventListener('click', () => {
    const theme = isDarkTheme() ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('supportops-theme', theme); } catch {}
    renderThemeControl();
  });
  systemTheme.addEventListener('change', renderThemeControl);
  renderThemeControl();
  $('#ticket-form').addEventListener('submit', submitTicket);

  $('#ticket-filters').addEventListener('submit', (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target).entries());
    data.search = data.search.trim();
    STATE.filters = Object.fromEntries(Object.entries(data).filter(([, v]) => v));
    const active = Object.keys(STATE.filters);
    const advanced = active.filter((key) => key !== 'search').length;
    $('#filter-count').textContent = advanced ? ` (${advanced})` : '';
    $('#clear-filters').hidden = !active.length;
    STATE.page = 1;
    loadTickets();
  });
  $('#clear-filters').addEventListener('click', () => {
    const form = $('#ticket-filters');
    form.reset();
    form.requestSubmit();
    form.elements.search.focus();
  });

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
      renderQueue(true);
      $(`[data-queue="${state}"]`).focus();
      return;
    }
    if (event.target.closest('#queue-all')) {
      STATE.queueFilter = null;
      renderQueue(true);
      $('#queue-title').focus({ preventScroll: true });
      return;
    }
    if (event.target.closest('#queue-retry')) { loadQueue(); return; }

    const detail = event.target.closest('[data-detail]');
    if (detail) { showDetail(detail.dataset.detail); return; }

    const transition = event.target.closest('[data-transition]');
    if (transition) { openTransition(transition.dataset.transition); return; }

    if (event.target.closest('[data-new]')) {
      const feedback = $('#form-feedback');
      feedback.textContent = '';
      openDialog($('#new-panel'));
      ensureLookups().catch((err) => {
        feedback.textContent = `As listas do formulário não carregaram. ${userMessage(err)}`;
        feedback.className = 'feedback bad';
      });
      return;
    }

    const close = event.target.closest('[data-close]');
    if (close) {
      const dialog = close.closest('dialog');
      if (!dialog.hasAttribute('aria-busy')) dialog.close();
      return;
    }

    // clique no fundo escurecido fecha o diálogo
    if (event.target.matches('dialog')) {
      const box = event.target.getBoundingClientRect();
      const inside = event.clientX >= box.left && event.clientX <= box.right
        && event.clientY >= box.top && event.clientY <= box.bottom;
      if (!inside && !event.target.hasAttribute('aria-busy')) event.target.close();
    }
  });

  $('#modal-confirm').addEventListener('click', confirmTransition);
  $('#modal-status').addEventListener('change', (event) => {
    $('#modal-confirm').disabled = !event.target.value || $('#modal').hasAttribute('aria-busy');
  });
  $('#modal').addEventListener('close', () => { modalTicketId = null; });
  $$('dialog').forEach((dialog) => dialog.addEventListener('cancel', (event) => {
    if (dialog.hasAttribute('aria-busy')) event.preventDefault();
  }));

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(renderTrend, 120);
  });

  checkHealth();
  ensureLookups().catch(() => {});
  loadQueue();
  setInterval(checkHealth, 30000);
  // o prazo corre: mantém a fila atualizada enquanto a tela está visível
  setInterval(() => { if (!document.hidden && activeView() === 'fila') loadQueue(); }, 60000);
});
