import { NavLink } from 'react-router-dom';

export default function AppShell({
  user,
  companies,
  activeCompanyId,
  menuItems,
  onCompanyChange,
  onLogout,
  onRefresh,
  children,
}) {
  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50 to-slate-100">
      <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[280px_1fr]">
        <aside className="bg-brand-900 pt-10 pl-5 pr-5 pb-4 text-slate-100 lg:sticky lg:top-0 lg:h-screen lg:overflow-hidden">
          <div className="flex h-full flex-col">
            <div>
              <h1 className="text-3xl font-semibold tracking-wider">SmartOffice</h1>
              <p className="mt-2 text-sm text-slate-300">
                {user?.fullName || user?.name} ({user?.role})
              </p>
              <label className="mt-5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
                Active Company
              </label>
              <select className="input mt-2 bg-slate-100 text-slate-900" value={activeCompanyId || ''} onChange={(e) => onCompanyChange(e.target.value)}>
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.name} ({company.code || 'N/A'})
                  </option>
                ))}
              </select>
            </div>

            <nav className="sidebar-nav-scroll mt-6 flex-1 space-y-2 overflow-y-auto pr-1">
              {menuItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `block rounded-xl px-4 py-2 text-sm font-semibold transition ${
                      isActive ? 'bg-brand-700 text-white' : 'bg-brand-900 text-slate-300 hover:bg-brand-700/60'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <button className="btn-secondary mt-6 w-full border-slate-600 bg-transparent text-slate-200 hover:bg-slate-800" onClick={onLogout}>
              Logout
            </button>
          </div>
        </aside>
        <main className="p-5 lg:p-8">
          {/* <header className="mb-4 flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Admin Console</h2>
              <p className="text-sm text-slate-500">Professional workforce management dashboard</p>
            </div>
            <div className="flex items-center gap-2">
              <button className="btn-secondary" onClick={onRefresh}>Refresh</button>
            </div>
          </header> */}
          {children}
        </main>
      </div>
    </div>
  );
}
