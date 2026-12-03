import { useCallback, useEffect, useMemo, useState } from "react";
import { 
  BarChart3, Download, Edit2, Save, Star, TrendingUp, UsersRound, 
  Award, ShieldAlert, CheckCircle2, ChevronRight, Activity, Plus, RefreshCw, FileText
} from "lucide-react";
import DataTable from "../components/DataTable.jsx";
import Toast from "../components/Toast.jsx";
import Modal from "../components/Modal.jsx";
import { useAsyncData } from "../hooks/useAsyncData.js";
import { portalService } from "../services/portalService.js";
import { useAuth } from "../context/AuthContext.jsx";

const scoreFields = [
  ["technicalSkills", "Technical Skills"],
  ["communicationSkills", "Communication Skills"],
  ["taskCompletion", "Task Completion"],
  ["problemSolving", "Problem Solving"],
  ["teamCollaboration", "Team Collaboration"],
  ["professionalism", "Professionalism"]
];

const initialForm = {
  studentId: "",
  technicalSkills: "8",
  communicationSkills: "8",
  taskCompletion: "8",
  problemSolving: "8",
  teamCollaboration: "8",
  professionalism: "8",
  remarks: "",
  suggestions: "",
  improvementAreas: ""
};

const gradeFromScore = (score) => {
  if (score >= 90) return "A+";
  if (score >= 80) return "A";
  if (score >= 70) return "B+";
  if (score >= 60) return "B";
  return "C";
};

const totalFromForm = (form) => {
  const raw = scoreFields.reduce((sum, [key]) => sum + Number(form[key] || 0), 0);
  return Math.round((raw / 60) * 100);
};

const formatDate = (value) => {
  if (!value) return "--";
  return new Date(value).toLocaleDateString("en-GB", { year: "numeric", month: "short", day: "numeric" });
};

