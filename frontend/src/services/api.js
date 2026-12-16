const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor({ status, code, message, details = null }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request(path, options) {
  let response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, options);
  } catch {
    throw new ApiError({
      code: 'NETWORK_ERROR',
      message: "Couldn't reach the backend. Check that it is running and try again.",
    });
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new ApiError({
      status: response.status,
      code: 'INVALID_API_RESPONSE',
      message: 'The backend returned an invalid response. Please try again.',
    });
  }

  if (!response.ok || payload?.success !== true) {
    const apiError = payload?.error;
    const validationIssue = apiError?.code === 'VALIDATION_ERROR'
      && Array.isArray(apiError.details)
      ? apiError.details[0]
      : null;
    const validationMessage = validationIssue?.message
      ? `${validationIssue.field ? `${validationIssue.field}: ` : ''}${validationIssue.message}.`
      : null;

    throw new ApiError({
      status: response.status,
      code: apiError?.code || 'API_REQUEST_FAILED',
      message: validationMessage
        || apiError?.message
        || `The request failed with status ${response.status}.`,
      details: apiError?.details ?? null,
    });
  }

  return payload.data;
}

export async function getHealth() {
  const data = await request('/api/health');

  if (data?.status !== 'ok') {
    throw new ApiError({
      code: 'UNEXPECTED_HEALTH_STATUS',
      message: 'Backend returned an unexpected health status.',
    });
  }

  return data;
}

export async function getConversations() {
  const data = await request('/api/chat/conversations');
  return data.conversations;
}

export async function getConversation(id) {
  const data = await request(`/api/chat/conversations/${encodeURIComponent(id)}`);
  return data.conversation;
}

export async function updateConversation(id, updates) {
  const data = await jsonRequest(
    `/api/chat/conversations/${encodeURIComponent(id)}`,
    'PATCH',
    updates,
  );
  return data.conversation;
}

export async function deleteConversation(id) {
  const data = await jsonRequest(`/api/chat/conversations/${encodeURIComponent(id)}`, 'DELETE');
  return data.conversation;
}

export function sendChatMessage({ conversationId, message }) {
  const body = { message };
  if (conversationId) body.conversationId = conversationId;

  return request('/api/chat/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function jsonRequest(path, method, body) {
  return request(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

export async function getTasks({ status } = {}) {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  const data = await request(`/api/tasks${query}`);
  return data.tasks;
}

export async function createTask(task) {
  const data = await jsonRequest('/api/tasks', 'POST', task);
  return data.task;
}

export async function updateTask(id, changes) {
  const data = await jsonRequest(`/api/tasks/${encodeURIComponent(id)}`, 'PATCH', changes);
  return data.task;
}

export async function deleteTask(id) {
  const data = await jsonRequest(`/api/tasks/${encodeURIComponent(id)}`, 'DELETE');
  return data.task;
}

export async function getNotes(query = '') {
  const suffix = query ? `?q=${encodeURIComponent(query)}` : '';
  const data = await request(`/api/notes${suffix}`);
  return data.notes;
}

export async function createNote(note) {
  const data = await jsonRequest('/api/notes', 'POST', note);
  return data.note;
}

export async function updateNote(id, changes) {
  const data = await jsonRequest(`/api/notes/${encodeURIComponent(id)}`, 'PATCH', changes);
  return data.note;
}

export async function deleteNote(id) {
  const data = await jsonRequest(`/api/notes/${encodeURIComponent(id)}`, 'DELETE');
  return data.note;
}

export async function getActivity(status) {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  const data = await request(`/api/activity${query}`);
  return data.activity;
}

export async function getApprovals(status) {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  const data = await request(`/api/approvals${query}`);
  return data.approvals;
}

export async function approveAction(id) {
  return jsonRequest(`/api/approvals/${encodeURIComponent(id)}/approve`, 'POST');
}

export async function rejectAction(id) {
  return jsonRequest(`/api/approvals/${encodeURIComponent(id)}/reject`, 'POST');
}

export async function getMemories({ q = '', category } = {}) {
  const search = new URLSearchParams();
  if (q) search.set('q', q);
  if (category) search.set('category', category);
  const suffix = search.toString();
  const data = await request(`/api/memory${suffix ? `?${suffix}` : ''}`);
  return data.memories;
}

export async function createMemory(memory) {
  const data = await jsonRequest('/api/memory', 'POST', memory);
  return data.memory;
}

export async function updateMemory(id, changes) {
  const data = await jsonRequest(`/api/memory/${encodeURIComponent(id)}`, 'PATCH', changes);
  return data.memory;
}

export async function deleteMemory(id) {
  const data = await jsonRequest(`/api/memory/${encodeURIComponent(id)}`, 'DELETE');
  return data.memory;
}
