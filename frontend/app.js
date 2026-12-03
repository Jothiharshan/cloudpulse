let incidents = [];

const apiUrl = () => window.CLOUDPULSE_API_URL.replace(/\/$/, '');

async function api(path, options = {}) {
  if (!apiUrl()) throw new Error('API URL not configured');
  const response = await fetch(`${apiUrl()}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
  });
  if (!response.ok) throw new Error((await response.json()).message || 'Request failed');
  return response.status === 204 ? null : response.json();
}

function escapeHtml(value) {
  const element = document.createElement('span');
  element.textContent = value;
  return element.innerHTML;
}

function formatDate(value) {
  const date = new Date(value);
  return date.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function render() {
  const filter = document.querySelector('#filterStatus').value;
  const visible = filter === 'all' ? incidents : incidents.filter(item => item.status === filter);
  document.querySelector('#totalCount').textContent = incidents.length;
  document.querySelector('#investigatingCount').textContent = incidents.filter(i => i.status === 'investigating').length;
  document.querySelector('#resolvedCount').textContent = incidents.filter(i => i.status === 'resolved').length;
  document.querySelector('#criticalCount').textContent = incidents.filter(i => i.severity === 'critical' && i.status !== 'resolved').length;

  const list = document.querySelector('#incidentList');
  if (!visible.length) {
    list.innerHTML = '<div class="loading">No incidents match this view.</div>';
    return;
  }
  list.innerHTML = visible.map(item => `
    <article class="incident" data-id="${item.id}">
      <span class="severity-bar ${item.severity}"></span>
      <div class="incident-main"><strong>${escapeHtml(item.title)}</strong><p>${escapeHtml(item.description)}</p></div>
      <div class="incident-meta"><small>Owner</small><strong>${escapeHtml(item.owner || 'Unassigned')}</strong></div>
      <div class="incident-meta"><small>Created</small><strong>${formatDate(item.createdAt)}</strong></div>
      <button class="status-pill ${item.status}" title="Click to advance status">${item.status}</button>
      <button class="delete-button" title="Delete incident" aria-label="Delete incident">×</button>
    </article>`).join('');
}

async function load() {
  try {
    incidents = apiUrl() ? await api('/incidents') : seedData();
  } catch (error) {
    document.querySelector('#incidentList').innerHTML = `<div class="loading">${escapeHtml(error.message)}. Add the SAM API URL to config.js.</div>`;
    return;
  }
  render();
}

function seedData() {
  const now = Date.now();
  return [
    { id:'demo-1', title:'Elevated checkout latency', description:'P95 latency is above 900ms across the payments API.', severity:'critical', status:'investigating', owner:'Platform Team', createdAt:new Date(now-18*60000).toISOString() },
    { id:'demo-2', title:'Delayed notification delivery', description:'Queue depth increased for customer notification workers.', severity:'high', status:'open', owner:'Messaging Team', createdAt:new Date(now-52*60000).toISOString() },
    { id:'demo-3', title:'Search cache miss spike', description:'Regional cache misses returned to normal levels.', severity:'medium', status:'resolved', owner:'Search Team', createdAt:new Date(now-3*3600000).toISOString() }
  ];
}

function showToast(message) {
  const toast = document.querySelector('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2600);
}

const modal = document.querySelector('#incidentModal');
document.querySelector('#openModal').addEventListener('click', () => modal.showModal());
document.querySelector('#closeModal').addEventListener('click', () => modal.close());
document.querySelector('#cancelModal').addEventListener('click', () => modal.close());

document.querySelector('#incidentForm').addEventListener('submit', async event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(event.currentTarget));
  try {
    if (apiUrl()) {
      const created = await api('/incidents', { method: 'POST', body: JSON.stringify(data) });
      incidents.unshift(created);
    } else {
      incidents.unshift({ id: crypto.randomUUID(), ...data, status:'open', createdAt:new Date().toISOString() });
    }
    event.currentTarget.reset();
    modal.close();
    render();
    showToast('Incident created successfully');
  } catch (error) {
    showToast(error.message);
  }
});

document.querySelector('#filterStatus').addEventListener('change', render);

document.querySelector('#incidentList').addEventListener('click', async event => {
  const card = event.target.closest('.incident');
  if (!card) return;
  const item = incidents.find(i => i.id === card.dataset.id);
  if (event.target.classList.contains('status-pill')) {
    const next = item.status === 'open' ? 'investigating' : item.status === 'investigating' ? 'resolved' : 'open';
    try {
      if (apiUrl()) await api(`/incidents/${item.id}`, { method:'PATCH', body:JSON.stringify({ status:next }) });
      item.status = next;
      render();
      showToast(`Incident moved to ${next}`);
    } catch (error) { showToast(error.message); }
  } else if (event.target.classList.contains('delete-button')) {
    if (!confirm('Delete this incident?')) return;
    try {
      if (apiUrl()) await api(`/incidents/${item.id}`, { method:'DELETE' });
      incidents = incidents.filter(i => i.id !== item.id);
      render();
      showToast('Incident deleted');
    } catch (error) { showToast(error.message); }
  }
});

document.querySelectorAll('.nav-item').forEach(button => button.addEventListener('click', () => {
  document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
  button.classList.add('active');
  document.querySelector('#pageTitle').textContent = button.dataset.view === 'incidents' ? 'All incidents' : 'Incident overview';
}));

load();
