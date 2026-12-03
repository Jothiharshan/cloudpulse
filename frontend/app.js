let incidents = [];
let currentFilter = 'all';
let detailIncidentId = null;
let toastTimer;

const apiUrl = () => window.CLOUDPULSE_API_URL.replace(/\/$/, '');
const demoStorageKey = 'cloudpulse-demo-incidents-v2';
const statuses = ['open', 'investigating', 'resolved'];

async function api(path, options = {}) {
  if (!apiUrl()) throw new Error('API URL not configured');
  const response = await fetch(`${apiUrl()}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.message || 'Request failed');
  }
  return response.status === 204 ? null : response.json();
}

function escapeHtml(value = '') {
  const element = document.createElement('span');
  element.textContent = String(value);
  return element.innerHTML;
}

function relativeTime(value) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function formatLongDate(value) {
  return new Date(value).toLocaleString([], {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit'
  });
}

function demoIncidents() {
  const now = Date.now();
  return [
    { id: 'demo-1', title: 'Elevated checkout latency', description: 'P95 latency is above 900ms across the payments API. Customers may experience delays while completing checkout.', severity: 'critical', status: 'investigating', service: 'Payments service', owner: 'Platform Team', createdAt: new Date(now - 18 * 60000).toISOString(), impact: 'Checkout completion is slower than usual.' },
    { id: 'demo-2', title: 'Delayed notification delivery', description: 'Queue depth increased for customer notification workers following a traffic spike.', severity: 'high', status: 'open', service: 'API Gateway', owner: 'Messaging Team', createdAt: new Date(now - 52 * 60000).toISOString(), impact: 'Email and push notifications are delayed.' },
    { id: 'demo-3', title: 'Search cache miss spike', description: 'Regional cache misses returned to normal levels after a successful cache refresh.', severity: 'medium', status: 'resolved', service: 'Content delivery', owner: 'Search Team', createdAt: new Date(now - 3 * 3600000).toISOString(), impact: 'Search responses were briefly slower.' },
    { id: 'demo-4', title: 'Database connection pool nearing limit', description: 'Connection utilization peaked at 78% during the morning traffic window.', severity: 'medium', status: 'open', service: 'Primary database', owner: 'Data Platform', createdAt: new Date(now - 5 * 3600000).toISOString(), impact: 'No customer-facing impact detected.' },
    { id: 'demo-5', title: 'Webhook retry rate normalized', description: 'A downstream partner endpoint recovered. Retried events have been delivered.', severity: 'low', status: 'resolved', service: 'API Gateway', owner: 'Integrations', createdAt: new Date(now - 9 * 3600000).toISOString(), impact: 'Some partner events were briefly delayed.' }
  ];
}

function saveDemoIncidents() {
  if (!apiUrl()) localStorage.setItem(demoStorageKey, JSON.stringify(incidents));
}

function matchesSearch(item, query) {
  const haystack = [item.title, item.description, item.service, item.owner, item.severity, item.status].join(' ').toLowerCase();
  return haystack.includes(query.trim().toLowerCase());
}

function visibleIncidents() {
  const query = document.querySelector('#incidentSearch').value || document.querySelector('#globalSearch').value;
  return incidents
    .filter(item => {
      if (currentFilter === 'active') return item.status !== 'resolved';
      if (currentFilter === 'critical') return item.severity === 'critical' && item.status !== 'resolved';
      if (currentFilter === 'resolved') return item.status === 'resolved';
      return true;
    })
    .filter(item => matchesSearch(item, query))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function renderMetrics() {
  const active = incidents.filter(item => item.status !== 'resolved');
  const investigating = active.filter(item => item.status === 'investigating').length;
  document.querySelector('#totalCount').textContent = incidents.length;
  document.querySelector('#investigatingCount').textContent = active.length;
  document.querySelector('#resolvedCount').textContent = incidents.filter(item => item.status === 'resolved').length;
  document.querySelector('#criticalCount').textContent = active.filter(item => item.severity === 'critical').length;
  document.querySelector('#investigatingBadge').textContent = `${investigating} investigating`;
  document.querySelector('#navActiveCount').textContent = active.length;
  document.querySelector('#allTabCount').textContent = incidents.length;
  document.querySelector('#activeTabCount').textContent = active.length;
  document.querySelector('#showingCount').textContent = `Showing ${visibleIncidents().length} of ${incidents.length} incidents`;
}

function renderIncident(item) {
  const severity = ['critical', 'high', 'medium', 'low'].includes(item.severity) ? item.severity : 'medium';
  const status = statuses.includes(item.status) ? item.status : 'open';
  const symbol = severity === 'critical' ? '!' : severity === 'high' ? '↗' : severity === 'medium' ? '◷' : '✓';
  return `<article class="incident-row" data-id="${escapeHtml(item.id)}" tabindex="0" aria-label="${escapeHtml(item.title)}, ${severity} severity, ${status}">
    <div class="incident-title-cell"><span class="incident-symbol ${severity}">${symbol}</span><span class="incident-title-copy"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.owner || 'Unassigned')}</small></span></div>
    <span class="service-cell">${escapeHtml(item.service || 'General')}</span>
    <span class="severity-badge ${severity}">${severity[0].toUpperCase()}${severity.slice(1)}</span>
    <button class="status-badge ${status}" data-action="status" title="Advance incident status">${status}</button>
    <time class="reported-cell" datetime="${escapeHtml(item.createdAt)}" title="${escapeHtml(formatLongDate(item.createdAt))}">${relativeTime(item.createdAt)}</time>
    <button class="row-more" data-action="details" aria-label="Incident details">···</button>
  </article>`;
}

function render() {
  const visible = visibleIncidents();
  renderMetrics();
  const list = document.querySelector('#incidentList');
  list.innerHTML = visible.length
    ? visible.map(renderIncident).join('')
    : `<div class="empty-state"><span class="empty-state-icon">✓</span><strong>${incidents.length ? 'Nothing to see here' : 'A clear signal is a good thing'}</strong><span>${incidents.length ? 'Try another filter or search term.' : 'No incidents yet. Create one when you need to bring your team together.'}</span></div>`;
  document.querySelector('#footerTime').textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

async function load() {
  const list = document.querySelector('#incidentList');
  try {
    if (apiUrl()) {
      incidents = await api('/incidents');
    } else {
      const saved = localStorage.getItem(demoStorageKey);
      incidents = saved ? JSON.parse(saved) : demoIncidents();
      if (!Array.isArray(incidents)) throw new Error('Saved demo data is invalid.');
      saveDemoIncidents();
    }
    render();
  } catch (error) {
    list.innerHTML = `<div class="loading">${escapeHtml(error.message)}<br>Try refreshing the dashboard.</div>`;
    showToast(`Could not load incidents: ${error.message}`);
  }
}

function showToast(message) {
  const toast = document.querySelector('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
}

function cycleStatus(status) {
  const index = statuses.indexOf(status);
  return statuses[(index + 1) % statuses.length];
}

async function updateStatus(item) {
  const next = cycleStatus(item.status);
  try {
    if (apiUrl()) {
      const updated = await api(`/incidents/${encodeURIComponent(item.id)}`, { method: 'PATCH', body: JSON.stringify({ status: next }) });
      Object.assign(item, updated);
    } else {
      item.status = next;
      item.updatedAt = new Date().toISOString();
      saveDemoIncidents();
    }
    render();
    showToast(`Incident moved to ${next}`);
  } catch (error) {
    showToast(`Could not update incident: ${error.message}`);
  }
}

function showDetails(item) {
  const modal = document.querySelector('#detailModal');
  detailIncidentId = item.id;
  const severity = ['critical', 'high', 'medium', 'low'].includes(item.severity) ? item.severity : 'medium';
  document.querySelector('#detailContent').innerHTML = `
    <div class="detail-content">
      <div class="modal-heading"><div><p class="eyebrow">INCIDENT DETAILS</p><h2>${escapeHtml(item.title)}</h2><p>${escapeHtml(item.id.startsWith('demo-') ? 'DEMO-' + item.id.slice(-3) : item.id.slice(0, 8).toUpperCase())} · Reported ${escapeHtml(relativeTime(item.createdAt))}</p></div><button type="button" class="close-button" data-action="close-detail" aria-label="Close">×</button></div>
      <span class="severity-badge ${severity}">${severity[0].toUpperCase()}${severity.slice(1)} severity</span>
      <p>${escapeHtml(item.description)}</p>
      <div class="detail-meta"><div><small>Service</small><strong>${escapeHtml(item.service || 'General')}</strong></div><div><small>Current status</small><strong>${escapeHtml(item.status)}</strong></div><div><small>Owner</small><strong>${escapeHtml(item.owner || 'Unassigned')}</strong></div><div><small>Reported</small><strong>${escapeHtml(formatLongDate(item.createdAt))}</strong></div></div>
      <p><strong>Customer impact</strong><br>${escapeHtml(item.impact || 'Under assessment by the response team.')}</p>
      <div class="detail-actions"><button class="button button-danger" data-action="delete-incident">Delete</button><button class="button button-secondary" data-action="close-detail">Close</button><button class="button button-primary" data-action="detail-status">Advance status →</button></div>
    </div>`;
  modal.showModal();
}

const modal = document.querySelector('#incidentModal');
document.querySelector('#openModal').addEventListener('click', () => modal.showModal());
document.querySelector('#closeModal').addEventListener('click', () => modal.close());
document.querySelector('#cancelModal').addEventListener('click', () => modal.close());

document.querySelector('#incidentForm').addEventListener('submit', async event => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(event.currentTarget));
  const data = { ...values, owner: values.owner.trim() || 'Unassigned' };
  try {
    let created;
    if (apiUrl()) {
      created = await api('/incidents', { method: 'POST', body: JSON.stringify(data) });
      created.service = data.service;
      created.impact = data.description;
    } else {
      created = { id: crypto.randomUUID(), ...data, status: 'open', createdAt: new Date().toISOString(), impact: data.description };
    }
    incidents.unshift(created);
    saveDemoIncidents();
    event.currentTarget.reset();
    modal.close();
    currentFilter = 'all';
    document.querySelectorAll('.filter-tab').forEach(tab => tab.classList.toggle('active', tab.dataset.filter === 'all'));
    render();
    showToast('Incident created — your team is on it.');
  } catch (error) {
    showToast(`Could not create incident: ${error.message}`);
  }
});

document.querySelectorAll('.filter-tab').forEach(tab => tab.addEventListener('click', () => {
  currentFilter = tab.dataset.filter;
  document.querySelectorAll('.filter-tab').forEach(button => button.classList.toggle('active', button === tab));
  render();
}));

document.querySelector('#incidentSearch').addEventListener('input', render);
document.querySelector('#globalSearch').addEventListener('input', event => {
  document.querySelector('#incidentSearch').value = event.target.value;
  render();
});
document.querySelector('#globalSearch').addEventListener('keydown', event => {
  if (event.key === 'Enter') document.querySelector('#incidentsSection').scrollIntoView({ behavior: 'smooth' });
});
document.querySelector('.global-search').addEventListener('click', event => {
  if (window.matchMedia('(max-width: 620px)').matches && event.target.tagName !== 'INPUT') {
    event.currentTarget.classList.add('search-open');
    event.currentTarget.querySelector('input').focus();
  }
});
document.querySelector('#clearFilters').addEventListener('click', () => {
  currentFilter = 'all';
  document.querySelector('#incidentSearch').value = '';
  document.querySelector('#globalSearch').value = '';
  document.querySelectorAll('.filter-tab').forEach(tab => tab.classList.toggle('active', tab.dataset.filter === 'all'));
  render();
});
document.querySelector('#refreshButton').addEventListener('click', async event => {
  event.currentTarget.classList.add('refreshing');
  if (apiUrl()) await load();
  else render();
  setTimeout(() => event.currentTarget.classList.remove('refreshing'), 500);
  showToast('Incident inbox is up to date');
});

document.querySelector('#incidentList').addEventListener('click', event => {
  const row = event.target.closest('.incident-row');
  if (!row) return;
  const item = incidents.find(incident => incident.id === row.dataset.id);
  if (!item) return;
  if (event.target.closest('[data-action="status"]')) updateStatus(item);
  else showDetails(item);
});
document.querySelector('#incidentList').addEventListener('keydown', event => {
  if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('.incident-row')) {
    event.preventDefault();
    const item = incidents.find(incident => incident.id === event.target.dataset.id);
    if (item) showDetails(item);
  }
});
document.querySelector('#detailContent').addEventListener('click', async event => {
  if (event.target.closest('[data-action="close-detail"]')) {
    document.querySelector('#detailModal').close();
    return;
  }
  if (event.target.closest('[data-action="detail-status"]')) {
    const item = incidents.find(incident => incident.id === detailIncidentId);
    if (item) updateStatus(item);
    document.querySelector('#detailModal').close();
    return;
  }
  if (event.target.closest('[data-action="delete-incident"]')) {
    const item = incidents.find(incident => incident.id === detailIncidentId);
    if (!item || !confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
    try {
      if (apiUrl()) await api(`/incidents/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
      incidents = incidents.filter(incident => incident.id !== item.id);
      saveDemoIncidents();
      document.querySelector('#detailModal').close();
      render();
      showToast('Incident deleted');
    } catch (error) {
      showToast(`Could not delete incident: ${error.message}`);
    }
  }
});

