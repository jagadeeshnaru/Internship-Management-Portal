import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Award,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  FolderLock,
  Loader2,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  X
} from "lucide-react";
import { getAssetUrl } from "../api/axios.js";
import Toast from "../components/Toast.jsx";
import { portalService } from "../services/portalService.js";
import { useAuth } from "../context/AuthContext.jsx";

const displaySections = ["Offer Letter", "Certificates"];

const sectionColors = {
  "Offer Letter": "bg-blue-50 text-blue-700 border-blue-100",
  "Certificates": "bg-indigo-50 text-indigo-700 border-indigo-100"
};

const DocumentVaultPage = () => {
  const { user } = useAuth();
  const [studentProfile, setStudentProfile] = useState(null);
  const [certificate, setCertificate] = useState(null);
  const [filters, setFilters] = useState({ search: "", section: "", status: "" });
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState({ message: "", type: "info" });
  const [activeModalCert, setActiveModalCert] = useState(null);

  const loadVaultAndProfile = useCallback(async () => {
    setLoading(true);
    try {
      const [vaultRes, profileRes] = await Promise.all([
        portalService.documentVault(),
        portalService.studentProfile()
      ]);
      setCertificate(vaultRes.data.certificate || null);
      setStudentProfile(profileRes.data.student || null);
    } catch (error) {
      setToast({ message: error.response?.data?.message || "Unable to load document vault.", type: "error" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVaultAndProfile();
    
    if (!document.getElementById("certificate-fonts")) {
      const link = document.createElement("link");
      link.id = "certificate-fonts";
      link.rel = "stylesheet";
      link.href = "https://fonts.googleapis.com/css2?family=Dancing+Script:wght@600;700&family=Great+Vibes&family=Cinzel:wght@600;700;800&family=Playfair+Display:ital,wght@0,600;1,500&display=swap";
      document.head.appendChild(link);
    }
  }, [loadVaultAndProfile]);

  const handlePrint = () => {
    window.print();
  };

  const printStyles = `
    @media print {
      body * {
        visibility: hidden !important;
        background: none !important;
      }
      #printable-certificate-outer, #printable-certificate-outer * {
        visibility: visible !important;
      }
      #printable-certificate-outer {
        position: fixed !important;
        left: 0 !important;
        top: 0 !important;
        width: 297mm !important;
        height: 210mm !important;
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
      @page {
        size: A4 landscape;
        margin: 0;
      }
    }
  `;

  const updateFilter = (event) => {
    setFilters((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const handleDownloadOfferLetter = () => {
    const studentName = studentProfile?.name || user?.name || "Intern";
    const internId = studentProfile?.internId || "26STU001";
    const domain = studentProfile?.internshipDomain || "Web Development";
    
    const formatProfileDate = (dateStr, fallback) => {
      if (!dateStr) return fallback;
      try {
        const d = new Date(dateStr);
        return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      } catch {
        return fallback;
      }
    };
    const startDate = formatProfileDate(studentProfile?.joiningDate, "18 May 2026");
    const currentDate = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      setToast({ message: "Pop-up blocked. Please allow pop-ups and try again.", type: "error" });
      return;
    }
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Offer Letter - ${studentName}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Dancing+Script:wght=700&family=Inter:wght=400;600;700;800&display=swap');
            
            body {
              font-family: 'Inter', sans-serif;
              color: #0f172a;
              line-height: 1.6;
              padding: 40px;
              margin: 0;
              background-color: #ffffff;
            }
            .container {
              max-width: 800px;
              margin: 0 auto;
            }
            .header {
              display: flex;
              justify-content: space-between;
              align-items: center;
              border-bottom: 2px solid #0c4cb4;
              padding-bottom: 20px;
              margin-bottom: 40px;
            }
            .logo {
              height: 60px;
              object-fit: contain;
            }
            .ref-date {
              text-align: right;
              font-size: 11px;
              color: #64748b;
              font-weight: 700;
              line-height: 1.5;
            }
            .title {
              text-align: center;
              margin-bottom: 40px;
            }
            .title h1 {
              font-family: 'Inter', sans-serif;
              font-size: 24px;
              font-weight: 900;
              color: #0c4cb4;
              letter-spacing: 0.05em;
              margin: 0;
              text-transform: uppercase;
            }
            .recipient {
              margin-bottom: 30px;
              font-size: 14px;
              font-weight: 500;
              color: #334155;
            }
            .recipient strong {
              color: #0f172a;
              font-size: 16px;
            }
            .salutation {
              font-weight: bold;
              margin-bottom: 20px;
              font-size: 14px;
            }
            .body-text {
              font-size: 14px;
              text-align: justify;
              color: #334155;
              margin-bottom: 25px;
              font-weight: 400;
            }
            .body-text strong {
              color: #0f172a;
            }
            .footer {
              margin-top: 60px;
              display: flex;
              justify-content: space-between;
              align-items: flex-end;
            }
            .signature-block {
              display: flex;
              flex-direction: column;
              align-items: center;
              min-width: 180px;
            }
            .signature-title {
              font-size: 10px;
              color: #64748b;
              text-transform: uppercase;
              font-weight: 800;
              letter-spacing: 0.1em;
              border-top: 1.5px solid #cbd5e1;
              padding-top: 6px;
              margin-top: 5px;
              text-align: center;
              width: 100%;
            }
            .signature-font {
              font-family: 'Dancing Script', cursive;
              font-size: 24px;
              color: #ff6600;
              font-weight: 700;
              height: 35px;
              display: flex;
              align-items: center;
              justify-content: center;
            }
            @media print {
              body {
                padding: 0;
              }
              @page {
                size: A4 portrait;
                margin: 20mm;
              }
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div style="display:flex;align-items:center;gap:12px;">
                <svg width="44" height="44" viewBox="0 0 52 52" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <rect x="2" y="2" width="48" height="48" rx="14" fill="#0F4CFF" />
                  <path d="M13 34C17.5 21.5 34.5 21.5 39 34" stroke="#FF6B00" stroke-width="3.5" stroke-linecap="round" />
                  <path d="M17 17H35M26 17V36" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round" />
                  <circle cx="39" cy="14" r="3" fill="#FF6B00" />
                </svg>
                <div>
                  <div style="font-size:20px;font-weight:900;color:#0F172A;line-height:1;">Talent<span style="color:#0F4CFF;">Bridge</span></div>
                  <div style="font-size:9px;font-weight:800;letter-spacing:2px;color:#64748B;margin-top:4px;">INTERNSHIP PORTAL</div>
                </div>
              </div>
              <div class="ref-date">
                REF ID: TB/OFFER/${internId}<br>
                ISSUED DATE: ${currentDate}
              </div>
            </div>
            
            <div class="title">
              <h1>Internship Offer Letter</h1>
            </div>
            
            <div class="recipient">
              <strong>TO,</strong><br>
              <strong>${studentName}</strong><br>
              Intern Registration ID: ${internId}<br>
              Department/Domain Preference: ${domain}
            </div>
            
            <div class="salutation">
              Dear ${studentName},
            </div>
            
            <div class="body-text">
              We are pleased to offer you an internship position at <strong>TalentBridge</strong> as a <strong>${domain} Intern</strong>. We were highly impressed by your application, skills, and academic achievements.
            </div>
            
            <div class="body-text">
              Your internship is scheduled to commence on <strong>${startDate}</strong> and will run for a total duration of <strong>48 working days</strong>. During this program, you will work on technical assignments, corporate projects, and participate in daily scrum stand-ups under the supervision of your assigned mentor.
            </div>
            
            <div class="body-text">
              By accepting this internship, you agree to respect and maintain the confidentiality of all intellectual property, data assets, and internal source codes of TalentBridge. Upon satisfactory completion of your internship guidelines, logs submissions, and code review, you will be awarded an official certificate of completion and a performance grade.
            </div>
            
            <div class="body-text">
              We are excited to have you join our virtual development team and wish you a highly productive and rewarding learning experience.
            </div>
            
            <div class="body-text">
              Sincerely,<br>
              <strong>Human Resources Desk - TalentBridge</strong>
            </div>
            
            <div class="footer">
              <div class="signature-block">
                <div style="height: 35px;"></div>
                <div class="signature-title">${studentName}</div>
              </div>
              
              <div class="signature-block">
                <div class="signature-font">HR Manager - TalentBridge</div>
                <div class="signature-title">TalentBridge</div>
              </div>
            </div>
          </div>
          
          <script>
            // Wait for fonts to load before triggering print dialog
            document.fonts.ready.then(function() {
              setTimeout(function() {
                window.print();
                window.onafterprint = function() {
                  window.close();
                };
              }, 300);
            });
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
    setToast({ message: "Offer letter print dialog opened.", type: "info" });
  };

  const unfilteredDisplayDocuments = useMemo(() => {
    const list = [];
    list.push({
      _id: "offer-letter-item",
      title: "Internship Offer Letter",
      description: "Official internship offer letter from TalentBridge.",
      section: "Offer Letter",
      verificationId: `TB-OFFER-${String(studentProfile?.internId || "Pending").toUpperCase()}`,
      status: "Verified",
      source: "offer-letter",
      file: null
    });

    const isUnlocked = certificate?.status === "Unlocked";
    list.push({
      _id: "internship-certificate-item",
      title: "Certificate of Completion",
      description: isUnlocked 
        ? "Official internship completion certificate from TalentBridge." 
        : "Internship completion certificate (locked). Complete all requirements to unlock.",
      section: "Certificates",
      verificationId: `TB-CERT-${String(studentProfile?.internId || "Pending").toUpperCase()}`,
      status: isUnlocked ? "Verified" : "Pending",
      source: "certificate",
      file: { path: certificate?.downloadUrl || "" },
      locked: !isUnlocked
    });
    return list;
  }, [studentProfile, certificate]);

  const displayDocuments = useMemo(() => {
    return unfilteredDisplayDocuments.filter((doc) => {
      const matchesSearch = !filters.search || 
        doc.title.toLowerCase().includes(filters.search.toLowerCase()) || 
        doc.verificationId.toLowerCase().includes(filters.search.toLowerCase());
      const matchesSection = !filters.section || doc.section === filters.section;
      const matchesStatus = !filters.status || doc.status === filters.status;
      return matchesSearch && matchesSection && matchesStatus;
    });
  }, [unfilteredDisplayDocuments, filters]);

  const groupedCounts = useMemo(() => {
    return displaySections.reduce((acc, section) => {
      acc[section] = unfilteredDisplayDocuments.filter((document) => document.section === section).length;
      return acc;
    }, {});
  }, [unfilteredDisplayDocuments]);

  const handleAction = (action, doc) => {
    if (doc._id === "offer-letter-item") {
      handleDownloadOfferLetter();
    } else if (doc._id === "internship-certificate-item") {
      if (doc.locked) {
        setToast({ message: "Certificate is locked. Complete all conditions in the sidebar to unlock.", type: "error" });
      } else {
        if (certificate?.details) {
          setActiveModalCert(certificate.details);
        } else {
          setToast({ message: "Certificate details are loading or not available.", type: "error" });
        }
      }
    }
  };

  return (
    <main className="min-h-[calc(100vh-80px)] bg-slate-50 px-4 py-6 transition-all duration-300 sm:px-6 lg:px-8 select-none">
      <style>{printStyles}</style>
      <Toast message={toast.message} type={toast.type} />

      <section className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.24em] text-[#0c4cb4]">TalentBridge</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-blue-950">Document Vault</h1>
          <p className="mt-1 text-sm font-semibold text-slate-400">
            Verified workspace containing your official offer letter and completion certificate.
          </p>
        </div>
        <button
          onClick={loadVaultAndProfile}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-black uppercase tracking-wide text-slate-600 shadow-sm transition hover:border-blue-100 hover:text-[#0c4cb4]"
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </section>

      <section className="grid gap-5 xl:grid-cols-[1fr_22rem]">
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
            <div className="grid gap-3 md:grid-cols-[1fr_12rem_10rem]">
              <label className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
                <input
                  name="search"
                  value={filters.search}
                  onChange={updateFilter}
                  placeholder="Search by title or verification ID"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-3 text-sm font-semibold outline-none transition focus:border-[#0c4cb4] focus:bg-white focus:ring-2 focus:ring-blue-100"
                />
              </label>
              <select
                name="section"
                value={filters.section}
                onChange={updateFilter}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm font-bold text-slate-600 outline-none focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100"
              >
                <option value="">All Sections</option>
                {displaySections.map((section) => <option key={section} value={section}>{section}</option>)}
              </select>
              <select
                name="status"
                value={filters.status}
                onChange={updateFilter}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm font-bold text-slate-600 outline-none focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100"
              >
                <option value="">All Status</option>
                <option value="Verified">Verified</option>
                <option value="Pending">Pending</option>
              </select>
            </div>

            <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
              {displaySections.map((section) => (
                <button
                  key={section}
                  onClick={() => setFilters((current) => ({ ...current, section: current.section === section ? "" : section }))}
                  className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-black transition ${
                    filters.section === section ? "border-[#0c4cb4] bg-[#0c4cb4] text-white" : sectionColors[section] || "border-slate-200 bg-slate-50 text-slate-600"
                  }`}
                >
                  {section} ({groupedCounts[section] || 0})
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="flex min-h-80 items-center justify-center rounded-2xl border border-slate-100 bg-white">
              <div className="text-center">
                <Loader2 className="mx-auto animate-spin text-[#0c4cb4]" size={34} />
                <p className="mt-3 text-sm font-bold text-slate-400">Loading verified documents...</p>
              </div>
            </div>
          ) : displayDocuments.length ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {displayDocuments.map((document) => (
                <article key={document._id} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition hover:border-blue-100 hover:shadow-md">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#0c4cb4]">
                      <FileText size={20} />
                    </div>
                    <span className={`rounded-lg border px-2 py-1 text-[10px] font-black uppercase tracking-widest ${document.status === "Verified" ? "border-emerald-100 bg-emerald-50 text-emerald-600" : "border-amber-100 bg-amber-50 text-amber-600"}`}>
                      {document.status}
                    </span>
                  </div>

                  <h2 className="mt-4 line-clamp-2 min-h-12 text-base font-black leading-snug text-slate-800">{document.title}</h2>
                  <p className="mt-2 min-h-10 text-xs font-semibold leading-relaxed text-slate-400">{document.description}</p>

                  <dl className="mt-4 space-y-2 text-xs font-semibold">
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-400">Section</dt>
                      <dd className="text-right text-slate-700">{document.section}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-400">Verification ID</dt>
                      <dd className="text-right font-mono text-[#0c4cb4]">{document.verificationId}</dd>
                    </div>
                  </dl>

                  <div className="mt-5 grid grid-cols-4 gap-2 border-t border-slate-100 pt-4">
                    <button 
                      title={document.locked ? "Locked" : "Preview"} 
                      onClick={() => handleAction("preview", document)} 
                      className={`flex h-10 items-center justify-center rounded-xl transition ${
                        document.locked ? "bg-slate-50 text-slate-300 cursor-not-allowed" : "bg-slate-100 text-slate-600 hover:bg-[#0c4cb4] hover:text-white"
                      }`}
                      disabled={document.locked}
                    >
                      <Eye size={16} />
                    </button>
                    <button 
                      title={document.locked ? "Locked" : "View"} 
                      onClick={() => handleAction("view", document)} 
                      className={`flex h-10 items-center justify-center rounded-xl transition ${
                        document.locked ? "bg-slate-50 text-slate-300 cursor-not-allowed" : "bg-slate-100 text-slate-600 hover:bg-[#0c4cb4] hover:text-white"
                      }`}
                      disabled={document.locked}
                    >
                      <FolderLock size={16} />
                    </button>
                    <button 
                      title={document.locked ? "Locked" : "Download"} 
                      onClick={() => handleAction("download", document)} 
                      className={`flex h-10 items-center justify-center rounded-xl transition ${
                        document.locked ? "bg-slate-50 text-slate-300 cursor-not-allowed" : "bg-slate-100 text-slate-600 hover:bg-[#0c4cb4] hover:text-white"
                      }`}
                      disabled={document.locked}
                    >
                      <Download size={16} />
                    </button>
                    <button title="Protected" disabled className="flex h-10 items-center justify-center rounded-xl bg-slate-50 text-slate-300">
                      <ShieldCheck size={16} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-100 bg-white p-12 text-center shadow-sm">
              <FolderLock size={42} className="mx-auto text-slate-300" />
              <h2 className="mt-4 text-lg font-black text-slate-800">No documents found</h2>
              <p className="mt-2 text-sm font-semibold text-slate-400">No matched documents in the vault.</p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
            <p className="text-xs font-bold text-slate-400">
              Showing {displayDocuments.length} document{displayDocuments.length === 1 ? "" : "s"}
            </p>
          </div>
        </div>

        <aside className="space-y-5">
          <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-black uppercase tracking-widest text-slate-400">Certificate Status</p>
                <h2 className="mt-1 text-2xl font-black text-slate-900">{certificate?.status || "Locked"}</h2>
              </div>
              <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${certificate?.status === "Unlocked" ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"}`}>
                <CheckCircle2 size={24} />
              </div>
            </div>
            <div className="mt-5">
              <div className="flex justify-between text-xs font-black text-slate-500">
                <span>Unlock Progress</span>
                <span>{certificate?.unlockProgressPercentage || 0}%</span>
              </div>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-[#0c4cb4] transition-all" style={{ width: `${certificate?.unlockProgressPercentage || 0}%` }} />
              </div>
            </div>
            <div className="mt-5 space-y-2">
              {(certificate?.conditions || []).map((condition) => (
                <div key={condition.label} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs font-bold">
                  <span className={condition.met ? "text-emerald-600" : "text-slate-500"}>{condition.label}</span>
                  <span className="text-slate-400">{condition.value}%</span>
                </div>
              ))}
            </div>
            <button
              onClick={() => handleAction("download", { _id: "internship-certificate-item", locked: certificate?.status !== "Unlocked" })}
              className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-black transition ${
                certificate?.status === "Unlocked" ? "bg-[#0c4cb4] text-white hover:bg-blue-700" : "cursor-not-allowed bg-slate-100 text-slate-400"
              }`}
              disabled={certificate?.status !== "Unlocked"}
            >
              <Download size={16} />
              Download Certificate
            </button>
          </section>
        </aside>
      </section>

      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <section className="max-h-[90vh] w-full max-w-4xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-base font-black text-slate-900">{preview.title}</h2>
                <p className="text-xs font-bold text-slate-400">{preview.verificationId}</p>
              </div>
              <button onClick={() => setPreview(null)} className="rounded-xl bg-slate-100 p-2 text-slate-500">
                <X size={18} />
              </button>
            </div>
            <div className="h-[70vh] bg-slate-50 p-4">
              {/\.(png|jpe?g|webp)$/i.test(preview.file?.path || "") ? (
                <img src={getAssetUrl(preview.file?.path)} alt={preview.title} className="mx-auto h-full max-w-full rounded-xl object-contain" />
              ) : preview.file?.path ? (
                <iframe title={preview.title} src={getAssetUrl(preview.file.path)} className="h-full w-full rounded-xl border border-slate-200 bg-white" />
              ) : (
                <div className="flex h-full items-center justify-center text-sm font-bold text-slate-400">No preview file is available.</div>
              )}
            </div>
          </section>
        </div>
      )}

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
            <div id="printable-certificate-outer" className="w-full overflow-x-auto flex justify-start md:justify-center py-4 bg-slate-950/30 rounded-2xl border border-slate-850">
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

export default DocumentVaultPage;
