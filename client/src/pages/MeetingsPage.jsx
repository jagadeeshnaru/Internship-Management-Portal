import { useEffect, useMemo, useState, useCallback } from "react";
import { 
  CalendarDays, CheckCircle2, Edit2, Link2, Search, Video, XCircle, 
  User, Clock, FileText, ChevronLeft, ChevronRight, HelpCircle, MessageSquare, Plus
} from "lucide-react";
import DataTable from "../components/DataTable.jsx";
import Toast from "../components/Toast.jsx";
import Modal from "../components/Modal.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { portalService } from "../services/portalService.js";

const blankMeeting = {
  title: "",
  description: "",
  studentId: "",
  studentIds: [],
  mentorId: "",
  mentorIds: [],
  scheduledDate: "",
  scheduledTime: "",
  meetingLink: "",
  status: "Upcoming"
};

const statusClass = {
  Upcoming: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/20 dark:text-blue-400",
  Completed: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/20 dark:text-emerald-400",
  Cancelled: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/20 dark:text-rose-400"
};

const combineDateTime = (date, time) => {
  if (!date || !time) return "";
  return new Date(`${date}T${time}`).toISOString();
};

const splitDateTime = (value) => {
  if (!value) return { scheduledDate: "", scheduledTime: "" };
  const date = new Date(value);
  const pad = (number) => String(number).padStart(2, "0");
  return {
    scheduledDate: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    scheduledTime: `${pad(date.getHours())}:${pad(date.getMinutes())}`
  };
};

