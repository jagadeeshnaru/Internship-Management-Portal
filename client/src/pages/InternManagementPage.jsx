import { useCallback, useEffect, useState } from "react";
import { 
  BarChart3,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Eye,
  ExternalLink,
  FileSearch,
  Search,
  UsersRound, 
  UserCheck, 
  UserX, 
  FileText, 
  Check, 
  X, 
  RefreshCw,
  Edit2,
  Lock,
  Unlock,
  Save,
  MessageSquare,
  Github
} from "lucide-react";
import DataTable from "../components/DataTable.jsx";
import Toast from "../components/Toast.jsx";
import Modal from "../components/Modal.jsx";
import FormField from "../components/FormField.jsx";
import ChatModal from "../components/ChatModal.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useAsyncData } from "../hooks/useAsyncData.js";
import { portalService } from "../services/portalService.js";
import api, { getAssetUrl } from "../api/axios.js";

const formatDate = (value) => {
  if (!value) return "Not available";
  return new Date(value).toLocaleDateString([], { year: "numeric", month: "short", day: "numeric" });
};

const progressTone = (value) => {
  if (value >= 75) return "bg-emerald-500";
  if (value >= 45) return "bg-blue-600";
  return "bg-amber-500";
};

const DetailSection = ({ title, items }) => (
  <section className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800">
    <h3 className="mb-3 text-sm font-black text-slate-800 dark:text-slate-200">{title}</h3>
    <dl className="space-y-2">
      {items.map(([label, value]) => (
        <div key={label} className="flex items-start justify-between gap-4 rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-950">
          <dt className="text-xs font-extrabold text-slate-400">{label}</dt>
          <dd className="text-right text-xs font-bold text-slate-700 dark:text-slate-200">{value || "Not available"}</dd>
        </div>
      ))}
    </dl>
  </section>
);

const CompactList = ({ rows, empty, render }) => {
  if (!rows?.length) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 py-8 text-center text-sm font-bold text-slate-400 dark:border-slate-800">
        {empty}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {rows.map((row) => (
        <div key={row.id} className="flex items-start justify-between gap-4 rounded-2xl border border-slate-100 p-4 dark:border-slate-800">
          {render(row)}
        </div>
      ))}
    </div>
  );
};

const handleOpenResume = (e, resumeUrl) => {
  if (e) e.preventDefault();
  if (!resumeUrl || resumeUrl === "/uploads/resumes/" || resumeUrl.includes("undefined") || resumeUrl.includes("null")) {
    alert("Resume Not Uploaded: No valid resume file found for this student.");
    return;
  }
  window.open(getAssetUrl(resumeUrl), "_blank", "noopener,noreferrer");
};

