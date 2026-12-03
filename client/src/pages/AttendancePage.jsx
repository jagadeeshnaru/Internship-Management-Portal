import { useCallback, useState, useEffect, useMemo } from "react";
import { 
  Clock, LogIn, LogOut, CalendarDays, UserCheck, CalendarPlus, UserX, 
  Calendar, AlertCircle, CheckCircle2, XCircle, BarChart3, Search, 
  TrendingUp, Users, Eye, HelpCircle, FileText, ChevronLeft, ChevronRight
} from "lucide-react";
import DataTable from "../components/DataTable.jsx";
import Toast from "../components/Toast.jsx";
import Modal from "../components/Modal.jsx";
import { useAsyncData } from "../hooks/useAsyncData.js";
import { portalService } from "../services/portalService.js";
import { useAuth } from "../context/AuthContext.jsx";
import api from "../api/axios.js";

const AttendancePage = () => {
  const { user } = useAuth();
  const isStudent = user?.role === "student";
  const [toast, setToast] = useState({ message: "", type: "info" });

  // UI Tabs & Filters
  const [activeTab, setActiveTab] = useState("log"); // log, leaves, calendar
  const [studentProfile, setStudentProfile] = useState(null);
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [leaveForm, setLeaveForm] = useState({
    requestType: "Leave",
    fromDate: "",
    toDate: "",
    reason: ""
  });

  const [assignedStudents, setAssignedStudents] = useState([]);
  const [studentFilter, setStudentFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 8;

  // Calendar Month Navigation
  const [currentMonth, setCurrentMonth] = useState(new Date());

  // Load Data via Hooks
  const loadAttendance = useCallback(async () => {
    try {
      const res = await portalService.attendance();
      return res.data?.attendance || [];
    } catch {
      return [];
    }
  }, []);
  const { data: attendanceData, loading, error, reload } = useAsyncData(loadAttendance, []);

  const loadLeaveRequests = useCallback(async () => {
    try {
      const res = await portalService.leaveRequests();
      return res.data?.leaveRequests || [];
    } catch {
      return [];
    }
  }, []);
  const { data: leavesList, loading: leavesLoading, error: leavesError, reload: reloadLeaves } = useAsyncData(loadLeaveRequests, []);

  // Fetch student profile for start date calculations
  useEffect(() => {
    if (isStudent) {
      const fetchProfile = async () => {
        try {
          const { data } = await api.get("/students/profile");
          if (data?.student) setStudentProfile(data.student);
        } catch (err) {
          console.error("Failed to fetch student profile", err);
        }
      };
      fetchProfile();
    } else {
      portalService.mentorStudents?.({ limit: 100 })
        .then((res) => setAssignedStudents(res.data?.students || []))
        .catch(() => setAssignedStudents([]));
    }
  }, [isStudent]);

  // Polling for "Real-Time Updates"
  useEffect(() => {
    const timer = setInterval(() => {
      reload();
      reloadLeaves();
    }, 20000);
    return () => clearInterval(timer);
  }, [reload, reloadLeaves]);

  const triggerToast = (msg, type = "info") => {
    setToast({ message: msg, type });
    setTimeout(() => setToast({ message: "", type: "info" }), 4000);
  };

  // Punch actions
  const handlePunch = async (type) => {
    try {
      await (type === "in" ? portalService.checkIn() : portalService.checkOut());
      triggerToast(type === "in" ? "Checked in successfully." : "Checked out successfully.", "success");
      reload();
    } catch (err) {
      triggerToast(err.response?.data?.message || "Punch action failed.", "error");
    }
  };

  // Leave Submit
  const handleRequestLeave = async (e) => {
    e.preventDefault();
    if (!leaveForm.fromDate || !leaveForm.toDate) {
      triggerToast("Please select valid dates.", "error");
      return;
    }
    const start = new Date(leaveForm.fromDate);
    const end = new Date(leaveForm.toDate);
    if (end < start) {
      triggerToast("To Date cannot be earlier than From Date.", "error");
      return;
    }

    try {
      await portalService.createLeaveRequest(leaveForm);
      reloadLeaves();
      setLeaveModalOpen(false);
      setLeaveForm({ requestType: "Leave", fromDate: "", toDate: "", reason: "" });
      triggerToast("Leave / OD request submitted successfully.", "success");
    } catch (err) {
      triggerToast(err.response?.data?.message || "Unable to submit leave request.", "error");
    }
  };

  // Leave Review
  const handleReviewLeave = async (leaveId, status) => {
    try {
      await portalService.reviewLeaveRequest(leaveId, {
        status,
        adminNote: `${status} by ${user?.role}`
      });
      reloadLeaves();
      triggerToast(`Leave request marked ${status.toLowerCase()}.`, "success");
    } catch (err) {
      triggerToast(err.response?.data?.message || "Unable to review request.", "error");
    }
  };

  // Helper: check if check-in time is late (after 10:15 AM)
  const isTimeLate = (loginTime) => {
    if (!loginTime) return false;
    const date = new Date(loginTime);
    const hours = date.getHours();
    const minutes = date.getMinutes();
    return hours > 10 || (hours === 10 && minutes > 15);
  };

  // CORE ATTENDANCE ENGINE (Calculates present, absent, late, leaves with dates)
  const studentFullHistory = useMemo(() => {
    if (!isStudent) return [];
    
    let startDate = new Date("2026-05-18"); // Fallback standard start date
    if (studentProfile?.joiningDate) {
      startDate = new Date(studentProfile.joiningDate);
    }
    
    const today = new Date();
    const rows = [];
    const recordMap = new Map();
    
    attendanceData.forEach(r => {
      if (r.date) recordMap.set(r.date, r);
    });

    let currentDate = new Date(startDate);
    while (currentDate <= today) {
      const dayOfWeek = currentDate.getDay();
      // Skip weekends
      if (dayOfWeek !== 0 && dayOfWeek !== 6) {
        const dateKey = currentDate.toISOString().slice(0, 10);
        const hasRecord = recordMap.get(dateKey);
        
        const formattedDate = currentDate.toLocaleDateString("en-GB", {
          day: "numeric", month: "short", year: "numeric"
        }) + `, ${currentDate.toLocaleDateString("en-US", { weekday: "short" })}`;

        if (hasRecord) {
          let totalHours = 0;
          if (hasRecord.loginTime && hasRecord.logoutTime) {
            const diff = new Date(hasRecord.logoutTime) - new Date(hasRecord.loginTime);
            totalHours = Number((diff / (1000 * 60 * 60)).toFixed(1));
          }

          const late = isTimeLate(hasRecord.loginTime);
          rows.push({
            dateKey,
            dateDisplay: formattedDate,
            punchIn: hasRecord.loginTime ? new Date(hasRecord.loginTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "--:--",
            punchOut: hasRecord.logoutTime ? new Date(hasRecord.logoutTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "--:--",
            hours: totalHours || "--",
            status: hasRecord.status === "completed" ? (late ? "Late" : "Present") : "Checked In",
            isLate: late,
            isAbsent: false,
            isLeave: false
          });
        } else {
          // Check approved leaves
          let isLeave = false;
          let leaveType = "Leave";
          leavesList.forEach(leave => {
            if (leave.status === "Approved") {
              const startL = new Date(leave.fromDate);
              const endL = new Date(leave.toDate);
              if (currentDate >= startL && currentDate <= endL) {
                isLeave = true;
                leaveType = leave.requestType || "Leave";
              }
            }
          });

          rows.push({
            dateKey,
            dateDisplay: formattedDate,
            punchIn: "--:--",
            punchOut: "--:--",
            hours: "--",
            status: isLeave ? leaveType : "Absent",
            isLate: false,
            isAbsent: !isLeave,
            isLeave: isLeave
          });
        }
      }
      currentDate.setDate(currentDate.getDate() + 1);
    }
    return rows.reverse();
  }, [isStudent, attendanceData, leavesList, studentProfile]);

  // Calculations for Student view
  const studentStats = useMemo(() => {
    if (!isStudent) return { present: 0, absent: 0, leave: 0, late: 0, totalHours: 0, percent: 0, pendingRequests: 0 };
    
    let present = 0;
    let absent = 0;
    let leave = 0;
    let late = 0;
    let totalHours = 0;

    studentFullHistory.forEach(r => {
      if (r.status === "Present" || r.status === "Checked In") present++;
      else if (r.status === "Late") late++;
      else if (r.isLeave) leave++;
      else if (r.isAbsent) absent++;

      if (typeof r.hours === "number") {
        totalHours += r.hours;
      }
    });

    const divisor = present + late + absent;
    const percent = divisor > 0 ? Math.round(((present + late) / divisor) * 100) : 100;
    const pendingRequests = leavesList.filter(l => l.status === "Pending").length;

    return { present, absent, leave, late, totalHours: totalHours.toFixed(1), percent, pendingRequests };
  }, [isStudent, studentFullHistory, leavesList]);

  // Calculations for Mentor/Admin View
  const todayIso = new Date().toISOString().slice(0, 10);
  const attendanceByStudentDate = useMemo(() => {
    const map = new Map();
    attendanceData.forEach(r => {
      const key = `${r.studentId?._id || r.studentId}-${r.date}`;
      map.set(key, r);
    });
    return map;
  }, [attendanceData]);

  const mentorStudents = useMemo(() => {
    if (assignedStudents.length) {
      return assignedStudents.map(s => ({ id: s._id || s.id, name: s.name, department: s.department }));
    }
    return [...new Map(attendanceData.map((record) => [
      record.studentId?._id, 
      { id: record.studentId?._id, name: record.studentId?.name || "Student", department: record.studentId?.department || "" }
    ]).filter(([id]) => id)).values()];
  }, [assignedStudents, attendanceData]);

  const managerStats = useMemo(() => {
    if (isStudent) return null;

    let presentToday = 0;
    let lateToday = 0;
    let totalHours = 0;
    let totalLate = 0;

    // Daily punches
    attendanceData.forEach(r => {
      if (r.date === todayIso) {
        presentToday++;
        if (isTimeLate(r.loginTime)) lateToday++;
      }
      
      // Calculate total hours
      if (r.loginTime && r.logoutTime) {
        const diff = new Date(r.logoutTime) - new Date(r.loginTime);
        totalHours += diff / (1000 * 60 * 60);
      }
      
      if (isTimeLate(r.loginTime)) {
        totalLate++;
      }
    });

    const pendingRequests = leavesList.filter(l => l.status === "Pending").length;
    const totalRecords = attendanceData.length;
    const completed = attendanceData.filter(r => r.status === "completed" || r.logoutTime).length;
    const averagePercent = totalRecords > 0 ? Math.round((completed / totalRecords) * 100) : 100;

    return {
      presentToday,
      absentToday: Math.max(mentorStudents.length - presentToday, 0),
      totalHours: totalHours.toFixed(1),
      totalLate,
      pendingRequests,
      averagePercent
    };
  }, [isStudent, attendanceData, leavesList, mentorStudents, todayIso]);

  // Build List Rows for Mentor/Admin
  const managerListRows = useMemo(() => {
    if (isStudent) return [];
    
    const startRange = fromDate || todayIso;
    const endRange = toDate || fromDate || todayIso;
    const dateKeys = [];
    
    for (let d = new Date(startRange); d <= new Date(endRange); d.setDate(d.getDate() + 1)) {
      dateKeys.push(d.toISOString().slice(0, 10));
    }

    return mentorStudents.flatMap((student) =>
      dateKeys.map((date) => {
        const record = attendanceByStudentDate.get(`${student.id}-${date}`);
        const punchIn = record?.loginTime ? new Date(record.loginTime) : null;
        const punchOut = record?.logoutTime ? new Date(record.logoutTime) : null;
        const hours = punchIn && punchOut ? ((punchOut - punchIn) / (1000 * 60 * 60)).toFixed(1) : "--";
        const late = isTimeLate(record?.loginTime);
        const status = record ? (late ? "Late" : "Present") : "Absent";
        
        return {
          id: `${student.id}-${date}`,
          student,
          date,
          punchInDisplay: punchIn ? punchIn.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "--:--",
          punchOutDisplay: punchOut ? punchOut.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "--:--",
          hours,
          status
        };
      })
    ).filter(row => 
      (!studentFilter || row.student.id === studentFilter) &&
      (!statusFilter || row.status === statusFilter)
    ).reverse();
  }, [isStudent, fromDate, toDate, todayIso, mentorStudents, attendanceByStudentDate, studentFilter, statusFilter]);

  const paginatedManagerRows = useMemo(() => {
    return managerListRows.slice((page - 1) * pageSize, page * pageSize);
  }, [managerListRows, page]);

  const totalPages = Math.max(Math.ceil(managerListRows.length / pageSize), 1);

  useEffect(() => {
    setPage(1);
  }, [studentFilter, statusFilter, fromDate, toDate]);

  // Custom SVG Line/Area Chart for "Working Hours Trend" (Last 7 days of attendance)
  const workingHoursChartData = useMemo(() => {
    const history = isStudent 
      ? [...studentFullHistory].reverse().filter(r => typeof r.hours === "number")
      : attendanceData.filter(r => r.loginTime && r.logoutTime).sort((a, b) => new Date(a.date) - new Date(b.date));
      
    const last7 = history.slice(-7);
    return last7.map(item => {
      let hrs = 0;
      let label = "";
      if (isStudent) {
        hrs = item.hours;
        label = item.dateKey.slice(5); // MM-DD
      } else {
        const diff = new Date(item.logoutTime) - new Date(item.loginTime);
        hrs = Number((diff / (1000 * 60 * 60)).toFixed(1));
        label = item.date ? item.date.slice(5) : "";
      }
      return { label, hours: hrs };
    });
  }, [isStudent, studentFullHistory, attendanceData]);

  const hoursChartSvg = useMemo(() => {
    if (workingHoursChartData.length < 2) return null;
    const width = 500;
    const height = 180;
    const paddingX = 40;
    const paddingY = 25;
    
    const maxVal = Math.max(...workingHoursChartData.map(d => d.hours), 8);
    const points = workingHoursChartData.map((d, i) => {
      const x = paddingX + (i * (width - 2 * paddingX)) / (workingHoursChartData.length - 1);
      const y = height - paddingY - (d.hours * (height - 2 * paddingY)) / maxVal;
      return { x, y, ...d };
    });

    const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
    const areaPath = `${linePath} L ${points[points.length - 1].x} ${height - paddingY} L ${points[0].x} ${height - paddingY} Z`;

    return { points, linePath, areaPath, maxVal, width, height, paddingX, paddingY };
  }, [workingHoursChartData]);

  // Monthly bar chart data helper
  const monthlyTrendData = useMemo(() => {
    return Array.from({ length: 6 }, (_, index) => {
      const date = new Date();
      date.setMonth(date.getMonth() - (5 - index));
      const label = date.toLocaleString([], { month: "short" });
      const month = date.getMonth();
      const year = date.getFullYear();
      
      const records = attendanceData.filter((record) => {
        const recordDate = new Date(record.date);
        return recordDate.getMonth() === month && recordDate.getFullYear() === year;
      });
      
      const completedCount = records.filter(r => r.logoutTime || r.status === "completed").length;
      const rate = records.length ? Math.round((completedCount / records.length) * 100) : 0;
      return { label, value: rate };
    });
  }, [attendanceData]);

  // Attendance Calendar Grid Builder
  const calendarCells = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    
    // Day of week offset (0 = Sunday, 1 = Monday, etc.)
    // Map to make Mon = 0, Sun = 6
    let startOffset = firstDay.getDay() - 1;
    if (startOffset < 0) startOffset = 6;
    
    const daysInMonth = lastDay.getDate();
    const cells = [];

    // Fill preceding empty slots
    for (let i = 0; i < startOffset; i++) {
      cells.push({ empty: true, key: `empty-${i}` });
    }

    // Map log files
    const logMap = new Map();
    if (isStudent) {
      studentFullHistory.forEach(r => {
        logMap.set(r.dateKey, r);
      });
    } else {
      // For manager, map percentage of present students
      attendanceData.forEach(r => {
        if (!logMap.has(r.date)) logMap.set(r.date, []);
        logMap.get(r.date).push(r);
      });
    }

    // Fill actual month dates
    for (let day = 1; day <= daysInMonth; day++) {
      const cellDate = new Date(year, month, day);
      const dateKey = cellDate.toISOString().slice(0, 10);
      const isWeekend = cellDate.getDay() === 0 || cellDate.getDay() === 6;
      const isFuture = cellDate > new Date();
      
      let status = "Future";
      let details = "";
      
      if (!isFuture) {
        if (isWeekend) {
          status = "Weekend";
        } else if (isStudent) {
          const log = logMap.get(dateKey);
          if (log) {
            status = log.status;
            details = log.hours !== "--" ? `${log.hours} hrs` : log.status;
          } else {
            status = "Absent";
          }
        } else {
          // Manager daily stats summary
          const punches = logMap.get(dateKey) || [];
          const present = punches.filter(p => p.status === "completed" || p.logoutTime).length;
          const total = mentorStudents.length;
          const rate = total > 0 ? Math.round((present / total) * 100) : 0;
          status = rate >= 80 ? "High" : rate >= 50 ? "Medium" : rate > 0 ? "Low" : "None";
          details = `${present}/${total} Interns`;
        }
      }

      cells.push({
        empty: false,
        day,
        dateKey,
        isWeekend,
        isFuture,
        status,
        details,
        key: `day-${day}`
      });
    }

    return cells;
  }, [currentMonth, isStudent, studentFullHistory, attendanceData, mentorStudents]);

  return (
    <main className="space-y-6 px-6 py-8 sm:px-8 bg-slate-50 min-h-[calc(100vh-80px)] select-none">
      <Toast message={toast.message || error || leavesError} type={toast.message ? toast.type : "error"} />

      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-blue-950 tracking-tight">
            {isStudent ? "Attendance Hub" : "Attendance Monitoring"}
          </h1>
          <p className="text-sm font-semibold text-slate-400 mt-1">
            {isStudent 
              ? "Track working hours, log punches, request leaves, and review metrics." 
              : "Monitor student log files, view attendance percentages, and review leaves."}
          </p>
        </div>

        {isStudent && (
          <div className="flex items-center gap-3">
            <button
              onClick={() => handlePunch("in")}
              className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-5 py-3 text-xs font-bold text-white hover:bg-blue-700 active:scale-[0.98] transition-all shadow-sm"
            >
              <LogIn size={15} />
              Punch In
            </button>
            <button
              onClick={() => handlePunch("out")}
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-600 px-5 py-3 text-xs font-bold text-slate-600 active:scale-[0.98] transition-all shadow-sm"
            >
              <LogOut size={15} />
              Punch Out
            </button>
          </div>
        )}
      </section>

      {/* 1. Summary Cards */}
      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {isStudent ? (
          <>
            {/* Card 1: Attendance Percentage */}
            <article className="bg-white border border-slate-100 rounded-3xl p-5 flex items-center justify-between shadow-sm">
              <div className="space-y-1">
                <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Attendance Rate</span>
                <span className="text-2xl font-black text-blue-600 font-sans block">{studentStats.percent}%</span>
              </div>
              <div className="h-10 w-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <TrendingUp size={18} />
              </div>
            </article>

            {/* Card 2: Total Working Hours */}
            <article className="bg-white border border-slate-100 rounded-3xl p-5 flex items-center justify-between shadow-sm">
              <div className="space-y-1">
                <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Total Work Hours</span>
                <span className="text-2xl font-black text-slate-800 font-sans block">{studentStats.totalHours} hrs</span>
              </div>
              <div className="h-10 w-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Clock size={18} />
              </div>
            </article>

            {/* Card 3: Late Entries */}
            <article className="bg-white border border-slate-100 rounded-3xl p-5 flex items-center justify-between shadow-sm">
              <div className="space-y-1">
                <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Late Entries</span>
                <span className="text-2xl font-black text-amber-500 font-sans block">{studentStats.late} days</span>
              </div>
              <div className="h-10 w-10 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center">
                <LogIn size={18} />
              </div>
            </article>

            {/* Card 4: Leave Requests */}
            <article className="bg-white border border-slate-100 rounded-3xl p-5 flex items-center justify-between shadow-sm">
              <div className="space-y-1">
                <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Awaiting Review</span>
                <span className="text-2xl font-black text-purple-600 font-sans block">{studentStats.pendingRequests} requests</span>
              </div>
              <div className="h-10 w-10 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center">
                <CalendarPlus size={18} />
              </div>
            </article>
          </>
        ) : (
          <>
            {/* Mentor Card 1: Attendance Percentage */}
            <article className="bg-white border border-slate-100 rounded-3xl p-5 flex items-center justify-between shadow-sm">
              <div className="space-y-1">
                <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Average Rate</span>
                <span className="text-2xl font-black text-blue-600 font-sans block">{managerStats.averagePercent}%</span>
              </div>
              <div className="h-10 w-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <TrendingUp size={18} />
              </div>
            </article>

            {/* Mentor Card 2: Total Working Hours Logged */}
            <article className="bg-white border border-slate-100 rounded-3xl p-5 flex items-center justify-between shadow-sm">
              <div className="space-y-1">
                <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Total Hours Logged</span>
                <span className="text-2xl font-black text-slate-800 font-sans block">{managerStats.totalHours} hrs</span>
              </div>
              <div className="h-10 w-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Clock size={18} />
              </div>
            </article>

            {/* Mentor Card 3: Late Entries */}
            <article className="bg-white border border-slate-100 rounded-3xl p-5 flex items-center justify-between shadow-sm">
              <div className="space-y-1">
                <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Late Entries</span>
                <span className="text-2xl font-black text-amber-500 font-sans block">{managerStats.totalLate} total</span>
              </div>
              <div className="h-10 w-10 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center">
                <LogIn size={18} />
              </div>
            </article>

            {/* Mentor Card 4: Leave Requests */}
            <article className="bg-white border border-slate-100 rounded-3xl p-5 flex items-center justify-between shadow-sm">
              <div className="space-y-1">
                <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Pending Requests</span>
                <span className="text-2xl font-black text-purple-600 font-sans block">{managerStats.pendingRequests}</span>
              </div>
              <div className="h-10 w-10 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center">
                <CalendarPlus size={18} />
              </div>
            </article>
          </>
        )}
      </section>

      {/* 2. Attendance Statistics Dashboard */}
      {isStudent ? (
        <section className="grid gap-4 grid-cols-2 lg:grid-cols-4 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm">
          <div className="text-center p-3 border-r border-slate-100 last:border-0">
            <span className="text-3xl font-black text-emerald-600">{studentStats.present}</span>
            <span className="block text-xs font-bold text-slate-400 mt-1 uppercase tracking-wider">Present Days</span>
          </div>
          <div className="text-center p-3 border-r border-slate-100 last:border-0">
            <span className="text-3xl font-black text-rose-500">{studentStats.absent}</span>
            <span className="block text-xs font-bold text-slate-400 mt-1 uppercase tracking-wider">Absent Days</span>
          </div>
          <div className="text-center p-3 border-r border-slate-100 last:border-0">
            <span className="text-3xl font-black text-blue-600">{studentStats.leave}</span>
            <span className="block text-xs font-bold text-slate-400 mt-1 uppercase tracking-wider">Leave Days</span>
          </div>
          <div className="text-center p-3 last:border-0">
            <span className="text-3xl font-black text-amber-500">{studentStats.late}</span>
            <span className="block text-xs font-bold text-slate-400 mt-1 uppercase tracking-wider">Late Days</span>
          </div>
        </section>
      ) : (
        <section className="grid gap-4 grid-cols-2 lg:grid-cols-4 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm">
          <div className="text-center p-3 border-r border-slate-100 last:border-0">
            <span className="text-3xl font-black text-emerald-600">{managerStats.presentToday}</span>
            <span className="block text-xs font-bold text-slate-400 mt-1 uppercase tracking-wider">Present Today</span>
          </div>
          <div className="text-center p-3 border-r border-slate-100 last:border-0">
            <span className="text-3xl font-black text-rose-500">{managerStats.absentToday}</span>
            <span className="block text-xs font-bold text-slate-400 mt-1 uppercase tracking-wider">Absent Today</span>
          </div>
          <div className="text-center p-3 border-r border-slate-100 last:border-0">
            <span className="text-3xl font-black text-amber-500">{managerStats.totalLate}</span>
            <span className="block text-xs font-bold text-slate-400 mt-1 uppercase tracking-wider">Total Late</span>
          </div>
          <div className="text-center p-3 last:border-0">
            <span className="text-3xl font-black text-purple-600">{managerStats.pendingRequests}</span>
            <span className="block text-xs font-bold text-slate-400 mt-1 uppercase tracking-wider">Pending Requests</span>
          </div>
        </section>
      )}

      {/* Navigation and Sub-tabs */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200/60 pb-3">
        <div className="flex bg-white p-1 rounded-2xl border border-slate-100 shadow-sm self-start">
          <button
            onClick={() => setActiveTab("log")}
            className={`rounded-xl px-5 py-2.5 text-xs font-extrabold transition-all duration-200 ${
              activeTab === "log"
                ? "bg-blue-600 text-white shadow-sm shadow-blue-500/10"
                : "text-slate-400 hover:text-slate-800"
            }`}
          >
            Attendance Logs
          </button>
          <button
            onClick={() => setActiveTab("calendar")}
            className={`rounded-xl px-5 py-2.5 text-xs font-extrabold transition-all duration-200 ${
              activeTab === "calendar"
                ? "bg-blue-600 text-white shadow-sm shadow-blue-500/10"
                : "text-slate-400 hover:text-slate-800"
            }`}
          >
            Attendance Calendar
          </button>
          <button
            onClick={() => setActiveTab("leaves")}
            className={`rounded-xl px-5 py-2.5 text-xs font-extrabold transition-all duration-200 ${
              activeTab === "leaves"
                ? "bg-blue-600 text-white shadow-sm shadow-blue-500/10"
                : "text-slate-400 hover:text-slate-800"
            }`}
          >
            Leave & OD Management
          </button>
        </div>

        {isStudent && (
          <button
            onClick={() => setLeaveModalOpen(true)}
            className="flex items-center justify-center gap-2 rounded-2xl bg-blue-600 px-5 py-3.5 text-xs font-bold text-white hover:bg-blue-700 active:scale-[0.96] shadow-sm shadow-blue-500/10 transition-all self-start sm:self-auto"
          >
            <CalendarPlus size={15} />
            Apply Leave / OD
          </button>
        )}
      </section>

      {/* 3. Visual Charts & Trends (Shown on Log and Calendar tabs) */}
      {activeTab === "log" && (
        <section className="grid gap-6 lg:grid-cols-2">
          {/* Monthly Attendance Trend */}
          <article className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm">
            <h3 className="text-base font-black text-slate-800 mb-6 flex items-center gap-2">
              <BarChart3 size={18} className="text-blue-500" />
              Monthly Attendance Trend
            </h3>
            <div className="flex h-44 items-end gap-5 pt-4">
              {monthlyTrendData.map((item) => (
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

          {/* Working Hours Trend SVG Chart */}
          <article className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm">
            <h3 className="text-base font-black text-slate-800 mb-6 flex items-center gap-2">
              <TrendingUp size={18} className="text-emerald-500" />
              Working Hours Trend (Last 7 Sessions)
            </h3>
            
            {hoursChartSvg ? (
              <div className="relative">
                <svg viewBox={`0 0 ${hoursChartSvg.width} ${hoursChartSvg.height}`} className="w-full h-auto">
                  <defs>
                    <linearGradient id="hoursGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity="0.2"/>
                      <stop offset="100%" stopColor="#10b981" stopOpacity="0.0"/>
                    </linearGradient>
                  </defs>
                  
                  {/* Grid Lines */}
                  {[0, 0.25, 0.5, 0.75, 1].map((r, idx) => {
                    const y = hoursChartSvg.paddingY + r * (hoursChartSvg.height - 2 * hoursChartSvg.paddingY);
                    const label = (hoursChartSvg.maxVal * (1 - r)).toFixed(1);
                    return (
                      <g key={idx} className="stroke-slate-100 dark:stroke-slate-800">
                        <line x1={hoursChartSvg.paddingX} y1={y} x2={hoursChartSvg.width - hoursChartSvg.paddingX} y2={y} strokeWidth="1" strokeDasharray="3 3" />
                        <text x={hoursChartSvg.paddingX - 10} y={y + 4} className="fill-slate-400 text-[10px] font-bold stroke-none" textAnchor="end">{label}h</text>
                      </g>
                    );
                  })}
                  
                  {/* Area fill */}
                  <path d={hoursChartSvg.areaPath} fill="url(#hoursGrad)" className="transition-all duration-300" />
                  
                  {/* Line stroke */}
                  <path d={hoursChartSvg.linePath} fill="none" stroke="#10b981" strokeWidth="3" className="transition-all duration-300" />
                  
                  {/* Markers & Labels */}
                  {hoursChartSvg.points.map((p, idx) => (
                    <g key={idx} className="group cursor-pointer">
                      <circle cx={p.x} cy={p.y} r="5" fill="#10b981" stroke="#fff" strokeWidth="2" />
                      <circle cx={p.x} cy={p.y} r="9" fill="#10b981" opacity="0" className="hover:opacity-20 transition-all" />
                      <text x={p.x} y={hoursChartSvg.height - 5} className="fill-slate-400 text-[9px] font-bold stroke-none" textAnchor="middle">{p.label}</text>
                      <text x={p.x} y={p.y - 10} className="fill-slate-700 text-[9px] font-black stroke-none" textAnchor="middle">{p.hours}h</text>
                    </g>
                  ))}
                </svg>
              </div>
            ) : (
              <div className="h-44 flex items-center justify-center text-sm font-semibold text-slate-400">
                Not enough log history to render line trend.
              </div>
            )}
          </article>
        </section>
      )}

      {/* 4. Tab Contents */}
      
      {/* Tab A: Log list */}
      {activeTab === "log" && (
        <section className="space-y-4">
          {!isStudent && (
            <div className="grid gap-3 rounded-3xl border border-slate-100 bg-white p-4 shadow-sm md:grid-cols-4">
              <select 
                value={studentFilter} 
                onChange={(e) => setStudentFilter(e.target.value)} 
                className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-600 outline-none"
              >
                <option value="">All Students</option>
                {mentorStudents.map((std) => (
                  <option key={std.id} value={std.id}>{std.name}</option>
                ))}
              </select>
              <input 
                type="date" 
                value={fromDate} 
                onChange={(e) => setFromDate(e.target.value)} 
                className="rounded-2xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-600 outline-none" 
              />
              <input 
                type="date" 
                value={toDate} 
                onChange={(e) => setToDate(e.target.value)} 
                className="rounded-2xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-600 outline-none" 
              />
              <select 
                value={statusFilter} 
                onChange={(e) => setStatusFilter(e.target.value)} 
                className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-600 outline-none"
              >
                <option value="">All Statuses</option>
                <option value="Present">Present</option>
                <option value="Absent">Absent</option>
                <option value="Late">Late</option>
              </select>
            </div>
          )}

          {isStudent ? (
            loading ? (
              <p className="text-sm font-semibold text-slate-400 bg-white p-8 rounded-3xl border">Loading log records...</p>
            ) : (
              <div className="bg-white rounded-3xl border overflow-hidden shadow-sm">
                <DataTable
                  columns={[
                    { key: "dateDisplay", header: "Date" },
                    { key: "punchIn", header: "Punch In" },
                    { key: "punchOut", header: "Punch Out" },
                    { key: "hours", header: "Total Hours", render: (r) => typeof r.hours === "number" ? `${r.hours} hrs` : r.hours },
                    { key: "status", header: "Status", render: (r) => {
                      const tone = r.status === "Present" 
                        ? "bg-emerald-50 text-emerald-700 border-emerald-100" 
                        : r.status === "Late" 
                        ? "bg-amber-50 text-amber-700 border-amber-100" 
                        : r.status === "Absent" 
                        ? "bg-rose-50 text-rose-700 border-rose-100" 
                        : "bg-blue-50 text-blue-700 border-blue-100";
                      return <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-extrabold uppercase tracking-wider ${tone}`}>{r.status}</span>;
                    }}
                  ]}
                  rows={studentFullHistory.slice((page - 1) * pageSize, page * pageSize)}
                  emptyMessage="No attendance logs logged yet."
                />
                
                {/* Student pagination controls */}
                <div className="flex flex-col gap-3 bg-white px-5 py-4 text-sm font-bold text-slate-500 sm:flex-row sm:items-center sm:justify-between border-t">
                  <span>Showing {Math.min(pageSize, studentFullHistory.length)} of {studentFullHistory.length} logs</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage(c => Math.max(c - 1, 1))}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-extrabold disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <span className="text-xs font-extrabold">Page {page} of {Math.max(1, Math.ceil(studentFullHistory.length / pageSize))}</span>
                    <button
                      type="button"
                      disabled={page >= Math.ceil(studentFullHistory.length / pageSize)}
                      onClick={() => setPage(c => Math.min(c + 1, Math.ceil(studentFullHistory.length / pageSize)))}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-extrabold disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </div>
            )
          ) : (
            loading ? (
              <p className="text-sm font-semibold text-slate-400 bg-white p-8 rounded-3xl border">Loading student records...</p>
            ) : (
              <div className="bg-white rounded-3xl border overflow-hidden shadow-sm">
                <DataTable
                  columns={[
                    { key: "student", header: "Student Name", render: (r) => <span className="font-extrabold text-slate-800">{r.student.name}</span> },
                    { key: "date", header: "Date", render: (r) => formatDate(r.date) },
                    { key: "punchIn", header: "Punch In", render: (r) => r.punchInDisplay },
                    { key: "punchOut", header: "Punch Out", render: (r) => r.punchOutDisplay },
                    { key: "hours", header: "Working Hours", render: (r) => r.hours !== "--" ? `${r.hours} hrs` : "--" },
                    { key: "status", header: "Status", render: (r) => {
                      const tone = r.status === "Present" 
                        ? "bg-emerald-50 text-emerald-700 border-emerald-100" 
                        : r.status === "Late" 
                        ? "bg-amber-50 text-amber-700 border-amber-100" 
                        : "bg-rose-50 text-rose-700 border-rose-100";
                      return <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-extrabold uppercase tracking-wider ${tone}`}>{r.status}</span>;
                    }}
                  ]}
                  rows={paginatedManagerRows}
                  emptyMessage="No attendance logs found matching filters."
                />
                
                {/* Manager pagination controls */}
                <div className="flex flex-col gap-3 bg-white px-5 py-4 text-sm font-bold text-slate-500 sm:flex-row sm:items-center sm:justify-between border-t">
                  <span>Showing {paginatedManagerRows.length} of {managerListRows.length} records</span>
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
              </div>
            )
          )}
        </section>
      )}

      {/* Tab B: Attendance Calendar */}
      {activeTab === "calendar" && (
        <section className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-black text-slate-800 flex items-center gap-2">
              <CalendarDays size={18} className="text-blue-500" />
              Attendance Calendar
            </h3>
            
            <div className="flex items-center gap-2">
              <button 
                onClick={() => setCurrentMonth(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))}
                className="p-2 border rounded-xl hover:bg-slate-50 text-slate-500"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="text-sm font-extrabold text-slate-800 min-w-28 text-center uppercase tracking-wider">
                {currentMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
              </span>
              <button 
                onClick={() => setCurrentMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))}
                className="p-2 border rounded-xl hover:bg-slate-50 text-slate-500"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          {/* Grid Labels */}
          <div className="grid grid-cols-7 gap-2 text-center text-xs font-bold text-slate-400 border-b pb-2 uppercase tracking-widest">
            <div>Mon</div>
            <div>Tue</div>
            <div>Wed</div>
            <div>Thu</div>
            <div>Fri</div>
            <div className="text-slate-300">Sat</div>
            <div className="text-slate-300">Sun</div>
          </div>

          {/* Grid Cells */}
          <div className="grid grid-cols-7 gap-2">
            {calendarCells.map((cell) => {
              if (cell.empty) {
                return <div key={cell.key} className="h-16 rounded-2xl bg-slate-50/20" />;
              }

              // Color mapping
              let style = "bg-slate-50 border-slate-200 text-slate-400"; // default future or blank
              
              if (cell.status === "Present" || cell.status === "High") {
                style = "bg-emerald-50 text-emerald-700 border-emerald-100 hover:bg-emerald-100/50";
              } else if (cell.status === "Late" || cell.status === "Medium") {
                style = "bg-amber-50 text-amber-700 border-amber-100 hover:bg-amber-100/50";
              } else if (cell.status === "Absent" || cell.status === "Low" || cell.status === "None") {
                style = "bg-rose-50 text-rose-700 border-rose-100 hover:bg-rose-100/50";
              } else if (cell.isWeekend) {
                style = "bg-slate-50 text-slate-300 border-slate-100";
              } else if (cell.status !== "Future") {
                // On leave or OD
                style = "bg-blue-50 text-blue-700 border-blue-100 hover:bg-blue-100/50";
              }

              return (
                <div 
                  key={cell.key}
                  className={`h-16 border rounded-2xl p-2 flex flex-col justify-between transition-all group relative ${style}`}
                >
                  <span className="text-xs font-black">{cell.day}</span>
                  {cell.details && (
                    <span className="text-[9px] font-extrabold truncate uppercase block tracking-wide">
                      {cell.details}
                    </span>
                  )}
                  {/* Tooltip */}
                  {!cell.isFuture && (
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block z-10 bg-slate-900 text-white text-[10px] font-bold px-2.5 py-1.5 rounded-lg shadow-lg whitespace-nowrap">
                      {cell.dateKey}: {cell.status} {cell.details ? `(${cell.details})` : ""}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Tab C: Leave History & Approvals */}
      {activeTab === "leaves" && (
        <section className="space-y-4">
          <div className="bg-white rounded-3xl border overflow-hidden shadow-sm">
            {leavesLoading ? (
              <p className="text-sm text-slate-500 p-8 font-semibold">Loading leaves...</p>
            ) : (
              <DataTable
                emptyMessage="No leave or OD requests found."
                columns={[
                  { key: "student", header: "Student", render: (row) => <span className="font-extrabold text-slate-800">{row.studentId?.name || "Student"}</span> },
                  { key: "requestType", header: "Type", render: (row) => <span className="font-bold text-slate-700">{row.requestType}</span> },
                  { key: "fromDate", header: "From", render: (row) => formatDate(row.fromDate) },
                  { key: "toDate", header: "To", render: (row) => formatDate(row.toDate) },
                  { key: "totalDays", header: "Duration", render: (row) => <span className="font-bold">{row.totalDays} Days</span> },
                  { key: "reason", header: "Reason", render: (row) => <span className="text-xs">{row.reason}</span> },
                  {
                    key: "status",
                    header: "Status",
                    render: (row) => {
                      const tone = row.status === "Approved"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                        : row.status === "Rejected"
                        ? "bg-rose-50 text-rose-700 border-rose-100"
                        : "bg-amber-50 text-amber-700 border-amber-100";
                      return <span className={`rounded-lg border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${tone}`}>{row.status}</span>;
                    }
                  },
                  {
                    key: "actions",
                    header: isStudent ? "Admin Note" : "Actions",
                    render: (row) => {
                      if (isStudent) {
                        return <span className="text-xs text-slate-400 font-semibold italic">{row.adminNote || "Pending review"}</span>;
                      }

                      return row.status === "Pending" ? (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handleReviewLeave(row._id, "Approved")}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 shadow-sm"
                          >
                            <CheckCircle2 size={13} />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewLeave(row._id, "Rejected")}
                            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50"
                          >
                            <XCircle size={13} />
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs font-semibold text-slate-400">{row.adminNote || "Reviewed"}</span>
                      );
                    }
                  }
                ]}
                rows={leavesList}
              />
            )}
          </div>
        </section>
      )}

      {/* Leave Modal (Student) */}
      <Modal open={leaveModalOpen} title="Apply Leave / OD" onClose={() => setLeaveModalOpen(false)}>
        <form onSubmit={handleRequestLeave} className="space-y-4 text-sm text-slate-700">
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">Request Type</label>
            <select
              value={leaveForm.requestType}
              onChange={(e) => setLeaveForm(prev => ({ ...prev, requestType: e.target.value }))}
              className="w-full rounded-2xl border border-slate-200 px-4 py-3 bg-white outline-none focus:border-blue-500"
            >
              <option value="Leave">Leave</option>
              <option value="On Duty (OD)">On Duty (OD)</option>
              <option value="Sick Leave">Sick Leave</option>
            </select>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="block font-bold text-slate-700 mb-1.5">From Date</span>
              <input
                type="date"
                required
                value={leaveForm.fromDate}
                onChange={(e) => setLeaveForm(prev => ({ ...prev, fromDate: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              />
            </label>

            <label className="block">
              <span className="block font-bold text-slate-700 mb-1.5">To Date</span>
              <input
                type="date"
                required
                value={leaveForm.toDate}
                onChange={(e) => setLeaveForm(prev => ({ ...prev, toDate: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              />
            </label>
          </div>

          <div>
            <label className="block">
              <span className="block font-bold text-slate-700 mb-1.5">Reason</span>
              <textarea
                required
                rows="3"
                placeholder="Please describe why you are requesting leave or OD..."
                value={leaveForm.reason}
                onChange={(e) => setLeaveForm(prev => ({ ...prev, reason: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              />
            </label>
          </div>

          <button
            type="submit"
            className="w-full rounded-2xl bg-blue-600 py-3.5 text-sm font-bold text-white hover:bg-blue-700 active:scale-[0.98] transition-all shadow-sm"
          >
            Submit Application
          </button>
        </form>
      </Modal>
    </main>
  );
};

// Simple date formatter
const formatDate = (dateStr) => {
  if (!dateStr) return "--";
  try {
    return new Date(dateStr).toLocaleDateString("en-GB", {
      day: "numeric", month: "short", year: "numeric"
    });
  } catch {
    return dateStr;
  }
};

export default AttendancePage;
