import React from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../../context/AuthContext'

// Shared shell for the admin and student portals: sidebar on desktop, scrollable tabs on mobile.
const PortalLayout = ({ title, links, top }) => {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const onLogout = async () => {
    await logout()
    toast.success('You have been logged out')
    navigate('/login', { replace: true })
  }

  const link = ({ isActive }) =>
    `flex shrink-0 items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
      isActive ? 'bg-brand text-white shadow' : 'text-deep hover:bg-mint'
    }`

  return (
    <div className="min-h-[80vh] bg-cloud">
      <div className="mx-auto flex max-w-[1400px] flex-col gap-6 px-4 py-6 lg:flex-row lg:px-8">
        <aside className="lg:sticky lg:top-24 lg:h-fit lg:w-64 lg:shrink-0">
          <div className="rounded-2xl border border-deep/10 bg-white p-4 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wider text-brand">{title}</p>
            <p className="mt-1 truncate font-bold text-deep">{user?.name}</p>
            <p className="truncate text-xs text-[#647B7D]">{user?.email}</p>

            <nav aria-label={`${title} navigation`} className="mt-4 flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
              {links.map(({ to, label, icon: Icon, end }) => (
                <NavLink key={to} to={to} end={end} className={link}>
                  <Icon className="shrink-0" /> {label}
                </NavLink>
              ))}
            </nav>

            <button onClick={onLogout} className="mt-4 w-full rounded-xl border border-deep/15 px-4 py-2.5 text-sm font-bold text-deep transition hover:border-red-400 hover:text-red-600">
              Log out
            </button>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          {top}
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default PortalLayout
