import React, { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'
import { homeFor } from '../components/ProtectedRoute'
import { Button, Field, inputClass } from '../components/ui/Form'

// Same rules as the backend. The backend checks again, this only gives faster feedback.
const validate = ({ name, email, password, confirm }) => {
  const errors = {}
  if (name.trim().length < 2) errors.name = 'Please enter your name'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = 'Please enter a valid email'
  if (password.length < 8 || !/[a-z]/i.test(password) || !/\d/.test(password)) {
    errors.password = 'Use at least 8 characters with a letter and a number'
  }
  if (confirm !== password) errors.confirm = 'Passwords do not match'
  return errors
}

const Register = () => {
  const { user, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to={homeFor(user)} replace />

  const onChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
    setErrors({ ...errors, [e.target.name]: undefined })
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    const found = validate(form)
    setErrors(found)
    if (Object.keys(found).length) return

    setBusy(true)
    try {
      const created = await register(form.name.trim(), form.email.trim(), form.password)
      toast.success('Account created. Welcome to IIT!')
      navigate(location.state?.from || homeFor(created), { replace: true })
    } catch (err) {
      setErrors(err.errors && Object.keys(err.errors).length ? err.errors : { form: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="grid min-h-[70vh] place-items-center bg-cloud px-4 py-14">
      <div className="w-full max-w-md rounded-3xl border border-deep/10 bg-white p-8 shadow-xl">
        <h1 className="font-['Fraunces',serif] text-3xl font-semibold text-deep">Create your <em className="italic text-brand">account</em></h1>
        <p className="mt-2 text-[#52666A]">Register to apply for courses, join events and see your fees.</p>

        <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
          <Field label="Full name" error={errors.name}>
            <input className={inputClass(errors.name)} name="name" autoComplete="name" value={form.name} onChange={onChange} />
          </Field>
          <Field label="Email" error={errors.email}>
            <input className={inputClass(errors.email)} type="email" name="email" autoComplete="email" value={form.email} onChange={onChange} />
          </Field>
          <Field label="Password" error={errors.password} hint="At least 8 characters, with a letter and a number">
            <input className={inputClass(errors.password)} type="password" name="password" autoComplete="new-password" value={form.password} onChange={onChange} />
          </Field>
          <Field label="Confirm password" error={errors.confirm}>
            <input className={inputClass(errors.confirm)} type="password" name="confirm" autoComplete="new-password" value={form.confirm} onChange={onChange} />
          </Field>
          {errors.form && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{errors.form}</p>}
          <Button type="submit" loading={busy} className="w-full py-3.5 text-base">Create account</Button>
        </form>

        <p className="mt-6 text-center text-sm text-[#52666A]">
          Already registered? <Link to="/login" state={location.state} className="font-bold text-brand hover:underline">Log in</Link>
        </p>
      </div>
    </section>
  )
}

export default Register
