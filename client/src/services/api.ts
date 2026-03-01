const API_BASE = '/api';

function getToken(): string | null {
  return localStorage.getItem('tf_token');
}

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${url}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    // 401 → auto logout
    if (response.status === 401 && token) {
      localStorage.removeItem('tf_token');
      window.location.href = '/login';
      throw new ApiError('Session expired', 401);
    }

    const error = await response.json().catch(() => ({ message: response.statusText }));
    throw new ApiError(error.message || 'Request failed', response.status);
  }

  if (response.status === 204) return null as T;
  return response.json();
}

export const api = {
  get: <T>(url: string) => request<T>(url),
  post: <T>(url: string, body?: unknown) =>
    request<T>(url, { method: 'POST', body: body ? JSON.stringify(body) : undefined }),
  patch: <T>(url: string, body?: unknown) =>
    request<T>(url, { method: 'PATCH', body: body ? JSON.stringify(body) : undefined }),
  delete: <T>(url: string) => request<T>(url, { method: 'DELETE' }),
};
