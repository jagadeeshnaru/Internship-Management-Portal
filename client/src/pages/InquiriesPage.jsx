import { useEffect, useState } from "react";
import {
  Inbox,
  CheckCircle2,
  XCircle,
  Trash2,
  Clock,
  Phone,
  Mail,
  User,
  MessageSquareText,
  Search,
  Filter
} from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { portalService } from "../services/portalService.js";
import Toast from "../components/Toast.jsx";

const statusConfig = {
  pending: {
    label: "Pending",
    bg: "bg-amber-50 dark:bg-amber-950/20",
    text: "text-amber-700 dark:text-amber-400",
    border: "border-amber-200 dark:border-amber-800/40",
    icon: Clock,
    dot: "bg-amber-500"
  },
  completed: {
    label: "Completed",
    bg: "bg-emerald-50 dark:bg-emerald-950/20",
    text: "text-emerald-700 dark:text-emerald-400",
    border: "border-emerald-200 dark:border-emerald-800/40",
    icon: CheckCircle2,
    dot: "bg-emerald-500"
  },
  rejected: {
    label: "Rejected",
    bg: "bg-red-50 dark:bg-red-950/20",
    text: "text-red-700 dark:text-red-400",
    border: "border-red-200 dark:border-red-800/40",
    icon: XCircle,
    dot: "bg-red-500"
  }
};

