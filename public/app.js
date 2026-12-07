const authStatus = document.querySelector('#auth-status');
const loginButton = document.querySelector('#login-button');
const publishCard = document.querySelector('#publish-card');
const publishForm = document.querySelector('#publish-form');
const pageSelect = document.querySelector('#page-select');
const publishButton = document.querySelector('#publish-button');
const formError = document.querySelector('#form-error');
const resultCard = document.querySelector('#result-card');

function showError(message) {
  formError.textContent = message;
  formError.classList.remove('hidden');
}

async function loadAuthorizedPages() {
  const response = await fetch('/api/pages');
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? 'Could not load authorized Pages');
  pageSelect.replaceChildren();
  for (const page of body.pages) {
    const option = document.createElement('option');
    option.value = page.id;
    option.textContent = page.name;
    pageSelect.append(option);
  }
  if (!body.pages.length) throw new Error('No authorized Pages with CREATE_CONTENT were returned');
}

async function init() {
  try {
    const response = await fetch('/api/session');
    const session = await response.json();
    if (!session.authenticated) {
      authStatus.textContent = 'Not connected';
      authStatus.classList.add('warn');
      return;
    }
    authStatus.textContent = 'Connected';
    authStatus.classList.add('good');
    loginButton.classList.add('hidden');
    await loadAuthorizedPages();
    publishCard.classList.remove('hidden');
  } catch (error) {
    authStatus.textContent = 'Error';
    showError(error.message);
  }
}

publishForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  formError.classList.add('hidden');
  resultCard.classList.add('hidden');
  publishButton.disabled = true;
  publishButton.textContent = 'Uploading and publishing…';
  try {
    const response = await fetch('/api/publish', { method: 'POST', body: new FormData(publishForm) });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error ?? 'Publishing failed');
    const jobId = body.jobId;
    if (!jobId) throw new Error('Publishing did not return a job id');
    publishButton.textContent = 'Publishing to Facebook…';
    let status = { state: 'running' };
    for (let attempt = 0; attempt < 150; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      const poll = await fetch(`/api/publish-status/${jobId}`);
      status = await poll.json();
      if (status.state === 'done' || status.state === 'error') break;
    }
    if (status.state === 'error') throw new Error(status.detail ?? status.error ?? 'Publishing failed');
    if (status.state !== 'done') throw new Error('Publishing is still running. Reload to check the result.');
    document.querySelector('#result-id').textContent = status.id ?? '—';
    document.querySelector('#result-status').textContent = status.status ?? 'Published';
    const link = document.querySelector('#result-link');
    link.textContent = status.permalink_url ?? 'Unavailable';
    link.href = status.permalink_url ?? '#';
    resultCard.classList.remove('hidden');
  } catch (error) {
    showError(error.message);
  } finally {
    publishButton.disabled = false;
    publishButton.textContent = 'Publish Reel';
  }
});

init();
