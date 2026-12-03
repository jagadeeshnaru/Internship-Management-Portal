import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bell,
  BriefcaseBusiness,
  CheckCircle2,
  Edit2,
  Eye,
  GraduationCap,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  Trash2,
  UserCheck,
  UserCog,
  UserMinus,
  UsersRound
} from "lucide-react";
import DashboardCard from "../components/DashboardCard.jsx";
import DataTable from "../components/DataTable.jsx";
import FormField from "../components/FormField.jsx";
import Modal from "../components/Modal.jsx";
import Toast from "../components/Toast.jsx";
import { useAsyncData } from "../hooks/useAsyncData.js";
import { portalService } from "../services/portalService.js";

const domains = ["Web Development", "App Development", "UI UX Design", "Software Development", "AI"];

const emptyForm = {
  fullName: "",
  email: "",
  mobileNumber: "",
  companyName: "",
  designation: "",
  department: "",
  domain: "",
  experience: "",
  status: "active",
  profilePhoto: null,
  password: "mentor@123",
  github: "",
  linkedin: ""
};

const inputClass =
  "w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100";

const MentorManagementPage = () => {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [toast, setToast] = useState("");
  const [toastType, setToastType] = useState("info");
  const [form, setForm] = useState(emptyForm);
  const [credentials, setCredentials] = useState(null);
  const [selectedMentor, setSelectedMentor] = useState(null);
  const [profileActivity, setProfileActivity] = useState([]);
  const [profileOpen, setProfileOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [notifyOpen, setNotifyOpen] = useState(false);
  const [assignmentForm, setAssignmentForm] = useState({
    assignedStudents: [],
    assignedBatches: "",
    assignedCompanies: "",
    assignedDomains: ""
  });
  const [notificationForm, setNotificationForm] = useState({
    title: "Internship update",
    message: "Please check the latest internship updates in your portal."
  });
  const [filters, setFilters] = useState({
    search: "",
    status: "",
    domain: "",
    sort: "dateAdded",
    order: "desc",
    page: 1,
    limit: 8
  });

  const loadMentors = useCallback(async () => (await portalService.mentors(filters)).data, [filters]);
  const loadStats = useCallback(async () => (await portalService.mentorStats()).data.stats, []);
  const loadStudents = useCallback(async () => (await portalService.users("student")).data.users || [], []);
  const { data: mentorData, loading, error, reload } = useAsyncData(loadMentors, { mentors: [], pagination: { page: 1, pages: 1, total: 0 } });
  const { data: stats, reload: reloadStats } = useAsyncData(loadStats, { total: 0, active: 0, inactive: 0, assigned: 0, unassigned: 0 });
  const { data: students } = useAsyncData(loadStudents, []);

  const [studentSearch, setStudentSearch] = useState("");

  const filteredStudents = useMemo(() => {
    if (!studentSearch) return students;
    const searchLower = studentSearch.toLowerCase();
    return students.filter(s => 
      s.name?.toLowerCase().includes(searchLower) || 
      s.email?.toLowerCase().includes(searchLower) || 
      s.department?.toLowerCase().includes(searchLower)
    );
  }, [students, studentSearch]);

  const mentors = mentorData?.mentors || [];
  const pagination = mentorData?.pagination || { page: 1, pages: 1, total: 0 };

  useEffect(() => {
    if (error) {
      setToast(error);
      setToastType("error");
    }
  }, [error]);

  useEffect(() => {
    if (activeTab === "assignments" && mentors.length > 0 && !selectedMentor) {
      const firstMentor = mentors[0];
      setSelectedMentor(firstMentor);
      setAssignmentForm({
        assignedStudents: (firstMentor.assignedStudents || []).map((student) => student._id || student),
        assignedBatches: (firstMentor.assignedBatches || []).join(", "),
        assignedCompanies: (firstMentor.assignedCompanies || []).join(", "),
        assignedDomains: (firstMentor.assignedDomains || []).join(", ")
      });
    }
  }, [activeTab, mentors, selectedMentor]);

  const uniqueDomains = useMemo(() => {
    const mentorDomains = mentors.map((mentor) => mentor.domain).filter(Boolean);
    return Array.from(new Set([...domains, ...mentorDomains]));
  }, [mentors]);

  const refreshAll = () => {
    reload();
    reloadStats();
  };

  const updateForm = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const buildFormData = (source) => {
    const data = new FormData();
    Object.entries(source).forEach(([key, value]) => {
      if (value !== null && value !== undefined) {
        data.append(key, value);
      }
    });
    return data;
  };

  const submitMentor = async (event) => {
    event.preventDefault();
    try {
      const response = selectedMentor && editOpen
        ? await portalService.updateMentor(selectedMentor._id, buildFormData(form))
        : await portalService.createMentor(buildFormData(form));

      if (response.data.credentials) {
        setCredentials(response.data.credentials);
        setToast("Mentor created and login credentials generated.");
      } else {
        setToast("Mentor details updated successfully.");
      }
      setToastType("info");
      setForm(emptyForm);
      setEditOpen(false);
      refreshAll();
      setActiveTab("list");
    } catch (err) {
      setToast(err.response?.data?.message || "Failed to save mentor.");
      setToastType("error");
    }
  };

  const openEdit = (mentor) => {
    setSelectedMentor(mentor);
    setForm({
      fullName: mentor.fullName || "",
      email: mentor.email || "",
      mobileNumber: mentor.mobileNumber || "",
      companyName: mentor.companyName || "",
      designation: mentor.designation || "",
      department: mentor.department || "",
      domain: mentor.domain || "",
      experience: mentor.experience || "",
      status: mentor.status || "active",
      profilePhoto: null,
      password: "",
      github: mentor.user?.github || "",
      linkedin: mentor.user?.linkedin || ""
    });
    setEditOpen(true);
  };

  const openProfile = async (mentor) => {
    setSelectedMentor(mentor);
    setProfileActivity([]);
    setProfileOpen(true);
    try {
      const response = await portalService.mentor(mentor._id);
      setSelectedMentor(response.data.mentor);
      setProfileActivity(response.data.activity || []);
    } catch {
      setProfileActivity([]);
    }
  };

  const openAssignment = (mentor) => {
    setSelectedMentor(mentor);
    setAssignmentForm({
      assignedStudents: (mentor.assignedStudents || []).map((student) => student._id || student),
      assignedBatches: (mentor.assignedBatches || []).join(", "),
      assignedCompanies: (mentor.assignedCompanies || []).join(", "),
      assignedDomains: (mentor.assignedDomains || []).join(", ")
    });
    setActiveTab("assignments");
  };

  const openNotify = (mentor) => {
    setSelectedMentor(mentor);
    setNotificationForm({
      title: "Internship update",
      message: "Please check the latest internship updates in your portal."
    });
    setNotifyOpen(true);
  };

  const deleteMentor = async (mentor) => {
    if (!window.confirm(`Delete mentor "${mentor.fullName}"? Assigned students will be unassigned.`)) return;
    try {
      await portalService.deleteMentor(mentor._id);
      setToast("Mentor deleted successfully.");
      setToastType("info");
      refreshAll();
    } catch (err) {
      setToast(err.response?.data?.message || "Failed to delete mentor.");
      setToastType("error");
    }
  };

  const saveAssignment = async (event) => {
    event.preventDefault();
    try {
      await portalService.assignMentor(selectedMentor._id, assignmentForm);
      setToast("Mentor assignment updated and notification queued.");
      setToastType("info");
      setAssignOpen(false);
      refreshAll();
    } catch (err) {
      setToast(err.response?.data?.message || "Failed to update assignment.");
      setToastType("error");
    }
  };

  const sendNotification = async (event) => {
    event.preventDefault();
    try {
      await portalService.notifyMentor(selectedMentor._id, notificationForm);
      setToast("Notification sent to mentor.");
      setToastType("info");
      setNotifyOpen(false);
      refreshAll();
    } catch (err) {
      setToast(err.response?.data?.message || "Failed to notify mentor.");
      setToastType("error");
    }
  };

  const setFilter = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value, page: field === "page" ? value : 1 }));
  };



  return (
    <main className="space-y-6 px-6 py-8 sm:px-8 bg-slate-50 dark:bg-slate-950 min-h-[calc(100vh-80px)] font-sans select-none transition-colors duration-300">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-black text-blue-950 dark:text-slate-100 tracking-tight">Mentor Management</h1>
          <p className="mt-1 text-sm font-semibold text-slate-400 dark:text-slate-500">
            Manage mentors, assignments, credentials, notifications, and activity history.
          </p>
        </div>
        <button onClick={refreshAll} className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-xs font-bold text-white hover:bg-blue-700 active:scale-[0.96] shadow-sm transition self-start sm:self-auto">
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Refresh Data
        </button>
      </section>

      <Toast message={toast} type={toastType} />

      <section className="inline-flex max-w-full overflow-x-auto rounded-2xl border border-slate-100 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {[
          ["dashboard", "Mentor Dashboard"],
          ["add", "Add Mentor"],
          ["list", "Mentor List"],
          ["assignments", "Mentor Assignment"]
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={`whitespace-nowrap rounded-xl px-5 py-2.5 text-xs font-extrabold transition ${
              activeTab === key ? "bg-blue-600 text-white" : "text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            {label}
          </button>
        ))}
      </section>

      {credentials ? (
        <section className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4 text-sm font-semibold text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
          Auto-generated login credentials: {credentials.email} / {credentials.password}
        </section>
      ) : null}

      {activeTab === "dashboard" && (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <DashboardCard label="Total Mentors" value={stats.total} icon={UsersRound} />
          <DashboardCard label="Active Mentors" value={stats.active} icon={UserCheck} tone="sky" />
          <DashboardCard label="Inactive Mentors" value={stats.inactive} icon={UserMinus} tone="slate" />
          <DashboardCard label="Assigned Mentors" value={stats.assigned} icon={CheckCircle2} tone="accent" />
          <DashboardCard label="Unassigned Mentors" value={stats.unassigned} icon={UserCog} tone="slate" />
        </section>
      )}

      {activeTab === "add" && (
        <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-5 flex items-center gap-2">
            <Plus className="text-blue-600" size={20} />
            <h2 className="text-lg font-black text-slate-800 dark:text-slate-200">Add Mentor</h2>
          </div>
          <MentorForm
            submitLabel="Create Mentor"
            submitMentor={submitMentor}
            form={form}
            updateForm={updateForm}
            uniqueDomains={uniqueDomains}
          />
        </section>
      )}

      {activeTab === "list" && (
        <section className="space-y-5 rounded-3xl border border-slate-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="grid gap-3 lg:grid-cols-[1fr_180px_220px_180px]">
            <div className="relative">
              <Search className="absolute left-3 top-3.5 text-slate-400" size={16} />
              <input
                className={`${inputClass} pl-10`}
                placeholder="Search by name, email, company, domain"
                value={filters.search}
                onChange={(e) => setFilter("search", e.target.value)}
              />
            </div>
            <select className={inputClass} value={filters.status} onChange={(e) => setFilter("status", e.target.value)}>
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            <select className={inputClass} value={filters.domain} onChange={(e) => setFilter("domain", e.target.value)}>
              <option value="">All Domains</option>
              {uniqueDomains.map((domain) => <option key={domain} value={domain}>{domain}</option>)}
            </select>
            <select className={inputClass} value={filters.sort} onChange={(e) => setFilter("sort", e.target.value)}>
              <option value="dateAdded">Date Added</option>
              <option value="name">Name</option>
              <option value="company">Company</option>
            </select>
          </div>

          <DataTable
            rows={mentors}
            emptyMessage={loading ? "Loading mentors..." : "No mentors found."}
            columns={[
              { key: "fullName", header: "Name", render: (row) => <span className="font-extrabold text-slate-800">{row.fullName}</span> },
              { key: "email", header: "Email", render: (row) => <span className="font-semibold text-slate-500">{row.email}</span> },
              { key: "companyName", header: "Company", render: (row) => row.companyName || "Not assigned" },
              { key: "domain", header: "Domain", render: (row) => row.domain || "Not assigned" },
              { key: "assignedStudents", header: "Students", render: (row) => row.assignedStudents?.length || 0 },
              {
                key: "status",
                header: "Status",
                render: (row) => (
                  <span className={`rounded-lg px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide border ${
                    row.status === "active" ? "bg-emerald-50 text-emerald-600 border-emerald-100" : "bg-rose-50 text-rose-500 border-rose-100"
                  }`}>
                    {row.status}
                  </span>
                )
              },
              {
                key: "actions",
                header: "Actions",
                render: (row) => (
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => openProfile(row)} className="rounded-xl bg-slate-100 p-2 text-slate-600 hover:bg-slate-200" title="View Profile"><Eye size={15} /></button>
                    <button onClick={() => openEdit(row)} className="rounded-xl bg-blue-600 p-2 text-white hover:bg-blue-700" title="Edit Mentor"><Edit2 size={15} /></button>
                    <button onClick={() => openAssignment(row)} className="rounded-xl bg-emerald-500 p-2 text-white hover:bg-emerald-600" title="Assign Mentor"><GraduationCap size={15} /></button>
                    <button onClick={() => openNotify(row)} className="rounded-xl bg-amber-500 p-2 text-white hover:bg-amber-600" title="Notify Mentor"><Bell size={15} /></button>
                    <button onClick={() => deleteMentor(row)} className="rounded-xl bg-rose-500 p-2 text-white hover:bg-rose-600" title="Delete Mentor"><Trash2 size={15} /></button>
                  </div>
                )
              }
            ]}
          />

          <div className="flex flex-col gap-3 text-sm font-bold text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <span>Showing {mentors.length} of {pagination.total} mentors</span>
            <div className="flex items-center gap-2">
              <button disabled={filters.page <= 1} onClick={() => setFilter("page", filters.page - 1)} className="rounded-xl border border-slate-200 px-4 py-2 disabled:opacity-40">Previous</button>
              <span>Page {pagination.page} of {pagination.pages}</span>
              <button disabled={filters.page >= pagination.pages} onClick={() => setFilter("page", filters.page + 1)} className="rounded-xl border border-slate-200 px-4 py-2 disabled:opacity-40">Next</button>
            </div>
          </div>
        </section>
      )}

      {activeTab === "assignments" && (
        <section className="grid gap-6 lg:grid-cols-3">
          {/* Mentors Left Panel */}
          <div className="space-y-4 rounded-3xl border border-slate-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-1">
            <h3 className="text-lg font-black text-slate-800 dark:text-slate-200">Select Mentor</h3>
            <div className="space-y-3 overflow-y-auto max-h-[500px] pr-2">
              {mentors.map((mentor) => {
                const isSelected = selectedMentor?._id === mentor._id;
                return (
                  <button
                    key={mentor._id}
                    onClick={() => {
                      setSelectedMentor(mentor);
                      setAssignmentForm({
                        assignedStudents: (mentor.assignedStudents || []).map((student) => student._id || student),
                        assignedBatches: (mentor.assignedBatches || []).join(", "),
                        assignedCompanies: (mentor.assignedCompanies || []).join(", "),
                        assignedDomains: (mentor.assignedDomains || []).join(", ")
                      });
                    }}
                    className={`w-full text-left rounded-2xl p-4 border transition-all ${
                      isSelected
                        ? "border-blue-500 bg-blue-50/50 dark:bg-blue-950/20"
                        : "border-slate-100 hover:border-slate-200 dark:border-slate-800 dark:hover:border-slate-700"
                    }`}
                  >
                    <div className="font-extrabold text-slate-800 dark:text-slate-200">{mentor.fullName}</div>
                    <div className="text-xs font-semibold text-slate-400 mt-0.5">{mentor.domain || "No specialized domain"}</div>
                    <div className="flex items-center gap-2 mt-2">
                      <span className="text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-2 py-0.5 rounded-lg">
                        {mentor.assignedStudents?.length || 0} Students
                      </span>
                      {mentor.companyName && (
                        <span className="text-[10px] font-bold bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded-lg">
                          {mentor.companyName}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Assignment Configuration Right Panel */}
          <div className="space-y-5 rounded-3xl border border-slate-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
            {selectedMentor ? (
              <form onSubmit={saveAssignment} className="space-y-5">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
                  <h3 className="text-lg font-black text-slate-800 dark:text-slate-200">Assignment Profile</h3>
                  <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 mt-0.5">
                    Managing assignments and domains for <strong className="text-blue-600 dark:text-blue-400">{selectedMentor.fullName}</strong>.
                  </p>
                </div>

                <FormField label="Assign Students" name="assignedStudents">
                  <div className="space-y-3 rounded-2xl border border-slate-100 dark:border-slate-800 p-4 bg-slate-50/50 dark:bg-slate-900/40">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="relative flex-1">
                        <Search className="absolute left-3 top-2.5 text-slate-400" size={14} />
                        <input
                          type="text"
                          placeholder="Search students by name, email, domain..."
                          className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs font-semibold outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                          value={studentSearch}
                          onChange={(e) => setStudentSearch(e.target.value)}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const allFilteredIds = filteredStudents.map(s => s._id);
                          const allSelected = allFilteredIds.every(id => assignmentForm.assignedStudents.includes(id));
                          if (allSelected) {
                            setAssignmentForm(prev => ({
                              ...prev,
                              assignedStudents: prev.assignedStudents.filter(id => !allFilteredIds.includes(id))
                            }));
                          } else {
                            setAssignmentForm(prev => ({
                              ...prev,
                              assignedStudents: Array.from(new Set([...prev.assignedStudents, ...allFilteredIds]))
                            }));
                          }
                        }}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-[0.96] transition"
                      >
                        Toggle All Filtered ({filteredStudents.length})
                      </button>
                    </div>

                    <div className="space-y-1.5 overflow-y-auto max-h-56 pr-2">
                      {filteredStudents.map((student) => {
                        const isChecked = assignmentForm.assignedStudents.includes(student._id);
                        return (
                          <label
                            key={student._id}
                            className={`flex items-center gap-3 rounded-xl px-4 py-2.5 border cursor-pointer select-none transition-all ${
                              isChecked
                                ? "border-blue-500 bg-blue-50/30 dark:bg-blue-950/10"
                                : "border-slate-100 bg-white hover:border-slate-200 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-800"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {
                                setAssignmentForm(prev => {
                                  const alreadySelected = prev.assignedStudents.includes(student._id);
                                  return {
                                    ...prev,
                                    assignedStudents: alreadySelected
                                      ? prev.assignedStudents.filter(id => id !== student._id)
                                      : [...prev.assignedStudents, student._id]
                                  };
                                });
                              }}
                              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200 truncate">{student.name}</div>
                              <div className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 truncate">{student.email}</div>
                            </div>
                            {student.department && (
                              <span className="text-[9px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-2 py-0.5 rounded">
                                {student.department}
                              </span>
                            )}
                          </label>
                        );
                      })}
                      {filteredStudents.length === 0 && (
                        <p className="text-xs font-semibold text-slate-400 text-center py-6">No students match your search filter.</p>
                      )}
                    </div>
                  </div>
                </FormField>

                <div className="grid gap-4 md:grid-cols-3">
                  <FormField label="Internship Batches" name="assignedBatches">
                    <input
                      className={inputClass}
                      placeholder="e.g. Batch A, Batch B"
                      value={assignmentForm.assignedBatches}
                      onChange={(e) => setAssignmentForm((prev) => ({ ...prev, assignedBatches: e.target.value }))}
                    />
                  </FormField>
                  <FormField label="Companies" name="assignedCompanies">
                    <input
                      className={inputClass}
                      placeholder="e.g. Mind Merge"
                      value={assignmentForm.assignedCompanies}
                      onChange={(e) => setAssignmentForm((prev) => ({ ...prev, assignedCompanies: e.target.value }))}
                    />
                  </FormField>
                  <FormField label="Internship Domains" name="assignedDomains">
                    <input
                      className={inputClass}
                      placeholder="e.g. Web Dev, AI"
                      value={assignmentForm.assignedDomains}
                      onChange={(e) => setAssignmentForm((prev) => ({ ...prev, assignedDomains: e.target.value }))}
                    />
                  </FormField>
                </div>

                <div className="flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800 pt-4">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white hover:bg-blue-700 active:scale-[0.98] transition-all"
                  >
                    <Save size={16} />
                    Save Assignment Details
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex h-64 flex-col items-center justify-center text-slate-400 dark:text-slate-500">
                <p className="font-semibold text-sm">Please select a mentor to configure assignments.</p>
              </div>
            )}
          </div>
        </section>
      )}

      <Modal open={editOpen} title="Edit Mentor" onClose={() => setEditOpen(false)}>
        <MentorForm
          submitLabel="Save Mentor"
          submitMentor={submitMentor}
          form={form}
          updateForm={updateForm}
          uniqueDomains={uniqueDomains}
        />
      </Modal>

      <Modal open={profileOpen} title="Mentor Profile" onClose={() => setProfileOpen(false)}>
        {selectedMentor ? (
          <div className="space-y-5 text-sm">
            <section className="grid gap-4 md:grid-cols-2">
              <InfoBlock icon={UserCog} title="Personal Information" items={[selectedMentor.mentorId, selectedMentor.fullName, selectedMentor.email, selectedMentor.mobileNumber || "Mobile not added"]} />
              <InfoBlock icon={BriefcaseBusiness} title="Company Details" items={[selectedMentor.companyName || "Company not assigned", selectedMentor.designation || "Designation not added", selectedMentor.department || "Department not added", selectedMentor.domain || "Domain not assigned"]} />
            </section>
            <InfoBlock icon={GraduationCap} title="Assigned Students" items={(selectedMentor.assignedStudents || []).map((student) => `${student.name} - ${student.email}`)} empty="No students assigned" />
            <InfoBlock icon={CheckCircle2} title="Assigned Internship Domains" items={selectedMentor.assignedDomains || []} empty="No domains assigned" />
            <InfoBlock icon={UsersRound} title="Internship Progress Overview" items={[`${selectedMentor.assignedStudents?.length || 0} assigned students`, `${selectedMentor.assignedBatches?.length || 0} batches`, `${selectedMentor.assignedCompanies?.length || 0} companies`]} />
            <InfoBlock
              icon={Bell}
              title="Activity History"
              items={
                profileActivity.length
                  ? profileActivity.map((item) => `${item.message} - ${new Date(item.createdAt).toLocaleString()}`)
                  : [`Created: ${new Date(selectedMentor.createdAt).toLocaleString()}`, `Updated: ${new Date(selectedMentor.updatedAt).toLocaleString()}`]
              }
            />
          </div>
        ) : null}
      </Modal>

      <Modal open={assignOpen} title="Mentor Assignment" onClose={() => setAssignOpen(false)}>
        <form onSubmit={saveAssignment} className="space-y-4">
          <FormField label="Assign Mentor to Students" name="assignedStudents">
            <div className="space-y-3 rounded-2xl border border-slate-100 dark:border-slate-800 p-4 bg-slate-50/50 dark:bg-slate-900/40">
              <div className="flex items-center gap-3 mb-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-2.5 text-slate-400" size={14} />
                  <input
                    type="text"
                    placeholder="Search students by name, email, domain..."
                    className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs font-semibold outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const allFilteredIds = filteredStudents.map(s => s._id);
                    const allSelected = allFilteredIds.every(id => assignmentForm.assignedStudents.includes(id));
                    if (allSelected) {
                      setAssignmentForm(prev => ({
                        ...prev,
                        assignedStudents: prev.assignedStudents.filter(id => !allFilteredIds.includes(id))
                      }));
                    } else {
                      setAssignmentForm(prev => ({
                        ...prev,
                        assignedStudents: Array.from(new Set([...prev.assignedStudents, ...allFilteredIds]))
                      }));
                    }
                  }}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-[0.96] transition"
                >
                  Toggle All Filtered ({filteredStudents.length})
                </button>
              </div>

              <div className="space-y-1.5 overflow-y-auto max-h-56 pr-2">
                {filteredStudents.map((student) => {
                  const isChecked = assignmentForm.assignedStudents.includes(student._id);
                  return (
                    <label
                      key={student._id}
                      className={`flex items-center gap-3 rounded-xl px-4 py-2.5 border cursor-pointer select-none transition-all ${
                        isChecked
                          ? "border-blue-500 bg-blue-50/30 dark:bg-blue-950/10"
                          : "border-slate-100 bg-white hover:border-slate-200 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-800"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {
                          setAssignmentForm(prev => {
                            const alreadySelected = prev.assignedStudents.includes(student._id);
                            return {
                              ...prev,
                              assignedStudents: alreadySelected
                                ? prev.assignedStudents.filter(id => id !== student._id)
                                : [...prev.assignedStudents, student._id]
                            };
                          });
                        }}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200 truncate">{student.name}</div>
                        <div className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 truncate">{student.email}</div>
                      </div>
                      {student.department && (
                        <span className="text-[9px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-2 py-0.5 rounded">
                          {student.department}
                        </span>
                      )}
                    </label>
                  );
                })}
                {filteredStudents.length === 0 && (
                  <p className="text-xs font-semibold text-slate-400 text-center py-6">No students match your search filter.</p>
                )}
              </div>
            </div>
          </FormField>
          <FormField label="Assign Mentor to Internship Batches" name="assignedBatches">
            <input className={inputClass} placeholder="Batch A, Batch B" value={assignmentForm.assignedBatches} onChange={(e) => setAssignmentForm((prev) => ({ ...prev, assignedBatches: e.target.value }))} />
          </FormField>
          <FormField label="Assign Mentor to Companies" name="assignedCompanies">
            <input className={inputClass} placeholder="Mind Merge Soft Tech" value={assignmentForm.assignedCompanies} onChange={(e) => setAssignmentForm((prev) => ({ ...prev, assignedCompanies: e.target.value }))} />
          </FormField>
          <FormField label="Assign Mentor to Domains" name="assignedDomains">
            <input className={inputClass} placeholder="Web Development, AI" value={assignmentForm.assignedDomains} onChange={(e) => setAssignmentForm((prev) => ({ ...prev, assignedDomains: e.target.value }))} />
          </FormField>
          <button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-700">
            <Save size={16} />
            Save Assignment
          </button>
        </form>
      </Modal>

      <Modal open={notifyOpen} title="Notify Mentor" onClose={() => setNotifyOpen(false)}>
        <form onSubmit={sendNotification} className="space-y-4">
          <FormField label="Notification Title" name="notificationTitle">
            <input className={inputClass} value={notificationForm.title} onChange={(e) => setNotificationForm((prev) => ({ ...prev, title: e.target.value }))} />
          </FormField>
          <FormField label="Notification Message" name="notificationMessage">
            <textarea className={`${inputClass} min-h-28`} value={notificationForm.message} onChange={(e) => setNotificationForm((prev) => ({ ...prev, message: e.target.value }))} />
          </FormField>
          <button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-700">
            <Send size={16} />
            Send Notification
          </button>
        </form>
      </Modal>
    </main>
  );
};

const InfoBlock = ({ icon: Icon, title, items, empty = "Not available" }) => (
  <section className="rounded-2xl border border-slate-100 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/40">
    <div className="mb-3 flex items-center gap-2">
      <Icon className="text-blue-600" size={17} />
      <h3 className="font-black text-slate-800 dark:text-slate-100">{title}</h3>
    </div>
    <div className="space-y-2 font-semibold text-slate-500 dark:text-slate-400">
      {items?.length ? items.map((item) => <p key={item}>{item}</p>) : <p>{empty}</p>}
    </div>
  </section>
);

const MentorForm = ({ submitLabel, submitMentor, form, updateForm, uniqueDomains }) => (
  <form onSubmit={submitMentor} className="space-y-5">
    <div className="grid gap-4 md:grid-cols-2">
      <FormField label="Full Name" name="fullName">
        <input className={inputClass} required value={form.fullName} onChange={(e) => updateForm("fullName", e.target.value)} />
      </FormField>
      <FormField label="Email Address" name="email">
        <input className={inputClass} required type="email" value={form.email} onChange={(e) => updateForm("email", e.target.value)} />
      </FormField>
      <FormField label="Mobile Number" name="mobileNumber">
        <input className={inputClass} value={form.mobileNumber} onChange={(e) => updateForm("mobileNumber", e.target.value)} />
      </FormField>
      <FormField label="Company Name" name="companyName">
        <input className={inputClass} value={form.companyName} onChange={(e) => updateForm("companyName", e.target.value)} />
      </FormField>
      <FormField label="Designation" name="designation">
        <input className={inputClass} value={form.designation} onChange={(e) => updateForm("designation", e.target.value)} />
      </FormField>
      <FormField label="Department" name="department">
        <input className={inputClass} value={form.department} onChange={(e) => updateForm("department", e.target.value)} />
      </FormField>
      <FormField label="Domain/Specialization" name="domain">
        <input className={inputClass} value={form.domain} onChange={(e) => updateForm("domain", e.target.value)} placeholder="e.g. Web Development" list="domain-suggestions" />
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
      <FormField label="Experience" name="experience">
        <input className={inputClass} placeholder="e.g. 6 years" value={form.experience} onChange={(e) => updateForm("experience", e.target.value)} />
      </FormField>
      <FormField label="Profile Photo Upload" name="profilePhoto">
        <input className={inputClass} type="file" accept="image/*" onChange={(e) => updateForm("profilePhoto", e.target.files?.[0] || null)} />
      </FormField>
      <FormField label="LinkedIn Profile URL *" name="linkedin">
        <input className={inputClass} required type="url" value={form.linkedin || ""} onChange={(e) => updateForm("linkedin", e.target.value)} placeholder="https://linkedin.com/in/username" />
      </FormField>
      <FormField label="GitHub Profile URL *" name="github">
        <input className={inputClass} required type="url" value={form.github || ""} onChange={(e) => updateForm("github", e.target.value)} placeholder="https://github.com/username" />
      </FormField>
      <FormField label="Login Password" name="password">
        <input className={inputClass} value={form.password} onChange={(e) => updateForm("password", e.target.value)} placeholder="e.g. mentor@123" />
      </FormField>
      <FormField label="Status" name="status">
        <select className={inputClass} value={form.status} onChange={(e) => updateForm("status", e.target.value)}>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </FormField>
    </div>
    <button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-700 active:scale-[0.98] transition">
      <Save size={16} />
      {submitLabel}
    </button>
  </form>
);

export default MentorManagementPage;
