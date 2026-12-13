import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Spinner } from './ui/States'

export const homeFor = (user) => (user?.role === 'admin' ? '/admin' : '/student')

// role: only that role may enter. Without a role, any logged in user may.
// This only decides what to SHOW. The real protection is the backend, which checks every request.
const ProtectedRoute = ({ role, children }) => {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <Spinner label="Checking your session…" />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (role && user.role !== role) return <Navigate to={homeFor(user)} replace />
  return children
}

export default ProtectedRoute
