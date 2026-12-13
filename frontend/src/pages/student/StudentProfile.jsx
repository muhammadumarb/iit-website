import React, { useState } from 'react'
import toast from 'react-hot-toast'
import { api } from '../../lib/api'
import { useAuth } from '../../context/AuthContext'
import { Button, Field, inputClass } from '../../components/ui/Form'
import { PageTitle, formatDate } from '../../components/portal/ui'

const StudentProfile = () => {
  const { user, setUser } = useAuth()
  const [name, setName] = useState(user.name)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const res = await api.patch('/api/student/profile', { name })
      setUser(res.user)
      toast.success('Profile updated')
    } catch (err) { setError(err.errors?.name || err.message) } finally { setBusy(false) }
  }

  return (
    <>
      <PageTitle title="My profile" text="Your account details." />
      <form onSubmit={submit} noValidate className="max-w-lg space-y-4 rounded-2xl border border-deep/10 bg-white p-6 shadow-sm">
        <Field label="Full name" error={error}><input className={inputClass(error)} value={name} onChange={(e) => { setName(e.target.value); setError('') }} maxLength={60} /></Field>
        <Field label="Email" hint="Your email cannot be changed here"><input className={`${inputClass(false)} bg-cloud`} value={user.email} readOnly /></Field>
        <Field label="Member since"><input className={`${inputClass(false)} bg-cloud`} value={formatDate(user.created_at)} readOnly /></Field>
        <Button type="submit" loading={busy}>Save changes</Button>
      </form>
    </>
  )
}

export default StudentProfile