const InquiriesPage = () => {
  const { user } = useAuth();
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");
  const [toastType, setToastType] = useState("info");
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");

  const loadInquiries = async () => {
    setLoading(true);
    try {
      const { data } = await portalService.inquiries();
      setInquiries(data.inquiries || []);
    } catch (error) {
      console.error("Failed to load inquiries", error);
      setToast("Failed to load inquiries.");
      setToastType("error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInquiries();
  }, []);

  const handleUpdateStatus = async (id, status) => {
    try {
      await portalService.updateInquiryStatus(id, { status });
      setToast(`Inquiry marked as ${status}.`);
      setToastType(status === "completed" ? "success" : "info");
      loadInquiries();
    } catch (error) {
      setToast(error.response?.data?.message || "Failed to update inquiry.");
      setToastType("error");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this inquiry?")) return;
    try {
      await portalService.deleteInquiry(id);
      setToast("Inquiry deleted.");
      setToastType("info");
      loadInquiries();
    } catch (error) {
      setToast(error.response?.data?.message || "Failed to delete inquiry.");
      setToastType("error");
    }
  };

  const filtered = inquiries.filter((inq) => {
    const matchesSearch =
      !search.trim() ||
      inq.name?.toLowerCase().includes(search.toLowerCase()) ||
      inq.email?.toLowerCase().includes(search.toLowerCase()) ||
      inq.phone?.includes(search) ||
      inq.reason?.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filterStatus === "all" || inq.status === filterStatus;
    return matchesSearch && matchesFilter;
  });

  const counts = {
    all: inquiries.length,
    pending: inquiries.filter((i) => i.status === "pending").length,
    completed: inquiries.filter((i) => i.status === "completed").length,
    rejected: inquiries.filter((i) => i.status === "rejected").length
  };

  return (
    <main className="px-4 py-6 sm:px-6 lg:px-8">
      <Toast message={toast} type={toastType} />

      {/* Header */}
      <section className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-blue">
          TalentBridge portal
        </p>
        <h1 className="mt-2 text-3xl font-bold text-brand-navy dark:text-slate-100 flex items-center gap-2.5">
          <Inbox className="text-blue-600" size={28} />
          Inquiries
        </h1>
        <p className="mt-3 max-w-3xl text-slate-600 dark:text-slate-400">
          Manage incoming inquiries from the landing page. Mark them as completed or rejected to track their progress.
        </p>
      </section>

      {/* Summary Cards */}
      <section className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Total", counts.all, "bg-blue-50 dark:bg-blue-950/30", "text-blue-600 dark:text-blue-400", Inbox],
          ["Pending", counts.pending, "bg-amber-50 dark:bg-amber-950/30", "text-amber-600 dark:text-amber-400", Clock],
          ["Completed", counts.completed, "bg-emerald-50 dark:bg-emerald-950/30", "text-emerald-600 dark:text-emerald-400", CheckCircle2],
          ["Rejected", counts.rejected, "bg-red-50 dark:bg-red-950/30", "text-red-600 dark:text-red-400", XCircle]
        ].map(([label, count, bg, textColor, Icon]) => (
          <div
            key={label}
            className="flex items-center gap-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 transition-all duration-200 hover:shadow-md"
          >
            <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${bg} ${textColor}`}>
              <Icon size={22} />
            </div>
            <div>
              <p className="text-2xl font-black text-slate-900 dark:text-white">{count}</p>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">{label}</p>
            </div>
          </div>
        ))}
      </section>

      {/* Search and Filter Bar */}
      <section className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by name, email, phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm font-semibold text-slate-800 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-800 dark:bg-slate-950 dark:text-white transition"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter size={15} className="text-slate-400" />
          {["all", "pending", "completed", "rejected"].map((status) => (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              className={`rounded-xl px-3.5 py-2 text-xs font-black capitalize transition ${
                filterStatus === status
                  ? "bg-blue-600 text-white shadow-md shadow-blue-600/20"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              }`}
            >
              {status} ({counts[status]})
            </button>
          ))}
        </div>
      </section>

      {/* Inquiries List */}
      {loading ? (
        <div className="py-20 text-center text-sm font-semibold text-slate-500">Loading inquiries...</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-16 text-center dark:border-slate-800 dark:bg-slate-900">
          <Inbox size={48} className="mx-auto text-slate-300 dark:text-slate-600" />
          <p className="mt-4 text-sm font-semibold text-slate-500">
            {inquiries.length === 0
              ? "No inquiries received yet."
              : "No inquiries match your current filters."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((inq) => {
            const cfg = statusConfig[inq.status] || statusConfig.pending;
            const StatusIcon = cfg.icon;
            const timeAgo = getTimeAgo(inq.createdAt);

            return (
              <article
                key={inq._id}
                className={`overflow-hidden rounded-2xl border bg-white shadow-sm transition-all duration-200 hover:shadow-md dark:bg-slate-900 ${cfg.border}`}
              >
                <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
                  {/* Left — Inquiry details */}
                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className="text-base font-black text-slate-900 dark:text-white truncate">
                        {inq.name}
                      </h3>
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider ${cfg.bg} ${cfg.text}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
                        {cfg.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <span className="flex items-center gap-1.5">
                        <Mail size={13} className="text-slate-400" />
                        {inq.email}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Phone size={13} className="text-slate-400" />
                        {inq.phone}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Clock size={13} className="text-slate-400" />
                        {timeAgo}
                      </span>
                    </div>

                    <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                      <MessageSquareText size={14} className="mt-0.5 shrink-0 text-slate-400" />
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-300 whitespace-pre-line">
                        {inq.reason}
                      </p>
                    </div>
                  </div>

                  {/* Right — Action buttons */}
                  <div className="flex items-center gap-2 shrink-0 sm:flex-col sm:items-end sm:gap-2">
                    {inq.status === "pending" && (
                      <>
                        <button
                          onClick={() => handleUpdateStatus(inq._id, "completed")}
                          title="Mark as Completed"
                          className="flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-black text-emerald-700 border border-emerald-200 transition hover:bg-emerald-100 hover:shadow-sm active:scale-95 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-800/50 dark:hover:bg-emerald-950/50"
                        >
                          <CheckCircle2 size={15} />
                          Complete
                        </button>
                        <button
                          onClick={() => handleUpdateStatus(inq._id, "rejected")}
                          title="Mark as Rejected"
                          className="flex items-center gap-1.5 rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-black text-red-700 border border-red-200 transition hover:bg-red-100 hover:shadow-sm active:scale-95 dark:bg-red-950/30 dark:text-red-400 dark:border-red-800/50 dark:hover:bg-red-950/50"
                        >
                          <XCircle size={15} />
                          Reject
                        </button>
                      </>
                    )}
                    {inq.status !== "pending" && (
                      <div className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-black ${cfg.bg} ${cfg.text} border ${cfg.border}`}>
                        <StatusIcon size={15} />
                        {cfg.label}
                      </div>
                    )}
                    <button
                      onClick={() => handleDelete(inq._id)}
                      title="Delete inquiry"
                      className="rounded-xl p-2.5 text-slate-400 transition hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800 active:scale-95"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
};

function getTimeAgo(dateString) {
  if (!dateString) return "";
  const now = new Date();
  const date = new Date(dateString);
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

export default InquiriesPage;