const PerformancePage = () => {
  const { user } = useAuth();
  const isStudent = user?.role === "student";
  const canReview = ["admin", "company-admin", "mentor"].includes(user?.role);

  // States
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [toast, setToast] = useState({ message: "", type: "info" });
  const [students, setStudents] = useState([]);
  const [selectedReview, setSelectedReview] = useState(null);

  const loadPerformance = useCallback(async () => {
    try {
      const res = await portalService.performance();
      return res.data?.performance || [];
    } catch {
      return [];
    }
  }, []);
  const { data: performanceData, loading, error, reload } = useAsyncData(loadPerformance, []);

  // Polling for "Real-Time Updates"
  useEffect(() => {
    const timer = setInterval(() => {
      reload();
    }, 15000);
    return () => clearInterval(timer);
  }, [reload]);

  useEffect(() => {
    if (!canReview) return;
    const loader = user?.role === "mentor"
      ? portalService.mentorStudents({ limit: 100 })
      : portalService.users("student");
    loader
      .then((res) => setStudents(res.data?.students || res.data?.users || []))
      .catch(() => setStudents([]));
  }, [canReview, user?.role]);

  const triggerToast = (msg, type = "info") => {
    setToast({ message: msg, type });
    setTimeout(() => setToast({ message: "", type: "info" }), 4000);
  };

  const totalScore = totalFromForm(form);
  const grade = gradeFromScore(totalScore);

  const submitReview = async (event) => {
    event.preventDefault();
    const payload = {
      studentId: form.studentId,
      scores: Object.fromEntries(scoreFields.map(([key]) => [key, Number(form[key])])),
      remarks: form.remarks,
      suggestions: form.suggestions,
      improvementAreas: form.improvementAreas,
      mentorFeedback: form.remarks
    };

    try {
      if (editingId) {
        await portalService.updatePerformance(editingId, payload);
        triggerToast("Performance evaluation updated successfully.", "success");
      } else {
        await portalService.createPerformance(payload);
        triggerToast("Performance evaluation saved and sent to intern.", "success");
      }
      setForm(initialForm);
      setEditingId("");
      setIsFormOpen(false);
      reload();
    } catch (err) {
      triggerToast(err.response?.data?.message || "Failed to save performance evaluation.", "error");
    }
  };

  const resetForm = () => {
    setForm(initialForm);
    setEditingId("");
    setIsFormOpen(false);
  };

  const handleEditReview = (review) => {
    setEditingId(review._id);
    setForm({
      studentId: review.studentId?._id || review.studentId || "",
      technicalSkills: String(review.scores?.technicalSkills || review.rating || 1),
      communicationSkills: String(review.scores?.communicationSkills || review.rating || 1),
      taskCompletion: String(review.scores?.taskCompletion || Math.round((review.analytics?.taskCompletion || 0) / 10) || 1),
      problemSolving: String(review.scores?.problemSolving || review.rating || 1),
      teamCollaboration: String(review.scores?.teamCollaboration || review.scores?.teamCollaboration || review.rating || 1),
      professionalism: String(review.scores?.professionalism || review.rating || 1),
      remarks: review.remarks || review.mentorFeedback || "",
      suggestions: review.suggestions || "",
      improvementAreas: review.improvementAreas || ""
    });
    setIsFormOpen(true);
  };

  const latestByStudent = useMemo(() => {
    const map = new Map();
    performanceData.forEach((review) => {
      const id = review.studentId?._id || review.studentId;
      if (id && !map.has(String(id))) map.set(String(id), review);
    });
    return [...map.values()];
  }, [performanceData]);

  // Overall calculations
  const summaryStats = useMemo(() => {
    const total = performanceData.length;
    const average = total
      ? Math.round(performanceData.reduce((sum, review) => sum + (review.totalScore || review.progressPercentage || 0), 0) / total)
      : 0;
    const currentGrade = gradeFromScore(average);
    const uniqueStudents = latestByStudent.length;
    
    return { total, average, currentGrade, uniqueStudents };
  }, [performanceData, latestByStudent]);

  // Latest Review for Student Dashboard
  const latestStudentReview = useMemo(() => {
    if (!isStudent || !performanceData.length) return null;
    return performanceData[0]; // Already sorted descending by reviewDate
  }, [isStudent, performanceData]);

  // Visual SVG: Monthly Performance Trend
  const monthlyTrend = useMemo(() => {
    return Array.from({ length: 6 }, (_, index) => {
      const date = new Date();
      date.setMonth(date.getMonth() - (5 - index));
      const month = date.getMonth();
      const year = date.getFullYear();
      
      const reviews = performanceData.filter((review) => {
        const rDate = new Date(review.reviewDate);
        return rDate.getMonth() === month && rDate.getFullYear() === year;
      });
      
      return {
        label: date.toLocaleString([], { month: "short" }),
        value: reviews.length 
          ? Math.round(reviews.reduce((sum, review) => sum + (review.totalScore || 0), 0) / reviews.length) 
          : 0
      };
    });
  }, [performanceData]);

  // Domain wise calculations
  const domainWise = useMemo(() => {
    const domains = performanceData.reduce((acc, review) => {
      const domain = review.studentId?.department || "General";
      if (!acc[domain]) acc[domain] = { domain, total: 0, count: 0 };
      acc[domain].total += review.totalScore || 0;
      acc[domain].count += 1;
      return acc;
    }, {});
    
    return Object.values(domains).map((item) => ({
      label: item.domain,
      value: Math.round(item.total / item.count)
    }));
  }, [performanceData]);

  // Visual SVG: Growth Progress Chart
  const growthChartSvg = useMemo(() => {
    // Sort chronological (oldest to newest)
    const chronoReviews = [...performanceData].reverse();
    if (chronoReviews.length < 2) return null;

    const width = 500;
    const height = 180;
    const paddingX = 40;
    const paddingY = 25;

    const maxVal = 100;
    const points = chronoReviews.map((r, i) => {
      const x = paddingX + (i * (width - 2 * paddingX)) / (chronoReviews.length - 1);
      const y = height - paddingY - (r.totalScore * (height - 2 * paddingY)) / maxVal;
      return { x, y, score: r.totalScore, date: formatDate(r.reviewDate) };
    });

    const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
    const areaPath = `${linePath} L ${points[points.length - 1].x} ${height - paddingY} L ${points[0].x} ${height - paddingY} Z`;

    return { points, linePath, areaPath, width, height, paddingX, paddingY };
  }, [performanceData]);

  const exportReports = () => {
    const header = ["Student", "Reviewer", "Score", "Grade", "Remarks", "Suggestions", "Improvement Areas", "Date"];
    const rows = performanceData.map((review) => [
      review.studentId?.name || "Student",
      review.mentorId?.name || "Mentor",
      review.totalScore || 0,
      review.grade || "C",
      review.remarks || review.mentorFeedback || "",
      review.suggestions || "",
      review.improvementAreas || "",
      formatDate(review.reviewDate)
    ]);
    const csv = [header, ...rows].map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "performance-evaluations.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="space-y-6 px-6 py-8 sm:px-8 bg-slate-50 min-h-[calc(100vh-80px)] select-none">
      <Toast message={toast.message || error} type={toast.message ? toast.type : "error"} />

      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-blue-950 tracking-tight">Performance Evaluations</h1>
          <p className="text-sm font-semibold text-slate-400 mt-1">
            {isStudent 
              ? "Review skill score sheets, performance trends, and growth indicators."
              : "Score and review intern skill development, grades, and tracking logs."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => reload()}
            className="p-3 rounded-2xl border border-slate-200 bg-white text-slate-500 hover:text-slate-800 hover:bg-slate-50 shadow-sm transition-all"
            title="Refresh logs"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>
          
          <button 
            onClick={exportReports} 
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-xs font-bold text-slate-600 hover:bg-slate-50 shadow-sm transition-all"
          >
            <Download size={14} />
            Export Data
          </button>

          {canReview && (
            <button
              onClick={() => { setEditingId(""); setForm(initialForm); setIsFormOpen(true); }}
              className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-5 py-3 text-xs font-bold text-white hover:bg-blue-700 active:scale-[0.98] transition-all shadow-sm shadow-blue-500/10"
            >
              <Plus size={14} />
              New Evaluation
            </button>
          )}
        </div>
      </section>

      {/* Overall Stats Cards */}
      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <article className="bg-white border border-slate-100 rounded-3xl p-5 flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Evaluations Logged</span>
            <span className="text-2xl font-black text-slate-800">{summaryStats.total}</span>
          </div>
          <div className="h-10 w-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Award size={18} />
          </div>
        </article>

        <article className="bg-white border border-slate-100 rounded-3xl p-5 flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Average Rating</span>
            <span className="text-2xl font-black text-blue-600">{summaryStats.average}%</span>
          </div>
          <div className="h-10 w-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <TrendingUp size={18} />
          </div>
        </article>

        <article className="bg-white border border-slate-100 rounded-3xl p-5 flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Program Grade</span>
            <span className="text-2xl font-black text-emerald-600">{summaryStats.currentGrade}</span>
          </div>
          <div className="h-10 w-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 size={18} />
          </div>
        </article>

        <article className="bg-white border border-slate-100 rounded-3xl p-5 flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Interns Reviewed</span>
            <span className="text-2xl font-black text-purple-600">{summaryStats.uniqueStudents}</span>
          </div>
          <div className="h-10 w-10 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center">
            <UsersRound size={18} />
          </div>
        </article>
      </section>

      {/* Main Student Rating Overview Dashboard / Mentor Summary Overview */}
      {isStudent && latestStudentReview && (
        <section className="grid gap-6 lg:grid-cols-3">
          {/* Skill Ratings Bar Grid */}
          <article className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm lg:col-span-2">
            <h3 className="text-base font-black text-slate-800 mb-6 flex items-center gap-2">
              <Activity size={18} className="text-blue-500" />
              Evaluation Skill Scores (Latest Review)
            </h3>
            
            <div className="grid gap-4 sm:grid-cols-2">
              {scoreFields.map(([key, label]) => {
                const score = latestStudentReview.scores?.[key] || 1;
                // color status
                let colorClass = "bg-rose-500";
                if (score >= 9) colorClass = "bg-emerald-500";
                else if (score >= 7) colorClass = "bg-blue-600";
                else if (score >= 5) colorClass = "bg-amber-500";
                
                return (
                  <div key={key} className="space-y-1 border border-slate-50 p-3 rounded-2xl">
                    <div className="flex justify-between text-xs font-bold text-slate-600">
                      <span>{label}</span>
                      <span className="font-extrabold text-slate-800">{score} / 10</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100">
                      <div className={`h-full rounded-full ${colorClass}`} style={{ width: `${score * 10}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </article>

          {/* Overall Performance Summary */}
          <article className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm flex flex-col justify-between">
            <div>
              <h3 className="text-base font-black text-slate-800 mb-4 flex items-center gap-2">
                <Star size={18} className="text-amber-500 fill-amber-500" />
                Performance Summary
              </h3>

              <div className="flex items-center gap-4 bg-slate-50 p-4 rounded-2xl border mb-4">
                <div className="text-center flex-1">
                  <span className="text-[10px] font-black text-slate-400 block uppercase tracking-wider">Overall Score</span>
                  <span className="text-3xl font-black text-blue-600 mt-1 block">{latestStudentReview.totalScore || 0}%</span>
                </div>
                <div className="h-10 w-px bg-slate-200" />
                <div className="text-center flex-1">
                  <span className="text-[10px] font-black text-slate-400 block uppercase tracking-wider">Grade</span>
                  <span className="text-3xl font-black text-slate-800 mt-1 block">{latestStudentReview.grade || "C"}</span>
                </div>
              </div>

              {latestStudentReview.mentorFeedback && (
                <div className="text-xs space-y-1 bg-slate-50/50 p-3 rounded-2xl border border-slate-100">
                  <span className="font-extrabold text-slate-500 block uppercase tracking-wider">Mentor Remarks:</span>
                  <p className="italic text-slate-600 leading-relaxed font-semibold">"{latestStudentReview.mentorFeedback}"</p>
                </div>
              )}

              {latestStudentReview.suggestions && (
                <div className="text-xs space-y-1 bg-rose-50/30 p-3 rounded-2xl border border-rose-100/50 mt-3">
                  <span className="font-extrabold text-rose-700 block uppercase tracking-wider">Suggestions for Improvement:</span>
                  <p className="text-slate-600 leading-relaxed font-semibold">{latestStudentReview.suggestions}</p>
                </div>
              )}
            </div>

            <div className="text-[10px] text-slate-400 font-bold block mt-4 border-t pt-3">
              Reviewed by Mentor {latestStudentReview.mentorId?.name} on {formatDate(latestStudentReview.reviewDate)}
            </div>
          </article>
        </section>
      ) || (!isStudent && performanceData.length > 0 && (
        <section className="grid gap-4 grid-cols-2 lg:grid-cols-4 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm">
          <div className="text-center p-3 border-r border-slate-100 last:border-0">
            <span className="text-3xl font-black text-blue-600">{summaryStats.total}</span>
            <span className="block text-xs font-bold text-slate-400 mt-1 uppercase tracking-wider">Evaluations</span>
          </div>
          <div className="text-center p-3 border-r border-slate-100 last:border-0">
            <span className="text-3xl font-black text-emerald-600">{summaryStats.average}%</span>
            <span className="block text-xs font-bold text-slate-400 mt-1 uppercase tracking-wider">Avg Score</span>
          </div>
          <div className="text-center p-3 border-r border-slate-100 last:border-0">
            <span className="text-3xl font-black text-blue-700">{summaryStats.uniqueStudents}</span>
            <span className="block text-xs font-bold text-slate-400 mt-1 uppercase tracking-wider">Interns</span>
          </div>
          <div className="text-center p-3 last:border-0">
            <span className="text-3xl font-black text-slate-800">{summaryStats.currentGrade}</span>
            <span className="block text-xs font-bold text-slate-400 mt-1 uppercase tracking-wider">Grade</span>
          </div>
        </section>
      ))}

      {/* Visual Graphs & Growth Chart */}
      <section className="grid gap-6 lg:grid-cols-2">
        {/* Growth Progress Spline Line Chart (Student specific or general) */}
        <article className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm">
          <h3 className="text-base font-black text-slate-800 mb-6 flex items-center gap-2">
            <Activity size={18} className="text-emerald-500" />
            Growth Progress Chart (Score Trend)
          </h3>
          
          {growthChartSvg ? (
            <div className="relative">
              <svg viewBox={`0 0 ${growthChartSvg.width} ${growthChartSvg.height}`} className="w-full h-auto">
                <defs>
                  <linearGradient id="growthGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563eb" stopOpacity="0.2"/>
                    <stop offset="100%" stopColor="#2563eb" stopOpacity="0.0"/>
                  </linearGradient>
                </defs>
                
                {/* Horizontal grid lines */}
                {[0, 0.25, 0.5, 0.75, 1].map((r, idx) => {
                  const y = growthChartSvg.paddingY + r * (growthChartSvg.height - 2 * growthChartSvg.paddingY);
                  const label = 100 - r * 100;
                  return (
                    <g key={idx} className="stroke-slate-100">
                      <line x1={growthChartSvg.paddingX} y1={y} x2={growthChartSvg.width - growthChartSvg.paddingX} y2={y} strokeWidth="1" strokeDasharray="3 3" />
                      <text x={growthChartSvg.paddingX - 10} y={y + 4} className="fill-slate-400 text-[10px] font-bold stroke-none" textAnchor="end">{label}%</text>
                    </g>
                  );
                })}
                
                {/* Filled area */}
                <path d={growthChartSvg.areaPath} fill="url(#growthGrad)" className="transition-all duration-300" />
                
                {/* Line path */}
                <path d={growthChartSvg.linePath} fill="none" stroke="#2563eb" strokeWidth="3" className="transition-all duration-300" />
                
                {/* Points */}
                {growthChartSvg.points.map((p, idx) => (
                  <g key={idx} className="group cursor-pointer">
                    <circle cx={p.x} cy={p.y} r="5" fill="#2563eb" stroke="#fff" strokeWidth="2" />
                    <circle cx={p.x} cy={p.y} r="9" fill="#2563eb" opacity="0" className="hover:opacity-20 transition-all" />
                    <text x={p.x} y={growthChartSvg.height - 5} className="fill-slate-400 text-[9px] font-bold stroke-none" textAnchor="middle">{p.date.slice(0, 6)}</text>
                    <text x={p.x} y={p.y - 10} className="fill-slate-700 text-[10px] font-black stroke-none" textAnchor="middle">{p.score}%</text>
                  </g>
                ))}
              </svg>
            </div>
          ) : (
            <div className="h-44 flex items-center justify-center text-sm font-semibold text-slate-400 text-center">
              Multiple performance evaluation logs are needed to compute your growth spline trend.
            </div>
          )}
        </article>

        {/* Monthly Performance Trend Bar Chart */}
        <article className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm">
          <h3 className="text-base font-black text-slate-800 mb-6 flex items-center gap-2">
            <BarChart3 size={18} className="text-amber-500" />
            Monthly Performance Trend
          </h3>
          <div className="flex h-44 items-end gap-5 pt-4">
            {monthlyTrend.map((item) => (
              <div key={item.label} className="flex flex-1 flex-col items-center gap-2">
                <div className="relative w-full flex flex-col justify-end h-32 bg-slate-50 rounded-lg overflow-hidden">
                  <div 
                    className="w-full rounded-t-lg bg-blue-600 transition-all duration-500 hover:bg-blue-700" 
                    style={{ height: `${Math.max(item.value, 4)}%` }}
                  />
                </div>
                <span className="text-xs font-bold text-slate-500">{item.label}</span>
                <span className="text-[10px] font-black text-slate-400">{item.value}%</span>
              </div>
            ))}
          </div>
        </article>
      </section>

      {/* Domain stats and historical list */}
      <section className="grid gap-6 lg:grid-cols-3">
        {/* Domain wise summary chart */}
        <article className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm">
          <h3 className="text-base font-black text-slate-800 mb-4 flex items-center gap-2">
            <UsersRound size={18} className="text-purple-500" />
            Domain Wise Performance
          </h3>
          <div className="space-y-4 pt-2">
            {domainWise.length ? domainWise.map((item) => (
              <div key={item.label} className="space-y-1">
                <div className="flex justify-between text-xs font-bold text-slate-500">
                  <span className="truncate">{item.label}</span>
                  <span className="font-extrabold text-slate-700">{item.value}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-purple-600" style={{ width: `${item.value}%` }} />
                </div>
              </div>
            )) : <p className="text-sm font-semibold text-slate-400">No domain ratings logged.</p>}
          </div>
        </article>

        {/* History evaluation list */}
        <article className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm lg:col-span-2">
          <h3 className="text-base font-black text-slate-800 mb-4 flex items-center gap-2">
            <FileText size={18} className="text-slate-500" />
            Evaluation History Logs
          </h3>
          {loading ? (
            <p className="text-sm text-slate-400">Loading reviews...</p>
          ) : (
            <div className="overflow-hidden rounded-2xl border">
              <DataTable
                columns={[
                  { key: "student", header: "Intern Name", render: (row) => <span className="font-bold text-slate-800">{row.studentId?.name || "Student"}</span> },
                  { key: "score", header: "Total Score", render: (row) => `${row.totalScore || 0}%` },
                  { key: "grade", header: "Grade", render: (row) => <span className="font-black text-blue-600">{row.grade}</span> },
                  { key: "remarks", header: "Feedback Notes", render: (row) => <span className="text-xs font-semibold line-clamp-1">{row.remarks || row.mentorFeedback || "--"}</span> },
                  { key: "reviewDate", header: "Review Date", render: (row) => formatDate(row.reviewDate) },
                  { key: "actions", header: "Action", render: (row) => (
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => setSelectedReview(row)}
                        className="px-2 py-1 text-[10px] font-bold border rounded-lg hover:bg-slate-50"
                      >
                        View
                      </button>
                      {canReview && (
                        <button 
                          onClick={() => handleEditReview(row)}
                          className="p-1 rounded-lg border hover:bg-slate-50 text-slate-500"
                        >
                          <Edit2 size={12} />
                        </button>
                      )}
                    </div>
                  )}
                ]}
                rows={performanceData}
                emptyMessage="No historical evaluations logged."
              />
            </div>
          )}
        </article>
      </section>

      {/* Modal: Evaluation Details */}
      <Modal open={Boolean(selectedReview)} title="Performance Evaluation Sheet" onClose={() => setSelectedReview(null)}>
        {selectedReview && (
          <div className="space-y-4 text-sm text-slate-700 select-text">
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex flex-wrap justify-between items-center gap-3">
              <div>
                <p className="text-xs font-bold text-slate-400">Intern Evaluated</p>
                <p className="font-extrabold text-slate-900 text-base">{selectedReview.studentId?.name || "Student"}</p>
              </div>
              <div className="flex gap-4">
                <div>
                  <p className="text-xs font-bold text-slate-400">Total Score</p>
                  <p className="font-extrabold text-blue-600 text-lg">{selectedReview.totalScore}%</p>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-400">Grade</p>
                  <span className="font-black text-slate-800 text-lg">{selectedReview.grade}</span>
                </div>
              </div>
            </div>

            {/* Individual scores */}
            <div>
              <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider block mb-2">Scores Breakdown:</span>
              <div className="grid gap-2 sm:grid-cols-2">
                {scoreFields.map(([key, label]) => {
                  const score = selectedReview.scores?.[key] || 1;
                  return (
                    <div key={key} className="flex justify-between border-b pb-1">
                      <span className="font-semibold text-slate-500">{label}:</span>
                      <span className="font-black text-slate-800">{score} / 10</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider block mb-1">Mentor Feedback Comments:</span>
              <p className="font-semibold text-slate-700 bg-white p-3.5 rounded-xl border whitespace-pre-wrap italic">
                "{selectedReview.remarks || selectedReview.mentorFeedback || "No feedback comments"}"
              </p>
            </div>

            {selectedReview.suggestions && (
              <div>
                <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider block mb-1">Improvement Suggestions:</span>
                <p className="font-semibold text-slate-700 bg-white p-3.5 rounded-xl border whitespace-pre-wrap">
                  {selectedReview.suggestions}
                </p>
              </div>
            )}

            {selectedReview.improvementAreas && (
              <div>
                <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider block mb-1">Improvement Areas:</span>
                <p className="font-semibold text-slate-700 bg-white p-3.5 rounded-xl border whitespace-pre-wrap">
                  {selectedReview.improvementAreas}
                </p>
              </div>
            )}

            <div className="pt-3 border-t text-[10px] text-slate-400 font-bold block">
              Evaluated by {selectedReview.mentorId?.name || "Program Mentor"} on {formatDate(selectedReview.reviewDate)}
            </div>
          </div>
        )}
      </Modal>

      {/* Modal: Evaluation Form (Mentor/Admin) */}
      <Modal open={isFormOpen} title={editingId ? "Update Evaluation details" : "Create Intern Evaluation"} onClose={resetForm}>
        <form onSubmit={submitReview} className="space-y-4 text-sm text-slate-700">
          <div>
            <span className="block font-bold text-slate-700 mb-1.5">Select Intern</span>
            <select
              required
              value={form.studentId}
              onChange={(e) => setForm(prev => ({ ...prev, studentId: e.target.value }))}
              className="w-full rounded-2xl border border-slate-200 px-4 py-3 bg-white outline-none focus:border-blue-500"
            >
              <option value="">Select student...</option>
              {students.map(s => (
                <option key={s._id || s.id} value={s._id || s.id}>{s.name} ({s.department || "No Department"})</option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {scoreFields.map(([key, label]) => (
              <div key={key} className="space-y-1">
                <span className="mb-1 flex justify-between text-xs font-bold text-slate-700">
                  {label}
                  <strong className="text-blue-600">{form[key]} / 10</strong>
                </span>
                <input
                  type="range"
                  min="1"
                  max="10"
                  value={form[key]}
                  onChange={(e) => setForm(prev => ({ ...prev, [key]: e.target.value }))}
                  className="w-full accent-blue-600"
                />
              </div>
            ))}
          </div>

          <div className="grid gap-3 grid-cols-3 bg-slate-50 p-4 rounded-2xl border">
            <div className="text-center">
              <span className="text-[10px] font-black text-slate-400 block uppercase">Total Score</span>
              <span className="text-2xl font-black text-blue-600 mt-1 block">{totalScore}%</span>
            </div>
            <div className="text-center border-l border-r">
              <span className="text-[10px] font-black text-slate-400 block uppercase">Grade</span>
              <span className="text-2xl font-black text-slate-800 mt-1 block">{grade}</span>
            </div>
            <div className="text-center">
              <span className="text-[10px] font-black text-slate-400 block uppercase">Progress</span>
              <span className="text-2xl font-black text-emerald-600 mt-1 block">{totalScore}%</span>
            </div>
          </div>

          <div>
            <label className="block">
              <span className="block font-bold text-slate-700 mb-1.5">Remarks / Remarks for Student</span>
              <textarea
                required
                rows="2"
                placeholder="Give descriptive feedback comments..."
                value={form.remarks}
                onChange={(e) => setForm(prev => ({ ...prev, remarks: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              />
            </label>
          </div>

          <div>
            <label className="block">
              <span className="block font-bold text-slate-700 mb-1.5">Suggestions for Improvement</span>
              <textarea
                rows="2"
                placeholder="Add actionable steps for growth..."
                value={form.suggestions}
                onChange={(e) => setForm(prev => ({ ...prev, suggestions: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              />
            </label>
          </div>

          <div>
            <label className="block">
              <span className="block font-bold text-slate-700 mb-1.5">Specific Areas to Focus (Optional)</span>
              <textarea
                rows="2"
                placeholder="Technical tools, communication skills, teamwork elements, etc."
                value={form.improvementAreas}
                onChange={(e) => setForm(prev => ({ ...prev, improvementAreas: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              />
            </label>
          </div>

          <button
            type="submit"
            className="w-full rounded-2xl bg-blue-600 py-3.5 text-sm font-bold text-white hover:bg-blue-700 active:scale-[0.98] transition-all shadow-sm"
          >
            {editingId ? "Save Evaluation Changes" : "Submit Evaluation Sheet"}
          </button>
        </form>
      </Modal>
    </main>
  );
};

export default PerformancePage;
