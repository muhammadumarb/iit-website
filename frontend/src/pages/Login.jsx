import React, { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'
import { homeFor } from '../components/ProtectedRoute'
import { Button, Field, inputClass } from '../components/ui/Form'

const Login = () => {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to={homeFor(user)} replace />

  const onChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
    setError('')
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    if (!form.email.trim() || !form.password) {
      setError('Please enter your email and password.')
      return
    }
    setBusy(true)
    try {
      const loggedIn = await login(form.email.trim(), form.password)
      toast.success(`Welcome back, ${loggedIn.name.split(' ')[0]}!`)
      // students go back to the page they came from; admins always go to the admin dashboard
      const from = location.state?.from
      navigate(loggedIn.role === 'admin' || !from ? homeFor(loggedIn) : from, { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="grid min-h-[70vh] place-items-center bg-cloud px-4 py-14">
      <div className="w-full max-w-md rounded-3xl border border-deep/10 bg-white p-8 shadow-xl">
        <h1 className="font-['Fraunces',serif] text-3xl font-semibold text-deep">Welcome <em className="italic text-brand">back</em></h1>
        <p className="mt-2 text-[#52666A]">Log in to your IIT account.</p>

        <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
          <Field label="Email">
            <input className={inputClass(false)} type="email" name="email" autoComplete="email" value={form.email} onChange={onChange} />
          </Field>
          <Field label="Password">
            <input className={inputClass(false)} type="password" name="password" autoComplete="current-password" value={form.password} onChange={onChange} />
          </Field>
          {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          <Button type="submit" loading={busy} className="w-full py-3.5 text-base">Log in</Button>
        </form>

        <p className="mt-6 text-center text-sm text-[#52666A]">
          New here? <Link to="/register" state={location.state} className="font-bold text-brand hover:underline">Create an account</Link>
        </p>
      </div>
    </section>
  )
}

export default Login
