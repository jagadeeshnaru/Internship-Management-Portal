import { useCallback, useState, useEffect } from "react";
import { 
  Award, 
  Download, 
  Search, 
  CheckCircle2, 
  AlertCircle, 
  X, 
  Printer, 
  PenTool, 
  Calendar, 
  Building2, 
  ShieldCheck, 
  FileText, 
  FolderLock
} from "lucide-react";
import { portalService } from "../services/portalService.js";
import { useAuth } from "../context/AuthContext.jsx";
import { getAssetUrl } from "../api/axios.js";
import Toast from "../components/Toast.jsx";

const CertificatesPage = () => {
  const { user } = useAuth();
  const isAdmin = ["admin", "company-admin"].includes(user?.role);
  
  // Navigation tabs
  const [activeTab, setActiveTab] = useState("registry"); // 'registry' | 'issue' | 'verify' | 'approvals'

  // General feedback
  const [toast, setToast] = useState("");
  const [toastType, setToastType] = useState("info");
  const [loading, setLoading] = useState(false);

  // Loaded data
  const [certificates, setCertificates] = useState([]);
  const [students, setStudents] = useState([]);
  const [internships, setInternships] = useState([]);

  // Approvals UI filters and selections
  const [selectedInternshipIds, setSelectedInternshipIds] = useState([]);
  const [approvalsFilter, setApprovalsFilter] = useState("all"); // 'all' | 'now' | 'not-now'
  const [approvalsSearch, setApprovalsSearch] = useState("");
  const [approvalsStatusFilter, setApprovalsStatusFilter] = useState("all"); // 'all' | 'active' | 'completed'

  // Form state for creating a certificate
  const [issueForm, setIssueForm] = useState({
    studentId: "",
    studentName: "",
    domain: "Web Development",
    duration: "8 Weeks",
    grade: "A+",
    signature: "Board of Directors - TalentBridge",
    signatureImage: null,
    issueDate: new Date().toISOString().split("T")[0]
  });
  const [signatureImagePreview, setSignatureImagePreview] = useState("");

  // Verification state
  const [verifyId, setVerifyId] = useState("");
  const [verificationResult, setVerificationResult] = useState(null);
  const [verificationError, setVerificationError] = useState("");

  // Modal active certificate preview
  const [activeModalCert, setActiveModalCert] = useState(null);

  // Load initial data
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      // Get certificates list
      const certRes = await portalService.certificates();
      setCertificates(certRes.data?.certificates || []);

      // If admin, load students and internships lists
      if (isAdmin) {
        const [studentRes, internshipsRes] = await Promise.all([
          portalService.users("student"),
          portalService.getInternships()
        ]);
        setStudents(studentRes.data?.users || []);
        setInternships(internshipsRes.data?.internships || []);
      }
    } catch (error) {
      console.error("Failed to load certificates page data", error);
      setToast("Error loading certificates registry.");
      setToastType("error");
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadData();
    
    // Inject Google Fonts for premium cursive signature and certificate style
    if (!document.getElementById("certificate-fonts")) {
      const link = document.createElement("link");
      link.id = "certificate-fonts";
      link.rel = "stylesheet";
      link.href = "https://fonts.googleapis.com/css2?family=Dancing+Script:wght@600;700&family=Great+Vibes&family=Cinzel:wght@600;700;800&family=Playfair+Display:ital,wght@0,600;1,500&display=swap";
      document.head.appendChild(link);
    }
  }, [loadData]);

  // Handle student dropdown selection
  const handleStudentSelect = (e) => {
    const sId = e.target.value;
    const selectedStudent = students.find(s => s._id === sId);
    setIssueForm(prev => ({
      ...prev,
      studentId: sId,
      studentName: selectedStudent ? selectedStudent.name : ""
    }));
  };

  // Submit new certificate
  const handleIssueCertificate = async (e) => {
    e.preventDefault();
    if (!issueForm.studentId) {
      setToast("Please select a student from the register.");
      setToastType("error");
      return;
    }
    if (!issueForm.studentName.trim()) {
      setToast("Please enter the student's certificate name.");
      setToastType("error");
      return;
    }
    if (!issueForm.signature.trim() && !issueForm.signatureImage) {
      setToast("Please enter a cursive signature name or upload a signature image.");
      setToastType("error");
      return;
    }

    try {
      setLoading(true);
      const formData = new FormData();
      formData.append("studentId", issueForm.studentId);
      formData.append("studentName", issueForm.studentName);
      formData.append("domain", issueForm.domain);
      formData.append("duration", issueForm.duration);
      formData.append("grade", issueForm.grade);
      formData.append("signature", issueForm.signature);
      formData.append("issueDate", issueForm.issueDate);
      if (issueForm.signatureImage) {
        formData.append("signatureImage", issueForm.signatureImage);
      }

      await portalService.createCertificate(formData);
      setToast("Certificate generated & registered successfully.");
      setToastType("info");
      
      // Reset form
      setIssueForm({
        studentId: "",
        studentName: "",
        domain: "Web Development",
        duration: "8 Weeks",
        grade: "A+",
        signature: "Board of Directors - TalentBridge",
        signatureImage: null,
        issueDate: new Date().toISOString().split("T")[0]
      });
      setSignatureImagePreview("");

      // Reload registry and switch back to it
      await loadData();
      setActiveTab("registry");
    } catch (error) {
      console.error("Certificate generation error", error);
      setToast(error.response?.data?.message || "Failed to generate certificate.");
      setToastType("error");
    } finally {
      setLoading(false);
    }
  };

  // Public/Admin verification handler
  const handleVerify = async (e) => {
    e.preventDefault();
    setVerificationResult(null);
    setVerificationError("");

    if (!verifyId.trim()) {
      setVerificationError("Please enter a Certificate ID.");
      return;
    }

    try {
      setLoading(true);
      const res = await portalService.verifyCertificate(verifyId.trim());
      setVerificationResult(res.data?.certificate);
      setToast("Certificate ID verified successfully.");
      setToastType("info");
    } catch (error) {
      console.error("Verification failed", error);
      setVerificationError(error.response?.data?.message || "Invalid Certificate ID. Record not found.");
    } finally {
      setLoading(false);
    }
  };

  // Trigger print logic
  const handlePrint = () => {
    window.print();
  };

  const handleConfirmCompletion = async (id) => {
    try {
      setLoading(true);
      await portalService.completeInternship(id, { remarks: "Internship completed successfully.", evaluation: "A+" });
      setToast("Internship completion confirmed successfully.");
      setToastType("info");
      await loadData();
      setSelectedInternshipIds(prev => prev.filter(selectedId => selectedId !== id));
    } catch (error) {
      console.error(error);
      setToast(error.response?.data?.message || "Failed to confirm completion.");
      setToastType("error");
    } finally {
      setLoading(false);
    }
  };

  const handleRejectCompletion = async (id) => {
    try {
      setLoading(true);
      await portalService.updateInternshipStatus(id, { status: "active" });
      setToast("Internship completion rejected. Status is set back to active.");
      setToastType("info");
      await loadData();
    } catch (error) {
      console.error(error);
      setToast(error.response?.data?.message || "Failed to reject completion.");
      setToastType("error");
    } finally {
      setLoading(false);
    }
  };

  const handleBulkConfirmCompletion = async () => {
    if (selectedInternshipIds.length === 0) return;
    try {
      setLoading(true);
      let successCount = 0;
      for (const id of selectedInternshipIds) {
        try {
          await portalService.completeInternship(id, { remarks: "Internship completed successfully.", evaluation: "A+" });
          successCount++;
        } catch (err) {
          console.error(`Failed to confirm completion for id ${id}`, err);
        }
      }
      setToast(`Bulk confirmed ${successCount} of ${selectedInternshipIds.length} internships.`);
      setToastType("info");
      setSelectedInternshipIds([]);
      await loadData();
    } catch (error) {
      console.error(error);
      setToast("Error confirming bulk completions.");
      setToastType("error");
    } finally {
      setLoading(false);
    }
  };

  // CSS print styling injected dynamically for pixel-perfect landscape PDF download
  const printStyles = `
    @media print {
      /* Hide all sidebars, navbars, buttons, headers */
      body * {
        visibility: hidden !important;
        background: none !important;
      }
      /* Display only the printable container */
      #printable-certificate-outer, #printable-certificate-outer * {
        visibility: visible !important;
      }
      #printable-certificate-outer {
        position: fixed !important;
        left: 0 !important;
        top: 0 !important;
        width: 297mm !important; /* A4 Landscape width */
        height: 210mm !important; /* A4 Landscape height */
        margin: 0 !important;
        padding: 20px !important;
        border: none !important;
        box-shadow: none !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        z-index: 9999999 !important;
        page-break-after: avoid !important;
        page-break-before: avoid !important;
      }
      /* Set landscape page print layout */
      @page {
        size: A4 landscape;
        margin: 0;
      }
    }
  `;

  const filteredInternships = internships.filter((internship) => {
    const studentName = internship.student?.name || "";
    const mentorName = internship.mentor?.name || "";
    const domain = internship.domain || "";
    
    const matchesSearch = studentName.toLowerCase().includes(approvalsSearch.toLowerCase()) ||
                          mentorName.toLowerCase().includes(approvalsSearch.toLowerCase()) ||
                          domain.toLowerCase().includes(approvalsSearch.toLowerCase());

    const matchesStatus = approvalsStatusFilter === "all" || internship.status === approvalsStatusFilter;

    let matchesTimeline = true;
    const endDate = new Date(internship.endDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (approvalsFilter === "now") {
      matchesTimeline = endDate <= today;
    } else if (approvalsFilter === "not-now") {
      matchesTimeline = endDate > today;
    }

    return matchesSearch && matchesStatus && matchesTimeline;
  });

  return (
    <main className="px-6 py-8 sm:px-8 bg-slate-50 dark:bg-slate-950 min-h-[calc(100vh-80px)] transition-all duration-300 select-none">
      <style>{printStyles}</style>
      <Toast message={toast} type={toastType} />

      {/* Header */}
      <section className="mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.25em] text-[#0c4cb4] dark:text-blue-400">
            TALENTBRIDGE
          </p>
          <h1 className="mt-2 text-3xl font-black text-blue-950 dark:text-slate-100 font-sans tracking-tight">
            Certificate Center
          </h1>
          <p className="text-sm font-semibold text-slate-400 dark:text-slate-500 mt-1 tracking-wide">
            Generate, design, print, and verify official TalentBridge internship certifications.
          </p>
        </div>

        {/* Tab Switcher buttons */}
        <div className="flex bg-slate-200/60 dark:bg-slate-900/60 p-1.5 rounded-2xl border border-slate-200/40 dark:border-slate-800/40 shadow-inner max-w-max self-start font-sans">
          <button
            onClick={() => { setActiveTab("registry"); setVerificationResult(null); setVerificationError(""); }}
            className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all duration-300 ${
              activeTab === "registry"
                ? "bg-[#0c4cb4] text-white shadow-md shadow-blue-500/10"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            📜 Certificate Registry
          </button>
          
          {isAdmin && (
            <>
              <button
                onClick={() => { setActiveTab("issue"); setVerificationResult(null); setVerificationError(""); }}
                className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all duration-300 ${
                  activeTab === "issue"
                    ? "bg-[#0c4cb4] text-white shadow-md shadow-blue-500/10"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                ✍️ Issue Certificate
              </button>
              
              <button
                onClick={() => { setActiveTab("approvals"); setVerificationResult(null); setVerificationError(""); }}
                className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all duration-300 ${
                  activeTab === "approvals"
                    ? "bg-[#0c4cb4] text-white shadow-md shadow-blue-500/10"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                ✅ Completion Approvals
              </button>
            </>
          )}

          <button
            onClick={() => { setActiveTab("verify"); setVerificationResult(null); setVerificationError(""); }}
            className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all duration-300 ${
              activeTab === "verify"
                ? "bg-[#0c4cb4] text-white shadow-md shadow-blue-500/10"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            🔍 Verify Authenticity
          </button>
        </div>
      </section>

      {/* Main Tab Views */}
      <section className="mt-6">

        {/* 1. REGISTRY VIEW */}
        {activeTab === "registry" && (
          <div>
            {loading ? (
              <div className="flex flex-col items-center justify-center py-16">
                <div className="h-10 w-10 border-4 border-[#0c4cb4]/30 border-t-[#0c4cb4] animate-spin rounded-full"></div>
                <span className="mt-4 text-sm font-bold text-slate-400">Loading certificate registry...</span>
              </div>
            ) : certificates.length === 0 ? (
              <div className="rounded-3xl border border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-900 p-12 text-center shadow-sm">
                <Award size={48} className="mx-auto text-slate-300 dark:text-slate-700" />
                <h3 className="mt-4 text-lg font-black text-slate-800 dark:text-slate-200">No Certificates Found</h3>
                <p className="mt-2 text-sm font-semibold text-slate-400 dark:text-slate-500 max-w-md mx-auto leading-relaxed">
                  {isAdmin 
                    ? "Start generating authorized student completions by selecting the 'Issue Certificate' tab."
                    : "No certificates have been issued to your student portal account yet."}
                </p>
              </div>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {certificates.map((cert) => {
                  const studentName = cert.studentName || cert.studentId?.name || "Intern";
                  const domain = cert.domain || "Web Development";
                  const grade = cert.grade || "A+";
                  const duration = cert.duration || "8 Weeks";
                  const issueDate = cert.issuedDate ? new Date(cert.issuedDate).toLocaleDateString("en-GB", {
                    day: "numeric", month: "short", year: "numeric"
                  }) : "Date Pending";

                  return (
                    <article 
                      key={cert._id} 
                      className="group rounded-3xl border border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-900 p-6 shadow-sm hover:shadow-md hover:border-blue-100 dark:hover:border-slate-800 transition-all duration-300 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex justify-between items-start mb-4">
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#0c4cb4] dark:text-blue-400">
                            <Award size={20} className="stroke-[2.5]" />
                          </div>
                          <span className="rounded-lg bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 text-[10px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-widest border border-emerald-100/50 dark:border-emerald-800/30">
                            Verified
                          </span>
                        </div>
                        
                        <h3 className="text-lg font-black text-slate-800 dark:text-slate-100 group-hover:text-[#0c4cb4] transition-colors leading-snug">
                          {studentName}
                        </h3>
                        
                        <div className="mt-4 space-y-2 text-xs font-semibold text-slate-400 dark:text-slate-500">
                          <div className="flex justify-between">
                            <span>Domain</span>
                            <span className="font-extrabold text-slate-700 dark:text-slate-300">{domain}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Duration</span>
                            <span className="font-extrabold text-slate-700 dark:text-slate-300">{duration}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Performance</span>
                            <span className="font-extrabold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 px-1.5 py-0.5 rounded">Grade {grade}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Issued On</span>
                            <span className="font-extrabold text-slate-700 dark:text-slate-300">{issueDate}</span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800/80">
                        <button
                          onClick={() => setActiveModalCert(cert)}
                          className="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-800 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-[#0c4cb4] hover:text-white dark:hover:bg-[#0c4cb4] dark:hover:text-white transition-all duration-300 active:scale-[0.98]"
                        >
                          <FileText size={14} />
                          View Certificate
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* COMPLETION APPROVALS VIEW */}
        {activeTab === "approvals" && isAdmin && (
          <div className="space-y-6">
            
            {/* Filter Bar */}
            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-3xl p-6 shadow-sm space-y-4">
              <h2 className="text-lg font-black text-slate-800 dark:text-slate-100 font-sans tracking-tight">
                Internship Completion Requests
              </h2>
              
              <div className="grid gap-4 md:grid-cols-4 items-end">
                {/* Search */}
                <div className="md:col-span-2">
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                    Search Student, Mentor, or Domain
                  </label>
                  <input
                    type="text"
                    value={approvalsSearch}
                    onChange={(e) => setApprovalsSearch(e.target.value)}
                    placeholder="Enter student name, domain, mentor..."
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-semibold text-slate-800 dark:text-slate-200 focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900 outline-none"
                  />
                </div>

                {/* Status Filter */}
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                    Internship Status
                  </label>
                  <select
                    value={approvalsStatusFilter}
                    onChange={(e) => setApprovalsStatusFilter(e.target.value)}
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-bold text-slate-800 dark:text-slate-200 focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900 outline-none"
                  >
                    <option value="all" className="dark:bg-slate-900">All Statuses</option>
                    <option value="assigned" className="dark:bg-slate-900">Assigned</option>
                    <option value="active" className="dark:bg-slate-900">Active</option>
                    <option value="completed" className="dark:bg-slate-900">Completed</option>
                    <option value="on-hold" className="dark:bg-slate-900">On Hold</option>
                  </select>
                </div>

                {/* Timeline Filter */}
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                    Completion Due
                  </label>
                  <select
                    value={approvalsFilter}
                    onChange={(e) => setApprovalsFilter(e.target.value)}
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-bold text-slate-800 dark:text-slate-200 focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900 outline-none"
                  >
                    <option value="all" className="dark:bg-slate-900">All Timelines</option>
                    <option value="now" className="dark:bg-slate-900">Now (Ended)</option>
                    <option value="not-now" className="dark:bg-slate-900">Not Now (Active)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Bulk Action Controls */}
            {selectedInternshipIds.length > 0 && (
              <div className="flex items-center justify-between bg-blue-500/10 border border-blue-500/20 p-4 rounded-3xl text-sm font-bold text-blue-700 dark:text-blue-300">
                <span>Selected {selectedInternshipIds.length} intern(s) for completion</span>
                <button
                  onClick={handleBulkConfirmCompletion}
                  className="rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black px-6 py-2.5 shadow-md active:scale-95 transition-all"
                >
                  ✓ Confirm Selected Completions
                </button>
              </div>
            )}

            {/* Approvals Table */}
            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-3xl shadow-sm overflow-hidden">
              {filteredInternships.length === 0 ? (
                <div className="p-12 text-center text-slate-400 font-semibold">
                  No matching internship records found.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs font-semibold text-slate-500">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-100 dark:border-slate-800/80 text-slate-400 dark:text-slate-500 text-[10px] font-black uppercase tracking-wider">
                        <th className="p-4 w-12 text-center">
                          <input
                            type="checkbox"
                            className="rounded border-slate-300 focus:ring-blue-500"
                            checked={
                              filteredInternships.length > 0 &&
                              filteredInternships.filter(i => i.status !== "completed" && new Date(i.endDate) <= new Date()).every(i => selectedInternshipIds.includes(i._id))
                            }
                            onChange={(e) => {
                              if (e.target.checked) {
                                const today = new Date();
                                today.setHours(0, 0, 0, 0);
                                // Select all eligible rows that are not yet completed and end date has passed
                                const confirmableIds = filteredInternships
                                  .filter(i => i.status !== "completed" && new Date(i.endDate) <= today)
                                  .map(i => i._id);
                                setSelectedInternshipIds(confirmableIds);
                              } else {
                                setSelectedInternshipIds([]);
                              }
                            }}
                          />
                        </th>
                        <th className="p-4">Student</th>
                        <th className="p-4">Domain</th>
                        <th className="p-4">Duration</th>
                        <th className="p-4">End Date</th>
                        <th className="p-4">Mentor</th>
                        <th className="p-4">Authority / Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-850">
                      {filteredInternships.map((internship) => {
                        const isCompleted = internship.status === "completed";
                        const endDate = new Date(internship.endDate);
                        const today = new Date();
                        today.setHours(0, 0, 0, 0);
                        const isEndDatePassed = endDate <= today;
                        const isSelected = selectedInternshipIds.includes(internship._id);
                        
                        return (
                          <tr 
                            key={internship._id}
                            className={`hover:bg-slate-50/50 dark:hover:bg-slate-950/20 transition-colors ${
                              isCompleted ? "opacity-75" : ""
                            }`}
                          >
                            <td className="p-4 w-12 text-center">
                              {!isCompleted && (
                                <input
                                  type="checkbox"
                                  disabled={!isEndDatePassed}
                                  className={`rounded border-slate-300 focus:ring-blue-500 ${
                                    !isEndDatePassed ? "cursor-not-allowed opacity-50" : ""
                                  }`}
                                  checked={isSelected}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setSelectedInternshipIds(prev => [...prev, internship._id]);
                                    } else {
                                      setSelectedInternshipIds(prev => prev.filter(id => id !== internship._id));
                                    }
                                  }}
                                />
                              )}
                            </td>
                            <td className="p-4">
                              <span className="block text-sm font-black text-slate-800 dark:text-slate-100">
                                {internship.student?.name || "Unassigned"}
                              </span>
                              <span className="block text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                                {internship.student?.email}
                              </span>
                            </td>
                            <td className="p-4">
                              <span className="rounded bg-blue-50 dark:bg-blue-950/30 px-1.5 py-0.5 text-[10px] font-bold text-blue-600 dark:text-blue-400 border border-blue-100/50 dark:border-blue-900/40">
                                {internship.domain}
                              </span>
                            </td>
                            <td className="p-4 text-slate-700 dark:text-slate-300">
                              {internship.duration}
                            </td>
                            <td className="p-4 font-mono text-slate-700 dark:text-slate-300">
                              {new Date(internship.endDate).toLocaleDateString("en-GB", {
                                day: "numeric", month: "short", year: "numeric"
                              })}
                            </td>
                            <td className="p-4 text-slate-700 dark:text-slate-300">
                              {internship.mentor?.name || "No mentor assigned"}
                            </td>
                            <td className="p-4">
                              {isCompleted ? (
                                <div className="space-y-1">
                                  <span className="inline-flex rounded-lg bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 text-[10px] font-black text-emerald-600 dark:text-emerald-400 border border-emerald-100/50 dark:border-emerald-800/30">
                                    Completed
                                  </span>
                                  {internship.completedBy && (
                                    <span className="block text-[10px] text-slate-400 dark:text-slate-500 font-bold">
                                      Approved by: {internship.completedByRole === "mentor" ? "Mentor" : "Admin"} ({internship.completedBy.name})
                                    </span>
                                  )}
                                </div>
                              ) : (isEndDatePassed || internship.status === "pending-completion") ? (
                                <div className="flex flex-col gap-1">
                                  {internship.status === "pending-completion" && (
                                    <span className="inline-flex rounded-lg bg-amber-50 dark:bg-amber-950/20 px-2 py-0.5 text-[10px] font-black text-amber-600 dark:text-amber-400 border border-amber-100/50 dark:border-amber-900/30 w-max mb-1">
                                      Pending Approval ({internship.completedBy?.name || "Mentor"})
                                    </span>
                                  )}
                                  <div className="flex gap-2">
                                    <button
                                      disabled={!isEndDatePassed}
                                      onClick={() => handleConfirmCompletion(internship._id)}
                                      className={`px-3 py-1.5 rounded-xl font-bold transition-all shadow-sm ${
                                        isEndDatePassed
                                          ? "bg-emerald-600 hover:bg-emerald-700 text-white active:scale-95"
                                          : "bg-slate-200 text-slate-450 dark:bg-slate-800 dark:text-slate-500 cursor-not-allowed opacity-60"
                                      }`}
                                    >
                                      Confirm
                                    </button>
                                    <button
                                      onClick={() => handleRejectCompletion(internship._id)}
                                      className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold transition-colors shadow-sm active:scale-95"
                                    >
                                      Reject
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <span className="inline-flex rounded-lg bg-blue-50 dark:bg-blue-950/20 px-2 py-0.5 text-[10px] font-black text-[#0c4cb4] dark:text-blue-400 border border-blue-100/50 dark:border-blue-900/30">
                                  Ongoing
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

          </div>
        )}

        {/* 2. ISSUE NEW CERTIFICATE VIEW */}
        {activeTab === "issue" && isAdmin && (
          <div className="grid gap-8 lg:grid-cols-12 items-start">
            
            {/* Form Column */}
            <form 
              onSubmit={handleIssueCertificate}
              className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-3xl p-6 shadow-sm space-y-5"
            >
              <h2 className="text-lg font-black text-slate-800 dark:text-slate-100 flex items-center gap-2 border-b border-slate-100 dark:border-slate-800/80 pb-3">
                <PenTool size={18} className="text-[#0c4cb4]" />
                Certificate Details
              </h2>

              {/* Student Selection from Registry */}
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                  Select Intern from Database
                </label>
                <select
                  value={issueForm.studentId}
                  onChange={handleStudentSelect}
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-bold text-slate-800 dark:text-slate-200 focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900 outline-none"
                  required
                >
                  <option value="" className="text-slate-400 dark:bg-slate-900">-- Choose Approved Student --</option>
                  {students.map(s => (
                    <option key={s._id} value={s._id} className="dark:bg-slate-900">
                      {s.name} ({s.email})
                    </option>
                  ))}
                </select>
              </div>

              {/* Custom Student Name for Certificate display */}
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                  Certificate Student Name
                </label>
                <input
                  type="text"
                  value={issueForm.studentName}
                  onChange={(e) => setIssueForm(prev => ({ ...prev, studentName: e.target.value }))}
                  placeholder="Enter full name exactly as it should print"
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-semibold text-slate-800 dark:text-slate-200 focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900 outline-none"
                  required
                />
              </div>

              {/* Grid elements */}
              <div className="grid gap-4 grid-cols-2">
                {/* Domain Select */}
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                    Internship Domain
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Web Development"
                    value={issueForm.domain}
                    onChange={(e) => setIssueForm(prev => ({ ...prev, domain: e.target.value }))}
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-bold text-slate-800 dark:text-slate-200 focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900 outline-none"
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
                </div>

                {/* Grade */}
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                    Performance Grade
                  </label>
                  <select
                    value={issueForm.grade}
                    onChange={(e) => setIssueForm(prev => ({ ...prev, grade: e.target.value }))}
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-bold text-slate-800 dark:text-slate-200 focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900 outline-none"
                  >
                    {["O (Outstanding)", "A+", "A", "B+", "B"].map((g, idx) => (
                      <option key={idx} value={g.charAt(0) === 'O' ? 'O' : g} className="dark:bg-slate-900">{g}</option>
                    ))}
                  </select>
                </div>

                {/* Duration */}
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                    Duration
                  </label>
                  <input
                    type="text"
                    value={issueForm.duration}
                    onChange={(e) => setIssueForm(prev => ({ ...prev, duration: e.target.value }))}
                    placeholder="e.g. 8 Weeks, 3 Months"
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-semibold text-slate-800 dark:text-slate-200 focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900 outline-none"
                    required
                  />
                </div>

                {/* Issue Date */}
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                    Issue Date
                  </label>
                  <input
                    type="date"
                    value={issueForm.issueDate}
                    onChange={(e) => setIssueForm(prev => ({ ...prev, issueDate: e.target.value }))}
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-semibold text-slate-800 dark:text-slate-200 focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900 outline-none"
                    required
                  />
                </div>
              </div>

              {/* Digital Signature */}
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                    Authorized Digital Signature (Cursive Signature Name) (Optional if image provided)
                  </label>
                  <input
                    type="text"
                    value={issueForm.signature}
                    onChange={(e) => setIssueForm(prev => ({ ...prev, signature: e.target.value }))}
                    placeholder="Board of Directors - TalentBridge"
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 py-3 text-sm font-semibold text-slate-800 dark:text-slate-200 focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                    Authorized Signature Image (Optional)
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="file"
                      accept="image/*"
                      id="signature-image-upload"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setIssueForm(prev => ({ ...prev, signatureImage: file }));
                          setSignatureImagePreview(URL.createObjectURL(file));
                        } else {
                          setIssueForm(prev => ({ ...prev, signatureImage: null }));
                          setSignatureImagePreview("");
                        }
                      }}
                      className="hidden"
                    />
                    <label
                      htmlFor="signature-image-upload"
                      className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-transparent px-4 py-3 text-xs font-bold text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
                    >
                      <span>Choose Signature Image</span>
                    </label>
                    {signatureImagePreview && (
                      <div className="relative h-12 w-20 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-950 p-1 flex items-center justify-center">
                        <img
                          src={signatureImagePreview}
                          alt="Signature Preview"
                          className="max-h-full max-w-full object-contain"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm("Are you sure you want to remove the uploaded signature image?")) {
                              setIssueForm(prev => ({ ...prev, signatureImage: null }));
                              setSignatureImagePreview("");
                              const fileInput = document.getElementById("signature-image-upload");
                              if (fileInput) fileInput.value = "";
                            }
                          }}
                          className="absolute -right-2 -top-2 rounded-full bg-red-500 p-0.5 text-white hover:bg-red-600 shadow"
                        >
                          <X size={10} />
                        </button>
                      </div>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">
                    If provided, this image will replace the cursive name on the certificate.
                  </p>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#0c4cb4] hover:bg-blue-700 py-3.5 text-sm font-black text-white shadow-md shadow-blue-500/10 active:scale-[0.98] transition-all duration-300 disabled:opacity-50"
              >
                <Award size={18} />
                {loading ? "Generating..." : "Generate and Issue Certificate"}
              </button>
            </form>

            {/* Preview Column (Live updating!) */}
            <div className="lg:col-span-7 space-y-4">
              <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 dark:text-slate-500">
                Live Certificate Preview (Real-time)
              </h3>
              
              {/* Certificate Template Card */}
              <div 
                className="w-full aspect-[1.414/1] rounded-3xl bg-slate-900 text-white relative flex flex-col justify-between overflow-hidden shadow-2xl border-4 border-slate-950 p-6 select-none bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-blue-950/70 via-slate-900 to-slate-950"
                style={{ contentVisibility: "auto" }}
              >
                {/* Gold/Orange Border Frame */}
                <div className="absolute inset-4 rounded-2xl border-2 border-dashed border-[#ff6600]/30 pointer-events-none"></div>
                <div className="absolute inset-5 rounded-2xl border border-double border-[#ff6600]/15 pointer-events-none"></div>

                {/* Top Seal Header */}
                <div className="flex items-center justify-between z-10 px-4">
                  <div className="flex items-center gap-2">
                    {/* TB Branded Circle Badge Icon */}
                    <div className="h-10 w-10 rounded-full bg-gradient-to-br from-[#0c4cb4] to-blue-600 flex items-center justify-center border-2 border-[#ff6600]/50 shadow-lg shadow-blue-950/50">
                      <span className="text-[11px] font-black text-white leading-none font-serif">TB</span>
                    </div>
                    <div>
                      <span className="block text-xs font-black tracking-widest text-white uppercase font-sans">TALENT</span>
                      <span className="block text-[8px] font-extrabold tracking-widest text-[#ff6600] uppercase font-sans -mt-0.5">BRIDGE</span>
                    </div>
                  </div>
                  
                  {/* Ribbon Seal Decoration */}
                  <div className="flex flex-col items-center">
                    <div className="h-8 w-8 rounded-full bg-gradient-to-tr from-amber-500 to-yellow-300 flex items-center justify-center border border-amber-300 shadow-md">
                      <ShieldCheck size={14} className="text-amber-950" />
                    </div>
                  </div>
                </div>

                {/* Main Certificate Content text */}
                <div className="text-center z-10 my-auto px-6">
                  <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-[#ff6600]">
                    Certificate of Internship Completion
                  </h4>
                  <p className="text-[8px] font-medium text-slate-400 italic mt-1 font-serif">
                    This is proudly presented to
                  </p>
                  
                  {/* Student Name */}
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1.5 font-serif border-b border-slate-800/80 pb-1 max-w-md mx-auto">
                    {issueForm.studentName || "Johnathan Doe"}
                  </h2>
                  
                  {/* Body description */}
                  <p className="text-[8px] sm:text-[10px] font-semibold text-slate-300 leading-relaxed max-w-xl mx-auto mt-2 font-serif">
                    for outstanding commitment, professional capability, and successful completion of their internship program in the domain of <span className="text-white font-black">{issueForm.domain}</span> for a duration of <span className="text-white font-black">{issueForm.duration}</span> with an overall performance evaluation grade of <span className="text-[#ff6600] font-black">"{issueForm.grade}"</span>.
                  </p>
                </div>

                {/* Footer signatures & ID details */}
                <div className="flex justify-between items-end px-4 mt-auto">
                  <div className="text-left">
                    <span className="block text-[7px] font-extrabold text-slate-500 uppercase tracking-widest leading-none">
                      REGISTRATION ID
                    </span>
                    <span className="block text-[9px] font-extrabold text-slate-300 mt-1 uppercase tracking-wider font-mono">
                      TB-{new Date(issueForm.issueDate).getFullYear()}-XXXX
                    </span>
                  </div>

                  {/* Digital Signature rendering */}
                  <div className="text-center min-w-[120px] flex flex-col items-center justify-end h-12">
                    {/* Render Signature Image or Typed Digital Cursive signature */}
                    {signatureImagePreview ? (
                      <img 
                        src={signatureImagePreview} 
                        alt="Signature" 
                        className="max-h-8 max-w-[120px] object-contain mb-0.5" 
                        style={{
                          filter: "invert(1) contrast(2) sepia(1) saturate(8) hue-rotate(350deg) brightness(1.2)",
                          mixBlendMode: "screen"
                        }}
                      />
                    ) : (
                      <span 
                        className="block text-lg text-amber-400 font-bold mb-0.5"
                        style={{ fontFamily: "'Dancing Script', 'Great Vibes', cursive" }}
                      >
                        {issueForm.signature || "Board Signature"}
                      </span>
                    )}
                    <div className="w-24 border-t border-slate-700 mx-auto my-0.5"></div>
                    <span className="block text-[7px] font-black text-slate-500 uppercase tracking-widest leading-none">
                      AUTHORIZED SIGNATORY
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="block text-[7px] font-extrabold text-slate-500 uppercase tracking-widest leading-none">
                      DATE OF ISSUANCE
                    </span>
                    <span className="block text-[9px] font-extrabold text-slate-300 mt-1 uppercase tracking-wide font-sans">
                      {new Date(issueForm.issueDate).toLocaleDateString("en-GB", {
                        day: "numeric", month: "short", year: "numeric"
                      })}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex gap-2 items-center text-xs font-semibold text-amber-600 dark:text-amber-500 bg-amber-500/10 p-3.5 rounded-2xl border border-amber-500/20">
                <AlertCircle size={16} className="shrink-0" />
                <p>
                  This live preview represents exactly how the certificate prints or downloads. Complete information before issuing.
                </p>
              </div>
            </div>

          </div>
        )}

        {/* 3. VERIFY AUTHENTICITY VIEW */}
        {activeTab === "verify" && (
          <div className="max-w-3xl mx-auto space-y-6">
            
            {/* Search Input Box */}
            <form 
              onSubmit={handleVerify}
              className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-3xl p-6 shadow-sm"
            >
              <h2 className="text-base font-black text-slate-800 dark:text-slate-100 flex items-center gap-2 mb-4 font-sans">
                <ShieldCheck size={18} className="text-[#0c4cb4]" />
                TalentBridge Credentials Verification Ledger
              </h2>
              <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 mb-6">
                Employers, academic boards, and coordinators can authenticate any TalentBridge certification by entering its unique 24-character ID.
              </p>

              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={verifyId}
                    onChange={(e) => setVerifyId(e.target.value)}
                    placeholder="Enter Certificate Registration ID (e.g. 64e2978ff7669b2d8c901abc)"
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-transparent pl-12 pr-4 py-3.5 text-sm font-extrabold text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900 outline-none tracking-wide"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-2xl bg-[#0c4cb4] hover:bg-blue-700 px-6 py-3.5 text-xs font-black text-white shadow-md shadow-blue-500/10 active:scale-[0.98] transition-all duration-300 shrink-0"
                >
                  {loading ? "Verifying..." : "Validate Credentials"}
                </button>
              </div>
            </form>

            {/* Verification Result Dashboard */}
            {verificationResult && (
              <article className="rounded-3xl border-2 border-emerald-500/20 bg-emerald-500/5 dark:bg-emerald-950/10 p-6 space-y-6 shadow-sm border-dashed">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-200/50">
                      <CheckCircle2 size={24} className="stroke-[2.5]" />
                    </div>
                    <div>
                      <span className="rounded-lg bg-emerald-100 dark:bg-emerald-950/40 px-2 py-0.5 text-[9px] font-black text-emerald-700 dark:text-emerald-400 uppercase tracking-widest leading-none border border-emerald-200/40">
                        OFFICIALLY VERIFIED RECORD
                      </span>
                      <h3 className="text-lg font-black text-slate-800 dark:text-slate-100 mt-1 font-sans">
                        TalentBridge Internship Record
                      </h3>
                    </div>
                  </div>

                  <button
                    onClick={() => setActiveModalCert(verificationResult)}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-black text-white shadow-sm transition-all duration-300 self-start sm:self-center"
                  >
                    <FileText size={13} />
                    View Certificate Frame
                  </button>
                </div>

                {/* Details Table */}
                <div className="grid gap-4 sm:grid-cols-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 p-5">
                  <div className="space-y-1">
                    <span className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Student / Intern Name</span>
                    <p className="text-sm font-extrabold text-slate-800 dark:text-slate-200">{verificationResult.studentName || verificationResult.studentId?.name || "Intern"}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Internship Domain</span>
                    <p className="text-sm font-extrabold text-slate-800 dark:text-slate-200">{verificationResult.domain || "Web Development"}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Internship Duration</span>
                    <p className="text-sm font-extrabold text-slate-800 dark:text-slate-200">{verificationResult.duration || "8 Weeks"}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Performance Grade</span>
                    <p className="text-sm font-extrabold text-blue-600 dark:text-blue-400">{verificationResult.grade || "A+"}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Official Issuance Date</span>
                    <p className="text-sm font-extrabold text-slate-800 dark:text-slate-200">
                      {verificationResult.issuedDate ? new Date(verificationResult.issuedDate).toLocaleDateString("en-GB", {
                        day: "numeric", month: "short", year: "numeric"
                      }) : "Not specified"}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Unique Certificate ID</span>
                    <p className="text-xs font-extrabold text-slate-600 dark:text-slate-300 font-mono select-all">{verificationResult._id}</p>
                  </div>
                </div>
              </article>
            )}

            {/* Verification Fail Panel */}
            {verificationError && (
              <article className="rounded-3xl border border-red-200/50 bg-red-500/5 p-6 flex items-start gap-4 shadow-sm">
                <div className="h-9 w-9 rounded-xl bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                  <AlertCircle size={20} className="stroke-[2.5]" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-red-800 dark:text-red-300">Credentials Validation Failed</h4>
                  <p className="mt-1.5 text-xs font-semibold text-red-700/80 dark:text-red-400/80 leading-relaxed">
                    {verificationError}. No matching internship record could be located in our ledger database. Check the ID string format or contact coordinates registry.
                  </p>
                </div>
              </article>
            )}

          </div>
        )}

      </section>

      {/* 4. MODAL CERTIFICATE PRINT & PREVIEW OVERLAY */}
      {activeModalCert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm select-none">
          <div className="w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl relative space-y-6">
            
            {/* Modal Controls Bar */}
            <div className="flex justify-between items-center border-b border-slate-800 pb-4">
              <h3 className="text-sm font-black text-slate-200 uppercase tracking-wider flex items-center gap-2">
                <Award size={16} className="text-[#ff6600]" />
                Certificate Viewer
              </h3>

              <div className="flex items-center gap-3">
                {/* Print/Save PDF Button */}
                <button
                  onClick={handlePrint}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-[#0c4cb4] hover:bg-blue-700 px-4 py-2 text-xs font-black text-white shadow-md shadow-blue-500/10 transition-all duration-300 active:scale-[0.98]"
                >
                  <Printer size={13} />
                  Download/Print PDF
                </button>
                
                {/* Close Button */}
                <button
                  onClick={() => setActiveModalCert(null)}
                  className="h-8 w-8 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-slate-200 transition-colors"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Printable Container wrapper */}
            <div id="printable-certificate-outer" className="w-full overflow-x-auto flex justify-start md:justify-center py-4 bg-slate-950/30 rounded-2xl border border-slate-855">
              <div 
                id="printable-certificate-card"
                className="w-full min-w-[650px] md:min-w-[700px] max-w-[850px] aspect-[1.414/1] mx-auto rounded-2xl bg-slate-950 text-white relative flex flex-col justify-between overflow-hidden shadow-2xl border-[3px] border-[#0c4cb4] p-8 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-blue-950/90 via-slate-950 to-black select-none"
              >
                {/* Gold Frame border */}
                <div className="absolute inset-4 rounded-xl border-2 border-dashed border-[#ff6600]/25 pointer-events-none"></div>
                <div className="absolute inset-5 rounded-xl border border-double border-[#ff6600]/10 pointer-events-none"></div>

                {/* Logo & Seal */}
                <div className="flex items-center justify-between z-10 px-4">
                  <div className="flex items-center gap-2">
                    <div className="h-10 w-10 rounded-full bg-gradient-to-br from-[#0c4cb4] to-blue-600 flex items-center justify-center border border-[#ff6600]/40">
                      <span className="text-xs font-black tracking-widest leading-none font-serif text-white">TB</span>
                    </div>
                    <div>
                      <span className="block text-xs font-black tracking-widest text-white uppercase font-sans">TALENT</span>
                      <span className="block text-[8px] font-extrabold tracking-widest text-[#ff6600] uppercase font-sans -mt-0.5">BRIDGE</span>
                    </div>
                  </div>

                  <div className="flex flex-col items-center">
                    <div className="h-9 w-9 rounded-full bg-gradient-to-tr from-amber-500 to-yellow-300 flex items-center justify-center border border-amber-300 shadow-md">
                      <ShieldCheck size={16} className="text-amber-950" />
                    </div>
                  </div>
                </div>

                {/* Text body */}
                <div className="text-center z-10 my-auto px-6">
                  <h4 className="text-[10px] font-black uppercase tracking-[0.25em] text-[#ff6600]">
                    Certificate of Internship Completion
                  </h4>
                  <p className="text-[8px] font-semibold text-slate-400 italic mt-1 font-serif">
                    This is proudly presented to
                  </p>
                  
                  {/* Name */}
                  <h2 className="text-3xl font-extrabold tracking-tight text-white mt-2 font-serif border-b border-slate-800 pb-1 max-w-lg mx-auto">
                    {activeModalCert.studentName || activeModalCert.studentId?.name || "Intern"}
                  </h2>
                  
                  {/* Details summary */}
                  <p className="text-[10px] font-semibold text-slate-300 leading-relaxed max-w-xl mx-auto mt-3 font-serif">
                    for outstanding commitment, professional capability, and successful completion of their internship program in the domain of <span className="text-white font-black">{activeModalCert.domain || "Web Development"}</span> for a duration of <span className="text-white font-black">{activeModalCert.duration || "8 Weeks"}</span> with an overall performance evaluation grade of <span className="text-[#ff6600] font-black">"{activeModalCert.grade || "A+"}"</span>.
                  </p>
                </div>

                {/* Signatures & details */}
                <div className="flex justify-between items-end px-4 mt-auto">
                  <div className="text-left">
                    <span className="block text-[7px] font-extrabold text-slate-500 uppercase tracking-widest leading-none">
                      REGISTRATION ID
                    </span>
                    <span className="block text-[8px] font-extrabold text-slate-300 mt-1 uppercase tracking-wider font-mono">
                      {activeModalCert._id}
                    </span>
                  </div>

                  <div className="text-center min-w-[120px] flex flex-col items-center justify-end h-12">
                    {activeModalCert.signatureImage ? (
                      <img 
                        src={getAssetUrl(activeModalCert.signatureImage)} 
                        alt="Signature" 
                        className="max-h-8 max-w-[120px] object-contain mb-0.5" 
                        style={{
                          filter: "invert(1) contrast(2) sepia(1) saturate(8) hue-rotate(350deg) brightness(1.2)",
                          mixBlendMode: "screen"
                        }}
                      />
                    ) : (
                      <span 
                        className="block text-xl text-amber-400 font-bold mb-0.5"
                        style={{ fontFamily: "'Dancing Script', 'Great Vibes', cursive" }}
                      >
                        {activeModalCert.signature || "Board of Directors"}
                      </span>
                    )}
                    <div className="w-24 border-t border-slate-700 mx-auto my-0.5"></div>
                    <span className="block text-[7px] font-black text-slate-500 uppercase tracking-widest leading-none">
                      AUTHORIZED SIGNATORY
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="block text-[7px] font-extrabold text-slate-500 uppercase tracking-widest leading-none">
                      DATE OF ISSUANCE
                    </span>
                    <span className="block text-[8px] font-extrabold text-slate-300 mt-1 uppercase tracking-wide font-sans">
                      {activeModalCert.issuedDate ? new Date(activeModalCert.issuedDate).toLocaleDateString("en-GB", {
                        day: "numeric", month: "short", year: "numeric"
                      }) : "Not specified"}
                    </span>
                  </div>
                </div>

              </div>
            </div>

            {/* Info tips */}
            <div className="text-[11px] font-semibold text-slate-400 flex items-center justify-center gap-1">
              <Printer size={12} className="text-[#ff6600]" />
              <span>Tip: When the print window opens, select <strong>"Save as PDF"</strong> and <strong>Landscape</strong> orientation.</span>
            </div>

          </div>
        </div>
      )}

    </main>
  );
};

export default CertificatesPage;
