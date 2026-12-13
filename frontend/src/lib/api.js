// One place for every request to the backend.
// The short-lived access token lives only in memory. The long-lived refresh token is an
// httpOnly cookie that JavaScript cannot read, so an XSS bug cannot steal it.
const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

let accessToken = null
let onSessionExpired = () => {}

export const setAccessToken = (token) => { accessToken = token }
export const setSessionExpiredHandler = (fn) => { onSessionExpired = fn }

// Uploaded images come back as "/uploads/...". Add the API origin when the API is on another domain.
export const assetUrl = (path) => (path ? (path.startsWith('http') ? path : BASE + path) : '')

export class ApiError extends Error {
  constructor(message, status, errors) {
    super(message)
    this.status = status
    this.errors = errors || {} // { field: "message" } for forms
  }
}

let refreshing = null
const refreshAccessToken = () => {
  // many requests can fail at once; they all wait for the same refresh call
  refreshing ??= fetch(`${BASE}/api/auth/refresh`, { method: 'POST', credentials: 'include' })
    .then(async (res) => {
      if (!res.ok) throw new Error('refresh failed')
      const data = await res.json()
      accessToken = data.accessToken
      return data
    })
    .finally(() => { refreshing = null })
  return refreshing
}

const send = (path, { method = 'GET', body, headers = {} }) => {
  const isForm = body instanceof FormData
  return fetch(`${BASE}${path}`, {
    method,
    credentials: 'include',
    headers: {
      ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...headers,
    },
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  })
}

const parse = async (res) => {
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(data.message || 'Something went wrong', res.status, data.errors)
  return data
}

const request = async (path, options = {}) => {
  let res
  try {
    res = await send(path, options)
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0)
  }

  // Access token expired: refresh once, then repeat the request.
  if (res.status === 401 && accessToken && !path.startsWith('/api/auth/')) {
    try {
      await refreshAccessToken()
      res = await send(path, options)
    } catch {
      accessToken = null
      onSessionExpired()
    }
  }
  return parse(res)
}

export const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: 'POST', body }),
  put: (path, body) => request(path, { method: 'PUT', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  delete: (path) => request(path, { method: 'DELETE' }),
  // download a protected file (the admission photo) as an object URL
  blobUrl: async (path) => {
    const res = await send(path, {})
    if (!res.ok) throw new ApiError('Could not load file', res.status)
    return URL.createObjectURL(await res.blob())
  },
  refreshSession: refreshAccessToken,
}