document.querySelector('#viewIncidents').addEventListener('click', () => {
  currentFilter = 'active';
  document.querySelectorAll('.filter-tab').forEach(tab => tab.classList.toggle('active', tab.dataset.filter === 'active'));
  render();
  document.querySelector('#incidentsSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
});
document.querySelectorAll('[data-view], [data-view-link]').forEach(button => button.addEventListener('click', () => {
  const view = button.dataset.view || button.dataset.viewLink;
  const names = { overview: 'Overview', incidents: 'Incidents', services: 'Services', activity: 'Activity log', settings: 'Settings' };
  document.querySelectorAll('.nav-link[data-view]').forEach(link => link.classList.toggle('active', link.dataset.view === view));
  document.querySelector('#breadcrumbCurrent').textContent = names[view] || 'Overview';
  if (view === 'incidents') {
    document.querySelector('#incidentsSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else if (view !== 'overview') {
    showToast(`${names[view]} overview is coming soon.`);
  } else {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}));

document.querySelector('#exportButton').addEventListener('click', () => {
  const columns = ['title', 'description', 'severity', 'status', 'service', 'owner', 'createdAt'];
  const csv = [columns.join(','), ...incidents.map(item => columns.map(column => `"${String(item[column] || '').replace(/"/g, '""')}"`).join(','))].join('\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  link.download = `cloudpulse-incidents-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
  showToast('Incident report exported');
});

document.querySelector('#themeToggle').addEventListener('click', () => {
  document.body.classList.toggle('dark-mode');
  localStorage.setItem('cloudpulse-dark-mode', document.body.classList.contains('dark-mode') ? 'on' : 'off');
});
if (localStorage.getItem('cloudpulse-dark-mode') === 'on') document.body.classList.add('dark-mode');

document.addEventListener('keydown', event => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    document.querySelector('#globalSearch').focus();
  }
  if (event.key === 'Escape') document.querySelector('.global-search').classList.remove('search-open');
});

const hour = new Date().getHours();
document.querySelector('#greeting').textContent = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
document.querySelector('#footerTime').textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
load();
