import { useEffect, useMemo, useState, useCallback } from "react";
import { 
  Bell, Clock3, Send, UsersRound, Trash2, CheckCircle2, 
  Search, Eye, HelpCircle, AlertTriangle, CalendarDays, BookOpen, Plus
} from "lucide-react";
import DataTable from "../components/DataTable.jsx";
import Toast from "../components/Toast.jsx";
import Modal from "../components/Modal.jsx";
import NotificationDetailPanel from "../components/NotificationDetailPanel.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { portalService } from "../services/portalService.js";

const notificationTypes = [
  "Task Assigned",
  "Task Deadline Reminder",
  "Attendance Alert",
  "Meeting Reminder",
  "Performance Feedback",
  "Internship Completed",
  "General Announcement"
];

const categoryTypesMap = {
  Tasks: ["Task Assigned", "Task Deadline Reminder"],
  Attendance: ["Attendance Alert"],
  Meetings: ["Meeting Reminder"],
  Performance: ["Performance Feedback"],
  Completion: ["Internship Completed"],
  Announcements: ["General Announcement"]
};

const blankForm = {
  title: "",
  message: "",
  type: "General Announcement",
  audience: "all",
  recipient: "",
  scheduledAt: ""
};

const statusClass = {
  Sent: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/20 dark:text-emerald-400",
  Scheduled: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/20 dark:text-blue-400",
  Read: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-900 dark:text-slate-400"
};

