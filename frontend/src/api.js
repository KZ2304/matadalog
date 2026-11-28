// One place for all calls to your PHP API.
// Always use relative paths (/api/...). Vite forwards them to XAMPP while you develop,
// and the same path works on the live site.

let onUnauthorized = null
// App.jsx registers a function here, so an expired session sends the user back to the login page.
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn }

async function request(path, options = {}) {
  const res = await fetch(`/api/${path}`, {
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include', // IMPORTANT: Sends the PHP session cookie
    ...options,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('login.php') && onUnauthorized) onUnauthorized()
    const err = new Error(data.error || `Request failed (${res.status})`)
    err.status = res.status
    throw err
  }
  return data
}

export const api = {
  get: (path) => request(path),
  post: (path, body = {}) => request(path, { method: 'POST', body: JSON.stringify(body) }),
  put: (path, body = {}) => request(path, { method: 'PUT', body: JSON.stringify(body) }),
  del: (path) => request(path, { method: 'DELETE' }),
}