const InternManagementPage = () => {
  const { user } = useAuth();
  const isMentor = user?.role === "mentor";
  const [activeTab, setActiveTab] = useState("active"); // active, pending, rejected
  const [toast, setToast] = useState("");
  const [toastType, setToastType] = useState("info");
  const [mentorsList, setMentorsList] = useState([]);
  const [mentorStudents, setMentorStudents] = useState([]);
  const [mentorLoading, setMentorLoading] = useState(false);
  const [mentorError, setMentorError] = useState("");
  const [mentorSearch, setMentorSearch] = useState("");
  const [mentorStatusFilter, setMentorStatusFilter] = useState("");
  const [mentorDomainFilter, setMentorDomainFilter] = useState("");
  const [mentorPage, setMentorPage] = useState(1);
  const [mentorPagination, setMentorPagination] = useState({ page: 1, limit: 10, total: 0, pages: 1 });
  const [mentorFilters, setMentorFilters] = useState({ statuses: [], domains: [] });
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [studentDetail, setStudentDetail] = useState(null);
  const [studentDetailLoading, setStudentDetailLoading] = useState(false);
  const [studentDetailTab, setStudentDetailTab] = useState("profile");
  const [adminInternships, setAdminInternships] = useState([]);
  
  // Custom states for viewing full application details
  const [applicationModalOpen, setApplicationModalOpen] = useState(false);
  const [selectedApplication, setSelectedApplication] = useState(null);

  const handleViewDetails = (student) => {
    setSelectedApplication(student);
    setApplicationModalOpen(true);
  };
  
  // Edit Student Modal States
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [editForm, setEditForm] = useState({
    name: "",
    phone: "",
    department: "",
    skills: "",
    assignedMentor: ""
  });
  const [chatOpen, setChatOpen] = useState(false);
  const [chatContext, setChatContext] = useState(null);

  const openChat = (context) => {
    setChatContext(context);
    setChatOpen(true);
  };

  const loadInterns = useCallback(async () => {
    if (isMentor) return [];
    return (await portalService.users("student")).data.users || [];
  }, [isMentor]);
  const { data: users, loading, error, reload } = useAsyncData(loadInterns, []);

  const loadAdminInternships = useCallback(async () => {
    if (isMentor) return;
    try {
      const response = await api.get("/internships/internships");
      setAdminInternships(response.data?.internships || []);
    } catch {
      setAdminInternships([]);
    }
  }, [isMentor]);

  useEffect(() => {
    const fetchMentors = async () => {
      if (isMentor) return;
      try {
        const res = await portalService.mentors({ limit: 100 });
        setMentorsList(res.data?.mentors || []);
      } catch (err) {
        console.error("Failed to load mentors", err);
      }
    };
    fetchMentors();
  }, [isMentor]);

  useEffect(() => {
    loadAdminInternships();
  }, [loadAdminInternships]);

  const loadMentorStudents = useCallback(async () => {
    if (!isMentor) return;
    setMentorLoading(true);
    setMentorError("");

    try {
      const { data } = await portalService.mentorStudents({
        search: mentorSearch,
        status: mentorStatusFilter,
        domain: mentorDomainFilter,
        page: mentorPage,
        limit: 10
      });
      setMentorStudents(data.students || []);
      setMentorPagination(data.pagination || { page: 1, limit: 10, total: 0, pages: 1 });
      setMentorFilters(data.filters || { statuses: [], domains: [] });
    } catch (err) {
      setMentorError(err.response?.data?.message || "Unable to load assigned students.");
      setMentorStudents([]);
    } finally {
      setMentorLoading(false);
    }
  }, [isMentor, mentorSearch, mentorStatusFilter, mentorDomainFilter, mentorPage]);

  useEffect(() => {
    loadMentorStudents();
  }, [loadMentorStudents]);

  useEffect(() => {
    setMentorPage(1);
  }, [mentorSearch, mentorStatusFilter, mentorDomainFilter]);

  const openStudentDetail = async (studentId, tab = "profile") => {
    setStudentDetailTab(tab);
    setStudentModalOpen(true);
    setStudentDetailLoading(true);
    setStudentDetail(null);

    try {
      const { data } = await portalService.mentorStudent(studentId);
      setStudentDetail(data.student);
    } catch (err) {
      setToast(err.response?.data?.message || "Unable to open student details.");
      setToastType("error");
      setStudentModalOpen(false);
    } finally {
      setStudentDetailLoading(false);
    }
  };

  // Toggle user active / inactive status
  const handleToggleStatus = async (userRecord) => {
    const newStatus = (userRecord.status === "inactive") ? "approved" : "inactive";
    try {
      await api.put(`/users/${userRecord._id}`, { status: newStatus });
      setToast(
        newStatus === "approved" 
          ? `Intern "${userRecord.name}" is now Active (Access Granted).`
          : `Intern "${userRecord.name}" is now Inactive (Access Blocked).`
      );
      setToastType("info");
      reload();
    } catch (err) {
      setToast(err.response?.data?.message || "Failed to update status.");
      setToastType("error");
    }
  };

  // Accept student application
  const handleApprove = async (userId) => {
    try {
      await api.put(`/users/${userId}`, { status: "approved" });
      setToast("Application accepted! One mail will go to the student: 'Your login credential was accepted.'");
      setToastType("info");
      reload();
    } catch (err) {
      setToast(err.response?.data?.message || "Failed to approve application.");
      setToastType("error");
    }
  };

  // Reject student application
  const handleReject = async (userId) => {
    try {
      await api.put(`/users/${userId}`, { status: "rejected" });
      setToast("Application has been rejected.");
      setToastType("error");
      reload();
    } catch (err) {
      setToast(err.response?.data?.message || "Failed to reject application.");
      setToastType("error");
    }
  };

  // Open edit modal
  const handleEditClick = (student) => {
    setSelectedStudent(student);
    setEditForm({
      name: student.name || "",
      phone: student.phone || "",
      department: student.department || "",
      skills: student.skills?.join(", ") || "",
      assignedMentor: student.assignedMentor || "",
      approvedDate: student.approvedDate || ""
    });
    setEditModalOpen(true);
  };

  // Save student updates
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editForm.name) {
      setToast("Name is required.");
      setToastType("error");
      return;
    }

    try {
      await api.put(`/users/${selectedStudent._id}`, {
        name: editForm.name,
        phone: editForm.phone,
        department: editForm.department,
        skills: editForm.skills,
        assignedMentor: editForm.assignedMentor,
        approvedDate: editForm.approvedDate || null
      });
      setToast(`Details for "${editForm.name}" updated successfully.`);
      setToastType("info");
      setEditModalOpen(false);
      reload();
    } catch (err) {
      setToast(err.response?.data?.message || "Failed to save updates.");
      setToastType("error");
    }
  };

  const findAdminInternship = (student) =>
    adminInternships.find((internship) =>
      String(internship.student?.email || "").toLowerCase() === String(student.email || "").toLowerCase()
    );

  const handleAdminCompleteInternship = async (student) => {
    const internship = findAdminInternship(student);
    if (!internship?._id) {
      setToast("No internship assignment found for this student.");
      setToastType("error");
      return;
    }

    const remarks = window.prompt(`Final remarks for ${student.name}`);
    if (!remarks?.trim()) {
      setToast("Final remarks are required before completion.");
      setToastType("error");
      return;
    }

    const evaluation = window.prompt("Evaluation grade", "A") || "A";
    try {
      await portalService.completeInternship(internship._id, { remarks, evaluation });
      setToast(`${student.name}'s internship was marked completed.`);
      setToastType("info");
      await loadAdminInternships();
      reload();
    } catch (err) {
      setToast(err.response?.data?.message || "Unable to complete internship.");
      setToastType("error");
    }
  };

  if (isMentor) {
    const detail = studentDetail;
    const detailTabs = [
      { id: "profile", label: "Profile", icon: Eye },
      { id: "attendance", label: "Attendance", icon: CalendarCheck },
      { id: "progress", label: "Progress", icon: BarChart3 },
      { id: "reports", label: "Reports", icon: FileSearch }
    ];

    return (
      <main className="space-y-6 px-6 py-8 sm:px-8 bg-slate-50 dark:bg-slate-950 min-h-[calc(100vh-80px)] font-sans select-none transition-colors duration-300">
        <section className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-3xl font-black text-blue-950 dark:text-slate-100 tracking-tight font-sans">
              Manage Students
            </h1>
            <p className="text-sm font-semibold text-slate-400 dark:text-slate-500 mt-1 tracking-wide">
              View assigned interns, progress, attendance, reports, and documents.
            </p>
          </div>

          <button
            onClick={loadMentorStudents}
            className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-xs font-bold text-white hover:bg-blue-700 active:scale-[0.96] shadow-sm shadow-blue-500/10 transition-all self-start lg:self-auto"
          >
            <RefreshCw size={14} className={mentorLoading ? "animate-spin" : ""} />
            Refresh Data
          </button>
        </section>

        <Toast message={toast || mentorError} type={mentorError ? "error" : toastType} />

        <section className="grid gap-4 rounded-3xl border border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-900 p-5 shadow-sm shadow-slate-100/50 dark:shadow-none md:grid-cols-[1fr_180px_180px]">
          <label className="relative">
            <span className="sr-only">Search students</span>
            <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={mentorSearch}
              onChange={(event) => setMentorSearch(event.target.value)}
              placeholder="Search by name, intern ID, email, or phone"
              className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm font-semibold text-slate-700 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
            />
          </label>

          <label>
            <span className="sr-only">Filter by status</span>
            <select
              value={mentorStatusFilter}
              onChange={(event) => setMentorStatusFilter(event.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-600 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
            >
              <option value="">All Statuses</option>
              {mentorFilters.statuses.map((status) => (
                <option key={status} value={status}>{status}</option>
              ))}
            </select>
          </label>

          <label>
            <span className="sr-only">Filter by domain</span>
            <select
              value={mentorDomainFilter}
              onChange={(event) => setMentorDomainFilter(event.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-600 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
            >
              <option value="">All Domains</option>
              {mentorFilters.domains.map((domain) => (
                <option key={domain} value={domain}>{domain}</option>
              ))}
            </select>
          </label>
        </section>

        <section className="rounded-3xl border border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-900 p-6 shadow-sm shadow-slate-100/50 dark:shadow-none transition-colors duration-300">
          <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <UsersRound className="text-blue-600" size={20} />
              <h2 className="text-lg font-black text-slate-800 dark:text-slate-200 font-sans">
                Assigned Students
              </h2>
            </div>
            <span className="text-xs font-extrabold uppercase tracking-widest text-slate-400">
              {mentorPagination.total} student{mentorPagination.total === 1 ? "" : "s"}
            </span>
          </div>

          {mentorLoading ? (
            <div className="grid gap-3">
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="h-16 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
              ))}
            </div>
          ) : mentorStudents.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 py-12 text-center dark:border-slate-800">
              <UsersRound className="mb-3 text-slate-300 dark:text-slate-700" size={36} />
              <p className="text-sm font-extrabold text-slate-500 dark:text-slate-400">No assigned students found</p>
              <p className="mt-1 text-xs font-semibold text-slate-400 dark:text-slate-500">
                Assigned interns will appear here after admin allocation.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-100 dark:border-slate-800">
              <div className="overflow-x-auto">
                <table className="min-w-[1180px] w-full divide-y divide-slate-100 text-sm dark:divide-slate-800">
                  <thead className="bg-slate-50 text-left text-[11px] font-extrabold uppercase tracking-widest text-slate-400 dark:bg-slate-950/70 dark:text-slate-500">
                    <tr>
                      {[
                        "Student Name",
                        "Intern ID",
                        "Domain",
                        "Email",
                        "Phone",
                        "Internship Status",
                        "Progress %",
                        "Assigned Tasks",
                        "Completed Tasks",
                        "Attendance %",
                        "Actions"
                      ].map((header) => (
                        <th key={header} className="px-4 py-3">{header}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {mentorStudents.map((student) => (
                      <tr key={student.id} className="align-top">
                        <td className="px-4 py-4">
                          <button onClick={() => openStudentDetail(student.id, "profile")} className="text-left font-black text-slate-800 hover:text-blue-600 dark:text-slate-100 dark:hover:text-blue-400">
                            {student.name}
                          </button>
                        </td>
                        <td className="px-4 py-4 font-extrabold text-blue-600 dark:text-blue-400">{student.internId || "Pending"}</td>
                        <td className="px-4 py-4 font-bold text-slate-600 dark:text-slate-300">{student.domain || "Not assigned"}</td>
                        <td className="px-4 py-4 font-semibold text-slate-500 dark:text-slate-400">{student.email}</td>
                        <td className="px-4 py-4 font-semibold text-slate-500 dark:text-slate-400">{student.phone || "Not added"}</td>
                        <td className="px-4 py-4">
                          <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-blue-600 dark:bg-blue-950/30 dark:text-blue-300">
                            {student.internshipStatus}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <div className="min-w-28">
                            <div className="mb-1 flex justify-between text-xs font-extrabold text-slate-500 dark:text-slate-400">
                              <span>{student.progress}%</span>
                            </div>
                            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800">
                              <div className={`h-full rounded-full ${progressTone(student.progress)}`} style={{ width: `${student.progress}%` }} />
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 font-black text-slate-700 dark:text-slate-200">{student.tasksAssigned}</td>
                        <td className="px-4 py-4 font-black text-emerald-600 dark:text-emerald-400">{student.completedTasks}</td>
                        <td className="px-4 py-4 font-black text-slate-700 dark:text-slate-200">{student.attendancePercentage}%</td>
                        <td className="px-4 py-4">
                          <div className="flex flex-wrap gap-2">
                            {[
                              ["View Profile", "profile", Eye],
                              ["View Attendance", "attendance", CalendarCheck],
                              ["View Progress", "progress", BarChart3],
                              ["View Reports", "reports", FileSearch]
                            ].map(([label, tab, Icon]) => (
                              <button
                                key={label}
                                onClick={() => openStudentDetail(student.id, tab)}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-extrabold text-slate-600 transition hover:border-blue-200 hover:text-blue-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:text-blue-400"
                              >
                                <Icon size={13} />
                                {label}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs font-bold text-slate-400">
              Page {mentorPagination.page} of {mentorPagination.pages}
            </p>
            <div className="flex gap-2">
              <button
                disabled={mentorPage <= 1}
                onClick={() => setMentorPage((page) => Math.max(page - 1, 1))}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-extrabold text-slate-600 disabled:opacity-40 dark:border-slate-800 dark:text-slate-300"
              >
                <ChevronLeft size={14} />
                Previous
              </button>
              <button
                disabled={mentorPage >= mentorPagination.pages}
                onClick={() => setMentorPage((page) => Math.min(page + 1, mentorPagination.pages))}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-extrabold text-slate-600 disabled:opacity-40 dark:border-slate-800 dark:text-slate-300"
              >
                Next
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </section>

        <Modal
          open={studentModalOpen}
          title={detail ? `${detail.name} - Student Details` : "Student Details"}
          onClose={() => setStudentModalOpen(false)}
        >
          {studentDetailLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="h-12 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
              ))}
            </div>
          ) : detail ? (
            <div className="space-y-5">
              <div className="flex flex-wrap gap-2">
                {detailTabs.map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setStudentDetailTab(tab.id)}
                      className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                        studentDetailTab === tab.id
                          ? "bg-blue-600 text-white"
                          : "bg-slate-100 text-slate-500 hover:text-slate-800 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      <Icon size={14} />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {studentDetailTab === "profile" && (
                <div className="grid gap-5 lg:grid-cols-2">
                  <DetailSection title="Personal Information" items={[
                    ["Name", detail.name],
                    ["Intern ID", detail.internId || "Pending"],
                    ["Email", detail.email],
                    ["Phone", detail.phone || "Not added"],
                    ["College", detail.college || "Not added"],
                    ["Branch", detail.branch || "Not added"],
                    ["Year", detail.year || "Not added"]
                  ]} />
                  <DetailSection title="Internship Information" items={[
                    ["Domain", detail.domain || "Not assigned"],
                    ["Start Date", formatDate(detail.startDate)],
                    ["End Date", formatDate(detail.endDate)],
                    ["Assigned Mentor", detail.assignedMentor],
                    ["Internship Status", detail.internshipStatus]
                  ]} />
                  <DetailSection title="Progress Information" items={[
                    ["Progress Percentage", `${detail.progress}%`],
                    ["Completed Tasks", detail.completedTasks],
                    ["Pending Tasks", detail.pendingTasks],
                    ["Attendance Percentage", `${detail.attendancePercentage}%`],
                    ["Submitted Reports", detail.submittedReports]
                  ]} />
                  <section className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800">
                    <h3 className="mb-3 text-sm font-black text-slate-800 dark:text-slate-200">Documents</h3>
                    <div className="space-y-2">
                      {[
                        ["Resume", detail.documents?.resume],
                        ["Offer Letter", detail.documents?.offerLetter],
                        ["Internship Certificate", detail.documents?.certificate]
                      ].map(([label, doc]) => {
                        const isResume = label === "Resume";
                        const docUrl = doc?.url;
                        const isValidDoc = docUrl && docUrl !== "/uploads/resumes/" && !docUrl.includes("undefined") && !docUrl.includes("null");
                        
                        return (
                          <div key={label} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-950">
                            <span className="text-xs font-extrabold text-slate-500 dark:text-slate-400">{label}</span>
                            {isValidDoc ? (
                              <button 
                                onClick={(e) => handleOpenResume(e, docUrl)} 
                                className="inline-flex items-center gap-1 text-xs font-extrabold text-blue-600 dark:text-blue-400 bg-transparent border-0 cursor-pointer p-0 hover:underline"
                              >
                                Open <ExternalLink size={12} />
                              </button>
                            ) : (
                              <span className={`text-xs font-bold ${isResume ? "text-rose-500" : "text-slate-400"}`}>
                                {isResume ? "Resume Not Uploaded" : "Not available"}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                </div>
              )}

              {studentDetailTab === "attendance" && (
                <CompactList
                  empty="No attendance records found."
                  rows={detail.attendance}
                  render={(record) => (
                    <>
                      <div>
                        <p className="text-sm font-black text-slate-800 dark:text-slate-100">{record.date}</p>
                        <p className="text-xs font-semibold text-slate-400">{record.status}</p>
                      </div>
                      <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                        {record.loginTime ? new Date(record.loginTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "--"}
                        {" - "}
                        {record.logoutTime ? new Date(record.logoutTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "--"}
                      </p>
                    </>
                  )}
                />
              )}

              {studentDetailTab === "progress" && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800">
                    <div className="mb-2 flex justify-between text-sm font-black text-slate-700 dark:text-slate-200">
                      <span>Overall Progress</span>
                      <span>{detail.progress}%</span>
                    </div>
                    <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800">
                      <div className={`h-full rounded-full ${progressTone(detail.progress)}`} style={{ width: `${detail.progress}%` }} />
                    </div>
                  </div>
                  <CompactList
                    empty="No tasks assigned yet."
                    rows={detail.tasks}
                    render={(task) => (
                      <>
                        <div>
                          <p className="text-sm font-black text-slate-800 dark:text-slate-100">{task.title}</p>
                          <p className="text-xs font-semibold text-slate-400">Due {formatDate(task.deadline)}</p>
                        </div>
                        <span className="rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-extrabold uppercase text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                          {task.status}
                        </span>
                      </>
                    )}
                  />
                </div>
              )}

              {studentDetailTab === "reports" && (
                <CompactList
                  empty="No submitted reports found."
                  rows={detail.reports}
                  render={(report) => (
                    <>
                      <div>
                        <p className="text-sm font-black text-slate-800 dark:text-slate-100">{report.workSummary || "Daily report"}</p>
                        <p className="text-xs font-semibold text-slate-400">{formatDate(report.submittedAt)} - {report.hoursWorked} hours</p>
                      </div>
                      <span className="rounded-lg bg-blue-50 px-2 py-1 text-[10px] font-extrabold uppercase text-blue-600 dark:bg-blue-950/30 dark:text-blue-300">
                        {report.status}
                      </span>
                    </>
                  )}
                />
              )}
            </div>
          ) : null}
        </Modal>
      </main>
    );
  }

  // Filter users based on status
  // Active/Inactive are both grouped in "Active Interns" view but tagged with status badges
  const activeInternsList = users.filter(u => u.status === "approved" || u.status === "inactive" || !u.status);
  const pendingApplications = users.filter(u => u.status === "pending");
  const rejectedApplications = users.filter(u => u.status === "rejected");

  return (
    <main className="space-y-6 px-6 py-8 sm:px-8 bg-slate-50 dark:bg-slate-950 min-h-[calc(100vh-80px)] font-sans select-none transition-colors duration-300">
      
      {/* Page Header */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-blue-950 dark:text-slate-100 tracking-tight font-sans">
            Students Management
          </h1>
          <p className="text-sm font-semibold text-slate-400 dark:text-slate-500 mt-1 tracking-wide">
            Add, edit, deactivate students, and accept or reject pending internship applications.
          </p>
        </div>
        
        <button 
          onClick={reload} 
          className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-xs font-bold text-white hover:bg-blue-700 active:scale-[0.96] shadow-sm shadow-blue-500/10 transition-all self-start sm:self-auto"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Refresh Data
        </button>
      </section>

      {/* Toast Notifications */}
      <Toast message={toast || error} type={error ? "error" : toastType} />

      {/* Navigation sub-tabs */}
      <section className="flex bg-white dark:bg-slate-900 p-1 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm self-start inline-flex transition-colors">
        <button
          onClick={() => setActiveTab("active")}
          className={`rounded-xl px-5 py-2.5 text-xs font-extrabold transition-all duration-200 ${
            activeTab === "active"
              ? "bg-blue-600 text-white shadow-sm shadow-blue-500/10"
              : "text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          Active Interns ({activeInternsList.length})
        </button>
        <button
          onClick={() => setActiveTab("pending")}
          className={`rounded-xl px-5 py-2.5 text-xs font-extrabold transition-all duration-200 ${
            activeTab === "pending"
              ? "bg-blue-600 text-white shadow-sm shadow-blue-500/10"
              : "text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          Pending Applications ({pendingApplications.length})
        </button>
        <button
          onClick={() => setActiveTab("rejected")}
          className={`rounded-xl px-5 py-2.5 text-xs font-extrabold transition-all duration-200 ${
            activeTab === "rejected"
              ? "bg-blue-600 text-white shadow-sm shadow-blue-500/10"
              : "text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          Rejected ({rejectedApplications.length})
        </button>
      </section>

      {/* Main Content Card Container */}
      <section className="rounded-3xl border border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-900 p-6 shadow-sm shadow-slate-100/50 dark:shadow-none transition-colors duration-300">
        
        {/* Active Interns Tab */}
        {activeTab === "active" && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <UsersRound className="text-blue-600" size={20} />
              <h2 className="text-lg font-black text-slate-800 dark:text-slate-200 font-sans">Active & Inactive Interns</h2>
            </div>
            
            {loading ? (
              <p className="text-sm font-semibold text-slate-400">Loading registered interns...</p>
            ) : activeInternsList.length === 0 ? (
              <p className="text-sm font-semibold text-slate-400 py-4 text-center">No active interns currently registered.</p>
            ) : (
              <DataTable
                columns={[
                  { key: "name", header: "Name", render: (row) => <span className="font-extrabold text-slate-800 dark:text-slate-200">{row.name}</span> },
                  { key: "internId", header: "Intern ID", render: (row) => <span className="font-extrabold text-blue-600 dark:text-blue-400">{row.internId || "Pending"}</span> },
                  { key: "rollNumber", header: "Roll No.", render: (row) => <span className="font-semibold text-slate-500 dark:text-slate-400">{row.rollNumber || "Not added"}</span> },
                  { key: "email", header: "Email", render: (row) => <span className="font-semibold text-slate-500 dark:text-slate-400">{row.email}</span> },
                  { key: "department", header: "Domain", render: (row) => <span className="font-bold text-slate-600 dark:text-slate-300 capitalize">{row.department || "Not assigned"}</span> },
                  { key: "mentorName", header: "Assigned Mentor", render: (row) => <span className="font-bold text-blue-600 dark:text-blue-400">{row.mentorName || "Unassigned"}</span> },
                  { key: "approvedDate", header: "Approve Date", render: (row) => <span className="font-semibold text-slate-500 dark:text-slate-400">{row.approvedDate ? new Date(row.approvedDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : "Pending"}</span> },
                  { key: "phone", header: "Phone", render: (row) => <span className="font-semibold text-slate-500 dark:text-slate-400">{row.phone || "Not added"}</span> },
                  { 
                    key: "status", 
                    header: "Status", 
                    render: (row) => {
                      const isActive = row.status !== "inactive";
                      return (
                        <span className={`rounded-lg px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide border ${
                          isActive
                            ? "bg-emerald-50 text-emerald-600 border-emerald-100/30 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-800/30"
                            : "bg-rose-50 text-rose-500 border-rose-100/30 dark:bg-rose-950/30 dark:text-rose-400 dark:border-rose-800/30"
                        }`}>
                          {isActive ? "Active" : "Inactive"}
                        </span>
                      );
                    }
                  },
                  {
                    key: "actions",
                    header: "Actions",
                    render: (row) => {
                      const isActive = row.status !== "inactive";
                      const internship = findAdminInternship(row);
                      const isCompleted = internship?.status === "completed";
                      return (
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleToggleStatus(row)}
                            className={`flex items-center justify-center gap-1 rounded-xl font-bold text-xs px-3.5 py-2 shadow-sm transition-all active:scale-95 text-white ${
                              isActive 
                                ? "bg-rose-500 hover:bg-rose-600 shadow-rose-500/10" 
                                : "bg-emerald-500 hover:bg-emerald-600 shadow-emerald-500/10"
                            }`}
                            title={isActive ? "Deactivate User" : "Activate User"}
                          >
                            {isActive ? <Lock size={12} /> : <Unlock size={12} />}
                            {isActive ? "Deactivate" : "Activate"}
                          </button>
                          
                          <button
                            onClick={() => handleViewDetails(row)}
                            className="flex items-center justify-center gap-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 font-bold text-xs px-3.5 py-2 shadow-sm transition-all active:scale-95"
                            title="View Application Details"
                          >
                            <Eye size={12} />
                            Details
                          </button>
                          <button
                            onClick={() => handleEditClick(row)}
                            className="flex items-center justify-center gap-1 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-3.5 py-2 shadow-sm shadow-blue-500/10 transition-all active:scale-95"
                          >
                            <Edit2 size={12} />
                            Edit Details
                          </button>
                          <button
                            onClick={() => openChat({ studentId: row.id || row._id, title: `Chat with ${row.name}` })}
                            className="flex items-center justify-center gap-1 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs px-3.5 py-2 shadow-sm shadow-emerald-500/10 transition-all active:scale-95"
                          >
                            <MessageSquare size={12} />
                            Chat
                          </button>
                          <button
                            onClick={() => handleAdminCompleteInternship(row)}
                            disabled={!internship?._id || isCompleted}
                            className="flex items-center justify-center gap-1 rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-all active:scale-95 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 dark:bg-slate-100 dark:text-slate-900 dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
                            title={isCompleted ? "Internship already completed" : "Mark internship completed"}
                          >
                            <Check size={12} strokeWidth={3} />
                            {isCompleted ? "Completed" : "Complete Internship"}
                          </button>
                        </div>
                      );
                    }
                  }
                ]}
                rows={activeInternsList}
              />
            )}
          </div>
        )}

        {/* Pending Applications Tab */}
        {activeTab === "pending" && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <UsersRound className="text-amber-500" size={20} />
              <h2 className="text-lg font-black text-slate-800 dark:text-slate-200 font-sans">Pending Applications</h2>
            </div>

            {loading ? (
              <p className="text-sm font-semibold text-slate-400">Loading pending applications...</p>
            ) : pendingApplications.length === 0 ? (
              <p className="text-sm font-semibold text-slate-400 py-4 text-center">No pending applications to review.</p>
            ) : (
              <DataTable
                columns={[
                  { key: "name", header: "Name", render: (row) => <span className="font-extrabold text-slate-800 dark:text-slate-200">{row.name}</span> },
                  { key: "email", header: "Email", render: (row) => <span className="font-semibold text-slate-500 dark:text-slate-400">{row.email}</span> },
                  { key: "phone", header: "Phone", render: (row) => <span className="font-semibold text-slate-500 dark:text-slate-400">{row.phone}</span> },
                  { 
                    key: "academic", 
                    header: "Academic Details", 
                    render: (row) => (
                      <div className="text-xs leading-normal">
                        <p className="font-extrabold text-slate-700 dark:text-slate-300">{row.collegeName || "N/A"}</p>
                        <p className="font-semibold text-slate-400 dark:text-slate-500">{row.department} • {row.yearOfStudy || "N/A"}</p>
                      </div>
                    ) 
                  },
                  { key: "department", header: "Domain", render: (row) => <span className="font-bold text-slate-700 dark:text-slate-300 capitalize">{row.department}</span> },
                  { 
                    key: "resumeUrl", 
                    header: "Resume", 
                    render: (row) => {
                      const hasResume = row.resumeUrl && row.resumeUrl !== "/uploads/resumes/" && !row.resumeUrl.includes("undefined") && !row.resumeUrl.includes("null");
                      return hasResume ? (
                        <button
                          onClick={(e) => handleOpenResume(e, row.resumeUrl)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline bg-transparent border-0 cursor-pointer p-0"
                        >
                          <FileText size={14} />
                          View/Download
                        </button>
                      ) : (
                        <span className="text-xs font-bold text-rose-500">Resume Not Uploaded</span>
                      );
                    }
                  },
                  {
                    key: "actions",
                    header: "Actions",
                    render: (row) => (
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleViewDetails(row)}
                          className="flex items-center justify-center gap-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 font-bold text-xs px-3.5 py-2 shadow-sm transition-all active:scale-95"
                          title="View Application Details"
                        >
                          <Eye size={12} />
                          Details
                        </button>
                        <button
                          onClick={() => handleApprove(row._id)}
                          className="flex items-center justify-center gap-1 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs px-3.5 py-2 shadow-sm shadow-emerald-500/10 transition-all active:scale-95"
                        >
                          <Check size={12} strokeWidth={3} />
                          Approve
                        </button>
                        <button
                          onClick={() => handleReject(row._id)}
                          className="flex items-center justify-center gap-1 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs px-3.5 py-2 shadow-sm shadow-rose-500/10 transition-all active:scale-95"
                        >
                          <X size={12} strokeWidth={3} />
                          Reject
                        </button>
                      </div>
                    )
                  }
                ]}
                rows={pendingApplications}
              />
            )}
          </div>
        )}

        {/* Rejected Tab */}
        {activeTab === "rejected" && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <UsersRound className="text-rose-500" size={20} />
              <h2 className="text-lg font-black text-slate-800 dark:text-slate-200 font-sans">Rejected Applications</h2>
            </div>

            {loading ? (
              <p className="text-sm font-semibold text-slate-400">Loading rejected applications...</p>
            ) : rejectedApplications.length === 0 ? (
              <p className="text-sm font-semibold text-slate-400 py-4 text-center">No rejected applications found.</p>
            ) : (
              <DataTable
                columns={[
                  { key: "name", header: "Name", render: (row) => <span className="font-extrabold text-slate-800 dark:text-slate-200">{row.name}</span> },
                  { key: "email", header: "Email", render: (row) => <span className="font-semibold text-slate-500 dark:text-slate-400">{row.email}</span> },
                  { key: "department", header: "Domain Requested", render: (row) => <span className="font-bold text-slate-600 dark:text-slate-300 capitalize">{row.department}</span> },
                  { key: "phone", header: "Phone", render: (row) => <span className="font-semibold text-slate-500 dark:text-slate-400">{row.phone}</span> },
                  {
                    key: "actions",
                    header: "Actions",
                    render: (row) => (
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleViewDetails(row)}
                          className="flex items-center justify-center gap-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 font-bold text-xs px-3 py-2 shadow-sm transition-all active:scale-95"
                          title="View Application Details"
                        >
                          <Eye size={12} />
                          Details
                        </button>
                        <button
                          onClick={() => handleApprove(row._id)}
                          className="flex items-center justify-center gap-1 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-3.5 py-2 shadow-sm transition-all active:scale-95"
                        >
                          Re-evaluate
                        </button>
                      </div>
                    )
                  }
                ]}
                rows={rejectedApplications}
              />
            )}
          </div>
        )}

      </section>

      {/* Edit Student Details Modal */}
      <Modal open={editModalOpen} title="Edit Intern Details" onClose={() => setEditModalOpen(false)}>
        <form onSubmit={handleEditSubmit} className="space-y-4 select-none">
          <FormField label="Full Name" name="name">
            <input
              type="text"
              required
              value={editForm.name}
              onChange={(e) => setEditForm(prev => ({ ...prev, name: e.target.value }))}
              className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:bg-slate-900"
            />
          </FormField>

          <FormField label="Mobile Number" name="phone">
            <input
              type="text"
              value={editForm.phone}
              onChange={(e) => setEditForm(prev => ({ ...prev, phone: e.target.value }))}
              className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:bg-slate-900"
            />
          </FormField>

          <FormField label="Internship Domain" name="department">
            <input
              type="text"
              placeholder="e.g. Web Development"
              value={editForm.department}
              onChange={(e) => setEditForm(prev => ({ ...prev, department: e.target.value }))}
              className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:bg-slate-900 bg-white"
              list="domain-suggestions"
            />
            <datalist id="domain-suggestions">
              <option value="Web Development" />
              <option value="AI & ML" />
              <option value="Data Science" />
              <option value="App Development" />
              <option value="UI UX Design" />
              <option value="Software Development" />
              <option value="Cybersecurity" />
              <option value="Cloud Computing" />
            </datalist>
          </FormField>

          <FormField label="Skills (Comma separated)" name="skills">
            <input
              type="text"
              value={editForm.skills}
              onChange={(e) => setEditForm(prev => ({ ...prev, skills: e.target.value }))}
              placeholder="e.g. React, Node.js, Python"
              className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:bg-slate-900"
            />
          </FormField>

          <FormField label="Assigned Mentor" name="assignedMentor">
            <select
              value={editForm.assignedMentor}
              onChange={(e) => setEditForm(prev => ({ ...prev, assignedMentor: e.target.value }))}
              className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3.5 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 bg-white dark:bg-slate-900"
            >
              <option value="">No Mentor Assigned</option>
              {mentorsList.map((mentor) => (
                <option key={mentor._id} value={mentor._id}>
                  {mentor.fullName} ({mentor.domain || "No specialized domain"})
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Approve Date" name="approvedDate">
            <input
              type="date"
              value={editForm.approvedDate ? editForm.approvedDate.slice(0, 10) : ""}
              onChange={(e) => setEditForm(prev => ({ ...prev, approvedDate: e.target.value }))}
              className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 bg-white dark:bg-slate-900"
            />
          </FormField>

          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 rounded-2xl bg-blue-600 py-3.5 text-sm font-bold text-white hover:bg-blue-700 active:scale-[0.98] transition-all shadow-sm shadow-blue-500/10 mt-6"
          >
            <Save size={16} />
            Save Details
          </button>
        </form>
      </Modal>

      <ChatModal open={chatOpen} onClose={() => setChatOpen(false)} context={chatContext} />

      {/* Application Details Modal */}
      <Modal 
        open={applicationModalOpen} 
        title={selectedApplication ? `${selectedApplication.name} - Application Details` : "Application Details"} 
        onClose={() => setApplicationModalOpen(false)}
      >
        {selectedApplication && (
          <div className="space-y-6 max-h-[75vh] overflow-y-auto pr-2 select-none">
            {/* Grid 1: Personal & Academic Info */}
            <div className="grid gap-5 md:grid-cols-2">
              <DetailSection 
                title="Personal Information" 
                items={[
                  ["Full Name", selectedApplication.name],
                  ["Email Address", selectedApplication.email],
                  ["Mobile Number", selectedApplication.phone || "Not provided"],
                  ["Gender", selectedApplication.gender || "Not provided"]
                ]} 
              />
              <DetailSection 
                title="Academic Information" 
                items={[
                  ["College Name", selectedApplication.collegeName || selectedApplication.college || "Not provided"],
                  ["Roll Number", selectedApplication.rollNumber || "Not provided"],
                  ["Department", selectedApplication.department || "Not provided"],
                  ["Year of Study", selectedApplication.yearOfStudy || selectedApplication.year || "Not provided"],
                  ["Current CGPA", selectedApplication.cgpa !== undefined ? Number(selectedApplication.cgpa).toFixed(2) : "Not provided"]
                ]} 
              />
            </div>

            {/* Emergency Contact */}
            <DetailSection 
              title="Emergency Contact Details" 
              items={[
                ["Contact Name", selectedApplication.emergencyContact?.name || "Not provided"],
                ["Relationship", selectedApplication.emergencyContact?.relationship || "Not provided"],
                ["Mobile Number", selectedApplication.emergencyContact?.phone || "Not provided"],
                ["Alternate Mobile", selectedApplication.emergencyContact?.alternatePhone || "None"]
              ]} 
            />

            {/* Internship Preferences & Professional Links */}
            <div className="grid gap-5 md:grid-cols-2">
              <section className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800 space-y-3">
                <h3 className="text-sm font-black text-slate-800 dark:text-slate-200">Internship Preferences</h3>
                <div className="space-y-2">
                  <div className="flex flex-col gap-1.5 rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-950">
                    <span className="text-[10px] font-black uppercase text-slate-400">Interested Domains</span>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {selectedApplication.interestedDomains && selectedApplication.interestedDomains.length > 0 ? (
                        selectedApplication.interestedDomains.map((dom) => (
                          <span key={dom} className="rounded-lg bg-blue-50 text-blue-700 dark:bg-slate-800 dark:text-slate-200 px-2 py-0.5 text-[10px] font-extrabold border border-blue-100/10">
                            {dom}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{selectedApplication.department || "None"}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex justify-between items-center rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-950">
                    <span className="text-xs font-extrabold text-slate-500 dark:text-slate-400">Internship Mode</span>
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200 capitalize">{selectedApplication.internshipMode || "Not provided"}</span>
                  </div>
                </div>
              </section>

              <section className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800 space-y-3">
                <h3 className="text-sm font-black text-slate-800 dark:text-slate-200">Professional Links & Resume</h3>
                <div className="space-y-2">
                  {[
                    ["LinkedIn", selectedApplication.linkedin, true],
                    ["GitHub", selectedApplication.github, true],
                    ["Portfolio", selectedApplication.portfolioUrl, true],
                    ["Resume", selectedApplication.resumeUrl || selectedApplication.documents?.resume?.url, false]
                  ].map(([label, url, isExternal]) => {
                    const isResume = label === "Resume";
                    const isValidResume = isResume && url && url !== "/uploads/resumes/" && !url.includes("undefined") && !url.includes("null");
                    const showLink = url && (!isResume || isValidResume);
                    
                    return (
                      <div key={label} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-950">
                        <span className="text-xs font-extrabold text-slate-500 dark:text-slate-400">{label}</span>
                        {showLink ? (
                          <a 
                            href={url.startsWith("http") ? url : getAssetUrl(url)} 
                            target="_blank" 
                            rel="noreferrer" 
                            onClick={isResume ? (e) => handleOpenResume(e, url) : undefined}
                            className="inline-flex items-center gap-1 text-xs font-extrabold text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            Open {isExternal ? <ExternalLink size={11} /> : <FileText size={11} />}
                          </a>
                        ) : (
                          <span className={`text-xs font-bold ${isResume ? "text-rose-500" : "text-slate-400"}`}>
                            {isResume ? "Resume Not Uploaded" : "Not provided"}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Skills Details */}
            <section className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800 space-y-3">
              <h3 className="text-sm font-black text-slate-800 dark:text-slate-200">Skills</h3>
              <div className="space-y-3">
                <div>
                  <h4 className="text-[10px] font-black uppercase text-slate-400 mb-1.5">Technical Skills</h4>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedApplication.technicalSkills && selectedApplication.technicalSkills.length > 0 ? (
                      selectedApplication.technicalSkills.map((sk) => (
                        <span key={sk} className="rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400 px-2 py-0.5 text-[10px] font-extrabold border border-emerald-100/10">
                          {sk}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs font-bold text-slate-400">None selected</span>
                    )}
                  </div>
                </div>

                <div>
                  <h4 className="text-[10px] font-black uppercase text-slate-400 mb-1.5">Soft Skills</h4>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedApplication.softSkills && selectedApplication.softSkills.length > 0 ? (
                      selectedApplication.softSkills.map((sk) => (
                        <span key={sk} className="rounded-lg bg-indigo-50 text-indigo-700 dark:bg-indigo-950/20 dark:text-indigo-400 px-2 py-0.5 text-[10px] font-extrabold border border-indigo-100/10">
                          {sk}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs font-bold text-slate-400">None selected</span>
                    )}
                  </div>
                </div>

                <div>
                  <h4 className="text-[10px] font-black uppercase text-slate-400 mb-1.5">Custom Skills</h4>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedApplication.customSkills && selectedApplication.customSkills.length > 0 ? (
                      selectedApplication.customSkills.map((sk) => (
                        <span key={sk} className="rounded-lg bg-amber-50 text-amber-700 dark:bg-amber-950/20 dark:text-amber-400 px-2 py-0.5 text-[10px] font-extrabold border border-amber-100/10">
                          {sk}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs font-bold text-slate-400">None added</span>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* Projects Completed */}
            <section className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800 space-y-3">
              <h3 className="text-sm font-black text-slate-800 dark:text-slate-200">Projects Completed</h3>
              {selectedApplication.projectsCompleted && selectedApplication.projectsCompleted.length > 0 ? (
                <div className="space-y-4">
                  {selectedApplication.projectsCompleted.map((project, idx) => (
                    <div key={idx} className="rounded-xl border border-slate-100 dark:border-slate-850 p-4 bg-slate-50/50 dark:bg-slate-900/10 space-y-2">
                      <div className="flex justify-between items-start">
                        <h4 className="text-sm font-black text-slate-800 dark:text-slate-200">{project.title}</h4>
                        <div className="flex gap-2">
                          {project.githubUrl && (
                            <a href={project.githubUrl} target="_blank" rel="noreferrer" className="text-slate-400 hover:text-slate-800 dark:hover:text-white" title="GitHub Repo">
                              <Github size={14} />
                            </a>
                          )}
                          {project.liveUrl && (
                            <a href={project.liveUrl} target="_blank" rel="noreferrer" className="text-slate-400 hover:text-blue-600 dark:hover:text-blue-400" title="Live Demo">
                              <ExternalLink size={14} />
                            </a>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-450 leading-relaxed font-semibold">{project.description}</p>
                      <div className="pt-1.5 flex flex-wrap gap-1">
                        {project.technologiesUsed && project.technologiesUsed.map((tech) => (
                          <span key={tech} className="rounded-md bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-350 px-2 py-0.5 text-[9px] font-extrabold">
                            {tech}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs font-bold text-slate-400">No portfolio projects submitted.</p>
              )}
            </section>
          </div>
        )}
      </Modal>

      <ChatModal open={chatOpen} onClose={() => setChatOpen(false)} context={chatContext} />

    </main>
  );
};

export default InternManagementPage;
