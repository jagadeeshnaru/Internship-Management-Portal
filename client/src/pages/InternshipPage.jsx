import { useEffect, useState, useMemo } from "react";
import { 
  BriefcaseBusiness, 
  RefreshCw, 
  Send, 
  Calendar, 
  User, 
  UserCheck, 
  Search, 
  Filter, 
  Trash2, 
  Edit, 
  Eye, 
  X, 
  ChevronLeft, 
  ChevronRight, 
  Building, 
  FileText, 
  Clock, 
  Award,
  AlertTriangle,
  FileSpreadsheet,
  MessageSquare,
  CheckSquare,
  Square,
  Users as UsersIcon,
  Tag
} from "lucide-react";
import api from "../api/axios.js";
import { portalService } from "../services/portalService.js";
import Toast from "../components/Toast.jsx";
import ChatModal from "../components/ChatModal.jsx";

const calculateDuration = (startDateStr, endDateStr) => {
  if (!startDateStr || !endDateStr) return "";
  const start = new Date(startDateStr);
  const end = new Date(endDateStr);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return "";

  // Reset hours to avoid timezone discrepancies
  const d1 = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const d2 = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  
  const diffTime = d2.getTime() - d1.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
  
  if (diffDays < 0) return "0 Days";
  if (diffDays === 0) return "1 Day";

  // If it's a multiple of 30 (within +/- 2 days) and >= 28 days
  const months = Math.round(diffDays / 30);
  if (diffDays >= 28) {
    const remainder = diffDays % 30;
    if (remainder <= 2 || remainder >= 28) {
      return `${months} Month${months > 1 ? 's' : ''}`;
    }
  }

  // If it's a multiple of 7 (within +/- 1 day) and >= 7 days
  const weeks = Math.round(diffDays / 7);
  if (diffDays >= 6) {
    const remainder = diffDays % 7;
    if (remainder <= 1 || remainder >= 6) {
      return `${weeks} Week${weeks > 1 ? 's' : ''}`;
    }
  }

  return `${diffDays} Day${diffDays > 1 ? 's' : ''}`;
};

