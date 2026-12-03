import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Award,
  Bell,
  BriefcaseBusiness,
  CheckCircle2,
  ClipboardList,
  ShieldCheck,
  Star,
  Timer,
  Users,
  Clock,
  Rocket,
  FolderOpen,
  Download,
  Lock,
  Play,
  Square,
  Sparkles,
  UsersRound,
  GraduationCap,
  TrendingUp,
  Percent,
  FileText,
  Calendar,
  ArrowRight,
  AlertCircle,
  Plus,
  MoreVertical,
  BarChart3,
  PieChart,
  Settings,
  Eye,
  Video,
  MessageSquare
} from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import DashboardCard from "../components/DashboardCard.jsx";
import ProgressBar from "../components/ProgressBar.jsx";
import { ROLE_GROUPS } from "../routes/roleAccess.js";
import { portalService } from "../services/portalService.js";
import Toast from "../components/Toast.jsx";
import ThemeToggle from "../components/ThemeToggle.jsx";
import Modal from "../components/Modal.jsx";
import ChatModal from "../components/ChatModal.jsx";
import { getAssetUrl } from "../api/axios.js";
import logoImg from "../components/logo.png";

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

const dashboardConfig = {
  mentor: {
    title: "Mentor Dashboard",
    description: "Track your assigned interns, provide feedback, and manage internship progress.",
    stats: [
      { label: "Assigned Interns", value: 5, icon: Users },
      { label: "Active Internships", value: 5, icon: BriefcaseBusiness },
      { label: "Pending Reviews", value: 3, icon: ClipboardList },
      { label: "Completion Rate", value: "78%", icon: CheckCircle2 }
    ],
    progress: [
      ["Mentee 1 - Progress", 65],
      ["Mentee 2 - Progress", 72],
      ["Mentee 3 - Progress", 55]
    ],
    notifications: [
      "New task submission from Mentee 1",
      "Mentee 2 completed daily logs",
      "Review feedback requested by Mentee 3"
    ]
  }
};

const AnimatedStatValue = ({ value }) => {
  const text = String(value);
  const match = text.match(/^(\d+(?:\.\d+)?)(.*)$/);
  const target = match ? Number(match[1]) : null;
  const suffix = match ? match[2] : "";
  const [display, setDisplay] = useState(target === null ? text : 0);

  useEffect(() => {
    if (target === null) {
      setDisplay(text);
      return undefined;
    }

    let frameId;
    const start = performance.now();
    const duration = 850;
    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(target * eased));
      if (progress < 1) frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [target, text]);

  return <>{target === null ? display : `${display}${suffix}`}</>;
};

const DashboardPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isStudent = user?.role === "student";
  const isAdmin = ["admin", "company-admin"].includes(user?.role);
  const isMentor = user?.role === "mentor";

  // General state
  const [toast, setToast] = useState("");
  const [toastType, setToastType] = useState("info");
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [dashboardReportForm, setDashboardReportForm] = useState({ date: new Date().toISOString().split("T")[0], workDone: "", hoursWorked: "", challengesFaced: "", planForTomorrow: "" });
  const [viewReportData, setViewReportData] = useState(null);
  const [adminStudents, setAdminStudents] = useState([]);
  const [adminReports, setAdminReports] = useState([]);
  const [adminDomainBreakdown, setAdminDomainBreakdown] = useState([]);
  const [adminRecentActivities, setAdminRecentActivities] = useState([]);
  const [adminUpcomingMeetings, setAdminUpcomingMeetings] = useState([]);
  const [adminNotifications, setAdminNotifications] = useState([]);
  const [adminInternshipProgress, setAdminInternshipProgress] = useState({ overall: 0, onTrack: 0, completed: 0, pending: 0 });
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState("");

  // Student specific state
  const [studentProfile, setStudentProfile] = useState(null);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [todayRecord, setTodayRecord] = useState(null);
  const [studentDashboard, setStudentDashboard] = useState(null);
  const [studentLoading, setStudentLoading] = useState(false);
  const [studentError, setStudentError] = useState("");
  const [currentTime, setCurrentTime] = useState(new Date());
  const [activeCertModal, setActiveCertModal] = useState(null);

  // Review states
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  // Admin dynamic counting state
  const [counts, setCounts] = useState({
    totalStudents: 0,
    totalMentors: 0,
    activeInternships: 0,
    pendingTasks: 0,
    attendancePct: 0,
    completionRate: 0,
    reportsToday: 0,
    meetingsToday: 0,
    totalApplications: 0,
    averagePerformance: 0,
    topDomain: "No student data",
    todayLabel: new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }),
    todayWeekday: new Date().toLocaleDateString("en-IN", { weekday: "long" })
  });

  // Mentor specific state
  const [mentorStats, setMentorStats] = useState({
    assignedInterns: 0,
    activeInternships: 0,
    pendingReviews: 0,
    avgProgress: 65,
    tasksAssigned: 0,
    completionRate: 0
  });
  const [menteeProgress, setMenteeProgress] = useState([]);
  const [pendingTaskReviews, setPendingTaskReviews] = useState([]);
  const [upcomingMeetings, setUpcomingMeetings] = useState([]);
  const [recentActivities, setRecentActivities] = useState([]);
  const [mentorTrend, setMentorTrend] = useState([]);
  const [mentorLoading, setMentorLoading] = useState(false);
  const [mentorError, setMentorError] = useState("");
  const [completionForms, setCompletionForms] = useState({});
  const [completionSavingId, setCompletionSavingId] = useState("");

  // Projects & Chat custom state hooks
  const [chatOpen, setChatOpen] = useState(false);
  const [projects, setProjects] = useState([]);
  const [confirmProject, setConfirmProject] = useState(null);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [projectForm, setProjectForm] = useState({ title: "", description: "", maxMembers: 12, domain: "Web Development" });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");

  const loadProjects = async () => {
    setProjectsLoading(true);
    try {
      const { data } = await portalService.projects();
      setProjects(data.projects || []);
    } catch (error) {
      console.error("Failed to load projects", error);
    } finally {
      setProjectsLoading(false);
    }
  };

  const handleSelectProject = async (project) => {
    const projectId = project._id;
    if (!project.price || project.price === 0) {
      try {
        await portalService.selectProject(projectId);
        setToast("Project selected successfully!");
        setToastType("success");
        loadProjects();
        if (isStudent) {
          loadStudentData({ silent: true });
        }
      } catch (error) {
        setToast(error.response?.data?.message || "Failed to select project.");
        setToastType("error");
      }
      return;
    }

    try {
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        setToast("Failed to load Razorpay SDK. Please check your network connection.");
        setToastType("error");
        return;
      }

      setToast("Initializing secure transaction order...");
      setToastType("info");

      // Dynamically load Razorpay Key ID from backend
      let razorpayKey = "rzp_test_Szoohayu9BaAtV";
      try {
        const keyRes = await portalService.getRazorpayKey();
        if (keyRes.data?.keyId) {
          razorpayKey = keyRes.data.keyId;
        }
      } catch (keyErr) {
        console.error("Failed to load Razorpay key from server, using fallback:", keyErr);
      }

      const { data } = await portalService.createOrder(projectId);
      if (!data || !data.orderId) {
        throw new Error("Unable to create order. Please try again.");
      }

      const options = {
        key: razorpayKey,
        amount: data.amount,
        currency: data.currency || "INR",
        name: "MindMerge SoftTech",
        description: `Enrollment fee for ${project.title}`,
        image: "https://cdn-icons-png.flaticon.com/512/3135/3135715.png",
        order_id: data.orderId,
        handler: async function (response) {
          try {
            setToast("Verifying payment signature...");
            setToastType("info");

            const verifyRes = await portalService.verifyPayment({
              projectId,
              userId: user?._id || studentProfile?.user || "",
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature
            });

            if (verifyRes.data?.success) {
              window.location.href = "/student/payments?success=true";
            } else {
              setToast("Payment verification failed.");
              setToastType("error");
            }
          } catch (err) {
            setToast(err.response?.data?.message || "Payment verification failed.");
            setToastType("error");
          }
        },
        prefill: {
          name: studentProfile?.name || user?.name || "",
          email: studentProfile?.email || user?.email || "",
          contact: studentProfile?.phone || user?.phone || ""
        },
        theme: {
          color: "#0c4cb4"
        },
        modal: {
          ondismiss: function () {
            setToast("Payment cancelled by student.");
            setToastType("warning");
          }
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (error) {
      setToast(error.response?.data?.message || error.message || "Failed to initiate transaction.");
      setToastType("error");
    }
  };


  const handleDeselectProject = async () => {
    try {
      await portalService.deselectProject();
      setToast("Project deselected successfully.");
      setToastType("info");
      loadProjects();
      if (isStudent) {
        loadStudentData({ silent: true });
      }
    } catch (error) {
      setToast(error.response?.data?.message || "Failed to deselect project.");
      setToastType("error");
    }
  };

  const adjustImageTo1920x1080 = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target.result;
        img.onload = () => {
          const canvas = document.createElement("canvas");
          canvas.width = 1920;
          canvas.height = 1080;
          const ctx = canvas.getContext("2d");

          const targetWidth = 1920;
          const targetHeight = 1080;
          const imgWidth = img.width;
          const imgHeight = img.height;

          const imgRatio = imgWidth / imgHeight;
          const targetRatio = targetWidth / targetHeight;

          let drawWidth, drawHeight, drawX, drawY;

          if (imgRatio > targetRatio) {
            drawHeight = imgHeight;
            drawWidth = imgHeight * targetRatio;
            drawX = (imgWidth - drawWidth) / 2;
            drawY = 0;
          } else {
            drawWidth = imgWidth;
            drawHeight = imgWidth / targetRatio;
            drawX = 0;
            drawY = (imgHeight - drawHeight) / 2;
          }

          ctx.drawImage(
            img,
            drawX, drawY, drawWidth, drawHeight,
            0, 0, targetWidth, targetHeight
          );

          canvas.toBlob(
            (blob) => {
              if (blob) {
                const adjustedFile = new File([blob], file.name, {
                  type: "image/jpeg",
                  lastModified: Date.now()
                });
                resolve(adjustedFile);
              } else {
                reject(new Error("Canvas conversion failed"));
              }
            },
            "image/jpeg",
            0.92
          );
        };
        img.onerror = (err) => reject(err);
      };
      reader.onerror = (err) => reject(err);
    });
  };

  const handleImageChange = async (e) => {
    const file = e.target.files[0];
    if (file) {
      try {
        setToast("Adjusting image resolution to 1920x1080 px...");
        setToastType("info");
        const adjustedFile = await adjustImageTo1920x1080(file);
        setImageFile(adjustedFile);
        const reader = new FileReader();
        reader.onloadend = () => {
          setImagePreview(reader.result);
          setToast("Image adjusted to 1920x1080 px successfully!");
          setToastType("success");
        };
        reader.readAsDataURL(adjustedFile);
      } catch (err) {
        console.error("Failed to adjust image:", err);
        setImageFile(file);
        const reader = new FileReader();
        reader.onloadend = () => {
          setImagePreview(reader.result);
        };
        reader.readAsDataURL(file);
      }
    }
  };

  const handleSaveProject = async (e) => {
    e.preventDefault();
    if (!projectForm.title.trim() || !projectForm.description.trim()) {
      setToast("Title and description are required.");
      setToastType("error");
      return;
    }
    try {
      const formData = new FormData();
      formData.append("title", projectForm.title.trim());
      formData.append("description", projectForm.description.trim());
      formData.append("maxMembers", projectForm.maxMembers);
      formData.append("domain", projectForm.domain);
      
      if (imageFile) {
        formData.append("image", imageFile);
      }

      if (editingProject) {
        await portalService.updateProject(editingProject._id, formData);
        setToast("Project updated successfully!");
        setToastType("success");
      } else {
        await portalService.createProject(formData);
        setToast("Project created successfully!");
        setToastType("success");
      }
      setProjectModalOpen(false);
      setEditingProject(null);
      setImageFile(null);
      setImagePreview("");
      setProjectForm({ title: "", description: "", maxMembers: 12, domain: "Web Development" });
      loadProjects();
    } catch (error) {
      setToast(error.response?.data?.message || "Failed to save project.");
      setToastType("error");
    }
  };

  const handleDeleteProject = async (projectId) => {
    if (!window.confirm("Are you sure you want to delete this project? Any assigned students will be unassigned.")) {
      return;
    }
    try {
      await portalService.deleteProject(projectId);
      setToast("Project deleted successfully.");
      setToastType("info");
      loadProjects();
    } catch (error) {
      setToast(error.response?.data?.message || "Failed to delete project.");
      setToastType("error");
    }
  };

  const openAddProjectModal = () => {
    setEditingProject(null);
    setImageFile(null);
    setImagePreview("");
    setProjectForm({ title: "", description: "", maxMembers: 12, domain: "Web Development" });
    setProjectModalOpen(true);
  };

  const openEditProjectModal = (proj) => {
    setEditingProject(proj);
    setImageFile(null);
    setImagePreview(proj.image ? getAssetUrl(proj.image) : "");
    setProjectForm({
      title: proj.title,
      description: proj.description,
      maxMembers: proj.maxMembers,
      domain: proj.domain || "Web Development"
    });
    setProjectModalOpen(true);
  };

  // Running clock effect for student
  useEffect(() => {
    if (isStudent) {
      const timer = setInterval(() => {
        setCurrentTime(new Date());
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [isStudent]);

  // Load student dashboard data
  const loadStudentData = async ({ silent = false } = {}) => {
    if (!silent) setStudentLoading(true);
    setStudentError("");
    try {
      const { data } = await portalService.studentDashboard();
      setStudentDashboard(data);
      setStudentProfile(data.profile || null);
      const records = data.todayAttendance ? [data.todayAttendance] : [];
      setAttendanceRecords(records);
      setTodayRecord(data.todayAttendance || null);
    } catch (error) {
      console.error("Failed to load student dashboard details", error);
      setStudentError(error.response?.data?.message || "Unable to load student dashboard data.");
      setStudentDashboard(null);
    }
    if (!silent) setStudentLoading(false);
  };

  // Load admin dashboard statistics
  const loadAdminStats = async () => {
    setAdminLoading(true);
    setAdminError("");
    try {
      const { data } = await portalService.adminDashboard();
      const stats = data.stats || {};
      setCounts({
        totalStudents: stats.totalStudents ?? 0,
        totalMentors: stats.totalMentors ?? 0,
        activeInternships: stats.activeInternships ?? 0,
        pendingTasks: stats.pendingTasks ?? 0,
        attendancePct: stats.attendancePct ?? 0,
        completionRate: stats.completionRate ?? 0,
        reportsToday: stats.reportsToday ?? 0,
        meetingsToday: stats.meetingsToday ?? 0,
        totalApplications: stats.totalApplications ?? 0,
        averagePerformance: stats.averagePerformance ?? 0,
        topDomain: stats.topDomain || "No student data",
        todayLabel: stats.todayLabel || new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }),
        todayWeekday: stats.todayWeekday || new Date().toLocaleDateString("en-IN", { weekday: "long" })
      });
      setAdminStudents(data.students || []);
      setAdminReports(data.reports || []);
      setAdminDomainBreakdown(data.domainBreakdown || []);
      setAdminRecentActivities(data.recentActivities || []);
      setAdminUpcomingMeetings(data.upcomingMeetings || []);
      setAdminNotifications(data.notifications || []);
      setAdminInternshipProgress(data.internshipProgress || { overall: 0, onTrack: 0, completed: 0, pending: 0 });
    } catch (error) {
      console.error("Failed to load admin stats", error);
      setAdminError(error.response?.data?.message || "Unable to load admin dashboard data from the database.");
    } finally {
      setAdminLoading(false);
    }
  };

  // Load mentor dashboard statistics
  const loadMentorStats = async ({ silent = false } = {}) => {
    if (!silent) {
      setMentorLoading(true);
    }
    setMentorError("");

    try {
      const { data } = await portalService.mentorDashboard();
      const pendingReviews = data.pendingReviews || [];
      const meetings = data.upcomingMeetings || [];

      setMentorStats({
        assignedInterns: data.stats?.assignedInterns || 0,
        activeInternships: data.stats?.activeInternships || 0,
        pendingReviews: data.stats?.pendingReviews || 0,
        avgProgress: data.stats?.avgProgress || 0,
        tasksAssigned: data.stats?.tasksAssigned || 0,
        completionRate: data.stats?.completionRate || 0
      });
      setMenteeProgress(data.students || []);
      setPendingTaskReviews(pendingReviews);
      setUpcomingMeetings(meetings);
      setMentorTrend(data.progressTrend || []);

      const activities = [
        ...pendingReviews.map(r => ({ type: "review", data: r, time: r.submittedAt })),
        ...meetings.map(m => ({ type: "meeting", data: m, time: m.date }))
      ].sort((a, b) => new Date(b.time) - new Date(a.time)).slice(0, 8);
      setRecentActivities(activities);
    } catch (error) {
      console.error("Failed to load mentor stats", error);
      setMentorError(error.response?.data?.message || "Unable to load mentor dashboard data.");
      setMentorStats({
        assignedInterns: 0,
        activeInternships: 0,
        pendingReviews: 0,
        avgProgress: 0,
        tasksAssigned: 0,
        completionRate: 0
      });
      setMenteeProgress([]);
      setPendingTaskReviews([]);
      setUpcomingMeetings([]);
      setMentorTrend([]);
      setRecentActivities([]);
    } finally {
      if (!silent) {
        setMentorLoading(false);
      }
    }
  };

  useEffect(() => {
    loadProjects();
    if (isStudent) {
      loadStudentData();
      const interval = setInterval(() => loadStudentData({ silent: true }), 30000);
      // Inject certificate fonts for the certificate viewer modal
      if (!document.getElementById("certificate-fonts")) {
        const link = document.createElement("link");
        link.id = "certificate-fonts";
        link.rel = "stylesheet";
        link.href = "https://fonts.googleapis.com/css2?family=Dancing+Script:wght@600;700&family=Great+Vibes&family=Cinzel:wght@600;700;800&family=Playfair+Display:ital,wght@0,600;1,500&display=swap";
        document.head.appendChild(link);
      }
      return () => clearInterval(interval);
    } else if (isAdmin) {
      loadAdminStats();
    } else if (isMentor) {
      loadMentorStats();
      const interval = setInterval(() => loadMentorStats({ silent: true }), 30000);
      return () => clearInterval(interval);
    }
  }, [isStudent, isAdmin, isMentor]);

  const handlePunch = async (type) => {
    try {
      if (type === "in") {
        await portalService.checkIn();
        setToast("Punched in successfully.");
        setToastType("info");
      } else {
        await portalService.checkOut();
        setToast("Punched out successfully.");
        setToastType("info");
      }
      await loadStudentData();
    } catch (error) {
      setToast(error.response?.data?.message || "Action failed.");
      setToastType("error");
    }
  };

  const handleOpenDashboardReportModal = (report = null) => {
    if (report) {
      setViewReportData(report);
      setIsReportModalOpen(true);
    } else {
      setViewReportData(null);
      setDashboardReportForm({
        date: new Date().toISOString().split("T")[0],
        workDone: "",
        hoursWorked: "",
        challengesFaced: "",
        planForTomorrow: ""
      });
      setIsReportModalOpen(true);
    }
  };

  const handleDashboardReportSubmit = async (e) => {
    e.preventDefault();
    if (!dashboardReportForm.hoursWorked || Number(dashboardReportForm.hoursWorked) <= 0) {
      setToast("Please enter a valid amount of hours worked.");
      setToastType("error");
      return;
    }
    if (!dashboardReportForm.workDone.trim()) {
      setToast("Please describe the work done today.");
      setToastType("error");
      return;
    }

    try {
      const formData = new FormData();
      formData.append("reportDate", dashboardReportForm.date);
      formData.append("workDone", dashboardReportForm.workDone);
      formData.append("workSummary", dashboardReportForm.workDone);
      formData.append("learnings", dashboardReportForm.workDone);
      formData.append("taskSummary", "Daily report");
      formData.append("hoursWorked", dashboardReportForm.hoursWorked);
      formData.append("challengesFaced", dashboardReportForm.challengesFaced);
      formData.append("issuesFaced", dashboardReportForm.challengesFaced);
      formData.append("planForTomorrow", dashboardReportForm.planForTomorrow);

      await portalService.createReport(formData);
      setToast("Daily report submitted successfully!");
      setToastType("success");
      setIsReportModalOpen(false);
      loadStudentData({ silent: true });
    } catch (err) {
      setToast(err.response?.data?.message || "Failed to submit daily report.");
      setToastType("error");
    }
  };

  const updateCompletionForm = (studentId, field, value) => {
    setCompletionForms((current) => ({
      ...current,
      [studentId]: {
        remarks: "",
        evaluation: "",
        ...(current[studentId] || {}),
        [field]: value
      }
    }));
  };

  const handleCompleteInternship = async (mentee) => {
    if (!mentee.internshipId) {
      setToast("No internship record found for this student.");
      setToastType("error");
      return;
    }

    const form = completionForms[mentee.id] || {};
    if (!form.remarks?.trim()) {
      setToast("Final remarks are required before marking completion.");
      setToastType("error");
      return;
    }

    setCompletionSavingId(mentee.id);
    try {
      await portalService.completeInternship(mentee.internshipId, {
        remarks: form.remarks,
        evaluation: form.evaluation || mentee.performanceGrade || "A"
      });
      setToast(`${mentee.name}'s internship was marked completed. Certificate access has been unlocked.`);
      setToastType("info");
      setCompletionForms((current) => ({
        ...current,
        [mentee.id]: { remarks: "", evaluation: "" }
      }));
      await loadMentorStats({ silent: true });
    } catch (error) {
      setToast(error.response?.data?.message || "Unable to mark internship completed.");
      setToastType("error");
    } finally {
      setCompletionSavingId("");
    }
  };

  // Dynamic downloads helper for porting/printing A4 Portrait PDF Offer Letter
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
    const currentDate = formatProfileDate(studentProfile?.approvedDate, new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }));
    // Encode logo as data URL to avoid cross-origin issues in print window
    const logoDataUrl = logoImg;

    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      setToast("Pop-up blocked. Please allow pop-ups and try again.");
      setToastType("error");
      return;
    }
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Offer Letter - ${studentName}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Dancing+Script:wght@700&family=Inter:wght@400;600;700;800&display=swap');
            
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
              <img src="${logoDataUrl}" class="logo" />
              <div class="ref-date">
                REF ID: MMST/OFFER/${internId}<br>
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
              We are pleased to offer you an internship position at <strong>Mind Merge Soft Tech Private Limited</strong> as a <strong>${domain} Intern</strong>. We were highly impressed by your application, skills, and academic achievements.
            </div>
            
            <div class="body-text">
              Your internship is scheduled to commence on <strong>${startDate}</strong> and will run for a total duration of <strong>48 working days</strong>. During this program, you will work on technical assignments, corporate projects, and participate in daily scrum stand-ups under the supervision of your assigned mentor.
            </div>
            
            <div class="body-text">
              By accepting this internship, you agree to respect and maintain the confidentiality of all intellectual property, data assets, and internal source codes of Mind Merge Soft Tech. Upon satisfactory completion of your internship guidelines, logs submissions, and code review, you will be awarded an official certificate of completion and a performance grade.
            </div>
            
            <div class="body-text">
              We are excited to have you join our virtual development team and wish you a highly productive and rewarding learning experience.
            </div>
            
            <div class="body-text">
              Sincerely,<br>
              <strong>Human Resources Desk - Mind</strong>
            </div>
            
            <div class="footer">
              <div class="signature-block">
                <div style="height: 35px;"></div>
                <div class="signature-title">${studentName}</div>
              </div>
              
              <div class="signature-block">
                <div class="signature-font">HR Manager - Mind</div>
                <div class="signature-title">Mind Merge Soft Tech</div>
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
    setToast("Offer letter print dialog opened.");
    setToastType("info");
  };

  const handlePrintCertificateAction = () => {
    const data = studentDashboard || {};
    const profile = data.profile || studentProfile || {};
    if (isStudent && !profile.hasSubmittedReview) {
      setShowReviewModal(true);
    } else {
      window.print();
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (reviewComment.trim().length < 15) {
      setToast("Review description must be at least 15 characters long.");
      setToastType("error");
      return;
    }
    setReviewSubmitting(true);
    try {
      await portalService.submitReview({
        rating: reviewRating,
        comment: reviewComment.trim()
      });
      
      setStudentDashboard(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          profile: {
            ...prev.profile,
            hasSubmittedReview: true
          }
        };
      });

      setToast("Thank you for your feedback!");
      setToastType("success");
      setShowReviewModal(false);
      
      // Auto-print after submission dialog is closed
      setTimeout(() => {
        window.print();
      }, 300);
    } catch (err) {
      console.error(err);
      setToast(err.response?.data?.message || "Failed to submit review. Please try again.");
      setToastType("error");
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleDownloadCertificate = async () => {
    try {
      const res = await portalService.certificates();
      const certs = res.data?.certificates || [];
      if (certs.length > 0) {
        setActiveCertModal(certs[0]);
      } else {
        setToast("No certificate found. Please check back later.");
        setToastType("error");
      }
    } catch (err) {
      console.error("Failed to fetch certificate", err);
      setToast("Could not load certificate details. Please try again.");
      setToastType("error");
    }
  };

  // 1. Render Student Specific Dashboard
  if (isStudent) {
    const data = studentDashboard || {};
    const stats = data.stats || {};
    const analytics = data.analytics || {};
    const activity = data.recentActivity || {};
    const charts = data.charts || {};
    const documents = data.documentVault || {};
    const profile = data.profile || studentProfile || {};
    const todayReport = data.todayReport || null;
    const upcomingMeetingsList = data.upcomingMeetings || [];
    const chartSeries = [
      { title: "Internship Progress Trend", data: charts.progressTrend || [], color: "bg-brand-blue" },
      { title: "Attendance Trend", data: charts.attendanceTrend || [], color: "bg-emerald-500" },
      { title: "Task Completion Trend", data: charts.taskCompletionTrend || [], color: "bg-orange-500" }
    ];
    const maxChartValue = (items) => Math.max(...items.map((item) => item.value || 0), 100);
    const activityItems = [
      {
        label: "Latest Task Assigned",
        icon: ClipboardList,
        value: activity.latestTaskAssigned?.title || "No tasks assigned yet",
        meta: activity.latestTaskAssigned?.createdAt ? new Date(activity.latestTaskAssigned.createdAt).toLocaleString() : "Waiting for mentor assignment"
      },
      {
        label: "Latest Mentor Feedback",
        icon: Star,
        value: activity.latestMentorFeedback?.message || "No mentor feedback yet",
        meta: activity.latestMentorFeedback?.score ? `Score ${activity.latestMentorFeedback.score}%` : "Feedback will appear after evaluation"
      },
      {
        label: "Latest Notification",
        icon: Bell,
        value: activity.latestNotification?.title || "No notifications yet",
        meta: activity.latestNotification?.createdAt ? new Date(activity.latestNotification.createdAt).toLocaleString() : "You are all caught up"
      },
      {
        label: "Upcoming Meeting",
        icon: Calendar,
        value: activity.upcomingMeeting?.title || "No upcoming meetings",
        meta: activity.upcomingMeeting?.date ? new Date(activity.upcomingMeeting.date).toLocaleString() : "Schedule will appear here"
      }
    ];

    let upgradedPunchStatusText = "You haven't punched in yet.";
    let upgradedIsPunchedIn = false;
    let upgradedIsPunchedOut = false;

    if (todayRecord) {
      if (todayRecord.logoutTime) {
        upgradedPunchStatusText = "Punched out for today. Total time completed.";
        upgradedIsPunchedOut = true;
      } else {
        const timeStr = new Date(todayRecord.loginTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        upgradedPunchStatusText = `Punched in at ${timeStr}.`;
        upgradedIsPunchedIn = true;
      }
    }

    const upgradedInternId = profile?.internId || "Pending";
    const upgradedDomain = profile?.domain || "Internship";
    const upgradedProgressPercent = analytics.overallInternshipProgressPercentage || 0;
    const workingDaysCompleted = analytics.workingDaysCompleted ?? analytics.completedWorkingDays ?? 10;
    const progressStartDate = profile?.joiningDate
      ? new Date(profile.joiningDate).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" })
      : "18 May 2026";
    const progressEndDate = profile?.internshipEndDate
      ? new Date(profile.internshipEndDate).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" })
      : "12 Jul 2026";

    return (
      <>
        <style>{`
          @media print {
            body * { visibility: hidden !important; background: none !important; }
            #printable-certificate-outer, #printable-certificate-outer * { visibility: visible !important; }
            #printable-certificate-outer {
              position: fixed !important; left: 0 !important; top: 0 !important;
              width: 297mm !important; height: 210mm !important;
              margin: 0 !important; padding: 20px !important;
              border: none !important; box-shadow: none !important;
              display: flex !important; align-items: center !important; justify-content: center !important;
              z-index: 9999999 !important;
            }
            @page { size: A4 landscape; margin: 0; }
          }
        `}</style>
        <main className="min-h-[calc(100vh-80px)] bg-slate-50 px-6 py-8 transition-all duration-300 dark:bg-slate-950 sm:px-8">
        <Toast message={toast || studentError} type={studentError ? "error" : toastType} />

        {/* Daily Report Submission / View Modal for Students */}
        <Modal
          open={isReportModalOpen}
          title={viewReportData ? "Today's Daily Report Details" : "Submit Daily Work Report"}
          onClose={() => setIsReportModalOpen(false)}
        >
          {viewReportData ? (
            <div className="space-y-4 text-sm text-slate-700 dark:text-slate-300 select-text">
              <section className="bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 flex justify-between items-center">
                <div>
                  <p className="text-xs font-bold text-slate-400">Date Logged</p>
                  <p className="font-extrabold text-slate-900 dark:text-slate-100 text-base">
                    {new Date(viewReportData.reportDate).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-400">Hours Spent</p>
                  <p className="font-extrabold text-slate-900 dark:text-slate-100 text-base">{viewReportData.hoursWorked} hrs</p>
                </div>
              </section>
              <div>
                <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider block mb-1">Work Done Today:</span>
                <p className="font-semibold text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-100 dark:border-slate-800 whitespace-pre-wrap">{viewReportData.workDone}</p>
              </div>
              {viewReportData.challengesFaced && (
                <div>
                  <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider block mb-1">Challenges Faced:</span>
                  <p className="font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-100 dark:border-slate-800 whitespace-pre-wrap">{viewReportData.challengesFaced}</p>
                </div>
              )}
              <div>
                <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider block mb-1">Plan for Tomorrow:</span>
                <p className="font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-100 dark:border-slate-800 whitespace-pre-wrap">{viewReportData.planForTomorrow || "None specified"}</p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleDashboardReportSubmit} className="space-y-4 text-sm text-slate-700 dark:text-slate-300">
              <div className="grid gap-4 md:grid-cols-2">
                <label className="block">
                  <span className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">Date</span>
                  <input
                    type="date"
                    required
                    value={dashboardReportForm.date}
                    onChange={(e) => setDashboardReportForm(prev => ({ ...prev, date: e.target.value }))}
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </label>
                <label className="block">
                  <span className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">Hours Spent</span>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="24"
                    required
                    placeholder="e.g. 6.5"
                    value={dashboardReportForm.hoursWorked}
                    onChange={(e) => setDashboardReportForm(prev => ({ ...prev, hoursWorked: e.target.value }))}
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </label>
              </div>
              <label className="block">
                <span className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">Work Done Today</span>
                <textarea
                  required
                  rows="3"
                  placeholder="Describe your progress and tasks completed today..."
                  value={dashboardReportForm.workDone}
                  onChange={(e) => setDashboardReportForm(prev => ({ ...prev, workDone: e.target.value }))}
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </label>
              <label className="block">
                <span className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">Challenges Faced (Optional)</span>
                <textarea
                  rows="2"
                  placeholder="List any hurdles or blockers you faced..."
                  value={dashboardReportForm.challengesFaced}
                  onChange={(e) => setDashboardReportForm(prev => ({ ...prev, challengesFaced: e.target.value }))}
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-3 outline-none focus:border-blue-500"
                />
              </label>
              <label className="block">
                <span className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">Plan for Tomorrow</span>
                <textarea
                  required
                  rows="2"
                  placeholder="What is your plan or main tasks scheduled for tomorrow?"
                  value={dashboardReportForm.planForTomorrow}
                  onChange={(e) => setDashboardReportForm(prev => ({ ...prev, planForTomorrow: e.target.value }))}
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </label>
              <button
                type="submit"
                className="w-full rounded-2xl bg-blue-600 py-3.5 text-sm font-bold text-white hover:bg-blue-700 active:scale-[0.98] transition-all shadow-sm shadow-blue-500/10"
              >
                Submit Daily Report
              </button>
            </form>
          )}
        </Modal>

        <section className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-blue">Student Dashboard</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-blue-950 dark:text-slate-100">
              Welcome back, {user?.name || "Intern"}! <span className="inline-block animate-bounce">👋</span>
            </h1>
            <p className="mt-1 text-sm font-semibold text-slate-400 dark:text-slate-500">
              {upgradedInternId} • {upgradedDomain} • {currentTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </p>
          </div>
          <button
            type="button"
            onClick={() => loadStudentData()}
            className="w-fit rounded-xl border border-blue-100 bg-blue-50 px-3 py-2 text-xs font-extrabold text-blue-600 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-300"
          >
            {studentLoading ? "Syncing dashboard" : "Live MongoDB data"}
          </button>
        </section>

        {studentError ? (
          <section className="mb-6 flex flex-col gap-3 rounded-2xl border border-rose-100 bg-rose-50 p-4 text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/20 dark:text-rose-300 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-sm font-bold">
              <AlertCircle size={18} />
              {studentError}
            </div>
            <button onClick={() => loadStudentData()} className="rounded-xl bg-white px-3 py-2 text-xs font-extrabold text-rose-600 shadow-sm dark:bg-slate-900 dark:text-rose-300">
              Retry
            </button>
          </section>
        ) : null}

        <section className="mm-stagger mb-8 grid gap-5 grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "Total Assigned Tasks", value: stats.totalAssignedTasks || 0, icon: ClipboardList, color: "bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400" },
            { label: "Completed Tasks", value: stats.completedTasks || 0, icon: CheckCircle2, color: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400" },
            { label: "Pending Tasks", value: stats.pendingTasks || 0, icon: Clock, color: "bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400" },
            { label: "Attendance", value: `${stats.attendancePercentage || 0}%`, icon: Timer, color: "bg-cyan-50 text-cyan-600 dark:bg-cyan-950/40 dark:text-cyan-400" },
            { label: "Performance", value: `${stats.performanceScore || 0}%`, icon: Star, color: "bg-violet-50 text-violet-600 dark:bg-violet-950/40 dark:text-violet-400" },
            { label: "Meetings", value: stats.upcomingMeetings || 0, icon: Calendar, color: "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400" }
          ].map((card) => {
            const Icon = card.icon;
            return (
              <article key={card.label} className="mm-card group p-4">
                <div className={`flex h-9 w-9 items-center justify-center rounded-xl transition duration-300 group-hover:scale-110 group-hover:-rotate-3 ${card.color}`}>
                  <Icon size={18} className="stroke-[2.5]" />
                </div>
                <p className="mt-4 text-[10px] font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">{card.label}</p>
                <p className="mt-1.5 text-xl font-black leading-none text-slate-800 dark:text-slate-100">
                  {studentLoading ? <span className="block h-6 w-14 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" /> : <AnimatedStatValue value={card.value} />}
                </p>
                <div className="mt-4 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-brand-blue via-indigo-500 to-brand-orange transition-all duration-700 group-hover:w-full" />
                </div>
              </article>
            );
          })}
        </section>

        <section className="mb-8 grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          <article className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm dark:border-slate-800/80 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-black text-slate-800 dark:text-slate-100">Today's Attendance</h2>
                <p className="mt-1 text-xs font-semibold text-slate-400">Track your attendance in real time.</p>
              </div>
              <Timer className="text-brand-blue" size={24} />
            </div>

            <div className="mt-8 text-center">
              <p className="text-5xl font-black tracking-tight text-slate-900 dark:text-slate-100">
                {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })}
              </p>
              <p className="mt-2 text-sm font-semibold text-slate-400 dark:text-slate-500">
                {currentTime.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
              </p>
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              <button
                disabled={upgradedIsPunchedIn || upgradedIsPunchedOut}
                onClick={() => handlePunch('in')}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-70"
              >
                <Play size={16} />
                Punch In
              </button>
              <button
                disabled={!upgradedIsPunchedIn || upgradedIsPunchedOut}
                onClick={() => handlePunch('out')}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-rose-400 px-4 py-3 text-sm font-bold text-white transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-70"
              >
                <Square size={16} />
                Punch Out
              </button>
            </div>

            <p className="mt-4 text-center text-xs font-semibold text-slate-400 dark:text-slate-500">
              {upgradedPunchStatusText}
            </p>
          </article>

          <article className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm dark:border-slate-800/80 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-black text-slate-800 dark:text-slate-100">Internship Progress</h2>
                <p className="mt-2 text-sm font-semibold text-slate-500 dark:text-slate-400">
                  Keep up the great work! You are making steady progress.
                </p>
              </div>
              <TrendingUp className="text-brand-blue mt-1" size={24} />
            </div>

            <div className="mt-6">
              <div className="flex items-center justify-between text-sm font-bold text-slate-700 dark:text-slate-300">
                <span>Overall Internship Progress</span>
                <span>{upgradedProgressPercent}%</span>
              </div>
              <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div className="h-full rounded-full bg-brand-blue transition-all" style={{ width: `${Math.min(upgradedProgressPercent, 100)}%` }} />
              </div>
            </div>

            <div className="mt-5 rounded-3xl bg-slate-50 px-4 py-4 text-sm font-semibold text-slate-700 dark:bg-slate-950/80 dark:text-slate-200">
              {workingDaysCompleted} Working Days Completed
            </div>

            <div className="mt-5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Start Date {progressStartDate}</span>
              <span>End Date {progressEndDate}</span>
            </div>
          </article>

          <article className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm dark:border-slate-800/80 dark:bg-slate-900 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-black text-slate-800 dark:text-slate-100">Daily Work Report</h2>
                <p className="mt-1 text-xs font-semibold text-slate-400">Log your progress and goals daily.</p>
              </div>
              <FileText className="text-brand-blue" size={24} />
            </div>

            <div className="mt-5 rounded-3xl bg-slate-50 px-4 py-4 text-sm dark:bg-slate-950/70 dark:text-slate-200">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-slate-500">Today's Status</span>
                <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-extrabold uppercase tracking-wider ${
                  todayReport 
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/20 dark:text-emerald-400" 
                    : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/20 dark:text-amber-400"
                }`}>
                  {todayReport ? "Submitted" : "Pending"}
                </span>
              </div>
              {todayReport ? (
                <div className="mt-3 space-y-1 text-xs">
                  <p className="font-bold text-slate-700 dark:text-slate-300">Work Done: <span className="font-semibold line-clamp-1">{todayReport.workDone}</span></p>
                  <p className="font-bold text-slate-700 dark:text-slate-300">Hours Logged: <span className="font-semibold">{todayReport.hoursWorked} hrs</span></p>
                </div>
              ) : (
                <p className="mt-3 text-xs text-slate-400 italic">No report submitted for today.</p>
              )}
            </div>

            <div className="mt-5">
              {todayReport ? (
                <button
                  type="button"
                  onClick={() => handleOpenDashboardReportModal(todayReport)}
                  className="inline-flex w-full items-center justify-between rounded-2xl border border-blue-200 bg-white px-4 py-3 text-sm font-bold text-blue-700 transition hover:bg-blue-50 dark:border-blue-900/40 dark:bg-slate-950 dark:text-blue-300"
                >
                  View Today's Report
                  <Eye size={16} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleOpenDashboardReportModal()}
                  className="inline-flex w-full items-center justify-between rounded-2xl bg-blue-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-blue-700 active:scale-[0.98] shadow-sm shadow-blue-500/10"
                >
                  Submit Daily Report
                  <Plus size={16} />
                </button>
              )}
            </div>
          </article>

          <article className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm dark:border-slate-800/80 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-black text-slate-800 dark:text-slate-100">Document Vault</h2>
                <p className="mt-1 text-sm font-semibold text-slate-400">Intern ID, domain, and document access.</p>
              </div>
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                Active
              </span>
            </div>

            <div className="mt-5 rounded-3xl bg-slate-50 px-4 py-4 text-sm text-slate-700 dark:bg-slate-950/70 dark:text-slate-200">
              <p className="font-semibold text-slate-900 dark:text-slate-100">Intern ID {upgradedInternId}</p>
              <p className="mt-2">Domain {upgradedDomain}</p>
            </div>

            <div className="mt-5 space-y-3">
              <button
                type="button"
                onClick={handleDownloadOfferLetter}
                className="inline-flex w-full items-center justify-between rounded-2xl border border-blue-200 bg-white px-4 py-3 text-sm font-bold text-blue-700 transition hover:bg-blue-50 dark:border-blue-900/40 dark:bg-slate-950 dark:text-blue-300"
              >
                Download Offer Letter
                <Download size={16} />
              </button>
              <button
                type="button"
                onClick={handleDownloadCertificate}
                disabled={!documents.certificate?.url}
                className={`inline-flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-sm font-bold transition ${
                  documents.certificate?.url
                    ? "border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900/40 dark:bg-slate-950 dark:text-emerald-300"
                    : "border-slate-200 bg-slate-50 text-slate-400 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500"
                }`}
              >
                {documents.certificate?.url ? "Download Certificate" : "Certificate Locked"}
                {documents.certificate?.url ? <Download size={16} /> : <Lock size={16} />}
              </button>
            </div>

            {!documents.certificate?.url ? (
              <p className="mt-4 text-xs font-semibold text-rose-500">*Complete internship to unlock</p>
            ) : null}
          </article>
        </section>

        <section className="mb-8 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {[
            ["Task Completion Percentage", analytics.taskCompletionPercentage || 0],
            ["Attendance Percentage", analytics.attendancePercentage || 0],
            ["Daily Report Submission Percentage", analytics.dailyReportSubmissionPercentage || 0],
            ["Overall Internship Progress Percentage", analytics.overallInternshipProgressPercentage || 0]
          ].map(([label, value]) => (
            <article key={label} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm dark:border-slate-800/80 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400">{label}</p>
                <Percent size={16} className="text-brand-blue" />
              </div>
              <p className="mt-4 text-3xl font-black text-brand-navy dark:text-slate-100">{value}%</p>
              <div className="mt-3 h-2 rounded-full bg-slate-100 dark:bg-slate-800">
                <div className="h-full rounded-full bg-brand-blue transition-all" style={{ width: `${Math.min(value, 100)}%` }} />
              </div>
            </article>
          ))}
        </section>

        {/* Upcoming Meetings Section */}
        <section className="mb-8 rounded-3xl border border-slate-100 bg-white p-6 shadow-sm dark:border-slate-800/80 dark:bg-slate-900">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-base font-black text-slate-800 dark:text-slate-100 font-sans tracking-tight">Upcoming Meetings</h2>
              <p className="text-xs font-semibold text-slate-400">Scheduled syncs and evaluation reviews with your mentor.</p>
            </div>
            <Calendar className="text-brand-blue" size={22} />
          </div>
          {upcomingMeetingsList && upcomingMeetingsList.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {upcomingMeetingsList.map((meeting) => (
                <article key={meeting._id} className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-100 bg-slate-50 p-4 transition-all duration-300 hover:-translate-y-1 hover:border-blue-200 hover:bg-white hover:shadow-md dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-blue-900/60 dark:hover:bg-slate-950">
                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-[10px] font-extrabold uppercase tracking-widest text-blue-600 dark:text-blue-400">
                        Sync Session
                      </span>
                      <span className="flex h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
                    </div>
                    <h3 className="line-clamp-1 text-sm font-extrabold text-slate-800 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400">
                      {meeting.title}
                    </h3>
                    <p className="mt-1 text-xs font-semibold text-slate-400">
                      Mentor: <span className="text-slate-600 dark:text-slate-300">{meeting.mentor}</span>
                    </p>
                    <div className="mt-4 space-y-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                        <Calendar size={14} className="text-slate-400" />
                        {new Date(meeting.date).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
                      </div>
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                        <Clock size={14} className="text-slate-400" />
                        {new Date(meeting.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>
                  {meeting.link ? (
                    <div className="mt-5 border-t border-slate-100 pt-3 dark:border-slate-800/80">
                      <button
                        onClick={() => window.open(meeting.link, "_blank", "noopener,noreferrer")}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-50 py-2.5 text-xs font-bold text-blue-700 transition-all hover:bg-blue-100 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-950"
                      >
                        <Video size={14} />
                        Join Meeting
                      </button>
                    </div>
                  ) : (
                    <div className="mt-5 border-t border-slate-100 pt-3 dark:border-slate-800/80">
                      <span className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-100 py-2.5 text-xs font-bold text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                        Link Pending
                      </span>
                    </div>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-50 text-slate-400 dark:bg-slate-950/60">
                <Calendar size={20} />
              </div>
              <p className="text-sm font-bold text-slate-500 dark:text-slate-400">No upcoming meetings scheduled</p>
              <p className="mt-1 text-xs text-slate-400">Sync details will appear here once scheduled by your mentor.</p>
            </div>
          )}
        </section>

        <section className="mb-8 rounded-3xl border border-slate-100 bg-white p-6 shadow-sm dark:border-slate-800/80 dark:bg-slate-900">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-base font-black text-slate-800 dark:text-slate-100">Recent Activity</h2>
              <p className="text-xs font-semibold text-slate-400">Latest updates from your internship workspace.</p>
            </div>
            <Bell className="text-brand-blue" size={22} />
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {activityItems.map((item) => {
              const Icon = item.icon;
              return (
                <article key={item.label} className="rounded-2xl border border-slate-100 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-brand-blue dark:bg-blue-950/40 dark:text-blue-300">
                    <Icon size={17} />
                  </div>
                  <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400">{item.label}</p>
                  <p className="mt-2 line-clamp-2 text-sm font-extrabold text-slate-800 dark:text-slate-100">{item.value}</p>
                  <p className="mt-2 text-xs font-semibold text-slate-400">{item.meta}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-3">
          {chartSeries.map((chart) => (
            <article key={chart.title} className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm dark:border-slate-800/80 dark:bg-slate-900">
              <h2 className="text-base font-black text-slate-800 dark:text-slate-100">{chart.title}</h2>
              <div className="mt-6 flex h-48 items-end gap-3">
                {chart.data?.length ? chart.data.map((point) => {
                  const height = Math.max(8, Math.round(((point.value || 0) / maxChartValue(chart.data)) * 100));
                  return (
                    <div key={point.label} className="flex flex-1 flex-col items-center gap-2">
                      <div className="flex h-36 w-full items-end rounded-xl bg-slate-50 p-1 dark:bg-slate-950">
                        <div className={`w-full rounded-lg ${chart.color}`} style={{ height: `${height}%` }} />
                      </div>
                      <span className="text-[10px] font-bold text-slate-400">{point.label}</span>
                    </div>
                  );
                }) : (
                  <div className="flex flex-1 items-center justify-center rounded-2xl bg-slate-50 text-sm font-bold text-slate-400 dark:bg-slate-950">
                    No chart data yet
                  </div>
                )}
              </div>
            </article>
          ))}
        </section>

        {/* Projects Section */}
        <section className="mt-8">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-black text-slate-900 dark:text-white">Internship Projects</h2>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Select one project to work on during your internship. Limits apply.</p>
            </div>
            {profile?.project && (!profile.project.price || profile.project.price === 0) && (
              <button
                onClick={handleDeselectProject}
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-600 transition hover:bg-red-100/50 dark:border-red-900 dark:bg-red-950/20 dark:text-red-400"
              >
                Leave Current Project
              </button>
            )}
            {profile?.project && profile.project.price > 0 && (
              <span className="rounded-xl bg-emerald-50 px-4 py-2 text-xs font-extrabold text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
                Active
              </span>
            )}
          </div>

          {projectsLoading ? (
            <div className="mt-4 py-10 text-center text-sm font-semibold text-slate-500">Loading projects...</div>
          ) : projects.filter(
              (proj) =>
                proj.domain?.trim().toLowerCase() === profile?.domain?.trim().toLowerCase()
            ).length === 0 ? (
            <div className="mt-4 rounded-3xl border border-slate-200 bg-white p-10 text-center text-sm font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              No projects matching your domain ({profile?.domain || "unassigned"}) are configured yet.
            </div>
          ) : (
            <div className="mt-5 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {projects
                .filter(
                  (proj) =>
                    proj.domain?.trim().toLowerCase() === profile?.domain?.trim().toLowerCase()
                )
                .map((proj) => {
                const isSelected = profile?.project && (String(profile.project._id || profile.project) === String(proj._id));
                const isFull = proj.selectedCount >= proj.maxMembers;
                const isDisabled = !isSelected && (profile?.project || isFull);
                const imageUrl = proj.image ? getAssetUrl(proj.image) : "";
                const getDomainGradient = (domain) => {
                  switch (domain) {
                    case "Web Development": return "from-blue-600 to-cyan-500";
                    case "App Development": return "from-orange-600 to-amber-500";
                    case "Cyber Security": return "from-indigo-900 to-violet-600";
                    case "Data Science": return "from-emerald-600 to-teal-500";
                    case "Cloud Computing": return "from-sky-500 to-blue-400";
                    default: return "from-slate-600 to-slate-400";
                  }
                };

                return (
                  <article
                    key={proj._id}
                    className={`overflow-hidden flex flex-col justify-between rounded-3xl border transition-all duration-200 bg-white dark:bg-slate-900 ${
                      isSelected
                        ? "border-blue-500 shadow-md shadow-blue-500/10 ring-2 ring-blue-500/20"
                        : isDisabled
                        ? "border-slate-100 opacity-60 dark:border-slate-800"
                        : "border-slate-200 hover:border-slate-300 hover:shadow-sm dark:border-slate-800 dark:hover:border-slate-700"
                    }`}
                  >
                    <div>
                      {imageUrl ? (
                        <img src={imageUrl} alt={proj.title} className="w-full h-40 object-cover" />
                      ) : (
                        <div className={`w-full h-40 bg-gradient-to-br ${getDomainGradient(proj.domain)} flex items-center justify-center p-6 text-white/10`}>
                          <FolderOpen size={70} className="stroke-[1.5]" />
                        </div>
                      )}

                      <div className="p-6">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <span className="rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider block w-fit mb-2">
                              {proj.domain || "General"}
                            </span>
                            <h3 className="font-extrabold text-slate-950 dark:text-white text-base leading-tight">
                              {proj.title}
                            </h3>
                          </div>
                          {isSelected && (
                            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400 shrink-0">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line line-clamp-4">
                          {proj.description}
                        </p>
                      </div>
                    </div>

                    <div className="px-6 pb-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        <div>
                          Slots: <span className="font-black text-slate-900 dark:text-slate-100">{proj.selectedCount} / {proj.maxMembers}</span>
                        </div>
                        <div className="mt-1 text-[11px] font-bold text-blue-600 dark:text-blue-400">
                          Price: {proj.price > 0 ? `₹${proj.price}` : "Free"}
                        </div>
                      </div>
                      {isSelected ? (
                        <button
                          disabled
                          className="rounded-xl bg-blue-100 px-3.5 py-1.5 text-xs font-extrabold text-blue-700 dark:bg-blue-950/40 dark:text-blue-400 cursor-default"
                        >
                          Selected
                        </button>
                      ) : isFull ? (
                        <button
                          disabled
                          className="rounded-xl bg-slate-100 px-3.5 py-1.5 text-xs font-extrabold text-slate-400 dark:bg-slate-800 cursor-not-allowed"
                        >
                          Full
                        </button>
                      ) : (
                        <button
                          onClick={() => setConfirmProject(proj)}
                          disabled={profile?.project}
                          className={`rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition-all duration-150 ${
                            profile?.project
                              ? "bg-slate-50 text-slate-400 dark:bg-slate-800 dark:text-slate-600 cursor-not-allowed"
                              : "bg-blue-600 text-white hover:bg-blue-700"
                          }`}
                        >
                          Select
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Floating Messenger Action Button */}
      <div className="fixed bottom-6 right-6 z-40">
        <button
          onClick={() => setChatOpen(true)}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg shadow-blue-600/30 hover:bg-blue-700 hover:scale-105 active:scale-95 transition-all duration-200"
          title="Chat with Mentor"
        >
          <MessageSquare size={22} className="animate-pulse" />
        </button>
      </div>

      {/* Chat Drawer */}
      <ChatModal open={chatOpen} onClose={() => setChatOpen(false)} />

      {/* Certificate View/Print Modal */}
      {activeCertModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm select-none">
          <div className="w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl relative space-y-6">
            {/* Header */}
            <div className="flex justify-between items-center border-b border-slate-800 pb-4">
              <h3 className="text-sm font-black text-slate-200 uppercase tracking-wider flex items-center gap-2">
                <Award size={16} className="text-[#ff6600]" />
                Certificate Viewer
              </h3>
              <div className="flex items-center gap-3">
                <button
                  onClick={handlePrintCertificateAction}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-[#0c4cb4] hover:bg-blue-700 px-4 py-2 text-xs font-black text-white shadow-md shadow-blue-500/10 transition-all duration-300 active:scale-[0.98]"
                >
                  <Download size={13} />
                  Download / Print PDF
                </button>
                <button
                  onClick={() => setActiveCertModal(null)}
                  className="h-8 w-8 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-slate-200 transition-colors"
                >
                  ✕
                </button>
              </div>
            </div>
            {/* Certificate Card */}
            <div id="printable-certificate-outer" className="w-full overflow-x-auto flex justify-start md:justify-center py-4 bg-slate-950/30 rounded-2xl border border-slate-800">
              <div
                id="printable-certificate-card"
                className="w-full min-w-[650px] md:min-w-[700px] max-w-[850px] aspect-[1.414/1] mx-auto rounded-2xl bg-slate-950 text-white relative flex flex-col justify-between overflow-hidden shadow-2xl border-[3px] border-[#0c4cb4] p-8 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-blue-950/90 via-slate-950 to-black"
              >
                {/* Corner accents */}
                <div className="absolute top-4 left-4 w-10 h-10 border-l-2 border-t-2 border-[#ff6600]/60 rounded-tl-xl" />
                <div className="absolute top-4 right-4 w-10 h-10 border-r-2 border-t-2 border-[#ff6600]/60 rounded-tr-xl" />
                <div className="absolute bottom-4 left-4 w-10 h-10 border-l-2 border-b-2 border-[#ff6600]/60 rounded-bl-xl" />
                <div className="absolute bottom-4 right-4 w-10 h-10 border-r-2 border-b-2 border-[#ff6600]/60 rounded-br-xl" />

                {/* Header */}
                <div className="text-center z-10">
                  <p className="text-[10px] font-black uppercase tracking-[0.3em] text-blue-400">Mind Merge Soft Tech Pvt Ltd</p>
                  <h2 className="mt-2 text-2xl font-black tracking-tight" style={{ fontFamily: 'Cinzel, serif', color: '#ff6600' }}>Certificate of Completion</h2>
                  <div className="mt-2 flex items-center justify-center gap-3">
                    <div className="h-px w-24 bg-gradient-to-r from-transparent to-[#ff6600]/60" />
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Internship Excellence Award</span>
                    <div className="h-px w-24 bg-gradient-to-l from-transparent to-[#ff6600]/60" />
                  </div>
                </div>

                {/* Body */}
                <div className="text-center z-10 px-8">
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest">This is to certify that</p>
                  <h3 className="mt-2 text-3xl font-black text-white" style={{ fontFamily: 'Cinzel, serif' }}>
                    {activeCertModal.studentName || activeCertModal.studentId?.name || "Intern"}
                  </h3>
                  <p className="mt-3 text-xs font-semibold text-slate-300 leading-relaxed max-w-xl mx-auto">
                    for outstanding commitment, professional capability, and successful completion of their internship program in the domain of{" "}
                    <span className="text-white font-black">{activeCertModal.domain || "Web Development"}</span>{" "}
                    for a duration of{" "}
                    <span className="text-white font-black">{activeCertModal.duration || "8 Weeks"}</span>{" "}
                    with an overall performance evaluation grade of{" "}
                    <span className="text-[#ff6600] font-black">"{activeCertModal.grade || "A+"}"</span>.
                  </p>
                </div>

                {/* Footer */}
                <div className="flex justify-between items-end px-4">
                  <div className="text-center">
                    <p className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Certificate ID</p>
                    <p className="text-[10px] font-extrabold text-blue-400 mt-0.5">{activeCertModal._id}</p>
                  </div>
                  <div className="text-center flex flex-col items-center justify-end h-14">
                    {activeCertModal.signatureImage ? (
                      <img 
                        src={getAssetUrl(activeCertModal.signatureImage)} 
                        alt="Signature" 
                        className="max-h-10 max-w-[140px] object-contain mb-0.5" 
                        style={{
                          filter: "invert(1) contrast(2) sepia(1) saturate(8) hue-rotate(350deg) brightness(1.2)",
                          mixBlendMode: "screen"
                        }}
                      />
                    ) : (
                      <p className="text-sm font-black text-[#ff6600]" style={{ fontFamily: 'Dancing Script, cursive' }}>
                        {activeCertModal.signature || "Board of Directors - Mind"}
                      </p>
                    )}
                    <div className="h-px w-32 bg-slate-700 my-1" />
                    <p className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Authorised Signatory</p>
                  </div>
                  <div className="text-center">
                    <p className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Issue Date</p>
                    <p className="text-[10px] font-extrabold text-slate-300 mt-0.5">
                      {activeCertModal.issuedDate
                        ? new Date(activeCertModal.issuedDate).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
                        : "Pending"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {confirmProject && (
        <Modal
          open={Boolean(confirmProject)}
          title="Confirm Project Selection"
          onClose={() => setConfirmProject(null)}
        >
          <div className="text-center p-4">
            <FolderOpen className="mx-auto text-blue-600 mb-4 stroke-[1.5]" size={48} />
            <h3 className="text-lg font-bold text-slate-950 dark:text-white mb-2">
              Are you sure you want to select "{confirmProject.title}"?
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
              Once selected, you will be enrolled in this project. You won't be able to select any other projects unless you deselect this one.
            </p>
            <div className="flex justify-center gap-4">
              <button
                type="button"
                onClick={() => setConfirmProject(null)}
                className="rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  handleSelectProject(confirmProject);
                  setConfirmProject(null);
                }}
                className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700 shadow-md shadow-blue-600/10 transition"
              >
                Confirm Selection
              </button>
            </div>
          </div>
        </Modal>
      )}

      {showReviewModal && (
        <Modal
          open={showReviewModal}
          title="Share Your Internship Experience"
          onClose={() => setShowReviewModal(false)}
        >
          <form onSubmit={handleReviewSubmit} className="p-4 text-center">
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-4">
              Please share a quick rating and comment before downloading your certificate. Your feedback helps us improve and showcases your achievement!
            </p>
            
            {/* Stars */}
            <div className="flex justify-center gap-2.5 mb-5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setReviewRating(star)}
                  className="text-3xl transition duration-150 hover:scale-110 active:scale-95"
                >
                  <span className={star <= reviewRating ? "text-amber-500" : "text-slate-200 dark:text-slate-700"}>
                    ★
                  </span>
                </button>
              ))}
            </div>

            {/* Comment Description */}
            <div className="text-left mb-5">
              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5">
                Review / Feedback Message
              </label>
              <textarea
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                rows={4}
                required
                placeholder="Write about your learning journey, live projects, mentorship support, or overall experience..."
                className="w-full rounded-2xl border border-slate-200 bg-white p-3.5 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:border-slate-800 dark:bg-slate-900 dark:text-white transition"
              />
              <div className="flex justify-between items-center mt-1.5 text-[10px] text-slate-400 font-bold">
                <span>
                  {reviewComment.trim().length < 15 ? (
                    <span className="text-rose-500">Must be at least 15 characters</span>
                  ) : (
                    <span className="text-emerald-500">Valid review description</span>
                  )}
                </span>
                <span>{reviewComment.trim().length} / 15 chars min</span>
              </div>
            </div>

            {/* Actions */}
            <div className="flex justify-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => setShowReviewModal(false)}
                className="rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 transition"
                disabled={reviewSubmitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700 shadow-md shadow-blue-600/10 transition disabled:opacity-50 disabled:cursor-not-allowed"
                disabled={reviewSubmitting || reviewComment.trim().length < 15}
              >
                {reviewSubmitting ? "Submitting..." : "Submit & Print"}
              </button>
            </div>
          </form>
        </Modal>
      )}
      </>
    );
  }

  // 2. Render Admin Analysis Dashboard with Custom SVG Spline and Pie Charts
  if (isAdmin) {
    const adminKpis = [
      { label: "Total Students", value: counts.totalStudents, icon: GraduationCap, color: "blue", path: "M4 34 C13 22, 18 31, 25 21 C31 12, 36 25, 44 8" },
      { label: "Total Mentors", value: counts.totalMentors, icon: UsersRound, color: "emerald", path: "M4 32 C12 26, 15 32, 22 24 C29 16, 31 31, 38 20 C41 15, 43 13, 44 8" },
      { label: "Active Internships", value: counts.activeInternships, icon: BriefcaseBusiness, color: "violet", path: "M4 34 C10 30, 12 33, 17 25 C22 15, 26 31, 32 20 C38 9, 39 19, 44 8" },
      { label: "Pending Tasks", value: counts.pendingTasks, icon: ClipboardList, color: "orange", path: "M4 34 C13 30, 16 22, 23 24 C30 26, 31 16, 37 18 C41 20, 42 12, 44 8" },
      { label: "Attendance %", value: `${counts.attendancePct}%`, icon: Timer, color: "rose", path: "M4 35 C10 24, 16 31, 20 18 C24 6, 29 31, 34 19 C39 7, 42 16, 44 11" },
      { label: "Completion Rate", value: `${counts.completionRate}%`, icon: Percent, color: "cyan", path: "M4 34 C11 33, 14 24, 19 27 C25 31, 26 13, 32 17 C37 21, 39 28, 44 12" },
      { label: "Reports Today", value: `${counts.reportsToday || 0}/${counts.totalStudents || 0}`, icon: FileText, color: "violet", path: "M4 34 C13 22, 18 31, 25 21 C31 12, 36 25, 44 8" }
    ];
    const colorClasses = {
      blue: "bg-blue-50 text-blue-600 dark:bg-blue-950/30 dark:text-blue-300",
      emerald: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/30 dark:text-emerald-300",
      violet: "bg-violet-50 text-violet-600 dark:bg-violet-950/30 dark:text-violet-300",
      orange: "bg-orange-50 text-brand-orange dark:bg-orange-950/30 dark:text-orange-300",
      rose: "bg-rose-50 text-rose-600 dark:bg-rose-950/30 dark:text-rose-300",
      cyan: "bg-cyan-50 text-cyan-600 dark:bg-cyan-950/30 dark:text-cyan-300"
    };
    const domainColors = ["bg-blue-600", "bg-[#ff6600]", "bg-violet-600", "bg-emerald-500", "bg-cyan-500"];
    const domainStrokes = ["#0c4cb4", "#ff6600", "#7c3aed", "#10b981", "#06b6d4"];
    const circleLength = 214;
    let domainOffset = 0;

    return (
      <>
        <main className="min-h-[calc(100vh-80px)] space-y-5 px-4 py-5 sm:px-6 lg:px-8">
        <section className="mm-fade-up relative overflow-hidden rounded-lg bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-500 p-5 text-white shadow-xl shadow-blue-900/10 sm:p-7">
          <div className="absolute inset-0 opacity-30">
            <div className="absolute right-10 top-6 h-40 w-40 rounded-full border border-white/30" />
            <div className="absolute right-36 top-16 h-28 w-44 rotate-[-18deg] rounded-lg bg-white/15" />
            <div className="absolute bottom-0 right-0 h-32 w-56 bg-gradient-to-tl from-orange-300/40 to-transparent" />
          </div>
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
                Welcome back, {user?.name || "Administrator"}!
              </h1>
              <p className="mt-2 text-sm font-semibold text-blue-50">
                Here's what's happening with your internship program today.
              </p>
              <div className="mt-5 grid gap-2 sm:grid-cols-4">
                {[
                  [counts.todayLabel, counts.todayWeekday, Calendar],
                  [counts.totalStudents, "Students", UsersRound],
                  [counts.pendingTasks, "Tasks Due", ClipboardList],
                  [counts.meetingsToday, "Meetings Today", Calendar]
                ].map(([value, label, Icon]) => (
                  <div key={label} className="rounded-lg border border-white/20 bg-white/10 px-3 py-2.5 backdrop-blur">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-md bg-white/15">
                        <Icon size={15} />
                      </span>
                      <span>
                        <span className="block text-sm font-black leading-none">{value}</span>
                        <span className="mt-1 block text-[10px] font-bold text-blue-100">{label}</span>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={() => navigate("/admin/intern-management")} className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-xs font-black text-blue-700 shadow-lg shadow-blue-950/10">
                <Plus size={15} />
                Add Intern
              </button>
              <button type="button" onClick={() => navigate("/admin/reports")} className="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-white/10 px-4 py-2.5 text-xs font-black text-white backdrop-blur hover:bg-white/15">
                <FileText size={15} />
                Generate Report
              </button>
              <button type="button" className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/15" aria-label="More dashboard actions">
                <MoreVertical size={16} />
              </button>
            </div>
          </div>
        </section>

        {adminError && (
          <section className="flex flex-col gap-3 rounded-2xl border border-rose-100 bg-rose-50 p-4 text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/20 dark:text-rose-300 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-sm font-bold">
              <AlertCircle size={18} />
              {adminError}
            </div>
            <button
              type="button"
              onClick={loadAdminStats}
              className="rounded-xl bg-white px-3 py-2 text-xs font-extrabold text-rose-600 shadow-sm dark:bg-slate-900 dark:text-rose-300"
            >
              Retry
            </button>
          </section>
        )}

        <section className="mm-stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-7">
          {adminKpis.map((card) => {
            const Icon = card.icon;
            return (
              <article key={card.label} className="mm-card group overflow-hidden p-4">
                <div className="flex items-start justify-between">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-lg transition duration-300 group-hover:scale-110 group-hover:-rotate-3 ${colorClasses[card.color]}`}>
                    <Icon size={19} />
                  </div>
                  <svg viewBox="0 0 48 40" className="h-12 w-16" aria-hidden="true">
                    <path d={card.path} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="text-blue-500 opacity-80" />
                    <path d={`${card.path} L44 38 L4 38 Z`} fill="currentColor" className="text-blue-100 opacity-70 dark:text-blue-950" />
                  </svg>
                </div>
                <p className="mt-4 text-[11px] font-black text-blue-900 dark:text-slate-300">{card.label}</p>
                <p className="mt-1 text-2xl font-black text-slate-950 dark:text-white">
                  <AnimatedStatValue value={card.value} />
                </p>
                <div className="mt-4 flex items-center gap-1.5 text-[11px] font-black">
                  <span className="text-slate-500">
                    {adminLoading ? "Syncing..." : "From database"}
                  </span>
                </div>
              </article>
            );
          })}
        </section>

        <section className="mm-stagger grid gap-4 xl:grid-cols-[1.08fr_.92fr]">
          <article className="mm-card p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                  Student Monthly Engagement & Performance
                  <BarChart3 size={15} className="text-slate-400" />
                </h2>
                <p className="mt-1 text-xs font-semibold leading-5 text-slate-500">
                  Active student daily attendance, report logs, and task submissions evaluated month-over-month.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-black text-blue-700 dark:border-slate-800 dark:text-blue-300">
                  This Month
                </button>
                <span className="flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-2 text-xs font-black text-emerald-600 dark:bg-emerald-950/30">
                  <TrendingUp size={12} />
                  12.4%
                </span>
              </div>
            </div>
            <div className="mt-4 h-72">
              <svg className="h-full w-full" viewBox="0 0 720 260" fill="none">
                <defs>
                  <linearGradient id="adminBlueArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0c4cb4" stopOpacity=".22" />
                    <stop offset="100%" stopColor="#0c4cb4" stopOpacity="0" />
                  </linearGradient>
                  <linearGradient id="adminGreenArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity=".2" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                  </linearGradient>
                </defs>
                {[50, 95, 140, 185, 230].map((y) => <line key={y} x1="55" x2="700" y1={y} y2={y} stroke="#e2e8f0" strokeDasharray="4 5" className="dark:stroke-slate-800" />)}
                <path d="M55 218 C108 196 123 206 166 170 C208 134 244 163 288 145 C331 126 349 106 394 98 C438 89 467 137 514 89 C562 41 595 91 633 66 C662 47 678 52 700 34 L700 230 L55 230 Z" fill="url(#adminBlueArea)" />
                <path d="M55 218 C108 196 123 206 166 170 C208 134 244 163 288 145 C331 126 349 106 394 98 C438 89 467 137 514 89 C562 41 595 91 633 66 C662 47 678 52 700 34" stroke="#0c4cb4" strokeWidth="4" strokeLinecap="round" />
                <path d="M55 225 C117 209 134 222 177 198 C225 171 254 210 301 198 C349 185 375 164 421 157 C468 149 494 188 539 153 C584 119 607 156 649 131 C673 116 685 119 700 102 L700 230 L55 230 Z" fill="url(#adminGreenArea)" />
                <path d="M55 225 C117 209 134 222 177 198 C225 171 254 210 301 198 C349 185 375 164 421 157 C468 149 494 188 539 153 C584 119 607 156 649 131 C673 116 685 119 700 102" stroke="#10b981" strokeWidth="3" strokeLinecap="round" />
                <path d="M55 207 C113 202 135 184 178 181 C222 178 252 206 296 194 C343 182 374 151 419 133 C464 115 490 161 536 133 C582 105 610 126 652 94 C675 76 690 82 700 66" stroke="#7c3aed" strokeWidth="3" strokeLinecap="round" />
                {["1 May", "6 May", "11 May", "16 May", "21 May", "26 May", "31 May"].map((label, index) => (
                  <text key={label} x={55 + index * 107} y="252" fill="#334155" className="dark:fill-slate-400" fontSize="12" fontWeight="800" textAnchor="middle">{label}</text>
                ))}
                {[0, 25, 50, 75, 100].map((label, index) => (
                  <text key={label} x="28" y={234 - index * 45} fill="#64748b" className="dark:fill-slate-500" fontSize="11" fontWeight="800">{label}</text>
                ))}
              </svg>
            </div>
            <div className="mt-3 flex flex-wrap gap-5 text-xs font-black text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-2"><span className="h-1.5 w-5 rounded-full bg-blue-600" />Attendance</span>
              <span className="inline-flex items-center gap-2"><span className="h-1.5 w-5 rounded-full bg-violet-600" />Task Submissions</span>
              <span className="inline-flex items-center gap-2"><span className="h-1.5 w-5 rounded-full bg-emerald-500" />Report Logs</span>
            </div>
          </article>

          <article className="mm-card p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                Students Domain Distribution
                  <PieChart size={15} className="text-slate-400" />
                </h2>
                <p className="mt-1 text-xs font-semibold leading-5 text-slate-500">
                Active students and applications segmented by their preferred tech domain preference.
                </p>
              </div>
            </div>
            <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row sm:justify-around">
              <div className="relative h-52 w-52 shrink-0">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
                  {adminDomainBreakdown.length ? adminDomainBreakdown.slice(0, 5).map((item, index) => {
                    const length = Math.max(1, Math.round((item.pct / 100) * circleLength));
                    const offset = domainOffset;
                    domainOffset += length;
                    return (
                      <circle
                        key={item.label}
                        cx="50"
                        cy="50"
                        r="34"
                        stroke={domainStrokes[index] || "#64748b"}
                        strokeWidth="14"
                        strokeDasharray={`${length} ${circleLength}`}
                        strokeDashoffset={-offset}
                        fill="none"
                      />
                    );
                  }) : (
                    <circle cx="50" cy="50" r="34" stroke="#e2e8f0" strokeWidth="14" fill="none" />
                  )}
                </svg>
                <div className="absolute inset-8 flex flex-col items-center justify-center rounded-full bg-white shadow-inner dark:bg-slate-900">
                  <span className="text-3xl font-black text-slate-950 dark:text-white">{counts.totalStudents}</span>
                  <span className="text-xs font-bold text-slate-500">Total</span>
                </div>
              </div>
              <div className="w-full max-w-xs space-y-4">
                {(adminDomainBreakdown.length ? adminDomainBreakdown.slice(0, 5) : [{ label: "No student domains", pct: 0, count: 0 }]).map((item, index) => (
                  <div key={item.label} className="flex items-center justify-between gap-3 text-xs font-black text-slate-700 dark:text-slate-300">
                    <span className="flex items-center gap-3"><span className={`h-3 w-3 rounded-full ${domainColors[index] || "bg-slate-300"}`} />{item.label}</span>
                    <span>{item.pct}%</span>
                  </div>
                ))}
              </div>
            </div>
            <button type="button" onClick={() => navigate("/admin/reports")} className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 py-2 text-xs font-black text-blue-700 dark:border-slate-800 dark:text-blue-300">
              View Full Report <ArrowRight size={13} />
            </button>
          </article>
        </section>

        {/* Today's Daily Reports Overview Section */}
        <section className="mb-8 rounded-3xl border border-slate-100 bg-white p-6 shadow-sm transition-all duration-300 dark:border-slate-800/80 dark:bg-slate-900">
          <div className="mb-6 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText size={20} className="text-indigo-600 dark:text-indigo-400" />
              <div>
                <h3 className="text-base font-black tracking-tight text-slate-800 dark:text-slate-200">
                  Today's Daily Reports Overview
                </h3>
              </div>
            </div>
            <button
              onClick={() => navigate("/admin/reports")}
              className="text-xs font-black text-blue-600 dark:text-blue-400 hover:underline"
            >
              View All Reports →
            </button>
          </div>
          
          {adminStudents.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm text-slate-500 dark:text-slate-400">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-black uppercase tracking-wider text-slate-400">
                    <th className="pb-3 pr-4">Student Name</th>
                    <th className="pb-3 pr-4">Project/Domain</th>
                    <th className="pb-3 pr-4">Report Status</th>
                    <th className="pb-3 pr-4">Hours Logged</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50 font-bold">
                  {adminStudents.slice(0, 8).map((student) => {
                    const todayLocalStr = new Date().toLocaleDateString("en-CA");
                    const studentReport = adminReports.find(
                      r => String(r.studentId?._id || r.studentId) === String(student._id) &&
                      new Date(r.reportDate).toLocaleDateString("en-CA") === todayLocalStr
                    );
                    const isSubmitted = !!studentReport;
                    return (
                      <tr key={student._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/20">
                        <td className="py-3.5 pr-4 text-slate-800 dark:text-slate-100">{student.name}</td>
                        <td className="py-3.5 pr-4 text-slate-500 font-semibold">{student.department || "General"}</td>
                        <td className="py-3.5 pr-4">
                          <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-extrabold uppercase tracking-wider ${
                            isSubmitted
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/20 dark:text-emerald-400"
                              : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/20 dark:text-amber-400"
                          }`}>
                            {isSubmitted ? "Submitted" : "Pending"}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4 text-slate-600 dark:text-slate-300">{isSubmitted ? `${studentReport.hoursWorked} hrs` : "-"}</td>
                        <td className="py-3.5 text-right">
                          <button
                            onClick={() => navigate("/admin/reports")}
                            className="text-xs font-black text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            Details →
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-slate-400 text-sm font-semibold">
              No students found.
            </div>
          )}
        </section>

        <section className="mm-stagger grid gap-4 xl:grid-cols-4">
          <article className="mm-card p-5">
            <h3 className="text-sm font-black text-slate-900 dark:text-white">Internship Progress</h3>
            <p className="mt-1 text-xs font-semibold text-slate-500">Overall progress of all active internships</p>
            <div className="mt-5 flex items-center gap-5">
              <div className="relative h-32 w-32 shrink-0">
                <svg viewBox="0 0 100 100" className="-rotate-90">
                  <circle cx="50" cy="50" r="39" stroke="#e2e8f0" strokeWidth="10" fill="none" />
                  <circle cx="50" cy="50" r="39" stroke="#0c4cb4" strokeWidth="10" strokeDasharray={`${Math.round((adminInternshipProgress.overall || 0) * 2.45)} 245`} strokeLinecap="round" fill="none" />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-black text-slate-950 dark:text-white">{adminInternshipProgress.overall || 0}%</span>
                  <span className="text-[10px] font-bold text-slate-500">Overall Progress</span>
                </div>
              </div>
              <div className="flex-1 space-y-3 text-xs font-black">
                {[
                  ["Active", adminInternshipProgress.onTrack || 0, "bg-emerald-500"],
                  ["Completed", adminInternshipProgress.completed || 0, "bg-blue-500"],
                  ["Pending", adminInternshipProgress.pending || 0, "bg-orange-500"]
                ].map(([label, value, color]) => (
                  <div key={label}>
                    <div className="mb-1 flex justify-between text-slate-700 dark:text-slate-300"><span>{label}</span><span>{value}</span></div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800"><div className={`h-full rounded-full ${color}`} style={{ width: `${Math.min(100, Number(value) * 10)}%` }} /></div>
                  </div>
                ))}
              </div>
            </div>
          </article>

          <article className="mm-card p-5">
            <h3 className="text-sm font-black text-slate-900 dark:text-white">Recent Activities</h3>
            <p className="mt-1 text-xs font-semibold text-slate-500">Latest actions taken in the platform</p>
            <div className="mt-4 space-y-3">
              {adminRecentActivities.length ? (
                adminRecentActivities.map((activity) => (
                  <div key={`${activity.title}-${activity.time}`} className="flex items-start gap-3">
                    <span className="mt-1 h-2 w-2 rounded-full bg-blue-500" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-black text-slate-900 dark:text-white">{activity.title}</p>
                      <p className="truncate text-[11px] font-semibold text-slate-500">{activity.subtitle}</p>
                    </div>
                    <span className="text-[10px] font-bold text-slate-400">{activity.time}</span>
                  </div>
                ))
              ) : (
                <p className="py-6 text-center text-xs font-bold text-slate-400">No recent database activity.</p>
              )}
            </div>
          </article>

          <article className="mm-card p-5">
            <h3 className="text-sm font-black text-slate-900 dark:text-white">Upcoming Meetings</h3>
            <p className="mt-1 text-xs font-semibold text-slate-500">Scheduled reviews and standups</p>
            <div className="mt-4 space-y-3">
              {adminUpcomingMeetings.length ? (
                adminUpcomingMeetings.map((meeting) => (
                  <div key={`${meeting.title}-${meeting.date}`} className="flex items-center gap-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-900">
                    <span className={`flex h-8 w-8 items-center justify-center rounded-md ${colorClasses.blue}`}><Calendar size={15} /></span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-xs font-black text-slate-900 dark:text-white">{meeting.title}</span><span className="text-[11px] font-semibold text-slate-500">{new Date(meeting.date).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span></span>
                    <span className={`rounded-md px-2 py-1 text-[10px] font-black ${colorClasses.blue}`}>{meeting.type}</span>
                  </div>
                ))
              ) : (
                <p className="py-6 text-center text-xs font-bold text-slate-400">No upcoming meetings.</p>
              )}
            </div>
          </article>

          <article className="mm-card p-5">
            <h3 className="text-sm font-black text-slate-900 dark:text-white">Recent Notifications</h3>
            <p className="mt-1 text-xs font-semibold text-slate-500">{adminNotifications.length} latest database notifications</p>
            <div className="mt-4 space-y-3">
              {adminNotifications.length ? (
                adminNotifications.map((notification) => (
                  <div key={`${notification.title}-${notification.time}`} className="flex items-start gap-3">
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${colorClasses.violet}`}><Bell size={14} /></span>
                    <div className="min-w-0 flex-1"><p className="truncate text-xs font-black text-slate-900 dark:text-white">{notification.title}</p><p className="line-clamp-1 text-[11px] font-semibold text-slate-500">{notification.message}</p></div>
                    <span className="text-[10px] font-bold text-slate-400">{notification.time}</span>
                  </div>
                ))
              ) : (
                <p className="py-6 text-center text-xs font-bold text-slate-400">No notifications found.</p>
              )}
            </div>
          </article>
        </section>

        <section className="mm-card grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-5">
          {[
            ["Quick Overview", "Key insights at a glance", TrendingUp],
            ["Total Applications", counts.totalApplications, Users],
            ["Avg. Performance Score", `${counts.averagePerformance}/100`, BarChart3],
            ["Completion Rate", `${counts.completionRate}%`, Timer],
            ["Top Domain", counts.topDomain, Star]
          ].map(([label, value, Icon]) => (
            <div key={label} className="flex items-center gap-4 border-slate-200 px-2 py-2 xl:border-r last:border-r-0 dark:border-slate-800">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/30 dark:text-blue-300"><Icon size={21} /></span>
              <span><span className="block text-xs font-bold text-blue-900 dark:text-slate-400">{label}</span><span className="mt-1 block text-lg font-black text-slate-950 dark:text-white">{value}</span></span>
            </div>
          ))}
        </section>

        {/* Admin Projects Section */}
        <section className="mt-8">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-black text-slate-900 dark:text-white">Internship Projects</h2>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Add, edit, or delete projects and set enrollment limits.</p>
            </div>
            <button
              onClick={openAddProjectModal}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-blue-700 shadow-md shadow-blue-600/20"
            >
              <Plus size={14} /> Add Project
            </button>
          </div>

          {projectsLoading ? (
            <div className="mt-4 py-10 text-center text-sm font-semibold text-slate-500">Loading projects...</div>
          ) : projects.length === 0 ? (
            <div className="mt-4 rounded-3xl border border-slate-200 bg-white p-10 text-center text-sm font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              No projects have been added yet. Click "Add Project" to create the first one.
            </div>
          ) : (
            <div className="mt-5 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {projects.map((proj) => {
                const imageUrl = proj.image ? getAssetUrl(proj.image) : "";
                const getDomainGradient = (domain) => {
                  switch (domain) {
                    case "Web Development": return "from-blue-600 to-cyan-500";
                    case "App Development": return "from-orange-600 to-amber-500";
                    case "Cyber Security": return "from-indigo-900 to-violet-600";
                    case "Data Science": return "from-emerald-600 to-teal-500";
                    case "Cloud Computing": return "from-sky-500 to-blue-400";
                    default: return "from-slate-600 to-slate-400";
                  }
                };

                return (
                  <article
                    key={proj._id}
                    className="overflow-hidden flex flex-col justify-between rounded-3xl border border-slate-200 bg-white shadow-sm hover:border-slate-300 transition-all duration-200 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      {imageUrl ? (
                        <img src={imageUrl} alt={proj.title} className="w-full h-40 object-cover" />
                      ) : (
                        <div className={`w-full h-40 bg-gradient-to-br ${getDomainGradient(proj.domain)} flex items-center justify-center p-6 text-white/10`}>
                          <FolderOpen size={70} className="stroke-[1.5]" />
                        </div>
                      )}

                      <div className="p-6">
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0 flex-1">
                            <span className="rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider block w-fit mb-2">
                              {proj.domain || "General"}
                            </span>
                            <h3 className="font-extrabold text-slate-950 dark:text-white text-base leading-tight truncate">
                              {proj.title}
                            </h3>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0 mt-1">
                            <button
                              onClick={() => openEditProjectModal(proj)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-50 hover:text-blue-600 dark:hover:bg-slate-800"
                              title="Edit project"
                            >
                              <Settings size={14} />
                            </button>
                            <button
                              onClick={() => handleDeleteProject(proj._id)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-50 hover:text-red-600 dark:hover:bg-slate-800"
                              title="Delete project"
                            >
                              <AlertCircle size={14} />
                            </button>
                          </div>
                        </div>
                        <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line line-clamp-4 font-medium">
                          {proj.description}
                        </p>
                      </div>
                    </div>

                    <div className="px-6 pb-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <span>Enrollment Slots:</span>
                      <span className="font-black text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 rounded-lg">
                        {proj.selectedCount} / {proj.maxMembers} filled
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Project Edit/Add Modal */}
        <Modal
          open={projectModalOpen}
          title={editingProject ? "Edit Project Details" : "Create New Project"}
          onClose={() => setProjectModalOpen(false)}
        >
          <form onSubmit={handleSaveProject} className="space-y-4 text-sm text-slate-700 dark:text-slate-300">
            <label className="block">
              <span className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">Project Title</span>
              <input
                type="text"
                required
                placeholder="e.g. AI-Powered CRM Dashboard"
                value={projectForm.title}
                onChange={(e) => setProjectForm((prev) => ({ ...prev, title: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
              />
            </label>
            <label className="block">
              <span className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">Project Domain</span>
              <input
                type="text"
                required
                placeholder="e.g. Web Development"
                value={projectForm.domain}
                onChange={(e) => setProjectForm((prev) => ({ ...prev, domain: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-800 dark:bg-slate-950 dark:text-white font-semibold"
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
            </label>
            <label className="block">
              <span className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">Project Description</span>
              <textarea
                required
                rows="4"
                placeholder="Describe the project scope, technologies used, and outcomes expected..."
                value={projectForm.description}
                onChange={(e) => setProjectForm((prev) => ({ ...prev, description: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
              />
            </label>
            <label className="block">
              <span className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">Max Member Limit</span>
              <input
                type="number"
                min="1"
                required
                value={projectForm.maxMembers}
                onChange={(e) => setProjectForm((prev) => ({ ...prev, maxMembers: Number(e.target.value) }))}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
              />
            </label>
            <div className="block">
              <span className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">Project Banner Image (Optional)</span>
              {imagePreview && (
                <div className="mb-3 relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 h-32 w-full bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
                  <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => {
                      setImageFile(null);
                      setImagePreview("");
                    }}
                    className="absolute top-2 right-2 bg-red-600 text-white rounded-lg p-1.5 text-xs font-bold shadow-md hover:bg-red-700"
                  >
                    Remove
                  </button>
                </div>
              )}
              <input
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="w-full text-xs text-slate-500 dark:text-slate-400 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 dark:file:bg-blue-950/40 dark:file:text-blue-400"
              />
            </div>
            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setProjectModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-850 dark:text-slate-305 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700 shadow-md shadow-blue-600/10"
              >
                {editingProject ? "Update Project" : "Create Project"}
              </button>
            </div>
          </form>
        </Modal>
      </main>

      {/* Floating Messenger Action Button */}
      <div className="fixed bottom-6 right-6 z-40">
        <button
          onClick={() => setChatOpen(true)}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg shadow-blue-600/30 hover:bg-blue-700 hover:scale-105 active:scale-95 transition-all duration-200"
          title="Chat with Mentors"
        >
          <MessageSquare size={22} className="animate-pulse" />
        </button>
      </div>

      {/* Chat Drawer */}
      <ChatModal open={chatOpen} onClose={() => setChatOpen(false)} />
      </>
    );
  }

  // 3. Render Mentor Dashboard
  if (isMentor) {
    const trendData = mentorTrend.length
      ? mentorTrend
      : ["Jan", "Feb", "Mar", "Apr", "May", "Jun"].map((label) => ({ label, value: 0 }));
    const chartPoints = trendData.map((item, index) => {
      const x = 40 + index * (440 / Math.max(trendData.length - 1, 1));
      const y = 170 - Math.min(Math.max(Number(item.value) || 0, 0), 100) * 1.35;
      return { ...item, x, y };
    });
    const chartPath = chartPoints.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ");
    const chartArea = `${chartPath} L ${chartPoints[chartPoints.length - 1].x} 170 L 40 170 Z`;
    const trendChange = trendData.length > 1
      ? Math.round((trendData[trendData.length - 1].value || 0) - (trendData[trendData.length - 2].value || 0))
      : 0;

    return (
      <>
        <main className="px-6 py-8 sm:px-8 bg-slate-50 dark:bg-slate-950 min-h-[calc(100vh-80px)] transition-all duration-300 select-none">
        <Toast message={toast || mentorError} type={mentorError ? "error" : toastType} />

        {/* Dashboard Header */}
        <section className="mb-8 flex flex-col gap-4 sm:flex-row sm:justify-between sm:items-center">
          <div>
            <h1 className="text-3xl font-black text-blue-950 dark:text-slate-100 font-sans tracking-tight">
              Mentor Dashboard
            </h1>
            <p className="text-sm font-semibold text-slate-400 dark:text-slate-500 mt-1 tracking-wide">
              Manage your assigned interns and track their progress.
            </p>
          </div>
          <span className="w-fit rounded-xl border border-blue-100 dark:border-blue-900/50 bg-blue-50 dark:bg-blue-950/30 px-3 py-2 text-xs font-extrabold text-blue-600 dark:text-blue-300">
            {mentorLoading ? "Syncing dashboard" : "Live MongoDB data"}
          </span>
        </section>

        {mentorError && (
          <section className="mb-6 flex flex-col gap-3 rounded-2xl border border-rose-100 bg-rose-50 p-4 text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/20 dark:text-rose-300 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-sm font-bold">
              <AlertCircle size={18} />
              {mentorError}
            </div>
            <button
              onClick={() => loadMentorStats()}
              className="rounded-xl bg-white px-3 py-2 text-xs font-extrabold text-rose-600 shadow-sm dark:bg-slate-900 dark:text-rose-300"
            >
              Retry
            </button>
          </section>
        )}

        {/* Dynamic Metric Cards (Grid of 7) */}
        <section className="mm-stagger grid gap-5 grid-cols-2 md:grid-cols-4 lg:grid-cols-7 mb-8">
          {[
            { label: "Assigned Interns", value: mentorStats.assignedInterns, icon: Users, color: "bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400" },
            { label: "Active Internships", value: mentorStats.activeInternships, icon: BriefcaseBusiness, color: "bg-violet-50 text-violet-600 dark:bg-violet-950/40 dark:text-violet-400" },
            { label: "Pending Reviews", value: mentorStats.pendingReviews, icon: ClipboardList, color: "bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400" },
            { label: "Avg Progress", value: `${mentorStats.avgProgress}%`, icon: TrendingUp, color: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400" },
            { label: "Tasks Assigned", value: mentorStats.tasksAssigned, icon: Percent, color: "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400" },
            { label: "Completion Rate", value: `${mentorStats.completionRate}%`, icon: CheckCircle2, color: "bg-teal-50 text-teal-600 dark:bg-teal-950/40 dark:text-teal-400" },
            { label: "Reports Today", value: `${mentorStats.reportsSubmittedToday || 0}/${mentorStats.assignedInterns || 0}`, icon: FileText, color: "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400" }
          ].map((card, idx) => {
            const Icon = card.icon;
            return (
              <article
                key={idx}
                className="mm-card group flex flex-col justify-between p-4"
              >
                <div className={`h-9 w-9 rounded-xl flex items-center justify-center transition duration-300 group-hover:scale-110 group-hover:-rotate-3 ${card.color}`}>
                  <Icon size={18} className="stroke-[2.5]" />
                </div>
                <div className="mt-4">
                  <span className="block text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none">
                    {card.label}
                  </span>
                  <span className="block text-xl font-black text-slate-800 dark:text-slate-100 mt-1.5 leading-none font-sans">
                    {mentorLoading ? (
                      <span className="block h-6 w-14 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
                    ) : (
                      <AnimatedStatValue value={card.value} />
                    )}
                  </span>
                </div>
                <div className="mt-4 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-brand-blue via-indigo-500 to-brand-orange transition-all duration-700 group-hover:w-full" />
                </div>
              </article>
            );
          })}
        </section>

        {/* Quick Actions Grid (7 Responsibility Cards) */}
        <section className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-4 mb-8">
          {[
            { title: "Manage Students", icon: Users, color: "bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400", path: "/mentor/intern-management", desc: "View & edit student profiles" },
            { title: "Assign Tasks", icon: ClipboardList, color: "bg-purple-50 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400", path: "/mentor/tasks", desc: "Create & assign work" },
            { title: "Track Attendance", icon: Clock, color: "bg-cyan-50 dark:bg-cyan-950/30 text-cyan-600 dark:text-cyan-400", path: "/mentor/attendance", desc: "Monitor student check-ins" },
            { title: "Evaluate Performance", icon: Star, color: "bg-yellow-50 dark:bg-yellow-950/30 text-yellow-600 dark:text-yellow-400", path: "/mentor/performance", desc: "Rate & assess students" },
            { title: "View Reports", icon: FileText, color: "bg-green-50 dark:bg-green-950/30 text-green-600 dark:text-green-400", path: "/mentor/reports", desc: "Daily work submissions" },
            { title: "Schedule Meetings", icon: Calendar, color: "bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400", path: "/mentor/meetings", desc: "Plan reviews & interviews" },
            { title: "Send Notifications", icon: Bell, color: "bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400", path: "/mentor/notifications", desc: "Communicate updates" }
          ].map((action, idx) => {
            const Icon = action.icon;
            return (
              <button
                key={idx}
                onClick={() => navigate(action.path)}
                className="group bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-4 text-left hover:border-slate-200 dark:hover:border-slate-700 transition-all duration-300 active:scale-[0.98]"
              >
                <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${action.color} mb-3 group-hover:scale-110 transition-transform`}>
                  <Icon size={20} className="stroke-[2.5]" />
                </div>
                <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 mb-1">{action.title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{action.desc}</p>
              </button>
            );
          })}
        </section>

        {/* Charts Section (Grid of 2 Columns) */}
        <section className="grid gap-6 lg:grid-cols-2 mb-8">

          {/* Chart 1: SVG Line Chart (Mentee Progress Trend) */}
          <article className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-3xl p-6 shadow-sm flex flex-col justify-between min-h-[400px] transition-all duration-300">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-black text-slate-800 dark:text-slate-200 font-sans tracking-tight">
                  Mentee Progress Trend
                </h3>
                <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 rounded-lg">
                  <TrendingUp size={12} />
                  {trendChange >= 0 ? "+" : ""}{trendChange}%
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 mb-6">
                Average progress of your assigned mentees tracked month-over-month.
              </p>
            </div>

            {/* SVG Line Graph */}
            <div className="flex-1 w-full min-h-[220px] relative">
              <svg className="w-full h-full min-h-[220px]" viewBox="0 0 500 200" fill="none" xmlns="http://www.w3.org/2000/svg">
                {/* Gradients */}
                <defs>
                  <linearGradient id="mentorChartGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0c4cb4" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#0c4cb4" stopOpacity="0.00" />
                  </linearGradient>
                </defs>

                {/* Horizontal Grid lines */}
                <line x1="40" y1="30" x2="480" y2="30" stroke="#f1f5f9" className="dark:stroke-slate-800/50" strokeWidth="1" strokeDasharray="5 5" />
                <line x1="40" y1="80" x2="480" y2="80" stroke="#f1f5f9" className="dark:stroke-slate-800/50" strokeWidth="1" strokeDasharray="5 5" />
                <line x1="40" y1="130" x2="480" y2="130" stroke="#f1f5f9" className="dark:stroke-slate-800/50" strokeWidth="1" strokeDasharray="5 5" />
                <line x1="40" y1="170" x2="480" y2="170" stroke="#cbd5e1" className="dark:stroke-slate-800/80" strokeWidth="1.5" />

                <path d={chartArea} fill="url(#mentorChartGradient)" />
                <path d={chartPath} stroke="#0c4cb4" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                {chartPoints.map((point, index) => (
                  <circle
                    key={point.label}
                    cx={point.x}
                    cy={point.y}
                    r="5"
                    fill={index === chartPoints.length - 1 ? "#ff6600" : "#ffffff"}
                    stroke={index === chartPoints.length - 1 ? "#ffffff" : "#0c4cb4"}
                    strokeWidth={index === chartPoints.length - 1 ? "2.5" : "3"}
                    className={index === chartPoints.length - 1 ? "shadow-lg animate-[pulse_2s_infinite]" : ""}
                  />
                ))}

                {chartPoints.map((point) => (
                  <text key={point.label} x={point.x} y="190" fill="#94a3b8" fontSize="10" textAnchor="middle" fontWeight="bold">
                    {point.label}
                  </text>
                ))}
              </svg>
              {!mentorLoading && menteeProgress.length === 0 && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <p className="rounded-xl bg-white/90 px-4 py-2 text-sm font-bold text-slate-400 shadow-sm dark:bg-slate-900/90 dark:text-slate-500">
                    No assigned student progress yet
                  </p>
                </div>
              )}
            </div>
          </article>

          {/* Chart 2: Mentee Progress Bars */}
          <article className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-3xl p-6 shadow-sm flex flex-col justify-between min-h-[400px] transition-all duration-300">
            <div>
              <h3 className="text-base font-black text-slate-800 dark:text-slate-200 font-sans tracking-tight mb-1.5">
                Individual Mentee Progress
              </h3>
              <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 mb-6">
                Real-time progress tracking for each assigned mentee.
              </p>
            </div>

            {/* Mentee Progress List */}
            <div className="flex-1 space-y-4 overflow-y-auto">
              {menteeProgress.length > 0 ? (
                menteeProgress.map((mentee, idx) => (
                  <div key={idx} className="flex flex-col gap-2">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-semibold text-slate-600 dark:text-slate-400">
                        {mentee.name}
                      </span>
                      <span className="text-sm font-extrabold text-blue-600 dark:text-blue-400">
                        {mentee.progress}%
                      </span>
                    </div>
                    <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-blue-500 to-blue-600 dark:from-blue-400 dark:to-blue-500 rounded-full transition-all duration-500"
                        style={{ width: `${mentee.progress}%` }}
                      ></div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex items-center justify-center h-full text-slate-400 dark:text-slate-500">
                  <p className="text-sm font-semibold">No mentees assigned yet</p>
                </div>
              )}
            </div>
          </article>

        </section>

        {/* Today's Daily Reports Status Table */}
        <section className="mb-8 rounded-3xl border border-slate-100 bg-white p-6 shadow-sm transition-all duration-300 dark:border-slate-800/80 dark:bg-slate-900">
          <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <FileText size={20} className="text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-base font-black tracking-tight text-slate-800 dark:text-slate-200">
                  Today's Daily Reports Status
                </h3>
              </div>
              <p className="mt-1 text-xs font-semibold text-slate-400 dark:text-slate-500">
                Track whether your assigned mentees have logged their work details and hours today.
              </p>
            </div>
            <button
              onClick={() => navigate("/mentor/reports")}
              className="text-xs font-black text-blue-600 dark:text-blue-400 hover:underline"
            >
              Review Reports →
            </button>
          </div>

          {menteeProgress.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm text-slate-500 dark:text-slate-400">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-black uppercase tracking-wider text-slate-400">
                    <th className="pb-3 pr-4">Intern Name</th>
                    <th className="pb-3 pr-4">Project/Domain</th>
                    <th className="pb-3 pr-4">Today's Status</th>
                    <th className="pb-3 pr-4">Hours Worked</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50 font-bold">
                  {menteeProgress.map((mentee) => (
                    <tr key={mentee.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/20">
                      <td className="py-3.5 pr-4 text-slate-800 dark:text-slate-100">{mentee.name}</td>
                      <td className="py-3.5 pr-4 text-slate-500 font-semibold">{mentee.internshipDomain || mentee.department || "General"}</td>
                      <td className="py-3.5 pr-4">
                        <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-extrabold uppercase tracking-wider ${
                          mentee.todayReportStatus === "Submitted"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/20 dark:text-emerald-400"
                            : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/20 dark:text-amber-400"
                        }`}>
                          {mentee.todayReportStatus || "Pending"}
                        </span>
                      </td>
                      <td className="py-3.5 pr-4 text-slate-600 dark:text-slate-300">
                        {mentee.todayReportStatus === "Submitted" ? `${mentee.todayReportHours || 0} hrs` : "-"}
                      </td>
                      <td className="py-3.5 text-right">
                        <button
                          onClick={() => navigate("/mentor/reports")}
                          className="text-xs font-black text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          View Reports →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-slate-400 text-sm font-semibold">
              No assigned mentees found.
            </div>
          )}
        </section>

        {/* Internship Completion Management */}
        <section className="mb-8 rounded-3xl border border-slate-100 bg-white p-6 shadow-sm transition-all duration-300 dark:border-slate-800/80 dark:bg-slate-900">
          <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={20} className="text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-base font-black tracking-tight text-slate-800 dark:text-slate-200">
                  Internship Completion Management
                </h3>
              </div>
              <p className="mt-1 text-xs font-semibold text-slate-400 dark:text-slate-500">
                Review final internship status, add mentor remarks, and unlock the completion certificate.
              </p>
            </div>
            <button
              type="button"
              onClick={() => loadMentorStats()}
              className="w-fit rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-extrabold text-slate-600 transition hover:border-blue-200 hover:text-blue-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
            >
              Refresh Reviews
            </button>
          </div>

          {menteeProgress.length > 0 ? (
            <div className="space-y-4">
              {menteeProgress.map((mentee) => {
                const isCompleted = mentee.internshipStatus === "completed";
                const form = completionForms[mentee.id] || {};
                return (
                  <article key={mentee.id} className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800">
                    <div className="grid gap-4 xl:grid-cols-[1.1fr_1fr]">
                      <div>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <h4 className="text-base font-black text-slate-800 dark:text-slate-100">{mentee.name}</h4>
                            <p className="mt-1 text-xs font-semibold text-slate-400">
                              {mentee.email || "No email"} - {mentee.internshipDomain || mentee.department || "Domain not assigned"}
                            </p>
                          </div>
                          <span className={`rounded-xl px-3 py-1 text-[10px] font-black uppercase tracking-widest ${
                            isCompleted
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300"
                              : "bg-blue-50 text-blue-700 dark:bg-blue-950/30 dark:text-blue-300"
                          }`}>
                            {isCompleted ? "Completed" : mentee.internshipStatus || "Assigned"}
                          </span>
                        </div>

                        <div className="mt-4 grid gap-3 sm:grid-cols-3">
                          {[
                            ["Attendance", `${mentee.attendancePercentage || 0}%`, Timer],
                            ["Task Completion", `${mentee.taskCompletionPercentage ?? mentee.progress ?? 0}%`, ClipboardList],
                            ["Performance", mentee.performanceRating ? `${mentee.performanceRating}/10` : `${mentee.performanceScore || 0}%`, Star]
                          ].map(([label, value, Icon]) => (
                            <div key={label} className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-950">
                              <div className="mb-2 flex items-center justify-between text-slate-400">
                                <span className="text-[10px] font-black uppercase tracking-widest">{label}</span>
                                <Icon size={14} />
                              </div>
                              <p className="text-xl font-black text-slate-800 dark:text-slate-100">{value}</p>
                            </div>
                          ))}
                        </div>

                        <dl className="mt-4 grid gap-2 text-xs font-bold text-slate-500 sm:grid-cols-2 dark:text-slate-400">
                          <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-950">
                            <dt className="font-black uppercase tracking-widest text-slate-400">Final Status</dt>
                            <dd className="mt-1 capitalize text-slate-700 dark:text-slate-200">{mentee.internshipStatus || "assigned"}</dd>
                          </div>
                          <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-950">
                            <dt className="font-black uppercase tracking-widest text-slate-400">Completion Date</dt>
                            <dd className="mt-1 text-slate-700 dark:text-slate-200">
                              {mentee.completionDate ? new Date(mentee.completionDate).toLocaleDateString() : "Pending"}
                            </dd>
                          </div>
                        </dl>
                      </div>

                      <div className="space-y-3">
                        <label className="block">
                          <span className="mb-1.5 block text-xs font-black uppercase tracking-widest text-slate-400">Final Remarks</span>
                          <textarea
                            rows="3"
                            disabled={isCompleted}
                            value={isCompleted ? mentee.mentorRemarks || "Internship completed." : form.remarks || ""}
                            onChange={(event) => updateCompletionForm(mentee.id, "remarks", event.target.value)}
                            placeholder="Summarize outcome, conduct, delivery quality, and readiness for certification."
                            className="w-full resize-none rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:text-slate-400 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:disabled:bg-slate-900"
                          />
                        </label>

                        <label className="block">
                          <span className="mb-1.5 block text-xs font-black uppercase tracking-widest text-slate-400">Evaluation Grade</span>
                          <input
                            disabled={isCompleted}
                            value={isCompleted ? mentee.evaluation || "A" : form.evaluation || mentee.performanceGrade || ""}
                            onChange={(event) => updateCompletionForm(mentee.id, "evaluation", event.target.value)}
                            placeholder="A, B+, Excellent, etc."
                            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:text-slate-400 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:disabled:bg-slate-900"
                          />
                        </label>

                        <button
                          type="button"
                          disabled={isCompleted || completionSavingId === mentee.id || !mentee.internshipId}
                          onClick={() => handleCompleteInternship(mentee)}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3 text-sm font-black text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
                        >
                          <CheckCircle2 size={16} />
                          {isCompleted ? "Internship Completed" : completionSavingId === mentee.id ? "Completing..." : "Mark Internship Completed"}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-sm font-bold text-slate-400 dark:border-slate-800">
              Assigned students will appear here once mentor allocation is complete.
            </div>
          )}
        </section>

        {/* Pending Actions Section (2 Columns) */}
        <section className="grid gap-6 lg:grid-cols-2">

          {/* Pending Task Reviews */}
          <article className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-3xl p-6 shadow-sm flex flex-col justify-between transition-all duration-300">
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-2">
                <AlertCircle size={18} className="text-amber-600 dark:text-amber-400" />
                <h3 className="text-base font-black text-slate-800 dark:text-slate-200 font-sans tracking-tight">
                  Pending Task Reviews
                </h3>
              </div>
              <p className="text-xs font-semibold text-slate-400 dark:text-slate-500">
                Student task submissions awaiting your feedback
              </p>
            </div>

            <div className="flex-1 space-y-3">
              {pendingTaskReviews.length > 0 ? (
                pendingTaskReviews.map((review, idx) => (
                  <div key={idx} className="bg-amber-50 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-800/30 rounded-xl p-3">
                    <div className="flex justify-between items-start gap-2 mb-1">
                      <div>
                        <p className="text-sm font-extrabold text-slate-800 dark:text-slate-100">{review.studentName}</p>
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{review.taskTitle}</p>
                      </div>
                      <span className={`text-[10px] font-extrabold px-2 py-1 rounded-lg whitespace-nowrap ${
                        review.priority?.toLowerCase() === 'high'
                          ? 'bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                          : review.priority?.toLowerCase() === 'medium'
                          ? 'bg-yellow-100 dark:bg-yellow-950/40 text-yellow-700 dark:text-yellow-300'
                          : 'bg-green-100 dark:bg-green-950/40 text-green-700 dark:text-green-300'
                      }`}>
                        {review.priority}
                      </span>
                    </div>
                    <button onClick={() => navigate("/mentor/tasks")} className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline">
                      Review Now →
                    </button>
                  </div>
                ))
              ) : (
                <div className="flex items-center justify-center py-8">
                  <p className="text-sm font-semibold text-slate-400 dark:text-slate-500">No pending reviews</p>
                </div>
              )}
            </div>
          </article>

          {/* Upcoming Meetings */}
          <article className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-3xl p-6 shadow-sm flex flex-col justify-between transition-all duration-300">
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-2">
                <Calendar size={18} className="text-blue-600 dark:text-blue-400" />
                <h3 className="text-base font-black text-slate-800 dark:text-slate-200 font-sans tracking-tight">
                  Upcoming Meetings
                </h3>
              </div>
              <p className="text-xs font-semibold text-slate-400 dark:text-slate-500">
                Next 7 days of scheduled reviews and interviews
              </p>
            </div>

            <div className="flex-1 space-y-3">
              {upcomingMeetings.length > 0 ? (
                upcomingMeetings.map((meeting, idx) => (
                  <div key={idx} className="bg-blue-50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-800/30 rounded-xl p-3">
                    <div className="flex justify-between items-start gap-2 mb-2">
                      <div>
                        <p className="text-sm font-extrabold text-slate-800 dark:text-slate-100">{meeting.studentName}</p>
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          {new Date(meeting.date).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                      <span className="text-[10px] font-extrabold px-2 py-1 rounded-lg bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300">
                        {meeting.type}
                      </span>
                    </div>
                    {meeting.link && (
                      <button onClick={() => window.open(meeting.link, "_blank", "noopener,noreferrer")} className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline">
                        Join Meeting →
                      </button>
                    )}
                  </div>
                ))
              ) : (
                <div className="flex items-center justify-center py-8">
                  <p className="text-sm font-semibold text-slate-400 dark:text-slate-500">No upcoming meetings</p>
                </div>
              )}
            </div>
          </article>
        </section>
      </main>

      {/* Floating Messenger Action Button */}
      <div className="fixed bottom-6 right-6 z-40">
        <button
          onClick={() => setChatOpen(true)}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg shadow-blue-600/30 hover:bg-blue-700 hover:scale-105 active:scale-95 transition-all duration-200"
          title="Open Messenger"
        >
          <MessageSquare size={22} className="animate-pulse" />
        </button>
      </div>

      {/* Chat Drawer */}
      <ChatModal open={chatOpen} onClose={() => setChatOpen(false)} />
      </>
    );
  }

  // Generic/Fallback Dashboard View
  const config = dashboardConfig[user?.role] || dashboardConfig.mentor;
  const stats = [{ label: "Role", value: ROLE_GROUPS[user?.role] || user?.role, icon: ShieldCheck }, ...config.stats];

  return (
    <main className="px-4 py-6 sm:px-6 lg:px-8">
      <section className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-blue">TalentBridge portal</p>
        <h1 className="mt-2 text-3xl font-bold text-brand-navy">{config.title}</h1>
        <p className="mt-3 max-w-3xl text-slate-600">
          {config.description}
        </p>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        {stats.map((stat) => <DashboardCard key={stat.label} {...stat} />)}
      </section>

      <section className="mt-8 grid gap-6 lg:grid-cols-3">
        <article className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <h2 className="text-lg font-semibold text-brand-navy">Internship Progress</h2>
          <div className="mt-5 space-y-5">
            {config.progress.map(([label, value]) => (
              <ProgressBar key={label} label={label} value={value} />
            ))}
          </div>
        </article>
        <article className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <Bell className="text-brand-blue" size={20} />
            <h2 className="text-lg font-semibold text-brand-navy">Notifications</h2>
          </div>
          <ul className="mt-4 space-y-3 text-sm text-slate-600">
            {config.notifications.map((notification) => (
              <li key={notification} className="rounded-md bg-blue-50 p-3">{notification}</li>
            ))}
          </ul>
        </article>
      </section>
    </main>
  );
};

export default DashboardPage;
