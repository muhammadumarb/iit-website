import React, { useState } from 'react'
import toast from 'react-hot-toast'
import { api } from '../../lib/api'
import { useFetch } from '../../hooks/useFetch'
import { Async, Empty, Spinner, ErrorBox } from '../../components/ui/States'
import { Badge, Button, Modal, Pagination, inputClass } from '../../components/ui/Form'
import { PageTitle, Table, Tabs, formatDate } from '../../components/portal/ui'

const UserDetail = ({ id, onClose }) => {
  const state = useFetch(`/api/admin/users/${id}`)
  const d = state.data?.data
  return (
    <Modal title="Student information" onClose={onClose} wide>
      {state.loading && <Spinner />}
      {state.error && <ErrorBox message={state.error} onRetry={state.reload} />}
      {d && (
        <div className="space-y-5 text-sm">
          <dl className="grid gap-3 sm:grid-cols-2">
            <div><dt className="text-[#647B7D]">Name</dt><dd className="font-bold text-deep">{d.user.name}</dd></div>
            <div><dt className="text-[#647B7D]">Email</dt><dd className="font-bold text-deep">{d.user.email}</dd></div>
            <div><dt className="text-[#647B7D]">Joined</dt><dd className="font-bold text-deep">{formatDate(d.user.createdAt)}</dd></div>
            <div><dt className="text-[#647B7D]">Account</dt><dd><Badge value={d.user.isActive ? 'active' : 'disabled'} /></dd></div>
          </dl>

          <section>
            <h4 className="mb-2 font-bold text-deep">Applications ({d.admissions.length})</h4>
            {d.admissions.length === 0 ? <p className="text-[#647B7D]">None.</p> : (
              <ul className="space-y-2">
                {d.admissions.map((a) => (
                  <li key={a._id} className="rounded-xl border border-deep/10 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-deep">{a.course?.title || 'Deleted course'}</span>
                      <Badge value={a.admissionStatus} />
                    </div>
                    <p className="mt-1 text-[#647B7D]">{a.fullName} · {a.phone}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h4 className="mb-2 font-bold text-deep">Enrolled courses ({d.enrollments.filter((e) => e.status === 'active').length})</h4>
            {d.enrollments.length === 0 ? <p className="text-[#647B7D]">None.</p> : (
              <ul className="space-y-2">
                {d.enrollments.map((e) => (
                  <li key={e._id} className="flex items-center justify-between rounded-xl border border-deep/10 p-3">
                    <span className="font-semibold text-deep">{e.course?.title}</span>
                    <span className="text-[#647B7D]">{e.status === 'active' ? 'Enrolled' : 'Cancelled'}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {d.certificates.length > 0 && (
            <section>
              <h4 className="mb-2 font-bold text-deep">Certificates</h4>
              <ul className="space-y-1">{d.certificates.map((c) => <li key={c._id}>{c.certificateNumber} · {c.courseTitle}</li>)}</ul>
            </section>
          )}
        </div>
      )}
    </Modal>
  )
}

const AdminUsers = () => {
  const [role, setRole] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [openId, setOpenId] = useState(null)

  const params = new URLSearchParams({ page, ...(role && { role }), ...(query && { search: query }) })
  const state = useFetch(`/api/admin/users?${params}`)
  const rows = state.data?.data || []

  const toggle = async (user) => {
    try {
      await api.patch(`/api/admin/users/${user._id}`, { isActive: !user.isActive })
      toast.success(user.isActive ? 'User disabled' : 'User enabled')
      state.reload()
    } catch (err) { toast.error(err.message) }
  }

  return (
    <>
      <PageTitle title="Users" text="Everyone who has registered on the website." />
      <Tabs value={role} onChange={(v) => { setRole(v); setPage(1) }} options={[{ key: '', label: 'All' }, { key: 'user', label: 'Students' }, { key: 'admin', label: 'Admins' }]} />
      <form onSubmit={(e) => { e.preventDefault(); setQuery(search.trim()); setPage(1) }} className="mb-5 flex gap-2">
        <input className={inputClass(false)} placeholder="Search by name or email" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search users" />
        <Button type="submit">Search</Button>
      </form>

      <Async state={state} isEmpty={rows.length === 0} empty={<Empty title="No users found" text="Try a different search." />}>
        <Table
          rows={rows}
          columns={[
            { header: 'Name', render: (u) => <span className="font-semibold">{u.name}</span> },
            { header: 'Email', render: (u) => u.email },
            { header: 'Role', render: (u) => <Badge value={u.role} /> },
            { header: 'Status', render: (u) => <Badge value={u.isActive ? 'active' : 'disabled'} /> },
            { header: 'Joined', render: (u) => formatDate(u.createdAt) },
            { header: '', render: (u) => (
              <div className="flex justify-end gap-2">
                {u.role === 'user' && <Button variant="ghost" onClick={() => setOpenId(u._id)}>Details</Button>}
                {u.role === 'user' && <Button variant={u.isActive ? 'danger' : 'primary'} onClick={() => toggle(u)}>{u.isActive ? 'Disable' : 'Enable'}</Button>}
              </div>
            ) },
          ]}
        />
        <Pagination page={page} totalPages={state.data?.totalPages} onChange={setPage} />
      </Async>

      {openId && <UserDetail id={openId} onClose={() => setOpenId(null)} />}
    </>
  )
}

export default AdminUsers