const InternshipPage = () => {
  // Search & filter states
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [domainFilter, setDomainFilter] = useState("all");
  const [companyFilter, setCompanyFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest"); // newest | oldest | name-asc | name-desc
  const [internships, setInternships] = useState([]);
  const [students, setStudents] = useState([]);
  const [mentors, setMentors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [toastType, setToastType] = useState("info");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Creation Form State
  const [form, setForm] = useState({
    selectedStudents: [],
    batchName: "",
    mentor: "",
    company: "Mind Merge Soft Tech Pvt Ltd",
    domain: "Web Development",
    duration: "8 Weeks",
    startDate: new Date().toISOString().split("T")[0],
    endDate: new Date(Date.now() + 56 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    status: "active",
    description: ""
  });

  // Student search in multi-select
  const [studentSearch, setStudentSearch] = useState("");

  // Modal active objects
  const [viewingAssignment, setViewingAssignment] = useState(null);
  
  // Edit modal form state
  const [editingAssignment, setEditingAssignment] = useState(null);
  const [editForm, setEditForm] = useState({
    id: "",
    student: "",
    mentor: "",
    company: "",
    domain: "",
    duration: "",
    startDate: "",
    endDate: "",
    status: "",
    description: ""
  });

  // Delete modal confirmation states
  const [deletingAssignment, setDeletingAssignment] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatContext, setChatContext] = useState(null);

  const openChat = (context) => {
    setChatContext(context);
    setChatOpen(true);
  };

  // Fetch internship programs
  const loadInternships = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/internships/internships");
      setInternships(data.internships || []);
    } catch (err) {
      console.error("Failed to load internships list", err);
      setToast("Could not load internship assignments.");
      setToastType("error");
      setInternships([]);
    } finally {
      setLoading(false);
    }
  };

  // Fetch dropdown collections
  const loadDropdowns = async () => {
    try {
      const studentRes = await portalService.users("student");
      // Only include approved students
      const activeStudents = (studentRes.data?.users || []).filter(u => u.status === "approved" || u.status === "active");
      setStudents(activeStudents);

      const mentorRes = await portalService.users("mentor");
      setMentors(mentorRes.data?.users || []);
    } catch (err) {
      console.error("Failed to load students / mentors dropdowns", err);
    }
  };

  useEffect(() => {
    loadInternships();
    loadDropdowns();
  }, []);

  // Sync End Date calculation automatically when Start Date changes
  const handleStartDateChange = (dateVal) => {
    setForm(prev => {
      const start = new Date(dateVal);
      // add 8 weeks default (56 days)
      const end = new Date(start.getTime() + 56 * 24 * 60 * 60 * 1000);
      const endDateVal = end.toISOString().split("T")[0];
      const calculated = calculateDuration(dateVal, endDateVal);
      return {
        ...prev,
        startDate: dateVal,
        endDate: endDateVal,
        duration: calculated
      };
    });
  };

  const handleEndDateChange = (dateVal) => {
    setForm(prev => {
      const calculated = calculateDuration(prev.startDate, dateVal);
      return {
        ...prev,
        endDate: dateVal,
        duration: calculated
      };
    });
  };

  // Sync Edit End Date calculation
  const handleEditStartDateChange = (dateVal) => {
    setEditForm(prev => {
      const start = new Date(dateVal);
      const end = new Date(start.getTime() + 56 * 24 * 60 * 60 * 1000);
      const endDateVal = end.toISOString().split("T")[0];
      const calculated = calculateDuration(dateVal, endDateVal);
      return {
        ...prev,
        startDate: dateVal,
        endDate: endDateVal,
        duration: calculated
      };
    });
  };

  const handleEditEndDateChange = (dateVal) => {
    setEditForm(prev => {
      const calculated = calculateDuration(prev.startDate, dateVal);
      return {
        ...prev,
        endDate: dateVal,
        duration: calculated
      };
    });
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setToast("");

    if (form.selectedStudents.length === 0 || !form.company.trim() || !form.startDate || !form.endDate) {
      setToast("Please select at least one student and fill in all mandatory fields.");
      setToastType("error");
      return;
    }

    setSubmitting(true);
    let successCount = 0;
    let failCount = 0;
    const batchLabel = form.batchName.trim() ? `[Batch: ${form.batchName.trim()}] ` : "";

    for (const studentId of form.selectedStudents) {
      try {
        await api.post("/internships/assign", {
          student: studentId,
          mentor: form.mentor,
          company: form.company,
          domain: form.domain,
          duration: form.duration,
          startDate: form.startDate,
          endDate: form.endDate,
          status: form.status,
          description: batchLabel + form.description
        });
        successCount++;
      } catch {
        failCount++;
      }
    }

    // Reset form
    setForm({
      selectedStudents: [],
      batchName: "",
      mentor: "",
      company: "Mind Merge Soft Tech Pvt Ltd",
      domain: "Web Development",
      duration: "8 Weeks",
      startDate: new Date().toISOString().split("T")[0],
      endDate: new Date(Date.now() + 56 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
      status: "active",
      description: ""
    });
    setStudentSearch("");

    setFormOpen(false);
    if (failCount === 0) {
      setToast(`${successCount} internship(s) assigned successfully.`);
      setToastType("info");
    } else {
      setToast(`${successCount} assigned, ${failCount} failed. Check student records.`);
      setToastType("error");
    }
    await loadInternships();
    setSubmitting(false);
  };

  const handleEditClick = (assign) => {
    setEditingAssignment(assign);
    
    // Map dates nicely
    const startIso = assign.startDate ? new Date(assign.startDate).toISOString().split("T")[0] : "";
    const endIso = assign.endDate ? new Date(assign.endDate).toISOString().split("T")[0] : "";

    // Map student ID. The student field populate returns an object.
    // If populating fails or student is an object, we want to extract the matching ID or keep user reference.
    // Since we populate 'student', let's check if there is an underlying user ID.
    // In our updated backend, the student record has user and name.
    // We match dropdown selection to the student._id or student.user (which is loaded in `students`).
    // If the students dropdown has User ID `s._id`, we pass it.
    
    setEditForm({
      id: assign._id,
      student: assign.student?._id || "",
      mentor: assign.mentor?._id || "",
      company: assign.company || "",
      domain: assign.domain || "Web Development",
      duration: assign.duration || "8 Weeks",
      startDate: startIso,
      endDate: endIso,
      status: assign.status || "active",
      description: assign.notes || assign.description || ""
    });
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setToast("");
    setSubmitting(true);

    try {
      await api.put(`/internships/update-internship/${editForm.id}`, editForm);
      setToast("Assignment updated successfully.");
      setToastType("info");
      setEditingAssignment(null);
      await loadInternships();
    } catch (error) {
      console.error("Failed to update", error);
      setToast(error.response?.data?.message || "Failed to update internship details.");
      setToastType("error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteTrigger = (assign) => {
    setDeletingAssignment(assign);
  };

  const handleDeleteConfirm = async () => {
    if (!deletingAssignment) return;
    setSubmitting(true);
    setToast("");

    try {
      await api.delete(`/internships/delete-internship/${deletingAssignment._id}`);
      setToast("Internship assignment deleted successfully.");
      setToastType("info");
      setDeletingAssignment(null);
      await loadInternships();
    } catch (error) {
      console.error("Delete failed", error);
      setToast("Failed to delete internship assignment.");
      setToastType("error");
    } finally {
      setSubmitting(false);
    }
  };

  // Dynamic statistics calculated from array
  const stats = useMemo(() => {
    const total = internships.length;
    const active = internships.filter(i => i.status === "active").length;
    const completed = internships.filter(i => i.status === "completed").length;
    const pending = internships.filter(i => i.status === "pending" || i.status === "assigned").length;

    return { total, active, completed, pending };
  }, [internships]);

  // Unique list of companies for filters
  const uniqueCompanies = useMemo(() => {
    const companies = internships.map(i => i.company).filter(Boolean);
    return ["all", ...new Set(companies)];
  }, [internships]);

  // Multi-field search, filter, sorting pipeline
  const processedInternships = useMemo(() => {
    let result = [...internships];

    // 1. Text Search (filters student name, mentor name, company, or domain)
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      result = result.filter(item => {
        const studentName = (item.student?.name || "").toLowerCase();
        const mentorName = (item.mentor?.name || "").toLowerCase();
        const company = (item.company || "").toLowerCase();
        const domain = (item.domain || "").toLowerCase();
        
        return studentName.includes(q) || mentorName.includes(q) || company.includes(q) || domain.includes(q);
      });
    }

    // 2. Status Filter
    if (statusFilter !== "all") {
      result = result.filter(item => item.status === statusFilter);
    }

    // 3. Domain Filter
    if (domainFilter !== "all") {
      result = result.filter(item => item.domain === domainFilter);
    }

    // 4. Company Filter
    if (companyFilter !== "all") {
      result = result.filter(item => item.company === companyFilter);
    }

    // 5. Sorting
    result.sort((a, b) => {
      if (sortBy === "newest") {
        return new Date(b.createdAt || b.startDate) - new Date(a.createdAt || a.startDate);
      }
      if (sortBy === "oldest") {
        return new Date(a.createdAt || a.startDate) - new Date(b.createdAt || b.startDate);
      }
      if (sortBy === "name-asc") {
        return (a.student?.name || "").localeCompare(b.student?.name || "");
      }
      if (sortBy === "name-desc") {
        return (b.student?.name || "").localeCompare(a.student?.name || "");
      }
      return 0;
    });

    return result;
  }, [internships, searchTerm, statusFilter, domainFilter, companyFilter, sortBy]);

  // Paginated assignments
  const paginatedInternships = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return processedInternships.slice(startIndex, startIndex + pageSize);
  }, [processedInternships, currentPage, pageSize]);

  // Total pages
  const totalPages = Math.ceil(processedInternships.length / pageSize) || 1;

  // Reset page number on search or filter change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, domainFilter, companyFilter, sortBy]);

  return (
    <main className="space-y-8 px-6 py-8 sm:px-8 bg-slate-50 dark:bg-slate-950 min-h-[calc(100vh-80px)] font-sans select-none transition-colors duration-300">
      
      {/* Page Header */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.25em] text-[#0c4cb4] dark:text-blue-400">
            LMS Internship Portal
          </p>
          <h1 className="mt-2 text-3xl font-black text-blue-950 dark:text-slate-100 tracking-tight font-sans">
            Internship Assignments
          </h1>
          <p className="text-sm font-semibold text-slate-400 dark:text-slate-500 mt-1 tracking-wide">
            Centralized hub to schedule, edit, assign supervisors, and monitor active candidate programs.
          </p>
        </div>
        
        <div className="flex gap-2.5">
          <button 
            onClick={() => setFormOpen(!formOpen)} 
            className={`flex items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-xs font-extrabold text-white transition-all shadow-md active:scale-[0.98] ${
              formOpen
                ? "bg-slate-650 hover:bg-slate-700 bg-slate-700 dark:bg-slate-800 shadow-slate-900/10"
                : "bg-[#0c4cb4] hover:bg-blue-700 shadow-blue-500/10"
            }`}
          >
            <BriefcaseBusiness size={15} />
            {formOpen ? "Close Form" : "Schedule Assignment"}
          </button>
          
          <button 
            onClick={loadInternships} 
            className="flex items-center justify-center gap-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-5 py-3.5 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-[0.96] shadow-sm transition-all"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </section>

      {/* Toast Alert Banner */}
      <Toast message={toast} type={toastType} />

      {/* Analytics Card Row */}
      <section className="grid gap-5 grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total Schedules", value: stats.total, icon: FileSpreadsheet, color: "bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400" },
          { label: "Active Programs", value: stats.active, icon: UserCheck, color: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400" },
          { label: "Pending Setup", value: stats.pending, icon: Clock, color: "bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400" },
          { label: "Completed Tracks", value: stats.completed, icon: Award, color: "bg-violet-50 text-violet-600 dark:bg-violet-950/40 dark:text-violet-400" }
        ].map((card, idx) => {
          const Icon = card.icon;
          return (
            <div 
              key={idx} 
              className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-4 flex flex-col justify-between shadow-sm transition-all"
            >
              <div className={`h-9 w-9 rounded-xl flex items-center justify-center ${card.color}`}>
                <Icon size={18} className="stroke-[2.5]" />
              </div>
              <div className="mt-4">
                <span className="block text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none">
                  {card.label}
                </span>
                <span className="block text-xl font-black text-slate-800 dark:text-slate-100 mt-1.5 leading-none font-sans">
                  {card.value}
                </span>
              </div>
            </div>
          );
        })}
      </section>

      {/* Assignment Scheduling Form Card */}
      {formOpen && (
        <section className="rounded-3xl border border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-900 p-6 shadow-sm animate-[fadeIn_0.3s_ease-out]">
          <div className="flex items-center justify-between mb-6 border-b border-slate-50 dark:border-slate-800/50 pb-3">
            <div className="flex items-center gap-2">
              <Calendar className="text-blue-600" size={20} />
              <h2 className="text-lg font-black text-slate-800 dark:text-slate-200 font-sans">Schedule New Internship assignment</h2>
            </div>
            <button 
              onClick={() => setFormOpen(false)}
              className="h-8 w-8 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-500 flex items-center justify-center transition-colors"
            >
              <X size={15} />
            </button>
          </div>

          <form onSubmit={handleCreateSubmit} className="space-y-6">
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
              {/* Batch Name */}
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                  <Tag size={12} className="inline mr-1 -mt-0.5" />
                  Batch Name
                </label>
                <input
                  type="text"
                  name="batchName"
                  value={form.batchName}
                  onChange={(e) => setForm(prev => ({ ...prev, batchName: e.target.value }))}
                  placeholder="e.g. June 2026 - Web Dev"
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-semibold text-slate-800 dark:text-slate-200 focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100 outline-none placeholder:text-slate-400"
                />
              </div>

              {/* Select Students (Multi) */}
              <div className="md:col-span-2 lg:col-span-4">
                <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                  <UsersIcon size={12} className="inline mr-1 -mt-0.5" />
                  Select Students * <span className="text-blue-500 normal-case tracking-normal font-bold">({form.selectedStudents.length} selected)</span>
                </label>

                {/* Search within students */}
                <div className="relative mb-2">
                  <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Search students by name or email..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-transparent pl-10 pr-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 placeholder:text-slate-400"
                  />
                </div>

                {/* Select all / Deselect all */}
                <div className="flex items-center gap-3 mb-2">
                  <button
                    type="button"
                    onClick={() => {
                      const filtered = students.filter(s => {
                        if (!studentSearch.trim()) return true;
                        const q = studentSearch.toLowerCase();
                        return s.name?.toLowerCase().includes(q) || s.email?.toLowerCase().includes(q);
                      });
                      setForm(prev => ({ ...prev, selectedStudents: [...new Set([...prev.selectedStudents, ...filtered.map(s => s._id)])] }));
                    }}
                    className="text-[10px] font-black text-blue-600 hover:text-blue-700 transition"
                  >
                    Select All Visible
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() => setForm(prev => ({ ...prev, selectedStudents: [] }))}
                    className="text-[10px] font-black text-red-500 hover:text-red-600 transition"
                  >
                    Deselect All
                  </button>
                </div>

                {/* Student checkboxes grid */}
                <div className="max-h-52 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 p-2 space-y-0.5">
                  {students.length === 0 ? (
                    <p className="px-3 py-4 text-xs text-slate-400 text-center">No approved students found.</p>
                  ) : (
                    students
                      .filter(s => {
                        if (!studentSearch.trim()) return true;
                        const q = studentSearch.toLowerCase();
                        return s.name?.toLowerCase().includes(q) || s.email?.toLowerCase().includes(q);
                      })
                      .map(s => {
                        const isSelected = form.selectedStudents.includes(s._id);
                        return (
                          <label
                            key={s._id}
                            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 cursor-pointer transition-all text-sm ${
                              isSelected
                                ? "bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/50"
                                : "hover:bg-slate-100 dark:hover:bg-slate-900 border border-transparent"
                            }`}
                          >
                            <span className={`shrink-0 ${isSelected ? "text-blue-600" : "text-slate-300 dark:text-slate-600"}`}>
                              {isSelected ? <CheckSquare size={16} /> : <Square size={16} />}
                            </span>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => {
                                setForm(prev => ({
                                  ...prev,
                                  selectedStudents: isSelected
                                    ? prev.selectedStudents.filter(id => id !== s._id)
                                    : [...prev.selectedStudents, s._id]
                                }));
                              }}
                              className="sr-only"
                            />
                            <div className="min-w-0">
                              <span className="block font-bold text-slate-800 dark:text-slate-200 truncate">{s.name}</span>
                              <span className="block text-[10px] text-slate-400 truncate">{s.email}</span>
                            </div>
                          </label>
                        );
                      })
                  )}
                </div>
              </div>

              {/* Assign Mentor */}
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                  Assign Supervisor / Mentor
                </label>
                <select
                  name="mentor"
                  value={form.mentor}
                  onChange={(e) => setForm(prev => ({ ...prev, mentor: e.target.value }))}
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-bold text-slate-850 dark:text-slate-200 focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100 outline-none"
                >
                  <option value="" className="dark:bg-slate-900">Choose Mentor (Optional)</option>
                  {mentors.map(m => (
                    <option key={m._id} value={m._id} className="dark:bg-slate-900">{m.name}</option>
                  ))}
                </select>
              </div>

              {/* Domain */}
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                  Internship Domain *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Web Development"
                  name="domain"
                  value={form.domain}
                  onChange={(e) => setForm(prev => ({ ...prev, domain: e.target.value }))}
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-bold text-slate-850 dark:text-slate-200 focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100 outline-none"
                  list="domain-suggestions-create"
                />
                <datalist id="domain-suggestions-create">
                  <option value="Web Development" />
                  <option value="AI & ML" />
                  <option value="Data Science" />
                  <option value="App Development" />
                  <option value="UI UX Design" />
                  <option value="Software Development" />
                  <option value="Cybersecurity" />
                  <option value="Cloud Computing" />
                </datalist>
              </div>

              {/* Status */}
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                  Initial Status
                </label>
                <select
                  name="status"
                  value={form.status}
                  onChange={(e) => setForm(prev => ({ ...prev, status: e.target.value }))}
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-bold text-slate-850 dark:text-slate-200 focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100 outline-none"
                >
                  <option value="active" className="dark:bg-slate-900">Active</option>
                  <option value="assigned" className="dark:bg-slate-900">Assigned</option>
                  <option value="completed" className="dark:bg-slate-900">Completed</option>
                  <option value="on-hold" className="dark:bg-slate-900">On Hold</option>
                </select>
              </div>

              {/* Company Name */}
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                  Company Name *
                </label>
                <input
                  type="text"
                  name="company"
                  value={form.company}
                  onChange={(e) => setForm(prev => ({ ...prev, company: e.target.value }))}
                  placeholder="Company Name"
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-semibold text-slate-800 dark:text-slate-200 focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100 outline-none"
                  required
                />
              </div>

              {/* Duration */}
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                  Duration (Weeks/Months) *
                </label>
                <input
                  type="text"
                  name="duration"
                  value={form.duration}
                  onChange={(e) => setForm(prev => ({ ...prev, duration: e.target.value }))}
                  placeholder="e.g. 8 Weeks"
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-semibold text-slate-800 dark:text-slate-200 focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100 outline-none"
                  required
                />
              </div>

              {/* Start Date */}
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                  Start Date *
                </label>
                <input
                  type="date"
                  name="startDate"
                  value={form.startDate}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-semibold text-slate-850 dark:text-slate-200 focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100 outline-none"
                  required
                />
              </div>

              {/* End Date */}
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                  End Date *
                </label>
                <input
                  type="date"
                  name="endDate"
                  value={form.endDate}
                  onChange={(e) => handleEndDateChange(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-semibold text-slate-850 dark:text-slate-200 focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100 outline-none"
                  required
                />
              </div>
            </div>

            {/* Description Notes */}
            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                Description / Notes / Supervision guidelines
              </label>
              <textarea
                name="description"
                value={form.description}
                onChange={(e) => setForm(prev => ({ ...prev, description: e.target.value }))}
                rows={3}
                placeholder="Include responsibilities, custom details, or internal scheduling notes..."
                className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-semibold text-slate-850 dark:text-slate-200 focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100 outline-none resize-none"
              />
            </div>

            {/* Button */}
            <div className="flex justify-end pt-4 border-t border-slate-50 dark:border-slate-800/50">
              <button 
                type="submit" 
                disabled={submitting}
                className="w-full sm:w-auto flex items-center justify-center gap-2 rounded-2xl bg-[#0c4cb4] hover:bg-blue-700 px-8 py-3.5 text-sm font-extrabold text-white hover:bg-blue-700 active:scale-[0.98] transition-all shadow-md shadow-blue-500/10 disabled:opacity-50"
              >
                <Send size={15} />
                {submitting ? "Processing..." : "Schedule Assignment"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Advanced Filter, Search, and Sorting Dashboard Panel */}
      <section className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-3xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          
          {/* Searching */}
          <div className="relative flex-1">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by student, company, mentor, or domain..."
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent pl-12 pr-4 py-3 text-sm font-semibold text-slate-800 dark:text-slate-200 outline-none focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100 placeholder:text-slate-400"
            />
          </div>

          {/* Filtering options */}
          <div className="grid gap-3 grid-cols-2 sm:grid-cols-4 lg:flex lg:items-center shrink-0 text-xs font-bold text-slate-600 dark:text-slate-400">
            
            {/* Domain filter */}
            <div className="flex flex-col min-w-[120px]">
              <span className="text-[9px] font-black uppercase text-slate-400 tracking-wider mb-1">Domain</span>
              <select
                value={domainFilter}
                onChange={(e) => setDomainFilter(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 outline-none focus:border-[#0c4cb4] text-slate-700 dark:text-slate-300 font-bold"
              >
                <option value="all">All Domains</option>
                {["Web Development", "AI/ML", "Data Science", "Cybersecurity", "Cloud Computing", "App Development", "UI UX Designer"].map((d, i) => (
                  <option key={i} value={d}>{d}</option>
                ))}
              </select>
            </div>

            {/* Status filter */}
            <div className="flex flex-col min-w-[110px]">
              <span className="text-[9px] font-black uppercase text-slate-400 tracking-wider mb-1">Status</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 outline-none focus:border-[#0c4cb4] text-slate-700 dark:text-slate-300 font-bold"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="pending">Pending</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            {/* Company filter */}
            <div className="flex flex-col min-w-[130px]">
              <span className="text-[9px] font-black uppercase text-slate-400 tracking-wider mb-1">Company</span>
              <select
                value={companyFilter}
                onChange={(e) => setCompanyFilter(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 outline-none focus:border-[#0c4cb4] text-slate-700 dark:text-slate-300 font-bold max-w-[160px] truncate"
              >
                <option value="all">All Companies</option>
                {uniqueCompanies.filter(c => c !== "all").map((c, i) => (
                  <option key={i} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {/* Sorting */}
            <div className="flex flex-col min-w-[120px]">
              <span className="text-[9px] font-black uppercase text-slate-400 tracking-wider mb-1">Sort By</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 outline-none focus:border-[#0c4cb4] text-slate-700 dark:text-slate-300 font-bold"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="name-asc">Student A-Z</option>
                <option value="name-desc">Student Z-A</option>
              </select>
            </div>

          </div>
        </div>

        {/* Filters Summary Tag bar */}
        {(searchTerm || statusFilter !== "all" || domainFilter !== "all" || companyFilter !== "all") && (
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-50 dark:border-slate-800/40 text-xs font-bold text-slate-400">
            <span>Filters active:</span>
            {searchTerm && (
              <span className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2.5 py-1 rounded-lg flex items-center gap-1.5 border border-slate-200/40 dark:border-slate-750">
                Query: "{searchTerm}"
                <X size={12} className="cursor-pointer text-slate-400 hover:text-slate-600" onClick={() => setSearchTerm("")} />
              </span>
            )}
            {statusFilter !== "all" && (
              <span className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2.5 py-1 rounded-lg flex items-center gap-1.5 border border-slate-200/40 dark:border-slate-750 capitalize">
                Status: {statusFilter}
                <X size={12} className="cursor-pointer text-slate-400 hover:text-slate-600" onClick={() => setStatusFilter("all")} />
              </span>
            )}
            {domainFilter !== "all" && (
              <span className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2.5 py-1 rounded-lg flex items-center gap-1.5 border border-slate-200/40 dark:border-slate-750">
                Domain: {domainFilter}
                <X size={12} className="cursor-pointer text-slate-400 hover:text-slate-600" onClick={() => setDomainFilter("all")} />
              </span>
            )}
            {companyFilter !== "all" && (
              <span className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2.5 py-1 rounded-lg flex items-center gap-1.5 border border-slate-200/40 dark:border-slate-750">
                Company: {companyFilter}
                <X size={12} className="cursor-pointer text-slate-400 hover:text-slate-600" onClick={() => setCompanyFilter("all")} />
              </span>
            )}
            <button 
              onClick={() => { setSearchTerm(""); setStatusFilter("all"); setDomainFilter("all"); setCompanyFilter("all"); setSortBy("newest"); }}
              className="text-[#0c4cb4] dark:text-blue-400 hover:underline hover:text-blue-600 ml-2"
            >
              Reset all filters
            </button>
          </div>
        )}
      </section>

      {/* Program Tracker Table Card */}
      <section className="rounded-3xl border border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-900 p-6 shadow-sm shadow-slate-100/50 dark:shadow-none transition-colors duration-300">
        
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="h-10 w-10 border-4 border-[#0c4cb4]/30 border-t-[#0c4cb4] animate-spin rounded-full"></div>
            <span className="mt-4 text-sm font-bold text-slate-400">Loading assignments roster...</span>
          </div>
        ) : (
          <div className="space-y-4">
            
            {/* Table wrapper */}
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100 text-sm">
                <thead className="bg-slate-50 dark:bg-slate-950 text-left text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                  <tr>
                    <th className="px-5 py-4">Student Name</th>
                    <th className="px-5 py-4">Company</th>
                    <th className="px-5 py-4">Assigned Mentor</th>
                    <th className="px-5 py-4">Domain Track</th>
                    <th className="px-5 py-4">Duration</th>
                    <th className="px-5 py-4">Start Date</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 dark:divide-slate-800/50 font-medium">
                  {paginatedInternships.map((internship) => {
                    const studentName = internship.student?.name || "Student profile pending";
                    const mentorName = internship.mentor?.name || "Unassigned";
                    
                    const startF = internship.startDate 
                      ? new Date(internship.startDate).toLocaleDateString("en-GB", { day: 'numeric', month: 'short', year: 'numeric' }) 
                      : "Pending";
                    
                    return (
                      <tr key={internship._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-850/50 transition-colors group">
                        
                        {/* Student Info chip */}
                        <td className="px-5 py-4">
                          <div>
                            <span className="block font-extrabold text-slate-850 dark:text-slate-200">{studentName}</span>
                            <span className="block text-[10px] text-slate-400 font-semibold">{internship.student?.email || ""}</span>
                          </div>
                        </td>

                        {/* Company */}
                        <td className="px-5 py-4 text-slate-600 dark:text-slate-400 font-semibold">{internship.company}</td>

                        {/* Mentor */}
                        <td className="px-5 py-4">
                          <span className={internship.mentor ? "text-slate-700 dark:text-slate-300 font-bold" : "text-slate-400 dark:text-slate-600 italic font-semibold"}>
                            {mentorName}
                          </span>
                        </td>

                        {/* Domain */}
                        <td className="px-5 py-4 text-slate-800 dark:text-slate-200 font-extrabold">{internship.domain}</td>
                        
                        {/* Duration */}
                        <td className="px-5 py-4 text-slate-500 dark:text-slate-400 font-semibold">{internship.duration}</td>
                        
                        {/* Start Date */}
                        <td className="px-5 py-4 text-slate-500 dark:text-slate-400 text-xs font-semibold">{startF}</td>
                        
                        {/* Status */}
                        <td className="px-5 py-4">
                          <span className={`rounded-lg px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wide border ${
                            internship.status === "completed"
                              ? "bg-emerald-50 text-emerald-600 border-emerald-100/30 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-800/30"
                              : internship.status === "cancelled" || internship.status === "on-hold"
                              ? "bg-rose-50 text-rose-500 border-rose-100/30 dark:bg-rose-950/30 dark:text-rose-400 dark:border-rose-800/30"
                              : internship.status === "pending"
                              ? "bg-amber-50 text-amber-600 border-amber-100/30 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-800/30"
                              : "bg-blue-50 text-blue-600 border-blue-100/30 dark:bg-blue-950/30 dark:text-blue-400 dark:border-blue-800/30"
                          }`}>
                            {internship.status}
                          </span>
                        </td>

                        {/* Roster Actions */}
                        <td className="px-5 py-4">
                          <div className="flex items-center justify-center gap-1.5">
                            
                            {/* View button */}
                            <button
                              onClick={() => setViewingAssignment(internship)}
                              title="View Assignment Details"
                              className="h-8 w-8 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-[#0c4cb4]/10 hover:text-[#0c4cb4] text-slate-500 dark:text-slate-400 flex items-center justify-center transition-all active:scale-95"
                            >
                              <Eye size={14} />
                            </button>

                            {/* Edit button */}
                            <button
                              onClick={() => handleEditClick(internship)}
                              title="Edit Assignment details"
                              className="h-8 w-8 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-amber-500/10 hover:text-amber-600 text-slate-500 dark:text-slate-400 flex items-center justify-center transition-all active:scale-95"
                            >
                              <Edit size={14} />
                            </button>

                            {/* Delete button */}
                            <button
                              onClick={() => handleDeleteTrigger(internship)}
                              title="Delete Assignment"
                              className="h-8 w-8 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-rose-500/10 hover:text-rose-600 text-slate-500 dark:text-slate-400 flex items-center justify-center transition-all active:scale-95"
                            >
                              <Trash2 size={14} />
                            </button>

                            <button
                              onClick={() => openChat({ internshipId: internship._id, title: `Chat: ${studentName} & ${mentorName}` })}
                              title="Open chat for this internship"
                              className="h-8 w-8 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-500/10 hover:text-emerald-600 text-slate-500 dark:text-slate-400 flex items-center justify-center transition-all active:scale-95"
                            >
                              <MessageSquare size={14} />
                            </button>

                          </div>
                        </td>

                      </tr>
                    );
                  })}
                  {!processedInternships.length && (
                    <tr>
                      <td className="px-5 py-8 text-slate-400 font-semibold text-center" colSpan="8">
                        No internship assignments match your filter search parameters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination footer bar */}
            {processedInternships.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-4 border-t border-slate-100 dark:border-slate-800/80 text-xs font-bold text-slate-500">
                <div className="flex items-center gap-3">
                  <span>Showing {Math.min(processedInternships.length, (currentPage - 1) * pageSize + 1)} - {Math.min(processedInternships.length, currentPage * pageSize)} of {processedInternships.length} assignments</span>
                  
                  {/* Select page size */}
                  <select
                    value={pageSize}
                    onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1 text-slate-700 dark:text-slate-300 font-extrabold"
                  >
                    {[5, 10, 20, 50].map(size => (
                      <option key={size} value={size}>{size} per page</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5 self-end sm:self-auto">
                  <button
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 disabled:opacity-50 disabled:pointer-events-none transition-all"
                  >
                    <ChevronLeft size={16} />
                  </button>

                  <div className="flex items-center gap-1">
                    {Array.from({ length: totalPages }).map((_, i) => {
                      const pageNum = i + 1;
                      return (
                        <button
                          key={pageNum}
                          onClick={() => setCurrentPage(pageNum)}
                          className={`h-8 w-8 rounded-lg flex items-center justify-center transition-all ${
                            currentPage === pageNum
                              ? "bg-[#0c4cb4] text-white shadow-sm shadow-blue-500/10"
                              : "border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 disabled:opacity-50 disabled:pointer-events-none transition-all"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}

          </div>
        )}
      </section>

      {/* ----------------- MODAL POPUPS ----------------- */}

      {/* 1. VIEW ASSIGNMENT DETAIL MODAL */}
      {viewingAssignment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl relative space-y-5 animate-[scaleIn_0.2s_ease-out]">
            
            <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-base font-black text-slate-850 dark:text-slate-100 flex items-center gap-2 font-sans uppercase tracking-wider">
                <BriefcaseBusiness size={18} className="text-[#0c4cb4]" />
                Internship Roster Record
              </h3>
              <button 
                onClick={() => setViewingAssignment(null)}
                className="h-8 w-8 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-500 flex items-center justify-center transition-colors"
              >
                <X size={15} />
              </button>
            </div>

            {/* Content Renders */}
            <div className="space-y-4 text-xs font-semibold text-slate-400 dark:text-slate-500">
              
              {/* Profile card summary */}
              <div className="rounded-2xl bg-blue-50/50 dark:bg-blue-950/20 p-4 border border-blue-100/50 dark:border-blue-900/20 flex gap-3.5 items-start">
                <div className="h-10 w-10 rounded-full bg-[#0c4cb4] text-white flex items-center justify-center font-extrabold text-sm shrink-0">
                  {viewingAssignment.student?.name?.charAt(0) || "I"}
                </div>
                <div>
                  <span className="block text-sm font-black text-slate-850 dark:text-slate-200 leading-tight">
                    {viewingAssignment.student?.name || "Student Profile Roster Pending"}
                  </span>
                  <span className="block text-[10px] text-[#0c4cb4] dark:text-blue-400 font-bold mt-0.5 leading-none">
                    Email: {viewingAssignment.student?.email || "N/A"}
                  </span>
                  {(viewingAssignment.student?.college || viewingAssignment.student?.branch) && (
                    <span className="block text-[9px] text-slate-400 font-semibold mt-1 leading-none">
                      {viewingAssignment.student?.college || ""} • {viewingAssignment.student?.branch || ""}
                    </span>
                  )}
                </div>
              </div>

              {/* Roster fields grid */}
              <div className="grid grid-cols-2 gap-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 p-4 text-slate-700 dark:text-slate-350">
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider block">Company</span>
                  <span className="text-sm font-extrabold">{viewingAssignment.company}</span>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider block">Domain Track</span>
                  <span className="text-sm font-extrabold text-[#0c4cb4] dark:text-blue-400">{viewingAssignment.domain}</span>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider block">Duration</span>
                  <span className="text-sm font-extrabold">{viewingAssignment.duration}</span>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider block">Internship Status</span>
                  <span className="block mt-0.5"><span className="rounded bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 px-1.5 py-0.5 font-black uppercase text-[9px]">{viewingAssignment.status}</span></span>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider block">Start Date</span>
                  <span className="text-sm font-extrabold">{viewingAssignment.startDate ? new Date(viewingAssignment.startDate).toLocaleDateString("en-GB", { day: 'numeric', month: 'short', year: 'numeric' }) : "Pending"}</span>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider block">End Date</span>
                  <span className="text-sm font-extrabold">{viewingAssignment.endDate ? new Date(viewingAssignment.endDate).toLocaleDateString("en-GB", { day: 'numeric', month: 'short', year: 'numeric' }) : "Pending"}</span>
                </div>
              </div>

              {/* Description guidelines */}
              <div className="rounded-2xl border border-slate-100 dark:border-slate-800/80 p-4">
                <span className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider block mb-1">Supervision Guidelines / Notes</span>
                <p className="text-xs text-slate-700 dark:text-slate-300 font-semibold leading-relaxed whitespace-pre-line">
                  {viewingAssignment.notes || viewingAssignment.description || "No specific guidelines or internal notes were configured for this internship program assignment."}
                </p>
              </div>

              {/* Mentor section */}
              <div className="flex gap-2 items-center bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-850 p-3.5 rounded-2xl">
                <UserCheck size={16} className="text-[#0c4cb4] shrink-0" />
                <div className="text-xs">
                  <span className="font-extrabold text-slate-700 dark:text-slate-350">Assigned Mentor: </span>
                  <span className="font-extrabold text-slate-850 dark:text-slate-200">{viewingAssignment.mentor?.name || "Unassigned"}</span>
                  {viewingAssignment.mentor?.email && (
                    <span className="block text-[10px] text-slate-400 leading-none mt-0.5">({viewingAssignment.mentor?.email})</span>
                  )}
                </div>
              </div>

            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
              <button 
                onClick={() => setViewingAssignment(null)}
                className="rounded-2xl bg-[#0c4cb4] hover:bg-blue-700 px-6 py-2.5 text-xs font-black text-white active:scale-95 transition-all shadow-md shadow-blue-500/10"
              >
                Close Record
              </button>
            </div>

          </div>
        </div>
      )}

      <ChatModal open={chatOpen} onClose={() => setChatOpen(false)} context={chatContext} />

      {/* 2. EDIT ASSIGNMENT DETAILS MODAL */}
      {editingAssignment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl relative animate-[scaleIn_0.2s_ease-out]">
            
            <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-3 mb-5">
              <h3 className="text-base font-black text-slate-850 dark:text-slate-100 flex items-center gap-2 font-sans uppercase tracking-wider">
                <Edit size={18} className="text-amber-500" />
                Edit Internship details
              </h3>
              <button 
                onClick={() => setEditingAssignment(null)}
                className="h-8 w-8 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-500 flex items-center justify-center transition-colors"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-5">
              <div className="grid gap-4 grid-cols-2">
                {/* Intern Name */}
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                    Student / Intern (Read Only)
                  </label>
                  <input
                    type="text"
                    value={editingAssignment.student?.name || "Intern"}
                    disabled
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm font-bold text-slate-500 dark:text-slate-400 outline-none cursor-not-allowed"
                  />
                </div>

                {/* Supervisor Mentor */}
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                    Supervisor / Mentor
                  </label>
                  <select
                    value={editForm.mentor}
                    onChange={(e) => setEditForm(prev => ({ ...prev, mentor: e.target.value }))}
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-bold text-slate-850 dark:text-slate-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-100 outline-none"
                  >
                    <option value="" className="dark:bg-slate-900">Choose Mentor (Optional)</option>
                    {mentors.map(m => (
                      <option key={m._id} value={m._id} className="dark:bg-slate-900">{m.name}</option>
                    ))}
                  </select>
                </div>

              {/* Domain */}
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                  Internship Domain
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Web Development"
                  value={editForm.domain}
                  onChange={(e) => setEditForm(prev => ({ ...prev, domain: e.target.value }))}
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-bold text-slate-850 dark:text-slate-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-100 outline-none"
                  list="domain-suggestions-edit"
                />
                <datalist id="domain-suggestions-edit">
                  <option value="Web Development" />
                  <option value="AI & ML" />
                  <option value="Data Science" />
                  <option value="App Development" />
                  <option value="UI UX Design" />
                  <option value="Software Development" />
                  <option value="Cybersecurity" />
                  <option value="Cloud Computing" />
                </datalist>
              </div>

                {/* Status */}
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                    Program Status
                  </label>
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm(prev => ({ ...prev, status: e.target.value }))}
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-bold text-slate-850 dark:text-slate-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-100 outline-none"
                  >
                    <option value="active" className="dark:bg-slate-900">Active</option>
                    <option value="assigned" className="dark:bg-slate-900">Assigned</option>
                    <option value="completed" className="dark:bg-slate-900">Completed</option>
                    <option value="on-hold" className="dark:bg-slate-900">On Hold</option>
                  </select>
                </div>

                {/* Company Name */}
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                    Company Name
                  </label>
                  <input
                    type="text"
                    value={editForm.company}
                    onChange={(e) => setEditForm(prev => ({ ...prev, company: e.target.value }))}
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-semibold text-slate-800 dark:text-slate-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-100 outline-none"
                    required
                  />
                </div>

                {/* Duration */}
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                    Duration
                  </label>
                  <input
                    type="text"
                    value={editForm.duration}
                    onChange={(e) => setEditForm(prev => ({ ...prev, duration: e.target.value }))}
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-semibold text-slate-800 dark:text-slate-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-100 outline-none"
                    required
                  />
                </div>

                {/* Start Date */}
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={editForm.startDate}
                    onChange={(e) => handleEditStartDateChange(e.target.value)}
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-semibold text-slate-850 dark:text-slate-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-100 outline-none"
                    required
                  />
                </div>

                {/* End Date */}
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                    End Date
                  </label>
                  <input
                    type="date"
                    value={editForm.endDate}
                    onChange={(e) => handleEditEndDateChange(e.target.value)}
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-semibold text-slate-850 dark:text-slate-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-100 outline-none"
                    required
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                  Supervision guidelines / Notes
                </label>
                <textarea
                  value={editForm.description}
                  onChange={(e) => setEditForm(prev => ({ ...prev, description: e.target.value }))}
                  rows={3}
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-semibold text-slate-850 dark:text-slate-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-100 outline-none resize-none"
                />
              </div>

              {/* Form buttons */}
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingAssignment(null)}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 px-6 py-3 text-xs font-bold text-slate-600 dark:text-slate-350 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-2xl bg-amber-500 hover:bg-amber-600 px-6 py-3 text-xs font-black text-white shadow-md shadow-amber-500/10 active:scale-95 disabled:opacity-50 transition-all"
                >
                  {submitting ? "Saving..." : "Save details"}
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

      {/* 3. CONFIRM DELETE ASSIGNMENT MODAL (CUSTOM AESTHETIC DIALOG) */}
      {deletingAssignment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl relative text-center space-y-5 animate-[scaleIn_0.2s_ease-out]">
            
            <div className="h-14 w-14 rounded-full bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 flex items-center justify-center border border-rose-100 dark:border-rose-900/30 mx-auto">
              <AlertTriangle size={28} className="stroke-[2.5]" />
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-black text-slate-850 dark:text-slate-100 tracking-tight font-sans">
                Delete Internship Assignment?
              </h3>
              <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 leading-relaxed max-w-sm mx-auto">
                Are you absolutely sure you want to terminate and delete the scheduled program for <span className="font-extrabold text-slate-800 dark:text-slate-200">{deletingAssignment.student?.name || "this candidate"}</span> in <span className="font-extrabold text-slate-800 dark:text-slate-200">{deletingAssignment.domain}</span>? This action is permanent and cannot be undone.
              </p>
            </div>

            {/* Buttons */}
            <div className="flex gap-3.5 pt-3">
              <button
                disabled={submitting}
                onClick={() => setDeletingAssignment(null)}
                className="flex-1 rounded-2xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 py-3.5 text-xs font-extrabold text-slate-600 dark:text-slate-350 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                disabled={submitting}
                onClick={handleDeleteConfirm}
                className="flex-1 rounded-2xl bg-rose-500 hover:bg-rose-600 py-3.5 text-xs font-black text-white shadow-md shadow-rose-500/10 active:scale-95 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Trash2 size={13} />
                {submitting ? "Deleting..." : "Yes, Delete Program"}
              </button>
            </div>

          </div>
        </div>
      )}

    </main>
  );
};

export default InternshipPage;
