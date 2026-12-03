import { NavLink } from "react-router-dom";
import { LogOut } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { navItemsForRole, ROLE_GROUPS } from "../routes/roleAccess.js";
import MMSTLogo from "./MMSTLogo.jsx";

const Sidebar = ({ open, onClose }) => {
  const { user, logout } = useAuth();
  const visibleItems = navItemsForRole(user?.role);
  const isStudent = user?.role === "student";

  if (isStudent) {
    return (
      <>
        {/* Mobile Backdrop */}
        <div
          className={`fixed inset-0 z-20 bg-slate-950/40 lg:hidden ${open ? "block" : "hidden"}`}
          onClick={onClose}
        />
        {/* Student Premium Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-30 w-64 transform bg-white border-r border-slate-100 flex flex-col justify-between shadow-sm transition-transform lg:static lg:translate-x-0 ${
            open ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex h-20 items-center px-6 select-none">
              <MMSTLogo className="h-9 w-auto" variant="dark" />
            </div>

            {/* Sidebar Navigation */}
            <nav className="flex-1 space-y-1.5 px-4 py-6 overflow-y-auto">
                  {visibleItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.label}
                    to={item.href}
                    onClick={onClose}
                    end={item.href === "/student/dashboard"}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition-all duration-200 ${
                        isActive
                          ? "bg-blue-600 text-white shadow-md shadow-blue-600/20 translate-x-1"
                          : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                      }`
                    }
                  >
                    <Icon size={18} className="transition-transform duration-200" />
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {/* Logout Button Section at Bottom */}
          <div className="p-4 border-t border-slate-50">
            <button
              onClick={() => {
                onClose();
                logout();
              }}
              className="flex w-full items-center justify-center gap-3 rounded-xl bg-red-50/80 px-4 py-3 text-sm font-bold text-red-500 border border-red-100/30 hover:bg-red-100/70 active:scale-[0.98] transition-all duration-200"
            >
              <LogOut size={16} />
              Log Out
            </button>
          </div>
        </aside>
      </>
    );
  }

  // Dark sidebar for admin/mentor roles
  return (
    <>
      <div
        className={`fixed inset-0 z-20 bg-slate-950/40 lg:hidden ${open ? "block" : "hidden"}`}
        onClick={onClose}
      />
      <aside
        className={`fixed inset-y-0 left-0 z-30 w-72 transform bg-brand-navy text-white shadow-xl transition-transform lg:static lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center border-b border-white/10 px-6">
          <MMSTLogo className="h-9 w-auto" variant="light" />
        </div>
        <nav className="space-y-1 px-4 py-5">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.label}
                to={item.href}
                onClick={onClose}
                end={item.label === "Dashboard"}
                  className={({ isActive }) =>
                  `flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition ${
                    isActive
                      ? "bg-orange-500 text-white dark:bg-brand-blue dark:text-white"
                      : "text-blue-100 hover:bg-white/10 hover:text-white"
                  }`
                }
              >
                <Icon size={18} />
                {item.label}
              </NavLink>
            );
          })}
        </nav>
      </aside>
    </>
  );
};

export default Sidebar;