const NotificationsPage = () => {
  const { user } = useAuth();
  const canSend = ["admin", "company-admin", "mentor"].includes(user?.role);
  const isMentor = user?.role === "mentor";

  // States
  const [notifications, setNotifications] = useState([]);
  const [students, setStudents] = useState([]);
  const [form, setForm] = useState(blankForm);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [activeNotification, setActiveNotification] = useState(null);

  // Search & Categories Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All"); // All, Tasks, Attendance, Meetings, Performance, Announcements
  const [deliveryFilter, setDeliveryFilter] = useState("");

  const [page, setPage] = useState(1);
  const pageSize = 8;
  const [totalPages, setTotalPages] = useState(1);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ message: "", type: "info" });
  const [error, setError] = useState("");

  const triggerToast = (msg, type = "info") => {
    setToast({ message: msg, type });
    setTimeout(() => setToast({ message: "", type: "info" }), 4000);
  };

  const loadNotifications = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError("");
    try {
      // Build filters payload
      const params = {
        search: searchQuery,
        deliveryStatus: deliveryFilter,
        page: page,
        limit: pageSize
      };
      
      // Map Category to Specific types
      if (activeCategory !== "All") {
        // Query first matching type (api supports one type parameter)
        const matchedTypes = categoryTypesMap[activeCategory] || [];
        if (matchedTypes.length > 0) {
          params.type = matchedTypes[0]; // Fetch main matching type
        }
      }

      const { data } = await portalService.notificationsList(params);
      setNotifications(data.notifications || []);
      setTotalPages(data.pagination?.pages || 1);
    } catch (apiError) {
      setError(apiError.response?.data?.message || "Unable to load notifications.");
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [searchQuery, activeCategory, deliveryFilter, page]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  // Polling every 15 seconds for snappier feedback loops
  useEffect(() => {
    const timer = setInterval(() => loadNotifications(true), 15000);
    return () => clearInterval(timer);
  }, [loadNotifications]);

  useEffect(() => {
    const loadStudents = async () => {
      try {
        const response = isMentor
          ? await portalService.mentorStudents({ limit: 100 })
          : await portalService.users("student");
        const records = response.data.students || response.data.users || [];
        setStudents(records.map((item) => item.user ? item.user : item));
      } catch {
        setStudents([]);
      }
    };
    if (canSend) loadStudents();
  }, [canSend, isMentor]);

  const isUnread = (notification) => {
    return !notification.readBy?.some((reader) => String(reader?._id || reader) === String(user?._id));
  };

  // Dynamic statistics
  const stats = useMemo(() => {
    const total = notifications.length;
    const unread = notifications.filter(isUnread).length;
    const scheduled = notifications.filter(n => n.deliveryStatus === "Scheduled").length;
    const read = notifications.filter(n => !isUnread(n)).length;
    return { total, unread, scheduled, read };
  }, [notifications, user?._id]);

  const openNotification = async (notification) => {
    setActiveNotification(notification);
    if (!isUnread(notification)) return;

    // UI-side update
    setNotifications((current) =>
      current.map((item) =>
        item._id === notification._id 
          ? { ...item, readBy: [...(item.readBy || []), user?._id], deliveryStatus: "Read" } 
          : item
      )
    );

    try {
      await portalService.markNotificationRead(notification._id);
      window.dispatchEvent(new CustomEvent("notification-read", { detail: { id: notification._id } }));
    } catch {
      // Continue silently if status fails
    }
  };

  const handleMarkAsRead = async (notification) => {
    if (!isUnread(notification)) return;
    try {
      await portalService.markNotificationRead(notification._id);
      triggerToast("Notification marked as read.", "success");
      loadNotifications(true);
      window.dispatchEvent(new CustomEvent("notification-read", { detail: { id: notification._id } }));
    } catch (err) {
      triggerToast("Failed to mark as read.", "error");
    }
  };

  const handleDeleteNotification = async (id) => {
    try {
      await portalService.deleteNotification(id);
      triggerToast("Notification deleted successfully.", "success");
      if (activeNotification?._id === id) {
        setActiveNotification(null);
      }
      loadNotifications(true);
    } catch (err) {
      triggerToast("Failed to delete notification record.", "error");
    }
  };

  const sendNotification = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await portalService.createNotification(form);
      setForm(blankForm);
      setIsFormOpen(false);
      triggerToast(form.scheduledAt ? "Notification scheduled." : "Notification dispatched immediately.", "success");
      loadNotifications(true);
    } catch (apiError) {
      setError(apiError.response?.data?.message || "Unable to send notification.");
      triggerToast(apiError.response?.data?.message || "Failed to dispatch notification.", "error");
    } finally {
      setSaving(false);
    }
  };

  const formatNotifyDate = (dateStr) => {
    if (!dateStr) return "";
    try {
      return new Date(dateStr).toLocaleString("en-GB", {
        day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <main className="space-y-6 px-6 py-8 sm:px-8 bg-slate-50 min-h-[calc(100vh-80px)] select-none">
      <Toast message={toast.message || error} type={toast.message ? toast.type : "error"} />

      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-blue-950 tracking-tight">Notification Center</h1>
          <p className="text-sm font-semibold text-slate-400 mt-1">
            {canSend 
              ? "Broadcast announcements, schedule reminders, and review historical logs." 
              : "Read program reminders, review feedbacks, and keep track of deadlines."}
          </p>
        </div>

        {canSend && (
          <button
            onClick={() => { setForm(blankForm); setIsFormOpen(true); }}
            className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-5 py-3.5 text-xs font-bold text-white hover:bg-blue-700 active:scale-[0.98] transition-all shadow-sm shadow-blue-500/10"
          >
            <Plus size={14} />
            Create Alert Announcement
          </button>
        )}
      </section>

      {/* Top Overview Cards */}
      <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <article className="bg-white border border-slate-100 rounded-3xl p-5 flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Total Messages</span>
            <span className="text-2xl font-black text-slate-800">{stats.total}</span>
          </div>
          <div className="h-10 w-10 rounded-2xl bg-slate-50 text-slate-500 flex items-center justify-center">
            <Bell size={18} />
          </div>
        </article>

        <article className="bg-white border border-slate-100 rounded-3xl p-5 flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Unread Alerts</span>
            <span className="text-2xl font-black text-blue-600">{stats.unread}</span>
          </div>
          <div className="h-10 w-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Bell size={18} className="animate-bounce" />
          </div>
        </article>

        <article className="bg-white border border-slate-100 rounded-3xl p-5 flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Scheduled Broadcasts</span>
            <span className="text-2xl font-black text-amber-500">{stats.scheduled}</span>
          </div>
          <div className="h-10 w-10 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center">
            <Clock3 size={18} />
          </div>
        </article>

        <article className="bg-white border border-slate-100 rounded-3xl p-5 flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Read / Acknowledged</span>
            <span className="text-2xl font-black text-emerald-600">{stats.read}</span>
          </div>
          <div className="h-10 w-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 size={18} />
          </div>
        </article>
      </section>

      {/* Category Tabs, Search Bar, and Delivery Filters */}
      <section className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-slate-200/60 pb-3">
        <div className="flex bg-white p-1 rounded-2xl border border-slate-100 shadow-sm self-start overflow-x-auto max-w-full">
          {["All", "Tasks", "Attendance", "Meetings", "Performance", "Completion", "Announcements"].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveCategory(tab)}
              className={`rounded-xl px-4 py-2 text-xs font-extrabold transition-all duration-200 whitespace-nowrap ${
                activeCategory === tab
                  ? "bg-blue-600 text-white shadow-sm shadow-blue-500/10"
                  : "text-slate-400 hover:text-slate-800"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 items-center">
          <label className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notifications..."
              className="rounded-2xl border border-slate-200 py-2.5 pl-9 pr-4 text-xs font-semibold outline-none focus:border-blue-500 w-52"
            />
          </label>

          <select
            value={deliveryFilter}
            onChange={(e) => setDeliveryFilter(e.target.value)}
            className="rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-600 outline-none"
          >
            <option value="">All Statuses</option>
            <option value="Sent">Sent</option>
            <option value="Scheduled">Scheduled</option>
            <option value="Read">Read</option>
          </select>
        </div>
      </section>

      {/* Data Table */}
      {loading && notifications.length === 0 ? (
        <p className="text-sm font-semibold text-slate-400 bg-white p-8 rounded-3xl border text-center">Loading notification log...</p>
      ) : (
        <div className="bg-white rounded-3xl border overflow-hidden shadow-sm">
          <DataTable
            emptyMessage="No notifications found matching criteria."
            columns={[
              {
                key: "title",
                header: "Title",
                render: (row) => (
                  <button 
                    type="button" 
                    onClick={() => openNotification(row)} 
                    className="inline-flex items-center gap-3 text-left font-bold text-slate-800 hover:text-blue-600 transition-colors"
                  >
                    <span className={`h-2 w-2 rounded-full shrink-0 ${isUnread(row) ? "bg-blue-600 animate-pulse" : "bg-slate-200"}`} />
                    <span className={isUnread(row) ? "font-black" : "font-semibold"}>{row.title}</span>
                  </button>
                )
              },
              { key: "type", header: "Category", render: (row) => <span className="text-xs font-extrabold text-slate-500 uppercase tracking-wide">{row.type}</span> },
              { key: "recipient", header: "Audience", render: (row) => row.recipient?.name || <span className="uppercase tracking-widest text-[9px] font-extrabold bg-slate-50 px-2 py-0.5 rounded">{row.audience}</span> },
              { key: "createdAt", header: "Date Received", render: (row) => formatNotifyDate(row.createdAt) },
              { key: "deliveryStatus", header: "Status", render: (row) => <span className={`rounded-lg px-2 py-0.5 border text-[10px] font-extrabold uppercase tracking-wider ${statusClass[row.deliveryStatus]}`}>{row.deliveryStatus}</span> },
              {
                key: "actions",
                header: "Actions",
                render: (row) => (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openNotification(row)}
                      className="p-1.5 rounded-lg border hover:bg-slate-50 text-slate-500"
                      title="View details"
                    >
                      <Eye size={13} />
                    </button>
                    {isUnread(row) && (
                      <button
                        onClick={() => handleMarkAsRead(row)}
                        className="p-1.5 rounded-lg border border-emerald-100 hover:bg-emerald-50 text-emerald-600"
                        title="Mark as read"
                      >
                        <CheckCircle2 size={13} />
                      </button>
                    )}
                    <button
                      onClick={() => handleDeleteNotification(row._id)}
                      className="p-1.5 rounded-lg border border-rose-100 hover:bg-rose-50 text-rose-500"
                      title="Delete"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                )
              }
            ]}
            rows={notifications}
          />

          {/* Pagination */}
          <div className="flex flex-col gap-3 bg-white px-5 py-4 text-sm font-bold text-slate-500 sm:flex-row sm:items-center sm:justify-between border-t">
            <span>Showing {notifications.length} records</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage(c => Math.max(c - 1, 1))}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-extrabold disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-xs font-extrabold">Page {page} of {totalPages}</span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage(c => Math.min(c + 1, totalPages))}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-extrabold disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      <NotificationDetailPanel notification={activeNotification} onClose={() => setActiveNotification(null)} />

      {/* Schedule / Send Modal (Mentor/Admin) */}
      <Modal open={isFormOpen} title="Dispatch Program Announcement Alert" onClose={() => setIsFormOpen(false)}>
        <form onSubmit={sendNotification} className="space-y-4 text-sm text-slate-700">
          <div>
            <label className="block">
              <span className="block font-bold text-slate-700 mb-1.5">Notification Title</span>
              <input
                type="text"
                required
                placeholder="e.g. Schedule Update or Task Assignment"
                value={form.title}
                onChange={(e) => setForm(prev => ({ ...prev, title: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5 font-bold">Category</label>
              <select
                value={form.type}
                onChange={(e) => setForm(prev => ({ ...prev, type: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 bg-white outline-none focus:border-blue-500"
              >
                {notificationTypes.map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5 font-bold">Recipients Audience</label>
              {isMentor ? (
                <select
                  required
                  value={form.recipient}
                  onChange={(e) => setForm(prev => ({ ...prev, recipient: e.target.value, audience: "student" }))}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 bg-white outline-none focus:border-blue-500"
                >
                  <option value="">Select assigned student...</option>
                  {students.map(s => (
                    <option key={s._id} value={s._id}>{s.name} ({s.department || "No Department"})</option>
                  ))}
                </select>
              ) : (
                <select
                  value={form.audience}
                  onChange={(e) => setForm(prev => ({ ...prev, audience: e.target.value, recipient: "" }))}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 bg-white outline-none focus:border-blue-500"
                >
                  <option value="all">All Users</option>
                  <option value="student">All Students</option>
                  <option value="mentor">All Mentors</option>
                  <option value="company-admin">Company Admins</option>
                  <option value="admin">Platform Admins</option>
                </select>
              )}
            </div>
          </div>

          <div>
            <label className="block">
              <span className="block font-bold text-slate-700 mb-1.5">Schedule Publish (Optional)</span>
              <input
                type="datetime-local"
                value={form.scheduledAt}
                onChange={(e) => setForm(prev => ({ ...prev, scheduledAt: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              />
            </label>
          </div>

          <div>
            <label className="block">
              <span className="block font-bold text-slate-700 mb-1.5">Notification Message Content</span>
              <textarea
                required
                rows="4"
                placeholder="Type your message announcement here..."
                value={form.message}
                onChange={(e) => setForm(prev => ({ ...prev, message: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-2xl bg-blue-600 py-3.5 text-sm font-bold text-white hover:bg-blue-700 active:scale-[0.98] transition-all disabled:opacity-50"
          >
            {saving ? "Sending..." : form.scheduledAt ? "Schedule Announcement Alert" : "Send Announcement Immediately"}
          </button>
        </form>
      </Modal>
    </main>
  );
};

export default NotificationsPage;
