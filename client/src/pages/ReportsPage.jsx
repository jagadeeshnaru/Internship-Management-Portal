import { useCallback, useState, useEffect } from "react";
import { 
  Plus, Search, Calendar, FileText, Download, User, CheckCircle2, XCircle, 
  Eye, Edit3, Clock, BookOpen, AlertTriangle, RefreshCw, Paperclip, 
  HelpCircle, MessageSquare
} from "lucide-react";
import DataTable from "../components/DataTable.jsx";
import Modal from "../components/Modal.jsx";
import Toast from "../components/Toast.jsx";
import { useAsyncData } from "../hooks/useAsyncData.js";
import { portalService } from "../services/portalService.js";
import { useAuth } from "../context/AuthContext.jsx";
import { getAssetUrl } from "../api/axios.js";

const initialReportState = {
  date: new Date().toISOString().split("T")[0],
  taskId: "",
  taskText: "",
  hoursWorked: "",
  learnings: "",
  challengesFaced: "",
  remarks: "",
  planForTomorrow: "",
  files: []
};

const ReportsPage = () => {
  const { user } = useAuth();
  const isStudent = user?.role === "student";
  const canManage = ["admin", "company-admin", "mentor"].includes(user?.role);

  // Core States
  const [toast, setToast] = useState({ message: "", type: "info" });
  const [isSubmitOpen, setIsSubmitOpen] = useState(false);
  const [reportForm, setReportForm] = useState(initialReportState);
  const [editingReport, setEditingReport] = useState(null);
  const [detailReport, setDetailReport] = useState(null);
  const [studentTasks, setStudentTasks] = useState([]);
  const [students, setStudents] = useState([]);

  // Search, Filter, Pagination States
  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [studentFilter, setStudentFilter] = useState("");
  const [startDateFilter, setStartDateFilter] = useState("");
  const [endDateFilter, setEndDateFilter] = useState("");
  const [projectFilter, setProjectFilter] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 8;

  // Mentor Review States
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [reviewReportData, setReviewReportData] = useState(null);
  const [reviewStatus, setReviewStatus] = useState("approved");
  const [reviewComment, setReviewComment] = useState("");

  // Fetch Reports
  const loadReports = useCallback(async () => {
    try {
      const res = await portalService.reports();
      return res.data?.reports || [];
    } catch (err) {
      console.error("Failed to load reports", err);
      return [];
    }
  }, []);

  const { data: reports, loading, error, reload } = useAsyncData(loadReports, []);

  // Fetch Student-specific tasks & Mentor-specific students
  useEffect(() => {
    if (isStudent) {
      const fetchStudentTasks = async () => {
        try {
          const res = await portalService.tasks();
          setStudentTasks(res.data?.tasks || []);
        } catch (err) {
          console.error("Failed to fetch student tasks", err);
        }
      };
      fetchStudentTasks();
    } else if (canManage) {
      const fetchStudents = async () => {
        try {
          const res = await portalService.users("student");
          setStudents(res.data?.users || []);
        } catch (err) {
          console.error("Failed to fetch students list", err);
        }
      };
      fetchStudents();
    }
  }, [isStudent, canManage]);

  // Polling for "Real-Time Feedback Updates"
  useEffect(() => {
    const interval = setInterval(() => {
      reload();
    }, 15000); // Poll every 15 seconds for snappier feedback
    return () => clearInterval(interval);
  }, [reload]);

  const triggerToast = (msg, type = "info") => {
    setToast({ message: msg, type });
    setTimeout(() => setToast({ message: "", type: "info" }), 4000);
  };

  // Helper formatting functions
  const formatDate = (dateStr) => {
    if (!dateStr) return "N/A";
    try {
      return new Date(dateStr).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric"
      });
    } catch {
      return dateStr;
    }
  };

  const getStatusBadge = (status) => {
    switch (status?.toLowerCase()) {
      case "approved":
        return { label: "Approved", className: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/20 dark:text-emerald-400" };
      case "rejected":
        return { label: "Rejected", className: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/20 dark:text-rose-400" };
      case "changes-requested":
        return { label: "Changes Requested", className: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/20 dark:text-amber-400" };
      case "pending":
      default:
        return { label: "Pending", className: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/20 dark:text-blue-400" };
    }
  };

  // Student Actions: Submit / Edit Report
  const handleOpenSubmit = (report = null) => {
    if (report) {
      setEditingReport(report);
      setReportForm({
        date: new Date(report.reportDate).toISOString().split("T")[0],
        taskId: studentTasks.find(t => t.title === report.taskSummary)?._id || "custom",
        taskText: report.taskSummary || "",
        hoursWorked: report.hoursWorked,
        learnings: report.learnings,
        challengesFaced: report.challengesFaced || report.issuesFaced || "",
        remarks: report.remarks || "",
        planForTomorrow: report.planForTomorrow || "",
        files: []
      });
    } else {
      setEditingReport(null);
      setReportForm({
        ...initialReportState,
        date: new Date().toISOString().split("T")[0]
      });
    }
    setIsSubmitOpen(true);
  };

  const handleFileChange = (e) => {
    setReportForm(prev => ({ ...prev, files: e.target.files || [] }));
  };

  const saveReport = async (e) => {
    e.preventDefault();
    if (!reportForm.hoursWorked || Number(reportForm.hoursWorked) <= 0) {
      triggerToast("Please enter a valid amount of hours worked.", "error");
      return;
    }

    const taskText = reportForm.taskId === "custom" || !reportForm.taskId
      ? reportForm.taskText
      : studentTasks.find(t => t._id === reportForm.taskId)?.title || "";

    if (!taskText.trim()) {
      triggerToast("Please describe or select the task you worked on.", "error");
      return;
    }

    try {
      const formData = new FormData();
      formData.append("reportDate", reportForm.date);
      formData.append("taskSummary", taskText);
      formData.append("workDone", taskText); // Map fields
      formData.append("workSummary", taskText);
      formData.append("hoursWorked", reportForm.hoursWorked);
      formData.append("learnings", reportForm.learnings);
      formData.append("challengesFaced", reportForm.challengesFaced);
      formData.append("issuesFaced", reportForm.challengesFaced);
      formData.append("remarks", reportForm.remarks);
      formData.append("planForTomorrow", reportForm.planForTomorrow);

      Array.from(reportForm.files || []).forEach(file => {
        formData.append("files", file);
      });

      if (editingReport) {
        await portalService.updateReport(editingReport._id, formData);
        triggerToast("Daily report updated successfully.", "success");
      } else {
        await portalService.createReport(formData);
        triggerToast("Daily report submitted successfully.", "success");
      }

      setIsSubmitOpen(false);
      reload();
    } catch (err) {
      triggerToast(err.response?.data?.message || "Failed to save daily report.", "error");
    }
  };

  // Mentor Review Submit
  const handleOpenReview = (report) => {
    setReviewReportData(report);
    setReviewStatus(report.status === "pending" ? "approved" : report.status);
    setReviewComment(report.mentorComment || "");
    setIsReviewOpen(true);
  };

  const submitReview = async (e) => {
    e.preventDefault();
    try {
      await portalService.reviewReport(reviewReportData._id, {
        status: reviewStatus,
        mentorComment: reviewComment
      });
      triggerToast("Report review submitted successfully.", "success");
      setIsReviewOpen(false);
      reload();
    } catch (err) {
      triggerToast(err.response?.data?.message || "Failed to submit review.", "error");
    }
  };

  // Filter Logic
  const filteredReports = reports.filter(report => {
    const reportText = [
      report.taskSummary,
      report.learnings,
      report.challengesFaced,
      report.remarks,
      report.studentId?.name || ""
    ].join(" ").toLowerCase();

    const matchesSearch = !searchText || reportText.includes(searchText.toLowerCase());
    const matchesStatus = !statusFilter || report.status === statusFilter;
    const matchesStudent = !studentFilter || String(report.studentId?._id || report.studentId) === studentFilter;
    
    // Project/Internship Filter
    const matchesProject = !projectFilter || 
      (report.internship?.domain && report.internship.domain.toLowerCase().includes(projectFilter.toLowerCase())) ||
      (report.studentId?.department && report.studentId.department.toLowerCase().includes(projectFilter.toLowerCase()));

    // Date Range Filter
    let matchesDate = true;
    const repDate = new Date(report.reportDate).toISOString().split("T")[0];
    if (startDateFilter && repDate < startDateFilter) {
      matchesDate = false;
    }
    if (endDateFilter && repDate > endDateFilter) {
      matchesDate = false;
    }

    return matchesSearch && matchesStatus && matchesStudent && matchesProject && matchesDate;
  });

  // Pagination Logic
  const totalPages = Math.max(Math.ceil(filteredReports.length / pageSize), 1);
  const paginatedReports = filteredReports.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    setPage(1);
  }, [searchText, statusFilter, studentFilter, startDateFilter, endDateFilter, projectFilter]);

  // Unique projects collection for filters
  const uniqueProjects = [...new Set(reports.map(r => r.internship?.domain || r.studentId?.department).filter(Boolean))];

  // Statistics calculation for dynamic dashboard look
  const stats = (() => {
    const total = filteredReports.length;
    const totalHours = filteredReports.reduce((sum, r) => sum + (r.hoursWorked || 0), 0);
    const approved = filteredReports.filter(r => r.status === "approved").length;
    const pending = filteredReports.filter(r => r.status === "pending").length;
    const changes = filteredReports.filter(r => r.status === "changes-requested").length;
    return { total, totalHours, approved, pending, changes };
  })();

  // Columns for student vs mentor/admin table
  const studentColumns = [
    { key: "reportDate", header: "Date", render: (r) => <span className="font-bold text-slate-800">{formatDate(r.reportDate)}</span> },
    { key: "taskSummary", header: "Task Worked On", render: (r) => <span className="font-semibold">{r.taskSummary || "No detail"}</span> },
    { key: "hoursWorked", header: "Hours Spent", render: (r) => <div className="flex items-center gap-1 font-bold text-slate-600"><Clock size={14} className="text-slate-400" />{r.hoursWorked} hrs</div> },
    { key: "status", header: "Status", render: (r) => {
      const badge = getStatusBadge(r.status);
      return <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-extrabold uppercase tracking-wider ${badge.className}`}>{badge.label}</span>;
    }},
    { key: "mentorComment", header: "Mentor Feedback", render: (r) => (
      r.mentorComment ? (
        <span className="text-xs text-slate-500 italic line-clamp-1">{r.mentorComment}</span>
      ) : (
        <span className="text-xs text-slate-400 italic">No feedback yet</span>
      )
    )},
    { key: "actions", header: "Actions", render: (r) => (
      <div className="flex items-center gap-2">
        <button 
          onClick={() => setDetailReport(r)}
          className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition-all"
          title="View details"
        >
          <Eye size={14} />
        </button>
        {r.status !== "approved" && (
          <button 
            onClick={() => handleOpenSubmit(r)}
            className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-blue-50 hover:text-blue-600 text-slate-600 transition-all"
            title="Edit report"
          >
            <Edit3 size={14} />
          </button>
        )}
      </div>
    )}
  ];

  const managerColumns = [
    { key: "student", header: "Intern Name", render: (r) => (
      <div className="flex items-center gap-2">
        <div className="h-7 w-7 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-xs">
          <User size={12} />
        </div>
        <div className="flex flex-col">
          <span className="font-extrabold text-slate-800">{r.studentId?.name || "Unknown Intern"}</span>
          <span className="text-[10px] text-slate-400 font-semibold">{r.studentId?.department || "No Department"}</span>
        </div>
      </div>
    )},
    { key: "project", header: "Project/Domain", render: (r) => <span className="font-bold text-slate-700 text-xs">{r.internship?.domain || r.studentId?.department || "General"}</span> },
    { key: "reportDate", header: "Date", render: (r) => <span className="font-bold text-slate-800">{formatDate(r.reportDate)}</span> },
    { key: "taskSummary", header: "Task Worked On", render: (r) => <span className="font-semibold line-clamp-1">{r.taskSummary}</span> },
    { key: "hoursWorked", header: "Hours", render: (r) => <span className="font-bold text-slate-700">{r.hoursWorked} hrs</span> },
    { key: "status", header: "Status", render: (r) => {
      const badge = getStatusBadge(r.status);
      return <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-extrabold uppercase tracking-wider ${badge.className}`}>{badge.label}</span>;
    }},
    { key: "actions", header: "Actions", render: (r) => (
      <div className="flex items-center gap-2">
        <button 
          onClick={() => setDetailReport(r)}
          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-bold transition-all"
        >
          Details
        </button>
        <button 
          onClick={() => handleOpenReview(r)}
          className="px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all"
        >
          Review
        </button>
      </div>
    )}
  ];

  return (
    <main className="space-y-6 px-6 py-8 sm:px-8 bg-slate-50 min-h-[calc(100vh-80px)] select-none">
      <Toast message={toast.message || error} type={toast.message ? toast.type : "error"} />

      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-blue-950 tracking-tight">
            {isStudent ? "Daily Work Reports" : "Daily Reports Review"}
          </h1>
          <p className="text-sm font-semibold text-slate-400 mt-1">
            {isStudent 
              ? "Log your daily progress, hours worked, learnings, and hurdles encountered." 
              : "Review, approve, and give feedback on interns' daily tasks and hours."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => reload()}
            className="p-3 rounded-2xl border border-slate-200 bg-white text-slate-500 hover:text-slate-800 hover:bg-slate-50 shadow-sm transition-all"
            title="Refresh list"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>

          {isStudent && (
            <button
              onClick={() => handleOpenSubmit()}
              className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-700 active:scale-[0.98] shadow-sm shadow-blue-500/10 transition-all"
            >
              <Plus size={16} />
              Create Report
            </button>
          )}
        </div>
      </section>

      {/* Premium Statistics Overview Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Total Hours Logged</span>
            <span className="text-2xl font-black text-slate-800">{stats.totalHours} hrs</span>
          </div>
          <div className="h-10 w-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Clock size={18} />
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Approved Reports</span>
            <span className="text-2xl font-black text-emerald-600">{stats.approved}</span>
          </div>
          <div className="h-10 w-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 size={18} />
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Pending Review</span>
            <span className="text-2xl font-black text-amber-500">{stats.pending}</span>
          </div>
          <div className="h-10 w-10 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center">
            <HelpCircle size={18} />
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Revision Needed</span>
            <span className="text-2xl font-black text-rose-500">{stats.changes}</span>
          </div>
          <div className="h-10 w-10 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center">
            <AlertTriangle size={18} />
          </div>
        </div>
      </section>

      {/* Filter and Search Panel */}
      <section className={`grid gap-3 rounded-3xl border border-slate-100 bg-white p-4 shadow-sm md:grid-cols-3 ${canManage ? "lg:grid-cols-7" : "lg:grid-cols-6"}`}>
        <label className="relative lg:col-span-2">
          <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search reports, learnings, tasks..."
            className="w-full rounded-2xl border border-slate-200 py-3 pl-10 pr-4 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </label>

        {canManage && (
          <select
            value={studentFilter}
            onChange={(e) => setStudentFilter(e.target.value)}
            className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-600 outline-none focus:border-blue-500"
          >
            <option value="">All Interns</option>
            {students.map(std => (
              <option key={std._id} value={std._id}>{std.name}</option>
            ))}
          </select>
        )}

        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-600 outline-none focus:border-blue-500"
        >
          <option value="">All Projects</option>
          {uniqueProjects.map(proj => (
            <option key={proj} value={proj}>{proj}</option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-600 outline-none focus:border-blue-500"
        >
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="changes-requested">Changes Requested</option>
        </select>

        <label className="relative">
          <span className="absolute -top-2 left-3 bg-white px-1 text-[10px] font-bold text-slate-400">Start Date</span>
          <input
            type="date"
            value={startDateFilter}
            onChange={(e) => setStartDateFilter(e.target.value)}
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-600 outline-none focus:border-blue-500"
          />
        </label>

        <label className="relative">
          <span className="absolute -top-2 left-3 bg-white px-1 text-[10px] font-bold text-slate-400">End Date</span>
          <input
            type="date"
            value={endDateFilter}
            onChange={(e) => setEndDateFilter(e.target.value)}
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-600 outline-none focus:border-blue-500"
          />
        </label>
      </section>

      {/* Main Table */}
      {loading && reports.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-100 p-8 text-center text-slate-400 font-semibold shadow-sm">
          Loading report history...
        </div>
      ) : (
        <>
          <DataTable
            columns={isStudent ? studentColumns : managerColumns}
            rows={paginatedReports}
            emptyMessage="No reports found matching criteria."
          />

          {/* Pagination Controls */}
          <div className="flex flex-col gap-3 rounded-2xl bg-white px-5 py-4 text-sm font-bold text-slate-500 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <span>Showing {paginatedReports.length} of {filteredReports.length} reports</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => Math.max(current - 1, 1))}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-extrabold disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-xs font-extrabold">Page {page} of {totalPages}</span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((current) => Math.min(current + 1, totalPages))}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-extrabold disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}

      {/* Create / Edit Modal (Student) */}
      <Modal
        open={isSubmitOpen}
        title={editingReport ? "Edit Daily Work Report" : "Create Daily Work Report"}
        onClose={() => setIsSubmitOpen(false)}
      >
        <form onSubmit={saveReport} className="space-y-4 text-sm text-slate-700">
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="block font-bold text-slate-700 mb-1.5">Date</span>
              <input
                type="date"
                required
                value={reportForm.date}
                onChange={(e) => setReportForm(prev => ({ ...prev, date: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </label>

            <label className="block">
              <span className="block font-bold text-slate-700 mb-1.5">Hours Spent</span>
              <input
                type="number"
                step="0.5"
                min="0"
                max="24"
                required
                placeholder="e.g. 6.5"
                value={reportForm.hoursWorked}
                onChange={(e) => setReportForm(prev => ({ ...prev, hoursWorked: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </label>
          </div>

          <div>
            <span className="block font-bold text-slate-700 mb-1.5">Task Worked On</span>
            <div className="grid gap-3 md:grid-cols-[1fr_auto]">
              <select
                value={reportForm.taskId}
                onChange={(e) => setReportForm(prev => ({ ...prev, taskId: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 bg-white outline-none focus:border-blue-500"
              >
                <option value="">-- Choose Assigned Task (Optional) --</option>
                {studentTasks.map(task => (
                  <option key={task._id} value={task._id}>{task.title}</option>
                ))}
                <option value="custom">-- Custom Work / Others --</option>
              </select>
            </div>
            
            {(reportForm.taskId === "custom" || !reportForm.taskId) && (
              <input
                type="text"
                required
                placeholder="Enter details of what task/project you worked on..."
                value={reportForm.taskText}
                onChange={(e) => setReportForm(prev => ({ ...prev, taskText: e.target.value }))}
                className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            )}
          </div>

          <label className="block">
            <span className="block font-bold text-slate-700 mb-1.5">Learnings</span>
            <textarea
              required
              rows="3"
              placeholder="What did you learn today? Describe key takeaways..."
              value={reportForm.learnings}
              onChange={(e) => setReportForm(prev => ({ ...prev, learnings: e.target.value }))}
              className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </label>

          <label className="block">
            <span className="block font-bold text-slate-700 mb-1.5">Challenges Faced (Optional)</span>
            <textarea
              rows="2"
              placeholder="List any blocker, issues, or technical problems you solved or struggled with..."
              value={reportForm.challengesFaced}
              onChange={(e) => setReportForm(prev => ({ ...prev, challengesFaced: e.target.value }))}
              className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
            />
          </label>

          <label className="block">
            <span className="block font-bold text-slate-700 mb-1.5">Plan for Tomorrow</span>
            <textarea
              required
              rows="2"
              placeholder="Describe your plan and tasks scheduled for tomorrow..."
              value={reportForm.planForTomorrow}
              onChange={(e) => setReportForm(prev => ({ ...prev, planForTomorrow: e.target.value }))}
              className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </label>

          <label className="block">
            <span className="block font-bold text-slate-700 mb-1.5">Remarks / Remarks for Mentor (Optional)</span>
            <textarea
              rows="2"
              placeholder="Any other comments or questions you want to share..."
              value={reportForm.remarks}
              onChange={(e) => setReportForm(prev => ({ ...prev, remarks: e.target.value }))}
              className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
            />
          </label>

          <div>
            <span className="block font-bold text-slate-700 mb-1.5">File Attachments (Optional)</span>
            <input
              type="file"
              multiple
              onChange={handleFileChange}
              className="w-full rounded-2xl border border-slate-200 px-4 py-2 text-sm outline-none file:mr-3 file:py-1.5 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-600 hover:file:bg-blue-100"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-2xl bg-blue-600 py-3.5 text-sm font-bold text-white hover:bg-blue-700 active:scale-[0.98] transition-all shadow-sm shadow-blue-500/10"
          >
            {editingReport ? "Update Work Report" : "Submit Daily Report"}
          </button>
        </form>
      </Modal>

      {/* Details View Modal (Both roles) */}
      <Modal
        open={Boolean(detailReport)}
        title="Daily Report details"
        onClose={() => setDetailReport(null)}
      >
        {detailReport && (
          <div className="space-y-4 text-sm text-slate-700 select-text">
            <section className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex flex-wrap justify-between items-center gap-3">
              <div>
                <p className="text-xs font-bold text-slate-400">Date Logged</p>
                <p className="font-extrabold text-slate-900 text-base">{formatDate(detailReport.reportDate)}</p>
              </div>
              <div className="flex gap-4">
                <div>
                  <p className="text-xs font-bold text-slate-400">Hours spent</p>
                  <p className="font-extrabold text-slate-900 text-base">{detailReport.hoursWorked} hrs</p>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-400">Status</p>
                  <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-lg border text-[10px] font-extrabold uppercase tracking-wider ${getStatusBadge(detailReport.status).className}`}>
                    {getStatusBadge(detailReport.status).label}
                  </span>
                </div>
              </div>
            </section>

            <div>
              <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider block mb-1">Task Worked On:</span>
              <p className="font-bold text-slate-800 bg-white p-3 rounded-xl border border-slate-100">{detailReport.taskSummary}</p>
            </div>

            <div>
              <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider block mb-1">Learnings:</span>
              <p className="font-semibold text-slate-700 bg-white p-3 rounded-xl border border-slate-100 whitespace-pre-wrap">{detailReport.learnings}</p>
            </div>

            {detailReport.challengesFaced && (
              <div>
                <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider block mb-1">Challenges faced:</span>
                <p className="font-semibold text-slate-700 bg-white p-3 rounded-xl border border-slate-100 whitespace-pre-wrap">{detailReport.challengesFaced}</p>
              </div>
            )}

            <div>
              <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider block mb-1">Plan for Tomorrow:</span>
              <p className="font-semibold text-slate-700 bg-white p-3 rounded-xl border border-slate-100 whitespace-pre-wrap">{detailReport.planForTomorrow || "None specified"}</p>
            </div>

            {detailReport.remarks && (
              <div>
                <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider block mb-1">Remarks:</span>
                <p className="font-semibold text-slate-700 bg-white p-3 rounded-xl border border-slate-100 whitespace-pre-wrap">{detailReport.remarks}</p>
              </div>
            )}

            {/* Attachments */}
            {detailReport.files?.length > 0 && (
              <div>
                <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider block mb-2">Student Attachments:</span>
                <div className="flex flex-wrap gap-2">
                  {detailReport.files.map((file, idx) => (
                    <a
                      key={idx}
                      href={getAssetUrl(file)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 bg-blue-50 text-blue-600 hover:bg-blue-100 text-xs font-bold px-3 py-2 rounded-xl border border-blue-100 transition-all"
                    >
                      <Download size={12} />
                      Attachment {idx + 1}
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Mentor Comments / Feedback */}
            <div className="pt-4 border-t border-slate-100">
              <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider block mb-2">Mentor Feedback Comments:</span>
              {detailReport.mentorComment ? (
                <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-100 text-blue-900 flex gap-2">
                  <MessageSquare size={16} className="text-blue-500 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-extrabold block text-xs uppercase mb-0.5">Feedback</span>
                    <p className="font-semibold italic">{detailReport.mentorComment}</p>
                  </div>
                </div>
              ) : (
                <p className="text-xs italic text-slate-400 font-semibold bg-slate-50 p-3 rounded-xl">Pending feedback review.</p>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Review Modal (Mentor/Admin) */}
      <Modal
        open={isReviewOpen}
        title="Review Daily Report"
        onClose={() => setIsReviewOpen(false)}
      >
        {reviewReportData && (
          <form onSubmit={submitReview} className="space-y-4 text-sm text-slate-700">
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
              <h3 className="font-extrabold text-slate-800">{reviewReportData.studentId?.name || "Intern"}</h3>
              <p className="text-xs text-slate-400 font-bold mt-0.5">Date: {formatDate(reviewReportData.reportDate)} • Hours logged: {reviewReportData.hoursWorked} hrs</p>
              <div className="mt-3 bg-white p-3 rounded-xl border border-slate-200">
                <span className="text-[10px] font-black text-slate-400 block mb-1 uppercase tracking-wider">Learnings</span>
                <p className="font-semibold">{reviewReportData.learnings || "None reported"}</p>
              </div>
              {reviewReportData.challengesFaced && (
                <div className="mt-2 bg-white p-3 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-black text-slate-400 block mb-1 uppercase tracking-wider">Challenges</span>
                  <p className="font-semibold">{reviewReportData.challengesFaced}</p>
                </div>
              )}
              <div className="mt-2 bg-white p-3 rounded-xl border border-slate-200">
                <span className="text-[10px] font-black text-slate-400 block mb-1 uppercase tracking-wider">Plan for Tomorrow</span>
                <p className="font-semibold">{reviewReportData.planForTomorrow || "None specified"}</p>
              </div>
            </div>

            <div>
              <span className="block font-bold text-slate-700 mb-2">Verdict Status</span>
              <div className="grid gap-3 md:grid-cols-3">
                <button
                  type="button"
                  onClick={() => setReviewStatus("approved")}
                  className={`flex items-center justify-center gap-2 py-3 rounded-2xl border-2 font-bold transition-all ${
                    reviewStatus === "approved"
                      ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 bg-white text-slate-400 hover:text-slate-600"
                  }`}
                >
                  <CheckCircle2 size={16} />
                  Approve
                </button>

                <button
                  type="button"
                  onClick={() => setReviewStatus("changes-requested")}
                  className={`flex items-center justify-center gap-2 py-3 rounded-2xl border-2 font-bold transition-all ${
                    reviewStatus === "changes-requested"
                      ? "border-amber-600 bg-amber-50 text-amber-700"
                      : "border-slate-200 bg-white text-slate-400 hover:text-slate-600"
                  }`}
                >
                  <RefreshCw size={16} />
                  Ask Revision
                </button>

                <button
                  type="button"
                  onClick={() => setReviewStatus("rejected")}
                  className={`flex items-center justify-center gap-2 py-3 rounded-2xl border-2 font-bold transition-all ${
                    reviewStatus === "rejected"
                      ? "border-rose-600 bg-rose-50 text-rose-700"
                      : "border-slate-200 bg-white text-slate-400 hover:text-slate-600"
                  }`}
                >
                  <XCircle size={16} />
                  Reject
                </button>
              </div>
            </div>

            <label className="block">
              <span className="block font-bold text-slate-700 mb-1.5">Feedback / Comments for Intern</span>
              <textarea
                rows="3"
                placeholder="Give constructive feedback or describe what needs fixing..."
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              />
            </label>

            <button
              type="submit"
              className="w-full rounded-2xl bg-blue-600 py-3.5 text-sm font-bold text-white hover:bg-blue-700 active:scale-[0.98] transition-all shadow-sm shadow-blue-500/10"
            >
              Submit Review verdict
            </button>
          </form>
        )}
      </Modal>
    </main>
  );
};

export default ReportsPage;
