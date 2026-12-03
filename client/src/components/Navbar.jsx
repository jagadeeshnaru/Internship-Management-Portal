import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, ChevronDown, LogOut, Menu, Monitor, Moon, Sun, UserRound } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { applyTheme, getStoredTheme, watchSystemTheme } from "../utils/theme.js";
import { portalService } from "../services/portalService.js";
import { roleBasePath } from "../routes/roleAccess.js";
import NotificationDetailPanel from "./NotificationDetailPanel.jsx";

const Navbar = ({ onMenuClick }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [theme, setTheme] = useState(getStoredTheme);
  const [notifications, setNotifications] = useState([]);
  const [activeNotification, setActiveNotification] = useState(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notificationMenuOpen, setNotificationMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    applyTheme(theme);

    return watchSystemTheme(() => {
      if (theme === "system") applyTheme("system");
    });
  }, [theme]);

  useEffect(() => {
    const loadNotifications = async () => {
      try {
        const { data } = await portalService.notifications();
        setNotifications(data?.notifications || []);
      } catch (error) {
        console.error("Failed to load notifications for navbar", error);
      }
    };

    loadNotifications();
  }, []);

  useEffect(() => {
    const handlePointerDown = (event) => {
      if (!menuRef.current?.contains(event.target)) {
        setUserMenuOpen(false);
        setNotificationMenuOpen(false);
      }
    };

    const handleNotificationRead = (event) => {
      const notificationId = event.detail?.id;
      if (!notificationId) return;

      setNotifications((current) =>
        current.map((notification) =>
          notification._id === notificationId
            ? { ...notification, readBy: [...(notification.readBy || []), user?._id] }
            : notification
        )
      );
    };

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("notification-read", handleNotificationRead);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("notification-read", handleNotificationRead);
    };
  }, [user?._id]);

  const initial = user?.name ? user.name.charAt(0).toUpperCase() : "U";
  const basePath = roleBasePath(user?.role);
  const profilePath = user?.role === "student" ? "/student/profile-details" : `${basePath}/profile`;
  const notificationsPath = `${basePath}/notifications`;
  const visibleNotifications = notifications.slice(0, 5);
  const isUnread = (notification) => !notification.readBy?.some((reader) => String(reader?._id || reader) === String(user?._id));
  const unreadCount = notifications.filter(isUnread).length;

  const modes = [
    { id: "light", icon: Sun, label: "Light" },
    { id: "dark", icon: Moon, label: "Dark" },
    { id: "system", icon: Monitor, label: "System" }
  ];

  const CurrentModeIcon = (modes.find((m) => m.id === theme) || modes[0]).icon;
  const cycleMode = () => {
    const idx = modes.findIndex((m) => m.id === theme);
    const next = modes[(idx + 1) % modes.length].id;
    setTheme(next);
  };

  const handleLogout = async () => {
    setUserMenuOpen(false);
    setNotificationMenuOpen(false);
    await logout();
  };

  const openNotification = async (notification) => {
    setActiveNotification(notification);
    setNotificationMenuOpen(false);

    if (!isUnread(notification)) return;

    setNotifications((current) =>
      current.map((item) =>
        item._id === notification._id ? { ...item, readBy: [...(item.readBy || []), user?._id] } : item
      )
    );

    try {
      await portalService.markNotificationRead(notification._id);
      window.dispatchEvent(new CustomEvent("notification-read", { detail: { id: notification._id } }));
    } catch (error) {
      console.error("Failed to mark notification as read", error);
    }
  };

  return (
    <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/85 px-4 shadow-sm shadow-slate-900/5 backdrop-blur-xl transition-all duration-300 dark:border-slate-800 dark:bg-slate-950/80 sm:px-6">
      <button
        type="button"
        onClick={onMenuClick}
        className="inline-flex h-10 w-10 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-900 lg:hidden"
        aria-label="Open sidebar"
      >
        <Menu size={20} />
      </button>

      <div ref={menuRef} className="relative ml-auto flex items-center gap-3">
        <div className="relative flex items-center gap-1">
          <button
            type="button"
            onClick={cycleMode}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 hover:text-brand-blue dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            aria-label="Toggle mode"
            title="Toggle mode"
          >
            <CurrentModeIcon size={16} />
          </button>

          <button
            type="button"
            onClick={() => {
              setNotificationMenuOpen((open) => !open);
              setUserMenuOpen(false);
            }}
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 hover:text-brand-blue dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            aria-label="Show notifications"
          >
            <Bell size={18} />
            {unreadCount ? (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            ) : null}
          </button>

          {notificationMenuOpen ? (
            <div className="absolute right-0 top-12 z-40 w-80 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl shadow-slate-900/10 dark:border-slate-800 dark:bg-slate-950">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">Notifications</p>
                <Link
                  to={notificationsPath}
                  onClick={() => setNotificationMenuOpen(false)}
                  className="text-xs font-semibold text-brand-blue hover:underline"
                >
                  View all
                </Link>
              </div>
              <div className="max-h-80 overflow-y-auto">
                {visibleNotifications.length ? (
                  visibleNotifications.map((notification) => (
                    <button
                      key={notification._id}
                      type="button"
                      onClick={() => openNotification(notification)}
                      className="flex w-full gap-3 border-b border-slate-100 px-4 py-3 text-left transition hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
                    >
                      <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${isUnread(notification) ? "bg-brand-blue" : "bg-slate-200 dark:bg-slate-700"}`} />
                      <span className="min-w-0">
                        <span className="line-clamp-1 text-sm font-bold text-slate-800 dark:text-slate-100">{notification.title}</span>
                        <span className="mt-1 line-clamp-2 text-xs font-medium text-slate-500 dark:text-slate-400">{notification.message}</span>
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="px-4 py-6 text-center text-sm font-medium text-slate-500">No notifications yet.</p>
                )}
              </div>
            </div>
          ) : null}
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setUserMenuOpen((open) => !open);
              setNotificationMenuOpen(false);
            }}
            className="inline-flex min-h-10 items-center gap-2 rounded-md border border-slate-200 bg-white py-1.5 pl-2 pr-3 text-sm font-bold text-slate-800 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            aria-label="Open user menu"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-brand-blue text-xs font-bold text-white">
              {initial}
            </span>
            <span className="hidden max-w-44 truncate sm:inline">Welcome, {user?.name || "User"}</span>
            <ChevronDown size={16} className={`transition ${userMenuOpen ? "rotate-180" : ""}`} />
          </button>

          {userMenuOpen ? (
            <div className="absolute right-0 top-12 z-40 w-72 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl shadow-slate-900/10 dark:border-slate-800 dark:bg-slate-950">
              <div className="border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Signed in as</p>
                <p className="mt-1 truncate text-sm font-bold text-slate-900 dark:text-slate-100">{user?.name}</p>
              </div>

              <div className="p-2">
                <Link
                  to={profilePath}
                  onClick={() => setUserMenuOpen(false)}
                  className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-blue-50 hover:text-brand-blue dark:text-slate-200 dark:hover:bg-slate-900"
                >
                  <UserRound size={17} />
                  Profile
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    navigate(notificationsPath);
                  }}
                  className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-semibold text-slate-700 transition hover:bg-blue-50 hover:text-brand-blue dark:text-slate-200 dark:hover:bg-slate-900"
                >
                  <Bell size={17} />
                  Notifications
                </button>
              </div>

              <div className="border-y border-slate-100 px-4 py-3 dark:border-slate-800">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Mode</p>
                <div className="grid grid-cols-3 gap-2">
                  {modes.map((mode) => {
                    const Icon = mode.icon;
                    const active = theme === mode.id;

                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setTheme(mode.id)}
                        className={`flex items-center justify-center gap-1.5 rounded-md border px-2 py-2 text-xs font-bold transition ${
                          active
                            ? "border-brand-blue bg-blue-50 text-brand-blue dark:bg-blue-950/40"
                            : "border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900"
                        }`}
                      >
                        <Icon size={14} />
                        {mode.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-2">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-semibold text-rose-600 transition hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  <LogOut size={17} />
                  Logout
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <NotificationDetailPanel notification={activeNotification} onClose={() => setActiveNotification(null)} />
    </header>
  );
};

export default Navbar;
