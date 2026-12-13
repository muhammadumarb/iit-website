import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, setAccessToken, setSessionExpiredHandler } from '../lib/api'

const AuthContext = createContext(null)

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true) // true until we know if a session exists

  // On page load: if the refresh cookie is still valid, restore the session.
  useEffect(() => {
    let active = true
    api.refreshSession()
      .then((data) => { if (active) setUser(data.user) })
      .catch(() => { if (active) setUser(null) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    setSessionExpiredHandler(() => setUser(null))
  }, [])

  const startSession = (data) => {
    setAccessToken(data.accessToken)
    setUser(data.user)
    return data.user
  }

  const login = useCallback(async (email, password) => startSession(await api.post('/api/auth/login', { email, password })), [])
  const register = useCallback(async (name, email, password) => startSession(await api.post('/api/auth/register', { name, email, password })), [])

  const logout = useCallback(async () => {
    try { await api.post('/api/auth/logout') } finally {
      setAccessToken(null)
      setUser(null)
    }
  }, [])

  const value = useMemo(() => ({ user, loading, login, register, logout, setUser }), [user, loading, login, register, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext)