const MeetingsPage = () => {
  const { user } = useAuth();
  const isStudent = user?.role === "student";
  const canManage = ["admin", "company-admin", "mentor"].includes(user?.role);
  const isMentor = user?.role === "mentor";

  // State
  const [meetings, setMeetings] = useState([]);
  const [students, setStudents] = useState([]);
  const [mentors, setMentors] = useState([]);
  const [form, setForm] = useState(blankMeeting);
  const [editingId, setEditingId] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  
  // Dashboard Status Tabs
  const [activeTab, setActiveTab] = useState("Upcoming"); // Upcoming, Completed, Cancelled
  const [selectedMeeting, setSelectedMeeting] = useState(null);

  // Searching, Filtering & Pagination
  const [searchQuery, setSearchQuery] = useState("");
  const [studentFilter, setStudentFilter] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 6;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ message: "", type: "info" });
  const [error, setError] = useState("");

  const triggerToast = (msg, type = "info") => {
    setToast({ message: msg, type });
    setTimeout(() => setToast({ message: "", type: "info" }), 4000);
  };

  const loadMeetings = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError("");
    try {
      // Fetch all records for UI-side stats counting
      const { data } = await portalService.meetings({ limit: 100 });
      setMeetings(data.meetings || []);
    } catch (apiError) {
      setError(apiError.response?.data?.message || "Unable to load meetings.");
    } finally {
      if (!quiet) setLoading(false);
    }
  }, []);

  // Poll for meeting updates every 15 seconds to support real-time notification/changes
  useEffect(() => {
    loadMeetings();
    const timer = setInterval(() => loadMeetings(true), 15000);
    return () => clearInterval(timer);
  }, [loadMeetings]);

  useEffect(() => {
    const loadSelectData = async () => {
      try {
        if (isMentor) {
          const [studentsRes, adminsRes] = await Promise.all([
            portalService.mentorStudents({ limit: 100 }),
            portalService.users("admin")
          ]);
          const assigned = studentsRes.data.students || [];
          const admins = adminsRes.data.users || [];
          
          const formattedStudents = assigned.map((item) => item.user ? { ...item.user, domain: item.domain } : item);
          const formattedAdmins = admins.map(a => ({ ...a, name: `${a.name} (Admin)`, role: "admin" }));
          
          setStudents([...formattedAdmins, ...formattedStudents]);
        } else {
          // If admin, load all students and load all mentors
          const [studentsRes, mentorsRes] = await Promise.all([
            portalService.users("student"),
            portalService.mentors({ limit: 100 })
          ]);
          setStudents(studentsRes.data.users || []);
          setMentors(mentorsRes.data.mentors || []);
        }
      } catch (err) {
        console.error("Failed to load users/mentors data for meeting scheduling", err);
        setStudents([]);
        setMentors([]);
      }
    };
    if (canManage) loadSelectData();
  }, [canManage, isMentor]);

  // Dynamic filter logic
  const filteredMeetings = useMemo(() => {
    return meetings.filter(item => {
      const matchStatus = item.status === activeTab;
      const matchStudent = !studentFilter || 
        String(item.studentId?._id || item.studentId) === studentFilter ||
        (item.studentIds && item.studentIds.some(s => String(s._id || s) === studentFilter));
      
      const recordText = [
        item.title,
        item.description,
        item.mentorId?.name || "",
        item.studentId?.name || "",
        (item.studentIds?.map(s => s.name || "").join(" ") || "")
      ].join(" ").toLowerCase();
      const matchSearch = !searchQuery || recordText.includes(searchQuery.toLowerCase());
      
      return matchStatus && matchStudent && matchSearch;
    });
  }, [meetings, activeTab, studentFilter, searchQuery]);

  // Statistics counters
  const stats = useMemo(() => {
    const upcoming = meetings.filter((item) => item.status === "Upcoming").length;
    const completed = meetings.filter((item) => item.status === "Completed").length;
    const cancelled = meetings.filter((item) => item.status === "Cancelled").length;
    return { total: meetings.length, upcoming, completed, cancelled };
  }, [meetings]);

  const totalPages = Math.max(Math.ceil(filteredMeetings.length / pageSize), 1);
  const paginatedMeetings = useMemo(() => {
    return filteredMeetings.slice((page - 1) * pageSize, page * pageSize);
  }, [filteredMeetings, page, pageSize]);

  const availableStudents = useMemo(() => {
    if (isMentor) {
      return students;
    }
    const selectedMentorIds = form.mentorIds || [];
    if (selectedMentorIds.length === 0) return [];
    
    const assignedIdsSet = new Set();
    selectedMentorIds.forEach(mId => {
      const mentor = mentors.find(m => String(m.user?._id || m._id) === String(mId));
      if (mentor && mentor.assignedStudents) {
        mentor.assignedStudents.forEach(s => {
          assignedIdsSet.add(String(s._id || s));
        });
      }
    });
    
    return students.filter(s => assignedIdsSet.has(String(s._id)));
  }, [isMentor, form.mentorIds, mentors, students]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, studentFilter, activeTab]);

  const resetForm = () => {
    setForm(blankMeeting);
    setEditingId("");
    setIsFormOpen(false);
  };

  const submitMeeting = async (event) => {
    event.preventDefault();
    if (form.studentIds.length === 0) {
      triggerToast("Please select at least one student or participant.", "error");
      return;
    }
    if (!isMentor && (!form.mentorIds || form.mentorIds.length === 0)) {
      triggerToast("Please select at least one mentor.", "error");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = {
        title: form.title,
        description: form.description,
        studentId: form.studentIds[0],
        studentIds: form.studentIds,
        mentorId: isMentor ? user._id : (form.mentorIds && form.mentorIds[0]) || user._id,
        mentorIds: isMentor ? [user._id] : form.mentorIds || [],
        scheduledAt: combineDateTime(form.scheduledDate, form.scheduledTime),
        meetingLink: form.meetingLink,
        status: form.status
      };
      if (editingId) {
        await portalService.updateMeeting(editingId, payload);
        triggerToast("Meeting details updated successfully.", "success");
      } else {
        await portalService.createMeeting(payload);
        triggerToast("New meeting scheduled successfully. Interns notified.", "success");
      }
      resetForm();
      loadMeetings(true);
    } catch (apiError) {
      setError(apiError.response?.data?.message || "Unable to save meeting.");
      triggerToast(apiError.response?.data?.message || "Failed to schedule meeting.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleEditMeeting = (meeting) => {
    setEditingId(meeting._id);
    const mIds = meeting.mentorIds?.map(m => m._id || m) || (meeting.mentorId ? [meeting.mentorId?._id || meeting.mentorId] : []);
    setForm({
      title: meeting.title || "",
      description: meeting.description || "",
      studentId: meeting.studentId?._id || meeting.studentId || "",
      studentIds: meeting.studentIds?.map(s => s._id || s) || (meeting.studentId ? [meeting.studentId?._id || meeting.studentId] : []),
      mentorId: meeting.mentorId?._id || meeting.mentorId || "",
      mentorIds: mIds,
      ...splitDateTime(meeting.scheduledAt),
      meetingLink: meeting.meetingLink || "",
      status: meeting.status || "Upcoming"
    });
    setIsFormOpen(true);
  };

  const updateStatus = async (meeting, status) => {
    try {
      await portalService.updateMeeting(meeting._id, { status });
      triggerToast(`Meeting marked as ${status.toLowerCase()}.`, "success");
      loadMeetings(true);
    } catch (apiError) {
      triggerToast(apiError.response?.data?.message || "Unable to update meeting status.", "error");
    }
  };

  const handleCancelMeeting = async (meeting) => {
    try {
      await portalService.cancelMeeting(meeting._id);
      triggerToast("Meeting cancelled successfully. Intern notified.", "success");
      loadMeetings(true);
    } catch (apiError) {
      triggerToast(apiError.response?.data?.message || "Unable to cancel meeting.", "error");
    }
  };

  const formatMeetingDate = (dateStr) => {
    if (!dateStr) return "";
    try {
      return new Date(dateStr).toLocaleDateString("en-GB", {
        weekday: "short", day: "numeric", month: "short", year: "numeric"
      });
    } catch {
      return dateStr;
    }
  };

  const formatMeetingTime = (dateStr) => {
    if (!dateStr) return "";
    try {
      return new Date(dateStr).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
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
          <h1 className="text-3xl font-black text-blue-950 tracking-tight">Meeting Dashboard</h1>
          <p className="text-sm font-semibold text-slate-400 mt-1">
            {isStudent 
              ? "View upcoming sessions, check notes, and join mentor meetings."
              : "Schedule, coordinate, and review meeting sessions with your interns."}
          </p>
        </div>

        {canManage && (
          <button
            onClick={() => { resetForm(); setIsFormOpen(true); }}
            className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-5 py-3.5 text-xs font-bold text-white hover:bg-blue-700 active:scale-[0.98] transition-all shadow-sm shadow-blue-500/10"
          >
            <Plus size={15} />
            Schedule Meeting
          </button>
        )}
      </section>

      {/* Top Summary Cards */}
      <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <article className="bg-white border border-slate-100 rounded-3xl p-5 flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Total Sessions</span>
            <span className="text-2xl font-black text-slate-800">{stats.total}</span>
          </div>
          <div className="h-10 w-10 rounded-2xl bg-slate-50 text-slate-500 flex items-center justify-center">
            <CalendarDays size={18} />
          </div>
        </article>

        <article className="bg-white border border-slate-100 rounded-3xl p-5 flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Upcoming Meetings</span>
            <span className="text-2xl font-black text-blue-600">{stats.upcoming}</span>
          </div>
          <div className="h-10 w-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Video size={18} />
          </div>
        </article>

        <article className="bg-white border border-slate-100 rounded-3xl p-5 flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Completed</span>
            <span className="text-2xl font-black text-emerald-600">{stats.completed}</span>
          </div>
          <div className="h-10 w-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 size={18} />
          </div>
        </article>

        <article className="bg-white border border-slate-100 rounded-3xl p-5 flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Cancelled</span>
            <span className="text-2xl font-black text-rose-600">{stats.cancelled}</span>
          </div>
          <div className="h-10 w-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <XCircle size={18} />
          </div>
        </article>
      </section>

      {/* Categories Tabs & Search Panel */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200/60 pb-3">
        <div className="flex bg-white p-1 rounded-2xl border border-slate-100 shadow-sm self-start">
          {["Upcoming", "Completed", "Cancelled"].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`rounded-xl px-5 py-2.5 text-xs font-extrabold transition-all duration-200 ${
                activeTab === tab
                  ? "bg-blue-600 text-white shadow-sm shadow-blue-500/10"
                  : "text-slate-400 hover:text-slate-800"
              }`}
            >
              {tab} ({tab === "Upcoming" ? stats.upcoming : tab === "Completed" ? stats.completed : stats.cancelled})
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 items-center">
          <label className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search meetings..."
              className="rounded-2xl border border-slate-200 py-2.5 pl-9 pr-4 text-xs font-semibold outline-none focus:border-blue-500 w-52"
            />
          </label>

          {canManage && (
            <select
              value={studentFilter}
              onChange={(e) => setStudentFilter(e.target.value)}
              className="rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-600 outline-none"
            >
              <option value="">All Interns</option>
              {students.map(s => (
                <option key={s._id} value={s._id}>{s.name}</option>
              ))}
            </select>
          )}
        </div>
      </section>

      {/* Main Grid View */}
      {loading ? (
        <p className="text-sm font-semibold text-slate-400 bg-white p-8 rounded-3xl border text-center">Loading meetings...</p>
      ) : filteredMeetings.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-100 p-12 text-center shadow-sm select-none">
          <CalendarDays className="mx-auto text-slate-300" size={48} />
          <h3 className="mt-4 text-base font-extrabold text-slate-700">No Meetings Found</h3>
          <p className="mt-2 text-sm font-semibold text-slate-400">There are no {activeTab.toLowerCase()} meetings scheduled.</p>
        </div>
      ) : (
        <>
          <section className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {paginatedMeetings.map((meeting) => (
              <article 
                key={meeting._id}
                className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm flex flex-col justify-between min-h-[220px] transition-all hover:-translate-y-1 hover:shadow-md border-t-[6px] border-t-blue-600"
              >
                <div>
                  <div className="flex justify-between items-start gap-4 mb-2">
                    <h3 className="font-black text-slate-800 text-base leading-snug">{meeting.title}</h3>
                    <span className={`px-2 py-0.5 rounded-lg border text-[9px] font-extrabold uppercase tracking-wider ${statusClass[meeting.status]}`}>
                      {meeting.status}
                    </span>
                  </div>

                  <p className="text-xs text-slate-400 font-semibold mb-4 flex items-center gap-1.5">
                    <User size={13} className="text-slate-300" />
                    <span>
                      Mentors: {meeting.mentorIds && meeting.mentorIds.length > 0 
                        ? meeting.mentorIds.map(m => m.name).join(", ") 
                        : (meeting.mentorId?.name || "Internship Program")}
                    </span>
                  </p>

                  {!isStudent && (
                    <p className="text-[11px] text-slate-400 font-bold mb-4 uppercase tracking-wider truncate max-w-full" title={meeting.studentIds && meeting.studentIds.length > 0 ? meeting.studentIds.map(s => s.name).join(", ") : (meeting.studentId?.name || "Unassigned")}>
                      Interns: {meeting.studentIds && meeting.studentIds.length > 0 
                        ? meeting.studentIds.map(s => s.name).join(", ") 
                        : (meeting.studentId?.name || "Unassigned")}
                    </p>
                  )}

                  {meeting.description && (
                    <p className="text-xs text-slate-500 font-semibold line-clamp-2 leading-relaxed bg-slate-50 p-2.5 rounded-xl mb-4">
                      {meeting.description}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-50 flex flex-wrap items-center justify-between gap-3 mt-4">
                  <div className="text-xs text-slate-400 font-bold flex flex-col gap-0.5">
                    <span className="flex items-center gap-1"><CalendarDays size={12} />{formatMeetingDate(meeting.scheduledAt)}</span>
                    <span className="flex items-center gap-1"><Clock size={12} />{formatMeetingTime(meeting.scheduledAt)}</span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 justify-end items-center">
                    <button
                      onClick={() => setSelectedMeeting(meeting)}
                      className="p-2 border rounded-xl hover:bg-slate-50 text-slate-600 text-xs font-bold transition-all"
                      title="View notes/agenda"
                    >
                      <FileText size={14} />
                    </button>

                    {meeting.status === "Upcoming" && meeting.meetingLink && (
                      <a
                        href={meeting.meetingLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl bg-blue-600 hover:bg-blue-700 px-3 py-2 text-xs font-bold text-white shadow-sm"
                      >
                        <Video size={13} />
                        Join
                      </a>
                    )}

                    {canManage && (
                      <>
                        <button
                          onClick={() => handleEditMeeting(meeting)}
                          className="p-2 border rounded-xl hover:bg-slate-50 text-slate-600 text-xs font-bold transition-all"
                          title="Edit"
                        >
                          <Edit2 size={13} />
                        </button>
                        {meeting.status === "Upcoming" && (
                          <>
                            <button
                              onClick={() => updateStatus(meeting, "Completed")}
                              className="px-2.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold transition-all hover:bg-emerald-100/50"
                              title="Complete"
                            >
                              Done
                            </button>
                            <button
                              onClick={() => handleCancelMeeting(meeting)}
                              className="p-2 border border-rose-200 rounded-xl hover:bg-rose-50 text-rose-600 text-xs font-bold transition-all"
                              title="Cancel"
                            >
                              <XCircle size={13} />
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </section>

          {/* Pagination */}
          <div className="flex flex-col gap-3 rounded-2xl bg-white px-5 py-4 text-sm font-bold text-slate-500 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <span>Showing {paginatedMeetings.length} of {filteredMeetings.length} sessions</span>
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
        </>
      )}

      {/* Meeting Details Notes Modal */}
      <Modal open={Boolean(selectedMeeting)} title="Meeting Notes & Agenda" onClose={() => setSelectedMeeting(null)}>
        {selectedMeeting && (
          <div className="space-y-4 text-sm text-slate-700 select-text">
            <section className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex flex-wrap justify-between items-center gap-3">
              <div>
                <p className="text-xs font-bold text-slate-400">Topic</p>
                <p className="font-extrabold text-slate-900 text-base">{selectedMeeting.title}</p>
              </div>
              <span className={`px-2.5 py-0.5 rounded-lg border text-[10px] font-extrabold uppercase tracking-wider ${statusClass[selectedMeeting.status]}`}>
                {selectedMeeting.status}
              </span>
            </section>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider block mb-0.5">Mentors:</span>
                <span className="font-semibold text-slate-800">
                  {selectedMeeting.mentorIds && selectedMeeting.mentorIds.length > 0 
                    ? selectedMeeting.mentorIds.map(m => m.name).join(", ") 
                    : (selectedMeeting.mentorId?.name || "Program Mentor")}
                </span>
              </div>
              <div>
                <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider block mb-0.5">Interns Assigned:</span>
                <span className="font-semibold text-slate-800">
                  {selectedMeeting.studentIds && selectedMeeting.studentIds.length > 0 
                    ? selectedMeeting.studentIds.map(s => s.name).join(", ") 
                    : (selectedMeeting.studentId?.name || "Unassigned")}
                </span>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider block mb-0.5">Scheduled Date:</span>
                <span className="font-semibold text-slate-800">{formatMeetingDate(selectedMeeting.scheduledAt)}</span>
              </div>
              <div>
                <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider block mb-0.5">Time Slot:</span>
                <span className="font-semibold text-slate-800">{formatMeetingTime(selectedMeeting.scheduledAt)}</span>
              </div>
            </div>

            {selectedMeeting.description && (
              <div>
                <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider block mb-1">Agenda & Description Notes:</span>
                <p className="font-semibold text-slate-700 bg-white p-3.5 rounded-xl border whitespace-pre-wrap leading-relaxed">
                  {selectedMeeting.description}
                </p>
              </div>
            )}

            {selectedMeeting.meetingLink && (
              <div className="pt-4 border-t">
                <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider block mb-2">Meeting Link:</span>
                <a 
                  href={selectedMeeting.meetingLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 hover:bg-blue-100 px-4 py-2.5 text-xs font-bold transition-all"
                >
                  <Link2 size={13} />
                  Launch Video Call Link
                </a>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Schedule Meeting Modal (Mentor/Admin) */}
      <Modal open={isFormOpen} title={editingId ? "Update Meeting Details" : "Schedule New Meeting"} onClose={resetForm}>
        <form onSubmit={submitMeeting} className="space-y-4 text-sm text-slate-700">
          <div>
            <label className="block">
              <span className="block font-bold text-slate-700 mb-1.5">Meeting Title</span>
              <input
                type="text"
                required
                placeholder="e.g. Weekly Review Session"
                value={form.title}
                onChange={(e) => setForm(prev => ({ ...prev, title: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              />
            </label>
          </div>

          {!isMentor && (
            <div>
              <span className="block font-bold text-slate-700 mb-1.5">Select Mentors</span>
              <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-2xl p-3 space-y-2 bg-white">
                {mentors.length === 0 ? (
                  <p className="text-xs font-semibold text-slate-400">No mentors found.</p>
                ) : (
                  <>
                    <label className="flex items-center gap-2.5 cursor-pointer text-xs font-bold text-blue-600 pb-2 border-b border-slate-100 mb-2">
                      <input
                        type="checkbox"
                        checked={mentors.length > 0 && mentors.every(m => (form.mentorIds || []).includes(m.user?._id || m._id))}
                        onChange={(e) => {
                          const mentorIdsList = mentors.map(m => m.user?._id || m._id);
                          if (e.target.checked) {
                            setForm(prev => ({ ...prev, mentorIds: mentorIdsList }));
                          } else {
                            setForm(prev => ({ ...prev, mentorIds: [] }));
                          }
                        }}
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span>Select All Mentors</span>
                    </label>
                    {mentors.map((m) => {
                      const mId = m.user?._id || m._id;
                      return (
                        <label key={mId} className="flex items-center gap-2.5 cursor-pointer text-xs font-semibold text-slate-700 hover:text-slate-900">
                          <input
                            type="checkbox"
                            checked={(form.mentorIds || []).includes(mId)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setForm(prev => ({ ...prev, mentorIds: [...(prev.mentorIds || []), mId] }));
                              } else {
                                setForm(prev => ({ ...prev, mentorIds: (prev.mentorIds || []).filter(id => id !== mId) }));
                              }
                            }}
                            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                          />
                          <span>{m.fullName} {m.domain ? `(${m.domain})` : ""}</span>
                        </label>
                      );
                    })}
                  </>
                )}
              </div>
            </div>
          )}

          <div>
            <span className="block font-bold text-slate-700 mb-1.5">Select Students / Participants</span>
            <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-2xl p-3 space-y-2 bg-white">
              {availableStudents.length === 0 ? (
                <p className="text-xs font-semibold text-slate-400">
                  {(!form.mentorIds || form.mentorIds.length === 0) && !isMentor ? "Please select a mentor first." : "No assigned students found."}
                </p>
              ) : (
                <>
                  <label className="flex items-center gap-2.5 cursor-pointer text-xs font-bold text-blue-600 pb-2 border-b border-slate-100 mb-2">
                    <input
                      type="checkbox"
                      checked={availableStudents.length > 0 && availableStudents.every(s => form.studentIds.includes(s._id))}
                      onChange={(e) => {
                        if (e.target.checked) {
                          const newStudentIds = [...form.studentIds];
                          availableStudents.forEach(s => {
                            if (!newStudentIds.includes(s._id)) {
                              newStudentIds.push(s._id);
                            }
                          });
                          setForm(prev => ({ ...prev, studentIds: newStudentIds }));
                        } else {
                          const availableIds = availableStudents.map(s => s._id);
                          setForm(prev => ({ ...prev, studentIds: prev.studentIds.filter(id => !availableIds.includes(id)) }));
                        }
                      }}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>Select All Students</span>
                  </label>
                  {availableStudents.map((s) => (
                    <label key={s._id} className="flex items-center gap-2.5 cursor-pointer text-xs font-semibold text-slate-700 hover:text-slate-900">
                      <input
                        type="checkbox"
                        checked={form.studentIds.includes(s._id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setForm(prev => ({ ...prev, studentIds: [...prev.studentIds, s._id] }));
                          } else {
                            setForm(prev => ({ ...prev, studentIds: prev.studentIds.filter(id => id !== s._id) }));
                          }
                        }}
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span>{s.name} {s.domain ? `(${s.domain})` : ""}</span>
                    </label>
                  ))}
                </>
              )}
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1.5 font-bold">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm(prev => ({ ...prev, status: e.target.value }))}
              className="w-full rounded-2xl border border-slate-200 px-4 py-3 bg-white outline-none focus:border-blue-500"
            >
              <option value="Upcoming">Upcoming</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="block font-bold text-slate-700 mb-1.5">Date</span>
              <input
                type="date"
                required
                value={form.scheduledDate}
                onChange={(e) => setForm(prev => ({ ...prev, scheduledDate: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              />
            </label>

            <label className="block">
              <span className="block font-bold text-slate-700 mb-1.5">Time</span>
              <input
                type="time"
                required
                value={form.scheduledTime}
                onChange={(e) => setForm(prev => ({ ...prev, scheduledTime: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              />
            </label>
          </div>

          <div>
            <label className="block">
              <span className="block font-bold text-slate-700 mb-1.5">Video Call Link</span>
              <input
                type="url"
                placeholder="https://meet.google.com/abc-defg-hij"
                value={form.meetingLink}
                onChange={(e) => setForm(prev => ({ ...prev, meetingLink: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              />
            </label>
          </div>

          <div>
            <label className="block">
              <span className="block font-bold text-slate-700 mb-1.5">Agenda / Notes Description</span>
              <textarea
                rows="3"
                placeholder="List topics to review, goals, or preparation instructions..."
                value={form.description}
                onChange={(e) => setForm(prev => ({ ...prev, description: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-2xl bg-blue-600 py-3.5 text-sm font-bold text-white hover:bg-blue-700 active:scale-[0.98] transition-all disabled:opacity-50"
          >
            {saving ? "Scheduling..." : editingId ? "Save Meeting Changes" : "Create Meeting Session"}
          </button>
        </form>
      </Modal>
    </main>
  );
};

export default MeetingsPage;
