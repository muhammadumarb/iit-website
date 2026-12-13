import React from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { homeFor } from '../components/ProtectedRoute'
import { Spinner } from '../components/ui/States'

// The navbar's "LMS" link: sends each person to their own portal.
const LMS = () => {
  const { user, loading } = useAuth()
  if (loading) return <Spinner label="Opening your portal…" />
  return <Navigate to={user ? homeFor(user) : '/login'} replace state={{ from: '/lms' }} />
}

export default LMS
