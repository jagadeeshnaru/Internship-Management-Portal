import { useCallback, useState, useEffect } from "react";
import { ClipboardCheck, Plus, UploadCloud, Calendar, FileText, MessageSquare, Download, User, CheckCircle2, XCircle, Search, Eye, Paperclip, RotateCcw, Play } from "lucide-react";
import DataTable from "../components/DataTable.jsx";
import Modal from "../components/Modal.jsx";
import Toast from "../components/Toast.jsx";
import { useAsyncData } from "../hooks/useAsyncData.js";
import { portalService } from "../services/portalService.js";
import { useAuth } from "../context/AuthContext.jsx";
import { getAssetUrl } from "../api/axios.js";

const initialTask = { title: "", description: "", instructions: "", assignedTo: [], deadline: "", priority: "Medium", files: [] };

const TasksPage = () => {
  const { user } = useAuth();
  const isStudent = user?.role === "student";
  const canManage = ["admin", "company-admin", "mentor"].includes(user?.role);
  
  // State
  const [open, setOpen] = useState(false);
  const [taskForm, setTaskForm] = useState(initialTask);
  const [students, setStudents] = useState([]);
  const [submitSummary, setSubmitSummary] = useState("");
  const [submitFiles, setSubmitFiles] = useState([]);
  const [selectedTask, setSelectedTask] = useState(null);
  const [detailTask, setDetailTask] = useState(null);
  const [editingSubmission, setEditingSubmission] = useState(null);
  const [toast, setToast] = useState("");
  
  // Review submission state
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewingTask, setReviewingTask] = useState(null);
  const [reviewStatus, setReviewStatus] = useState("Approved");
  const [reviewComments, setReviewComments] = useState("");
  const [taskSearch, setTaskSearch] = useState("");
  const [studentFilter, setStudentFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 8;

  // Student task filter tab state
  const [activeTab, setActiveTab] = useState("all"); // all, pending, rework, completed
  const [studentSearch, setStudentSearch] = useState("");
  const [studentPriorityFilter, setStudentPriorityFilter] = useState("");
  const [studentStatusFilter, setStudentStatusFilter] = useState("");
  const [studentPage, setStudentPage] = useState(1);
  const [submissionView, setSubmissionView] = useState(false);

  const loadTasks = useCallback(async () => (await portalService.tasks()).data.tasks || [], []);
  const { data: tasks, loading, error, reload } = useAsyncData(loadTasks, []);

  // Fetch student users for task assignment dropdown
  useEffect(() => {
    if (canManage) {
      const fetchStudents = async () => {
        try {
          const res = await portalService.users("student");
          setStudents(res.data?.users || []);
          setTaskForm(prev => ({ ...prev, assignedTo: prev.assignedTo.length ? prev.assignedTo : [] }));
        } catch (err) {
          console.error("Failed to fetch students for dropdown", err);
        }
      };
      fetchStudents();
    }
  }, [canManage]);

  const saveTask = async (event) => {
    event.preventDefault();
    if (!taskForm.assignedTo.length) {
      setToast("Please select at least one intern.");
      return;
    }

    try {
      const form = new FormData();
      form.append("title", taskForm.title);
      form.append("assignedTo", JSON.stringify(taskForm.assignedTo));
      form.append("deadline", taskForm.deadline);
      form.append("priority", taskForm.priority);
      form.append("description", taskForm.description);
      form.append("instructions", taskForm.instructions);
      Array.from(taskForm.files || []).forEach((file) => form.append("files", file));

      await portalService.createTask(form);
      setOpen(false);
      setTaskForm(initialTask);
      setToast(`Task assigned to ${taskForm.assignedTo.length} intern${taskForm.assignedTo.length === 1 ? "" : "s"} successfully.`);
      reload();
    } catch (err) {
      setToast(err.response?.data?.message || "Failed to create task.");
    }
  };

  const submitTask = async (event) => {
    event.preventDefault();
    try {
      const form = new FormData();
      form.append("summary", submitSummary);
      Array.from(submitFiles || []).forEach((file) => form.append("files", file));
      if (editingSubmission) {
        await portalService.updateTaskSubmission(editingSubmission._id, form);
      } else {
        await portalService.submitTask(selectedTask._id, form);
      }
      setSelectedTask(null);
      setEditingSubmission(null);
      setSubmitSummary("");
      setSubmitFiles([]);
      setToast(editingSubmission ? "Submission updated successfully." : "Task work submitted successfully.");
      reload();
    } catch (err) {
      setToast(err.response?.data?.message || "Failed to submit task.");
    }
  };

  const startStudentTask = async (task) => {
    try {
      await portalService.startTask(task._id);
      setToast("Task moved to in progress.");
      reload();
    } catch (err) {
      setToast(err.response?.data?.message || "Unable to start task.");
    }
  };

  const openSubmitModal = (task, submission = null) => {
    setSelectedTask(task);
    setEditingSubmission(submission);
    setSubmitSummary(submission?.summary || "");
    setSubmitFiles([]);
  };

  const saveReview = async (event) => {
    event.preventDefault();
    try {
      await portalService.reviewTask(reviewingTask._id, {
        status: reviewStatus,
        comments: reviewComments
      });
      setReviewOpen(false);
      setReviewingTask(null);
      setReviewComments("");
      setToast("Review submitted successfully.");
      reload();
    } catch (err) {
      setToast(err.response?.data?.message || "Failed to submit review.");
    }
  };

  const handleOpenReview = (task) => {
    setReviewingTask(task);
    setReviewStatus(task.status === "Revision Requested" ? "Revision Requested" : task.latestSubmission?.status || "Approved");
    setReviewComments(task.latestSubmission?.comments || "");
    setReviewOpen(true);
  };

  const toggleAssignedStudent = (studentId) => {
    setTaskForm((current) => {
      const exists = current.assignedTo.includes(studentId);

      return {
        ...current,
        assignedTo: exists
          ? current.assignedTo.filter((id) => id !== studentId)
          : [...current.assignedTo, studentId]
      };
    });
  };

  // Helper to format due date
  const formatDueDate = (dateStr) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    } catch {
      return dateStr;
    }
  };

  // Helper to get matching visual status info
  const getTaskStatusInfo = (status) => {
    switch (status) {
      case "Overdue":
        return { label: "Overdue", className: "bg-red-50 text-red-700 border-red-100/30 dark:bg-red-950/20 dark:text-red-400" };
      case "Pending":
      case "Assigned":
        return { label: "Assigned", className: "bg-blue-50 text-blue-600 border-blue-100/30 dark:bg-blue-950/20 dark:text-blue-400" };
      case "In Progress":
        return { label: "In Progress", className: "bg-cyan-50 text-cyan-700 border-cyan-100/30 dark:bg-cyan-950/20 dark:text-cyan-400" };
      case "Submitted":
      case "Under Review":
        return { label: "Pending Review", className: "bg-amber-50 text-amber-600 border-amber-100/30 dark:bg-amber-950/20 dark:text-amber-400" };
      case "Revision Requested":
        return { label: "Revision Requested", className: "bg-orange-50 text-orange-700 border-orange-100/30 dark:bg-orange-950/20 dark:text-orange-400" };
      case "Rejected":
        return { label: "Rework Requested", className: "bg-rose-50 text-rose-600 border-rose-100/30 dark:bg-rose-950/20 dark:text-rose-400" };
      case "Approved":
        return { label: "Approved", className: "bg-emerald-50 text-emerald-600 border-emerald-100/30 dark:bg-emerald-950/20 dark:text-emerald-400" };
      default:
        return { label: status, className: "bg-slate-50 text-slate-600 border-slate-100/30 dark:bg-slate-900 dark:text-slate-400" };
    }
  };

  const effectiveTaskStatus = (task) => {
    if (["Assigned", "Pending", "In Progress"].includes(task.status) && new Date(task.deadline) < new Date()) {
      return "Overdue";
    }
    return task.status;
  };

  // Filter tasks for student view
  const getFilteredTasks = () => {
    return tasks.filter(task => {
      const status = effectiveTaskStatus(task);
      const haystack = [task.title, task.description, task.instructions, task.comments, task.priority].join(" ").toLowerCase();
      const matchesTab = activeTab === "all"
        || (activeTab === "pending" && ["Assigned", "Pending", "In Progress", "Overdue"].includes(status))
        || (activeTab === "rework" && ["Rejected", "Revision Requested"].includes(status))
        || (activeTab === "completed" && ["Approved", "Submitted", "Under Review"].includes(status));
      if (!matchesTab) return false;
      if (studentSearch && !haystack.includes(studentSearch.toLowerCase())) return false;
      if (studentPriorityFilter && task.priority !== studentPriorityFilter) return false;
      if (studentStatusFilter && status !== studentStatusFilter) return false;
      return true;
    });
  };

  const filteredManagedTasks = tasks.filter((task) => {
    const haystack = [task.title, task.description, task.instructions, task.assignedTo?.name, task.assignedTo?.email]
      .join(" ")
      .toLowerCase();
    const status = effectiveTaskStatus(task);
    return (
      (!taskSearch || haystack.includes(taskSearch.toLowerCase())) &&
      (!studentFilter || String(task.assignedTo?._id || task.assignedTo) === studentFilter) &&
      (!statusFilter || status === statusFilter) &&
      (!priorityFilter || task.priority === priorityFilter)
    );
  });
  const totalPages = Math.max(Math.ceil(filteredManagedTasks.length / pageSize), 1);
  const paginatedManagedTasks = filteredManagedTasks.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    setPage(1);
  }, [taskSearch, studentFilter, statusFilter, priorityFilter]);

  useEffect(() => {
    setStudentPage(1);
  }, [studentSearch, studentPriorityFilter, studentStatusFilter, activeTab, submissionView]);

  useEffect(() => {
    const interval = setInterval(() => reload(), 15000);
    return () => clearInterval(interval);
  }, [reload]);

  // Mentor/Admin Column Setup
  const columns = [
    { key: "title", header: "Task Details", render: (task) => (
      <div className="flex flex-col">
        <span className="font-bold text-slate-900">{task.title}</span>
        <span className="text-xs text-slate-500 line-clamp-1 mt-0.5">{task.description || "No description"}</span>
      </div>
    )},
    { key: "assignedTo", header: "Intern Name", render: (task) => (
      <div className="flex items-center gap-2">
        <div className="h-7 w-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-extrabold text-xs">
          <User size={12} />
        </div>
        <span className="font-semibold">{task.assignedTo?.name || "Unassigned"}</span>
      </div>
    )},
    { key: "createdAt", header: "Assigned Date", render: (task) => (
      <span className="text-xs font-bold text-slate-500">{formatDueDate(task.createdAt)}</span>
    )},
    { key: "deadline", header: "Due Date", render: (task) => (
      <div className="flex items-center gap-1.5 text-slate-600 text-xs font-semibold">
        <Calendar size={13} />
        <span>{formatDueDate(task.deadline)}</span>
      </div>
    )},
    { key: "priority", header: "Priority", render: (task) => {
      const colors = {
        Low: "bg-slate-100 text-slate-700",
        Medium: "bg-blue-50 text-blue-700 border-blue-100",
        High: "bg-orange-50 text-orange-700 border-orange-100",
        Urgent: "bg-red-50 text-red-700 border-red-100 font-bold"
      };
      return <span className={`px-2 py-1 rounded-lg text-xs border tracking-wide uppercase font-extrabold ${colors[task.priority] || colors.Medium}`}>{task.priority}</span>;
    }},
    { key: "status", header: "Status", render: (task) => {
      const info = getTaskStatusInfo(effectiveTaskStatus(task));
      return <span className={`px-2 py-1 rounded-lg text-[10px] font-extrabold uppercase border tracking-wider ${info.className}`}>{info.label}</span>;
    }},
    {
      key: "actions",
      header: "Actions",
      render: (task) => (
        <div className="flex items-center gap-2">
          {task.status === "Submitted" ? (
            <button
              type="button"
              onClick={() => handleOpenReview(task)}
              className="inline-flex items-center gap-1 rounded-xl bg-amber-500 hover:bg-amber-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition-all"
            >
              <ClipboardCheck size={13} />
              Review Task
            </button>
          ) : task.latestSubmission ? (
            <button
              type="button"
              onClick={() => handleOpenReview(task)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm transition-all"
            >
              View Review
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleOpenReview(task)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm transition-all"
            >
              <Eye size={13} />
              View
            </button>
          )}
        </div>
      )
    }
  ];

  // Student Card Dashboard View
  if (isStudent) {
    const filteredTasks = getFilteredTasks();
    const studentTotalPages = Math.max(Math.ceil(filteredTasks.length / pageSize), 1);
    const paginatedStudentTasks = filteredTasks.slice((studentPage - 1) * pageSize, studentPage * pageSize);
    const submissions = tasks.flatMap((task) => (task.submissions || []).map((submission) => ({ ...submission, task })));
    const filteredSubmissions = submissions.filter((submission) => {
      const haystack = [submission.task?.title, submission.summary, submission.status, submission.comments].join(" ").toLowerCase();
      return (!studentSearch || haystack.includes(studentSearch.toLowerCase()))
        && (!studentStatusFilter || submission.status === studentStatusFilter);
    });
    const submissionTotalPages = Math.max(Math.ceil(filteredSubmissions.length / pageSize), 1);
    const paginatedSubmissions = filteredSubmissions.slice((studentPage - 1) * pageSize, studentPage * pageSize);
    const studentTabs = [
      { id: "all", label: "All Assignments" },
      { id: "pending", label: "Assigned / In Progress" },
      { id: "rework", label: "Rework Requested" },
      { id: "completed", label: "Completed / Under Review" }
    ];

    return (
      <main className="space-y-8 px-6 py-8 sm:px-8 bg-slate-50 min-h-[calc(100vh-80px)] select-none">
        <Toast message={toast || error} type={error ? "error" : "info"} />

        {/* Page Header */}
        <section className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div>
            <h1 className="text-3xl font-black text-blue-950 font-sans tracking-tight">
              {submissionView ? "Task Submissions" : "Task Assignments"}
            </h1>
            <p className="text-sm font-semibold text-slate-400 mt-1 font-sans tracking-wide">
              {submissionView 
                ? "Track your submitted files, status updates, and mentor feedback."
                : "Review assigned materials, submit work, and keep track of deadlines."}
            </p>
          </div>

          {/* Premium Tab Filters */}
          <div className="flex bg-white p-1.5 rounded-2xl border border-slate-100 shadow-sm self-start md:self-auto overflow-x-auto max-w-full">
            {studentTabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-extrabold transition-all duration-200 ${
                  activeTab === tab.id
                    ? "bg-blue-600 text-white shadow-sm shadow-blue-500/10"
                    : "text-slate-400 hover:text-slate-800"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </section>

        <section className="grid gap-3 rounded-3xl border border-slate-100 bg-white p-4 shadow-sm md:grid-cols-[1fr_170px_170px_170px]">
          <label className="relative">
            <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={studentSearch}
              onChange={(event) => setStudentSearch(event.target.value)}
              placeholder="Search tasks, submissions, feedback..."
              className="w-full rounded-2xl border border-slate-200 py-3 pl-10 pr-4 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </label>
          <select value={studentPriorityFilter} onChange={(event) => setStudentPriorityFilter(event.target.value)} className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-600">
            <option value="">All Priority</option>
            {["Low", "Medium", "High", "Urgent"].map((priority) => <option key={priority} value={priority}>{priority}</option>)}
          </select>
          <select value={studentStatusFilter} onChange={(event) => setStudentStatusFilter(event.target.value)} className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-600">
            <option value="">All Statuses</option>
            {["Assigned", "In Progress", "Under Review", "Approved", "Rejected", "Revision Requested", "Overdue"].map((status) => <option key={status} value={status}>{status}</option>)}
          </select>
          <button
            type="button"
            onClick={() => setSubmissionView((current) => !current)}
            className="rounded-2xl bg-blue-50 px-4 py-3 text-sm font-extrabold text-blue-600 hover:bg-blue-100"
          >
            {submissionView ? "Assigned Tasks" : "Task Submissions"}
          </button>
        </section>

        {loading ? (
          <p className="text-sm font-semibold text-slate-400">Loading tasks...</p>
        ) : submissionView ? (
          <>
            <DataTable
              emptyMessage="No task submissions yet."
              columns={[
                { key: "task", header: "Task Name", render: (row) => <span className="font-extrabold text-slate-800">{row.task?.title || "Task"}</span> },
                { key: "submittedAt", header: "Submission Date", render: (row) => new Date(row.submittedAt).toLocaleString() },
                {
                  key: "files",
                  header: "Uploaded Files",
                  render: (row) => {
                    const files = row.files?.length ? row.files : row.fileUrl ? [row.fileUrl] : [];
                    return files.length ? (
                      <div className="flex flex-wrap gap-2">
                        {files.map((file, index) => (
                          <a key={file} href={getAssetUrl(file)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-xl bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-blue-600">
                            <Download size={12} />
                            File {index + 1}
                          </a>
                        ))}
                      </div>
                    ) : "No files";
                  }
                },
                { key: "status", header: "Status", render: (row) => <span className={`rounded-lg border px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider ${getTaskStatusInfo(row.status).className}`}>{getTaskStatusInfo(row.status).label}</span> },
                { key: "comments", header: "Mentor Feedback", render: (row) => row.comments || row.task?.comments || "Pending review" },
                {
                  key: "actions",
                  header: "Actions",
                  render: (row) => (
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => setDetailTask(row.task)} className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50">View</button>
                      {row.status !== "Approved" ? (
                        <button type="button" onClick={() => openSubmitModal(row.task, row)} className="rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700">Edit / Resubmit</button>
                      ) : null}
                    </div>
                  )
                }
              ]}
              rows={paginatedSubmissions}
            />
            <div className="flex flex-col gap-3 rounded-2xl bg-white px-4 py-3 text-sm font-bold text-slate-500 shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <span>Showing {paginatedSubmissions.length} of {filteredSubmissions.length} submissions</span>
              <div className="flex items-center gap-2">
                <button type="button" disabled={studentPage <= 1} onClick={() => setStudentPage((current) => Math.max(current - 1, 1))} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-extrabold disabled:opacity-40">Previous</button>
                <span className="text-xs font-extrabold">Page {studentPage} of {submissionTotalPages}</span>
                <button type="button" disabled={studentPage >= submissionTotalPages} onClick={() => setStudentPage((current) => Math.min(current + 1, submissionTotalPages))} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-extrabold disabled:opacity-40">Next</button>
              </div>
            </div>
          </>
        ) : filteredTasks.length === 0 ? (
          <div className="rounded-3xl border border-slate-100 bg-white p-12 text-center shadow-sm shadow-slate-100">
            <ClipboardCheck className="mx-auto text-slate-300" size={48} />
            <h3 className="mt-4 text-base font-extrabold text-slate-700">No Tasks Assigned</h3>
            <p className="mt-2 text-sm font-semibold text-slate-400">There are no tasks matching your selected filters.</p>
          </div>
        ) : (
          <>
          <section className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {paginatedStudentTasks.map((task) => {
              const statusInfo = getTaskStatusInfo(effectiveTaskStatus(task));
              const isSubmitDisabled = ["Approved", "Submitted", "Under Review"].includes(task.status);
              const latestFiles = task.latestSubmission?.files?.length ? task.latestSubmission.files : task.latestSubmission?.fileUrl ? [task.latestSubmission.fileUrl] : [];

              return (
                <article
                  key={task._id}
                  className="rounded-3xl border-t-[8px] border-t-blue-600 border border-slate-100 bg-white p-6 shadow-sm flex flex-col justify-between min-h-[300px] transition-all duration-200 hover:-translate-y-1 hover:shadow-md"
                >
                  {/* Card Header & Status */}
                  <div>
                    <div className="flex items-start justify-between gap-4 mb-3">
                      <h2 className="text-lg font-black text-slate-800 font-sans leading-tight">
                        {task.title}
                      </h2>
                      <span className={`shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider border ${statusInfo.className}`}>
                        {statusInfo.label}
                      </span>
                    </div>

                    {/* Priority Badge */}
                    <div className="mb-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold tracking-wider uppercase bg-slate-50 border border-slate-200 text-slate-500`}>
                        Priority: {task.priority}
                      </span>
                    </div>

                    {/* Task Description */}
                    <p className="text-sm font-semibold text-slate-400 leading-relaxed mb-4">
                      {task.description || "No task description provided."}
                    </p>
                    {task.instructions && (
                      <p className="mb-4 rounded-2xl bg-slate-50 p-3 text-xs font-semibold leading-relaxed text-slate-500">
                        <span className="mb-1 block font-extrabold uppercase tracking-wider text-slate-700">Instructions</span>
                        {task.instructions}
                      </p>
                    )}

                    {/* Mentor Attachments */}
                    {task.attachments && task.attachments.length > 0 && (
                      <div className="mb-4 pt-3 border-t border-slate-50">
                        <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider block mb-1">Attachments from Mentor:</span>
                        <div className="flex flex-wrap gap-2">
                          {task.attachments.map((url, idx) => (
                            <a
                              key={idx}
                              href={getAssetUrl(url)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 bg-blue-50 text-blue-600 hover:bg-blue-100 text-xs font-bold px-2.5 py-1.5 rounded-xl border border-blue-100 transition-all"
                            >
                              <FileText size={13} />
                              View Reference
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Mentor Feedback Comments */}
                    {task.comments && (
                      <div className="mt-4 p-3 bg-rose-50/50 dark:bg-rose-950/10 rounded-2xl border border-rose-100/50 text-xs font-semibold text-slate-600 flex items-start gap-2">
                        <MessageSquare size={14} className="text-rose-400 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-extrabold text-rose-800 block mb-0.5">Feedback:</span>
                          <p className="italic leading-relaxed">{task.comments}</p>
                        </div>
                      </div>
                    )}
                    {latestFiles.length > 0 && (
                      <div className="mt-4 rounded-2xl border border-slate-100 bg-slate-50 p-3">
                        <span className="mb-2 block text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Latest Submission</span>
                        <div className="flex flex-wrap gap-2">
                          {latestFiles.map((file, index) => (
                            <a key={file} href={getAssetUrl(file)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-xl bg-white px-2.5 py-1.5 text-xs font-bold text-blue-600">
                              <Download size={12} />
                              File {index + 1}
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Card Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-3 mt-6 pt-4 border-t border-slate-50">
                    <div className="flex items-center gap-1.5 text-slate-400 font-extrabold text-xs tracking-wider uppercase">
                      <Calendar size={14} />
                      <span>Due: {formatDueDate(task.deadline)}</span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => setDetailTask(task)} className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50">
                        <Eye size={13} />
                        Details
                      </button>
                      {["Assigned", "Pending"].includes(task.status) ? (
                        <button type="button" onClick={() => startStudentTask(task)} className="flex items-center gap-1.5 rounded-xl bg-cyan-600 px-3 py-2 text-xs font-bold text-white hover:bg-cyan-700">
                          <Play size={13} />
                          Start
                        </button>
                      ) : null}
                      {isSubmitDisabled ? (
                        <span className="flex items-center gap-1 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-extrabold uppercase tracking-widest text-emerald-600">
                          <CheckCircle2 size={13} />
                          {task.status === "Approved" ? "Approved" : "Under Review"}
                        </span>
                      ) : (
                        <button type="button" onClick={() => openSubmitModal(task)} className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700">
                          <UploadCloud size={14} />
                          {task.latestSubmission ? "Resubmit" : "Submit"}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
          <div className="flex flex-col gap-3 rounded-2xl bg-white px-4 py-3 text-sm font-bold text-slate-500 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <span>Showing {paginatedStudentTasks.length} of {filteredTasks.length} tasks</span>
            <div className="flex items-center gap-2">
              <button type="button" disabled={studentPage <= 1} onClick={() => setStudentPage((current) => Math.max(current - 1, 1))} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-extrabold disabled:opacity-40">Previous</button>
              <span className="text-xs font-extrabold">Page {studentPage} of {studentTotalPages}</span>
              <button type="button" disabled={studentPage >= studentTotalPages} onClick={() => setStudentPage((current) => Math.min(current + 1, studentTotalPages))} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-extrabold disabled:opacity-40">Next</button>
            </div>
          </div>
          </>
        )}

        {/* Submit Work Modal */}
        <Modal open={Boolean(selectedTask)} title={editingSubmission ? "Edit Submission" : "Submit Completed Work"} onClose={() => { setSelectedTask(null); setEditingSubmission(null); }}>
          <form onSubmit={submitTask} className="space-y-5 select-none">
            {selectedTask ? (
              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                <h3 className="font-extrabold text-slate-900">{selectedTask.title}</h3>
                <p className="mt-1 text-xs font-bold text-slate-400">Deadline: {formatDueDate(selectedTask.deadline)} • Priority: {selectedTask.priority}</p>
              </div>
            ) : null}
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">Notes</label>
              <textarea
                value={submitSummary}
                onChange={(event) => setSubmitSummary(event.target.value)}
                placeholder="Describe your solution, progress, files, or resubmission notes..."
                required
                className="min-h-28 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">Work File Attachments</label>
              <input
                type="file"
                multiple
                onChange={(event) => setSubmitFiles(event.target.files || [])}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold file:mr-4 file:py-1.5 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-600 hover:file:bg-blue-100"
              />
            </div>
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 rounded-2xl bg-blue-600 py-3.5 text-sm font-bold text-white hover:bg-blue-700 active:scale-[0.98] transition-all shadow-sm shadow-blue-500/10"
            >
              <UploadCloud size={16} />
              {editingSubmission ? "Update Submission" : "Submit Completed Assignment"}
            </button>
          </form>
        </Modal>
        <Modal open={Boolean(detailTask)} title="Task Details" onClose={() => setDetailTask(null)}>
          {detailTask ? (
            <div className="space-y-5 text-sm text-slate-700">
              <section className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-black text-slate-900">{detailTask.title}</h3>
                    <p className="mt-1 text-xs font-bold text-slate-400">Due {formatDueDate(detailTask.deadline)} • {detailTask.priority}</p>
                  </div>
                  <span className={`rounded-lg border px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ${getTaskStatusInfo(effectiveTaskStatus(detailTask)).className}`}>
                    {getTaskStatusInfo(effectiveTaskStatus(detailTask)).label}
                  </span>
                </div>
                <p className="mt-4 font-semibold leading-6">{detailTask.description || "No description provided."}</p>
                {detailTask.instructions ? <p className="mt-3 rounded-xl bg-white p-3 text-xs font-semibold leading-6">{detailTask.instructions}</p> : null}
              </section>
              {detailTask.attachments?.length ? (
                <section>
                  <h4 className="mb-2 font-black text-slate-800">Mentor Attachments</h4>
                  <div className="flex flex-wrap gap-2">
                    {detailTask.attachments.map((file, index) => (
                      <a key={file} href={getAssetUrl(file)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-xl bg-blue-50 px-3 py-2 text-xs font-bold text-blue-600">
                        <Download size={13} />
                        Attachment {index + 1}
                      </a>
                    ))}
                  </div>
                </section>
              ) : null}
              <section>
                <h4 className="mb-2 font-black text-slate-800">Submission History</h4>
                <div className="space-y-3">
                  {detailTask.submissions?.length ? detailTask.submissions.map((submission) => {
                    const files = submission.files?.length ? submission.files : submission.fileUrl ? [submission.fileUrl] : [];
                    return (
                      <article key={submission._id} className="rounded-2xl border border-slate-100 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className={`rounded-lg border px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider ${getTaskStatusInfo(submission.status).className}`}>{getTaskStatusInfo(submission.status).label}</span>
                          <span className="text-xs font-bold text-slate-400">{new Date(submission.submittedAt).toLocaleString()}</span>
                        </div>
                        <p className="mt-3 font-semibold">{submission.summary || "No notes."}</p>
                        {submission.comments ? <p className="mt-2 rounded-xl bg-rose-50 p-3 text-xs font-bold text-rose-700">Mentor feedback: {submission.comments}</p> : null}
                        <div className="mt-3 flex flex-wrap gap-2">
                          {files.map((file, index) => (
                            <a key={file} href={getAssetUrl(file)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-xl bg-slate-50 px-3 py-2 text-xs font-bold text-blue-600">
                              <Download size={13} />
                              File {index + 1}
                            </a>
                          ))}
                        </div>
                      </article>
                    );
                  }) : <p className="rounded-2xl bg-slate-50 p-4 text-sm font-semibold text-slate-400">No submissions yet.</p>}
                </div>
              </section>
            </div>
          ) : null}
        </Modal>
      </main>
    );
  }

  // Mentor / Admin View
  return (
    <main className="space-y-6 px-6 py-8 bg-slate-50 min-h-[calc(100vh-80px)]">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-widest text-blue-600">Internship Program</p>
          <h1 className="mt-2 text-3xl font-black text-slate-900 tracking-tight">Assignment Management</h1>
        </div>
        {canManage ? (
          <button 
            type="button" 
            onClick={() => setOpen(true)} 
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-700 active:scale-[0.97] shadow-sm transition-all"
          >
            <Plus size={16} />
            Create & Assign Task
          </button>
        ) : null}
      </section>

      <Toast message={toast || error} type={error ? "error" : "info"} />
      <section className="grid gap-3 rounded-3xl border border-slate-100 bg-white p-4 shadow-sm md:grid-cols-[1fr_180px_170px_150px]">
        <label className="relative">
          <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={taskSearch}
            onChange={(event) => setTaskSearch(event.target.value)}
            placeholder="Search tasks, notes, students..."
            className="w-full rounded-2xl border border-slate-200 py-3 pl-10 pr-4 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </label>
        <select
          value={studentFilter}
          onChange={(event) => setStudentFilter(event.target.value)}
          className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-600 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        >
          <option value="">All Students</option>
          {students.map((student) => (
            <option key={student._id} value={student._id}>{student.name}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-600 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        >
          <option value="">All Statuses</option>
          {["Pending", "Submitted", "Approved", "Rejected", "Revision Requested", "Overdue"].map((status) => (
            <option key={status} value={status}>{status}</option>
          ))}
        </select>
        <select
          value={priorityFilter}
          onChange={(event) => setPriorityFilter(event.target.value)}
          className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-600 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        >
          <option value="">All Priority</option>
          {["Low", "Medium", "High", "Urgent"].map((priority) => (
            <option key={priority} value={priority}>{priority}</option>
          ))}
        </select>
      </section>
      {loading ? (
        <p className="text-sm font-semibold text-slate-400">Loading tasks...</p>
      ) : (
        <>
          <DataTable columns={columns} rows={paginatedManagedTasks} emptyMessage="No tasks match your filters." />
          <div className="flex flex-col gap-3 rounded-2xl bg-white px-4 py-3 text-sm font-bold text-slate-500 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <span>
              Showing {paginatedManagedTasks.length} of {filteredManagedTasks.length} tasks
            </span>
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

      {/* Create Task Modal */}
      <Modal open={open} title="Assign New Task" onClose={() => setOpen(false)}>
        <form onSubmit={saveTask} className="grid gap-4 md:grid-cols-2 select-none">
          <label className="md:col-span-2">
            <span className="text-sm font-bold text-slate-700">Task Title</span>
            <input 
              name="title" 
              type="text" 
              required
              placeholder="e.g. Implement authentication APIs"
              value={taskForm.title} 
              onChange={(event) => setTaskForm((current) => ({ ...current, title: event.target.value }))} 
              className="mt-1.5 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all" 
            />
          </label>
          
          <div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-bold text-slate-700">Assign To Interns</span>
              <span className="text-xs font-extrabold text-blue-600">
                {taskForm.assignedTo.length} selected
              </span>
            </div>
            <div className="mt-1.5 rounded-2xl border border-slate-200 bg-white p-3">
              {students.length === 0 ? (
                <p className="px-2 py-3 text-sm font-semibold text-slate-400">No interns registered</p>
              ) : (
                <>
                  <div className="mb-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setTaskForm((current) => ({ ...current, assignedTo: students.map((student) => student._id) }))}
                      className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-600 hover:bg-blue-100"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() => setTaskForm((current) => ({ ...current, assignedTo: [] }))}
                      className="rounded-lg bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-500 hover:bg-slate-100"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="max-h-44 space-y-2 overflow-y-auto pr-1">
                    {students.map((student) => (
                      <label
                        key={student._id}
                        className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <input
                          type="checkbox"
                          checked={taskForm.assignedTo.includes(student._id)}
                          onChange={() => toggleAssignedStudent(student._id)}
                          className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                        />
                        <span className="min-w-0">
                          <span className="block truncate">{student.name}</span>
                          <span className="block truncate text-xs font-medium text-slate-400">{student.department || "No Department"}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          <label>
            <span className="text-sm font-bold text-slate-700">Deadline Date</span>
            <input 
              name="deadline" 
              type="date" 
              required
              value={taskForm.deadline} 
              onChange={(event) => setTaskForm((current) => ({ ...current, deadline: event.target.value }))} 
              className="mt-1.5 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all" 
            />
          </label>

          <label>
            <span className="text-sm font-bold text-slate-700">Task Priority</span>
            <select 
              name="priority" 
              value={taskForm.priority} 
              onChange={(event) => setTaskForm((current) => ({ ...current, priority: event.target.value }))} 
              className="mt-1.5 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all"
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Urgent">Urgent</option>
            </select>
          </label>

          <div>
            <span className="text-sm font-bold text-slate-700">Reference Attachments</span>
            <input 
              name="files" 
              type="file" 
              multiple
              onChange={(event) => setTaskForm((current) => ({ ...current, files: event.target.files || [] }))} 
              className="mt-1.5 w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-semibold file:mr-3 file:py-1 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-600 hover:file:bg-blue-100" 
            />
          </div>

          <label className="md:col-span-2">
            <span className="text-sm font-bold text-slate-700">Description</span>
            <textarea 
              value={taskForm.description} 
              placeholder="Briefly describe the task objective..."
              onChange={(event) => setTaskForm((current) => ({ ...current, description: event.target.value }))} 
              className="mt-1.5 min-h-24 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all" 
            />
          </label>

          <label className="md:col-span-2">
            <span className="text-sm font-bold text-slate-700">Instructions</span>
            <textarea 
              value={taskForm.instructions} 
              placeholder="Add step-by-step instructions, expected output, or review criteria..."
              onChange={(event) => setTaskForm((current) => ({ ...current, instructions: event.target.value }))} 
              className="mt-1.5 min-h-28 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all" 
            />
          </label>
          
          <button 
            type="submit" 
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-blue-600 py-3.5 text-sm font-bold text-white hover:bg-blue-700 active:scale-[0.98] transition-all shadow-sm shadow-blue-500/10 md:col-span-2"
          >
            <ClipboardCheck size={16} />
            Assign Task
          </button>
        </form>
      </Modal>

      {/* Review Submission Modal */}
      <Modal open={reviewOpen} title="Review Intern Submission" onClose={() => { setReviewOpen(false); setReviewingTask(null); }}>
        {reviewingTask && (
          <form onSubmit={saveReview} className="space-y-5 select-none text-slate-700">
            {/* Task Info */}
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 text-sm">
              <h3 className="font-extrabold text-slate-900 mb-1">{reviewingTask.title}</h3>
              <p className="text-slate-500 mb-3">{reviewingTask.description || "No description provided."}</p>
              {reviewingTask.instructions && (
                <p className="mb-3 rounded-xl bg-white p-3 text-xs font-semibold text-slate-600">
                  <span className="mb-1 block font-extrabold text-slate-800">Instructions</span>
                  {reviewingTask.instructions}
                </p>
              )}
              <div className="flex gap-4 text-xs font-bold text-slate-400">
                <span>Assigned to: {reviewingTask.assignedTo?.name}</span>
                <span>Deadline: {formatDueDate(reviewingTask.deadline)}</span>
              </div>
              {reviewingTask.attachments?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {reviewingTask.attachments.map((file, index) => (
                    <a
                      key={file}
                      href={getAssetUrl(file)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:text-blue-600"
                    >
                      <Paperclip size={12} />
                      Reference {index + 1}
                    </a>
                  ))}
                </div>
              )}
            </div>

            {/* Student's Submission */}
            {reviewingTask.latestSubmission ? (
              <div className="p-4 rounded-2xl border border-amber-100 bg-amber-50/20 text-sm">
                <span className="text-xs font-extrabold text-amber-700 uppercase tracking-wider block mb-1">Student Notes:</span>
                <p className="font-semibold text-slate-800 leading-relaxed">{reviewingTask.latestSubmission.summary || "No description provided."}</p>
                {reviewingTask.latestSubmission.fileUrl && (
                  <div className="mt-3">
                    <a 
                      href={getAssetUrl(reviewingTask.latestSubmission.fileUrl)}
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-100/50 hover:bg-amber-100 text-xs font-bold text-amber-800 px-3 py-2 border border-amber-200/50 transition-all"
                    >
                      <Download size={13} />
                      View Uploaded File
                    </a>
                  </div>
                )}
                <span className="text-[10px] font-bold text-slate-400 block mt-3">
                  Submitted at: {new Date(reviewingTask.latestSubmission.submittedAt).toLocaleString()}
                </span>
              </div>
            ) : (
              <div className="p-4 rounded-2xl border border-slate-100 bg-slate-50 text-center text-xs text-slate-400 italic">
                No student work details available.
              </div>
            )}

            {/* Review Controls */}
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">Review Status Verdict</label>
              <div className="grid gap-3 md:grid-cols-3">
                <button
                  type="button"
                  onClick={() => setReviewStatus("Approved")}
                  className={`flex items-center justify-center gap-2 py-3 rounded-2xl border-2 font-bold text-sm transition-all ${
                    reviewStatus === "Approved"
                      ? "border-emerald-600 bg-emerald-50 text-emerald-700 shadow-sm shadow-emerald-500/5"
                      : "border-slate-200 bg-white text-slate-400 hover:text-slate-600"
                  }`}
                >
                  <CheckCircle2 size={16} />
                  Approve Task
                </button>
                <button
                  type="button"
                  onClick={() => setReviewStatus("Rejected")}
                  className={`flex items-center justify-center gap-2 py-3 rounded-2xl border-2 font-bold text-sm transition-all ${
                    reviewStatus === "Rejected"
                      ? "border-rose-600 bg-rose-50 text-rose-700 shadow-sm shadow-rose-500/5"
                      : "border-slate-200 bg-white text-slate-400 hover:text-slate-600"
                  }`}
                >
                  <XCircle size={16} />
                  Reject
                </button>
                <button
                  type="button"
                  onClick={() => setReviewStatus("Revision Requested")}
                  className={`flex items-center justify-center gap-2 py-3 rounded-2xl border-2 font-bold text-sm transition-all ${
                    reviewStatus === "Revision Requested"
                      ? "border-orange-500 bg-orange-50 text-orange-700 shadow-sm shadow-orange-500/5"
                      : "border-slate-200 bg-white text-slate-400 hover:text-slate-600"
                  }`}
                >
                  <RotateCcw size={16} />
                  Request Revision
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">Feedback & Comments</label>
              <textarea
                value={reviewComments}
                onChange={(event) => setReviewComments(event.target.value)}
                placeholder="Enter suggestions for rework or a completion note..."
                className="min-h-24 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all"
              />
            </div>

            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 rounded-2xl bg-blue-600 py-3.5 text-sm font-bold text-white hover:bg-blue-700 active:scale-[0.98] transition-all shadow-sm shadow-blue-500/10"
            >
              <ClipboardCheck size={16} />
              Submit Review Verdict
            </button>
          </form>
        )}
      </Modal>
    </main>
  );
};

export default TasksPage;
