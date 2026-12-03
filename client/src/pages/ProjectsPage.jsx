import { useEffect, useRef, useState } from "react";
import { Plus, Settings, AlertCircle, FolderOpen, Upload, FolderKanban, Eye, Sparkles, Info } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { portalService } from "../services/portalService.js";
import Modal from "../components/Modal.jsx";
import Toast from "../components/Toast.jsx";
import { getAssetUrl } from "../api/axios.js";

const DOMAINS = [
  "Web Development",
  "Full Stack Development",
  "Frontend Development",
  "Backend Development",
  "Mobile App Development",
  "Flutter Development",
  "Android Development",
  "Java Development",
  "Python Development",
  "Data Science",
  "Machine Learning",
  "Artificial Intelligence",
  "Cyber Security",
  "Cloud Computing",
  "DevOps",
  "UI/UX Design",
  "Software Testing",
  "Database Administration",
  "Blockchain",
  "IoT",
  "App Development",
  "General"
];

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

const ProjectsPage = () => {
  const { user } = useAuth();
  const isStudent = user?.role === "student";
  const isAdmin = ["admin", "company-admin"].includes(user?.role);
  const isMentor = user?.role === "mentor";

  const [projects, setProjects] = useState([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [studentProfile, setStudentProfile] = useState(null);
  const [confirmProject, setConfirmProject] = useState(null);
  const [detailProject, setDetailProject] = useState(null);

  // Enrolled students modal states
  const [studentsModalOpen, setStudentsModalOpen] = useState(false);
  const [selectedProjectForStudents, setSelectedProjectForStudents] = useState(null);
  const [projectStudents, setProjectStudents] = useState([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [allStudents, setAllStudents] = useState([]);
  const [selectedStudentToAdd, setSelectedStudentToAdd] = useState("");
  const [utrInput, setUtrInput] = useState("");
  
  // Admin modals and form states
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [projectForm, setProjectForm] = useState({ title: "", description: "", maxMembers: 12, domain: "Web Development", price: 0, duration: "", technologies: "" });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");

  // Payment method modal state
  const [paymentMethodModal, setPaymentMethodModal] = useState(null); // holds the project
  const [upiStep, setUpiStep] = useState(false);
  const [upiId, setUpiId] = useState("");
  const [qrData, setQrData] = useState(null); // { imageUrl, orderId, qrId, projectId, closeBy }
  const [qrPaid, setQrPaid] = useState(false);
  const [qrLoading, setQrLoading] = useState(false);
  const qrPollRef = useRef(null);

  // Notifications
  const [toast, setToast] = useState("");
  const [toastType, setToastType] = useState("info");

  const loadProjects = async () => {
    setProjectsLoading(true);
    try {
      const { data } = await portalService.projects();
      setProjects(data.projects || []);
    } catch (error) {
      console.error("Failed to load projects", error);
      setToast("Unable to load projects list.");
      setToastType("error");
    } finally {
      setProjectsLoading(false);
    }
  };

  const loadStudentProfile = async () => {
    try {
      const { data } = await portalService.studentDashboard();
      setStudentProfile(data.profile || null);
    } catch (error) {
      console.error("Failed to load student profile", error);
    }
  };

  useEffect(() => {
    loadProjects();
    if (isStudent) {
      loadStudentProfile();
    }
  }, [isStudent]);

  // ── Free project: select directly ──────────────────────────────────────
  const handleSelectProject = async (project) => {
    const projectId = project._id;
    if (!project.price || project.price === 0) {
      try {
        await portalService.selectProject(projectId);
        setToast("Project selected successfully!");
        setToastType("success");
        loadProjects();
        loadStudentProfile();
      } catch (error) {
        setToast(error.response?.data?.message || "Failed to select project.");
        setToastType("error");
      }
      return;
    }
    // Paid project → show method selection modal
    setUpiStep(false);
    setUpiId("");
    setPaymentMethodModal(project);
  };

  // ── Shared: build Razorpay checkout options ────────────────────────────
  const buildRazorpayOptions = (project, orderData, razorpayKey, extraOptions = {}) => ({
    key: razorpayKey,
    amount: orderData.amount,
    currency: orderData.currency || "INR",
    name: "MindMerge SoftTech",
    description: `Enrollment fee for ${project.title}`,
    image: "https://cdn-icons-png.flaticon.com/512/3135/3135715.png",
    order_id: orderData.orderId,
    handler: async function (response) {
      try {
        setToast("Verifying payment signature...");
        setToastType("info");
        const verifyRes = await portalService.verifyPayment({
          projectId: project._id,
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
    theme: { color: "#0c4cb4" },
    modal: {
      ondismiss: async () => {
        setToast("Payment cancelled.");
        setToastType("warning");
        // Persist payment_failed status so student can retry later
        try {
          await portalService.cancelPayment({ orderId: orderData.orderId });
          await loadStudentProfile();
        } catch { /* non-fatal */ }
      }
    },
    ...extraOptions
  });

  // ── All Methods flow ───────────────────────────────────────────────────
  const handlePayWithAllMethods = async (project) => {
    setPaymentMethodModal(null);
    try {
      const loaded = await loadRazorpayScript();
      if (!loaded) { setToast("Failed to load Razorpay SDK."); setToastType("error"); return; }
      setToast("Creating order..."); setToastType("info");
      const keyRes = await portalService.getRazorpayKey();
      const razorpayKey = keyRes.data?.keyId;
      if (!razorpayKey) throw new Error("Razorpay is not configured on the server.");

      // Use retryPayment if there's already a pending application for this project
      const isPending = studentProfile?.pendingProject &&
        String(studentProfile.pendingProject) === String(project._id) &&
        ["pending_payment", "payment_failed"].includes(studentProfile?.applicationStatus);
      const orderFn = isPending ? portalService.retryPayment : () => portalService.createOrder(project._id);
      const { data } = await orderFn();
      if (!data?.orderId) throw new Error("Unable to create order.");

      const rzp = new window.Razorpay(buildRazorpayOptions(project, data, razorpayKey));
      rzp.open();
    } catch (error) {
      setToast(error.response?.data?.message || error.message || "Failed to initiate payment.");
      setToastType("error");
    }
  };

  // ── UPI ID flow ─────────────────────────────────────────────────────────
  const handlePayWithUPI = async (project) => {
    if (!upiId.trim()) { setToast("Please enter a valid UPI ID."); setToastType("error"); return; }
    setPaymentMethodModal(null);
    try {
      const loaded = await loadRazorpayScript();
      if (!loaded) { setToast("Failed to load Razorpay SDK."); setToastType("error"); return; }
      setToast("Creating order..."); setToastType("info");
      const keyRes = await portalService.getRazorpayKey();
      const razorpayKey = keyRes.data?.keyId;
      if (!razorpayKey) throw new Error("Razorpay is not configured on the server.");

      const isPending = studentProfile?.pendingProject &&
        String(studentProfile.pendingProject) === String(project._id) &&
        ["pending_payment", "payment_failed"].includes(studentProfile?.applicationStatus);
      const orderFn = isPending ? portalService.retryPayment : () => portalService.createOrder(project._id);
      const { data } = await orderFn();
      if (!data?.orderId) throw new Error("Unable to create order.");

      const rzp = new window.Razorpay(buildRazorpayOptions(project, data, razorpayKey, {
        method: { upi: true },
        "upi.vpa": upiId.trim()
      }));
      rzp.open();
    } catch (error) {
      setToast(error.response?.data?.message || error.message || "Failed to initiate UPI payment.");
      setToastType("error");
    }
  };

  // ── Retry Payment (re-opens payment method modal for existing pending project) ──
  const handleRetryPayment = (project) => {
    setUpiStep(false);
    setUpiId("");
    setPaymentMethodModal(project);
  };

  // ── QR Code flow ─────────────────────────────────────────────────────────
  const stopQRPolling = () => {
    if (qrPollRef.current) { clearInterval(qrPollRef.current); qrPollRef.current = null; }
  };

  const handlePayWithQRCode = async (project) => {
    setPaymentMethodModal(null);
    setQrLoading(true);
    setQrPaid(false);
    setQrData(null);
    try {
      const { data } = await portalService.createQRCode(project._id);
      if (!data?.imageUrl) throw new Error("Failed to generate QR code.");
      setQrData({ imageUrl: data.imageUrl, orderId: data.orderId, qrId: data.qrId, projectId: project._id, project });
      // Start polling every 3 seconds
      qrPollRef.current = setInterval(async () => {
        try {
          const statusRes = await portalService.checkOrderStatus({
            orderId: data.orderId,
            projectId: project._id,
            userId: user?._id || studentProfile?.user || ""
          });
          if (statusRes.data?.paid) {
            stopQRPolling();
            setQrPaid(true);
            setTimeout(() => { window.location.href = "/student/payments?success=true"; }, 2000);
          }
        } catch { /* non-fatal poll error */ }
      }, 3000);
    } catch (error) {
      setToast(error.response?.data?.message || error.message || "Failed to generate QR code.");
      setToastType("error");
    } finally {
      setQrLoading(false);
    }
  };

  const handleCancelQR = async (orderId) => {
    stopQRPolling();
    setQrData(null);
    setQrLoading(false);
    try {
      await portalService.cancelPayment({ orderId });
      await loadStudentProfile();
    } catch { /* non-fatal */ }
  };

  const handleSimulateQRPayment = async (orderId, projectId) => {
    try {
      setToast("Simulating successful scan...");
      setToastType("info");
      const { data } = await portalService.simulateQRPayment({ orderId, projectId });
      if (data?.success) {
        setToast("Payment simulated successfully! Checking status...");
        setToastType("success");
      }
    } catch (error) {
      setToast(error.response?.data?.message || "Failed to simulate QR payment.");
      setToastType("error");
    }
  };

  const handleDeselectProject = async () => {
    try {
      await portalService.deselectProject();
      setToast("Project deselected successfully.");
      setToastType("info");
      loadProjects();
      loadStudentProfile();
    } catch (error) {
      setToast(error.response?.data?.message || "Failed to deselect project.");
      setToastType("error");
    }
  };

  const handleViewStudents = async (proj) => {
    setSelectedProjectForStudents(proj);
    setStudentsModalOpen(true);
    setStudentsLoading(true);
    setSelectedStudentToAdd("");
    try {
      const { data } = await portalService.projectStudents(proj._id);
      setProjectStudents(data.students || []);
      
      if (isAdmin) {
        const { data: userData } = await portalService.users("student");
        setAllStudents(userData.users || []);
      }
    } catch (error) {
      console.error("Failed to load project students", error);
      setToast("Failed to load project student enrollment.");
      setToastType("error");
    } finally {
      setStudentsLoading(false);
    }
  };

  const handleAddStudent = async (e) => {
    e.preventDefault();
    if (!selectedStudentToAdd) return;
    try {
      await portalService.addStudentToProject(selectedProjectForStudents._id, selectedStudentToAdd);
      setToast("Student added to project successfully.");
      setToastType("success");
      setSelectedStudentToAdd("");
      // Refresh students list
      const { data } = await portalService.projectStudents(selectedProjectForStudents._id);
      setProjectStudents(data.students || []);
      loadProjects();
    } catch (error) {
      setToast(error.response?.data?.message || "Failed to add student.");
      setToastType("error");
    }
  };

  const handleRemoveStudent = async (studentProfileId) => {
    if (!window.confirm("Are you sure you want to remove this student from this project?")) {
      return;
    }
    try {
      await portalService.removeStudentFromProject(selectedProjectForStudents._id, studentProfileId);
      setToast("Student removed from project successfully.");
      setToastType("success");
      // Refresh students list
      const { data } = await portalService.projectStudents(selectedProjectForStudents._id);
      setProjectStudents(data.students || []);
      loadProjects();
    } catch (error) {
      setToast(error.response?.data?.message || "Failed to remove student.");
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
      formData.append("price", projectForm.price);
      formData.append("duration", projectForm.duration || "");
      formData.append("technologies", JSON.stringify(
        (projectForm.technologies || "").split(",").map(t => t.trim()).filter(Boolean)
      ));
      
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
      setProjectForm({ title: "", description: "", maxMembers: 12, domain: "Web Development", price: 0, duration: "", technologies: "" });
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
    setProjectForm({ title: "", description: "", maxMembers: 12, domain: "Web Development", price: 0, duration: "", technologies: "" });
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
      domain: proj.domain || "Web Development",
      price: proj.price || 0,
      duration: proj.duration || "",
      technologies: (proj.technologies || []).join(", ")
    });
    setProjectModalOpen(true);
  };

  // Render a beautiful gradient card header if no image is uploaded
  const getDomainGradient = (domain) => {
    switch (domain) {
      case "Web Development":
        return "from-blue-600 to-cyan-500";
      case "App Development":
        return "from-orange-600 to-amber-500";
      case "Cyber Security":
        return "from-indigo-900 to-violet-600";
      case "Data Science":
        return "from-emerald-600 to-teal-500";
      case "Cloud Computing":
        return "from-sky-500 to-blue-400";
      default:
        return "from-slate-600 to-slate-400";
    }
  };

  // Reusable card renderer
  const renderProjectCard = (proj, isSelected, isFull, isDisabled, imageUrl, isRecommended = false, isPendingPayment = false, isPaymentFailed = false) => {
    return (
      <article
        key={proj._id}
        className={`overflow-hidden flex flex-col justify-between rounded-3xl border transition-all duration-200 bg-white dark:bg-slate-900 ${
          isSelected
            ? "border-emerald-500 shadow-md shadow-emerald-500/10 ring-2 ring-emerald-500/20"
            : isPendingPayment
            ? "border-amber-400 shadow-md shadow-amber-400/10 ring-2 ring-amber-400/20"
            : isPaymentFailed
            ? "border-red-400 shadow-md shadow-red-400/10 ring-2 ring-red-400/20"
            : isRecommended
            ? "border-amber-200 shadow-sm shadow-amber-100 dark:border-amber-900/50 dark:shadow-amber-950/20"
            : isDisabled
            ? "border-slate-100 opacity-60 dark:border-slate-800"
            : "border-slate-200 hover:border-slate-300 hover:shadow-sm dark:border-slate-800 dark:hover:border-slate-700"
        }`}
      >
        {/* Clickable top area — opens detail modal for students */}
        <div
          onClick={() => isStudent && setDetailProject(proj)}
          className={`flex-1${isStudent ? " cursor-pointer" : ""}`}
        >
          {imageUrl ? (
            <img src={imageUrl} alt={proj.title} className="w-full h-44 object-cover" />
          ) : (
            <div className={`w-full h-44 bg-gradient-to-br ${getDomainGradient(proj.domain)} flex items-center justify-center p-6 text-white/10`}>
              <FolderKanban size={90} className="stroke-[1.5]" />
            </div>
          )}

          <div className="p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider block w-fit mb-2">
                  {proj.domain || "General"}
                </span>
                <h3 className="font-extrabold text-slate-950 dark:text-white text-base leading-tight">
                  {proj.title}
                </h3>
              </div>
              {/* Status Badges */}
              {isSelected && (
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400 shrink-0">
                  ✓ Active
                </span>
              )}
              {isPendingPayment && (
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-600 dark:bg-amber-950/40 dark:text-amber-400 shrink-0">
                  ⏳ Pending Payment
                </span>
              )}
              {isPaymentFailed && (
                <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-bold text-red-500 dark:bg-red-950/40 dark:text-red-400 shrink-0">
                  ✗ Payment Failed
                </span>
              )}
              {isRecommended && !isSelected && !isPendingPayment && !isPaymentFailed && (
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-600 dark:bg-amber-950/40 dark:text-amber-400 shrink-0 flex items-center gap-1">
                  <Sparkles size={10} /> Match
                </span>
              )}
              {(isAdmin || isMentor) && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => handleViewStudents(proj)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-50 hover:text-blue-600 dark:hover:bg-slate-800"
                    title="View enrolled students"
                  >
                    <Eye size={14} />
                  </button>
                  {isAdmin && (
                    <>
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
                    </>
                  )}
                </div>
              )}
            </div>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line line-clamp-4 font-medium">
              {proj.description}
            </p>
          </div>
        </div>

        <div className="px-6 pb-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            <div>
              Slots Filled: <span className="font-black text-slate-900 dark:text-slate-100">{proj.selectedCount} / {proj.maxMembers}</span>
            </div>
            <div className="mt-1 text-[11px] font-bold text-blue-600 dark:text-blue-400">
              Price: {proj.price > 0 ? `₹${proj.price}` : "Free"}
            </div>
          </div>
          {isStudent && (
            isSelected ? (
              proj.price === 0 ? (
                <button
                  onClick={handleDeselectProject}
                  className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-100/50 dark:border-red-900 dark:bg-red-950/20 dark:text-red-400 transition"
                >
                  Deselect
                </button>
              ) : (
                <span className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-1.5 text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                  ✓ Active
                </span>
              )
            ) : isPendingPayment ? (
              <button
                onClick={() => handleRetryPayment(proj)}
                className="rounded-xl bg-amber-500 px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-amber-600 transition shadow-sm shadow-amber-400/20"
              >
                Complete Payment
              </button>
            ) : isPaymentFailed ? (
              <button
                onClick={() => handleRetryPayment(proj)}
                className="rounded-xl bg-red-500 px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-red-600 transition shadow-sm shadow-red-400/20"
              >
                Retry Payment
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
                disabled={!!(studentProfile?.project || (studentProfile?.pendingProject && !isPendingPayment && !isPaymentFailed))}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition ${
                  (studentProfile?.project || (studentProfile?.pendingProject && !isPendingPayment && !isPaymentFailed))
                    ? "bg-slate-50 text-slate-400 dark:bg-slate-800 dark:text-slate-600 cursor-not-allowed"
                    : "bg-blue-600 text-white hover:bg-blue-700"
                }`}
              >
                Select
              </button>
            )
          )}
        </div>
      </article>
    );
  };

  return (
    <main className="px-4 py-6 sm:px-6 lg:px-8">
      <Toast message={toast} type={toastType} />

      {/* Header section */}
      <section className="mb-8 flex flex-col gap-4 sm:flex-row sm:justify-between sm:items-center">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-blue">TalentBridge portal</p>
          <h1 className="mt-2 text-3xl font-bold text-brand-navy dark:text-slate-100 flex items-center gap-2.5">
            <FolderOpen className="text-blue-600" size={28} />
            Internship Projects
          </h1>
          <p className="mt-3 max-w-3xl text-slate-600 dark:text-slate-400">
            {isStudent && "Select one project to work on during your internship. Member limits apply."}
            {isMentor && "Track slot availability and current student enrollments across all projects."}
            {isAdmin && "Manage system projects, set enrollment limits, and view active allocations."}
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={openAddProjectModal}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-blue-700 shadow-md shadow-blue-600/20"
          >
            <Plus size={14} /> Add Project
          </button>
        )}
      </section>



      {/* Main projects grid */}
      {projectsLoading ? (
        <div className="py-20 text-center text-sm font-semibold text-slate-500">Loading projects...</div>
      ) : (() => {
        if (!isStudent) {
          // Admin / Mentor view — show all projects unchanged
          if (projects.length === 0) {
            return (
              <div className="rounded-3xl border border-slate-200 bg-white p-16 text-center text-sm font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                No projects configured yet.
              </div>
            );
          }
          return (
            <section className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {projects.map((proj) => {
                const isSelected = false;
                const isFull = proj.selectedCount >= proj.maxMembers;
                const isDisabled = false;
                const imageUrl = proj.image ? getAssetUrl(proj.image) : "";
                return renderProjectCard(proj, isSelected, isFull, isDisabled, imageUrl);
              })}
            </section>
          );
        }

        // Student view — domain-based recommendations
        const studentDomains = (studentProfile?.interestedDomains || []).map(d => d.trim().toLowerCase());
        const recommendedProjects = projects.filter(proj =>
          studentDomains.length > 0 &&
          studentDomains.includes((proj.domain || "").trim().toLowerCase())
        );
        const otherProjects = projects.filter(proj =>
          !studentDomains.includes((proj.domain || "").trim().toLowerCase())
        );
        const hasRecommended = recommendedProjects.length > 0;

        if (projects.length === 0) {
          return (
            <div className="rounded-3xl border border-slate-200 bg-white p-16 text-center text-sm font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              No projects configured yet.
            </div>
          );
        }

        return (
          <div className="space-y-10">
            {/* Fallback banner when no matching projects */}
            {!hasRecommended && studentDomains.length > 0 && (
              <div className="flex items-start gap-3 rounded-2xl border border-blue-100 bg-blue-50 px-5 py-4 text-sm text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/20 dark:text-blue-300">
                <Info size={18} className="mt-0.5 shrink-0" />
                <span>
                  No projects found in your selected domains.
                  <span className="font-bold"> Showing all available projects.</span>
                </span>
              </div>
            )}

            {/* Recommended Projects section */}
            {hasRecommended && (
              <div>
                <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="text-amber-500" size={20} />
                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Recommended for You</h2>
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-black text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
                      {recommendedProjects.length} match{recommendedProjects.length !== 1 ? "es" : ""}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(studentProfile?.interestedDomains || []).map(dom => (
                      <span key={dom} className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold text-blue-600 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-100 dark:border-blue-900">
                        {dom}
                      </span>
                    ))}
                  </div>
                </div>
                <section className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {recommendedProjects.map((proj) => {
                    const isSelected = studentProfile?.project && (String(studentProfile.project._id || studentProfile.project) === String(proj._id));
                    const isFull = proj.selectedCount >= proj.maxMembers;
                    const pendingId = studentProfile?.pendingProject ? String(studentProfile.pendingProject._id || studentProfile.pendingProject) : null;
                    const isPendingPayment = pendingId === String(proj._id) && studentProfile?.applicationStatus === "pending_payment";
                    const isPaymentFailed = pendingId === String(proj._id) && studentProfile?.applicationStatus === "payment_failed";
                    const isDisabled = !isSelected && !isPendingPayment && !isPaymentFailed && (studentProfile?.project || (studentProfile?.pendingProject && !isPendingPayment && !isPaymentFailed) || isFull);
                    const imageUrl = proj.image ? getAssetUrl(proj.image) : "";
                    return renderProjectCard(proj, isSelected, isFull, isDisabled, imageUrl, true, isPendingPayment, isPaymentFailed);
                  })}
                </section>
              </div>
            )}

            {/* Other Projects (or all projects if no domain match) */}
            {(hasRecommended ? otherProjects : projects).length > 0 && (
              <div>
                {hasRecommended && (
                  <div className="mb-5">
                    <h2 className="text-base font-extrabold text-slate-500 dark:text-slate-400">Other Projects</h2>
                  </div>
                )}
                <section className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {(hasRecommended ? otherProjects : projects).map((proj) => {
                    const isSelected = studentProfile?.project && (String(studentProfile.project._id || studentProfile.project) === String(proj._id));
                    const isFull = proj.selectedCount >= proj.maxMembers;
                    const pendingId = studentProfile?.pendingProject ? String(studentProfile.pendingProject._id || studentProfile.pendingProject) : null;
                    const isPendingPayment = pendingId === String(proj._id) && studentProfile?.applicationStatus === "pending_payment";
                    const isPaymentFailed = pendingId === String(proj._id) && studentProfile?.applicationStatus === "payment_failed";
                    const isDisabled = !isSelected && !isPendingPayment && !isPaymentFailed && (studentProfile?.project || (studentProfile?.pendingProject && !isPendingPayment && !isPaymentFailed) || isFull);
                    const imageUrl = proj.image ? getAssetUrl(proj.image) : "";
                    return renderProjectCard(proj, isSelected, isFull, isDisabled, imageUrl, false, isPendingPayment, isPaymentFailed);
                  })}
                </section>
              </div>
            )}
          </div>
        );
      })()}



      {/* Admin project add/edit modal */}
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
          <div className="grid gap-4 md:grid-cols-3">
            <label className="block">
              <span className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">Domain</span>
              <select
                value={projectForm.domain}
                onChange={(e) => setProjectForm((prev) => ({ ...prev, domain: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
              >
                {DOMAINS.map(d => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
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
            <label className="block">
              <span className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">Price (INR) — 0 for Free</span>
              <input
                type="number"
                min="0"
                required
                value={projectForm.price}
                onChange={(e) => setProjectForm((prev) => ({ ...prev, price: Number(e.target.value) }))}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
              />
            </label>
          </div>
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

          <div className="grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">Duration <span className="font-normal text-slate-400">(Optional)</span></span>
              <input
                type="text"
                placeholder="e.g. 4 Weeks, 2 Months"
                value={projectForm.duration}
                onChange={(e) => setProjectForm((prev) => ({ ...prev, duration: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
              />
            </label>
            <label className="block">
              <span className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">Technologies Used <span className="font-normal text-slate-400">(comma-separated)</span></span>
              <input
                type="text"
                placeholder="e.g. React, Node.js, MongoDB"
                value={projectForm.technologies}
                onChange={(e) => setProjectForm((prev) => ({ ...prev, technologies: e.target.value }))}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
              />
            </label>
          </div>
          
          {/* Optional Image Upload */}
          <div className="block">
            <span className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">Project Banner Image (Optional)</span>
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 cursor-pointer rounded-2xl border border-slate-200 px-4 py-3 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 transition dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-900">
                <Upload size={14} />
                <span>Upload Image File</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="hidden"
                />
              </label>
              {imagePreview && (
                <div className="relative h-12 w-20 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
                  <img src={imagePreview} alt="Preview" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => { setImageFile(null); setImagePreview(""); }}
                    className="absolute top-0.5 right-0.5 rounded-full bg-slate-950/50 p-0.5 text-white hover:bg-slate-950 text-[8px] font-bold"
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>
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

      {/* ── Payment Method Selection Modal ── */}
      {paymentMethodModal && (
        <Modal
          open={Boolean(paymentMethodModal)}
          title="Choose Payment Method"
          onClose={() => { setPaymentMethodModal(null); setUpiStep(false); setUpiId(""); }}
        >
          <div className="space-y-4">
            {/* Project + price summary */}
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 px-4 py-3 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">Enrolling in</p>
                <p className="text-sm font-extrabold text-slate-900 dark:text-white">{paymentMethodModal.title}</p>
              </div>
              <span className="text-lg font-extrabold text-blue-600">₹{paymentMethodModal.price}</span>
            </div>

            {!upiStep ? (
              <>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium text-center">Select how you&apos;d like to pay</p>

                {/* UPI ID */}
                <button type="button" onClick={() => setUpiStep(true)}
                  className="w-full flex items-center gap-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-5 py-4 text-left hover:border-blue-500 hover:shadow-md transition-all group">
                  <div className="h-10 w-10 rounded-xl bg-violet-50 dark:bg-violet-950/40 flex items-center justify-center shrink-0">
                    <svg viewBox="0 0 24 24" className="h-5 w-5 text-violet-600" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/></svg>
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-extrabold text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors">Pay using UPI ID</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Enter your UPI ID (e.g. name@upi)</p>
                  </div>
                  <svg className="h-4 w-4 text-slate-400 group-hover:text-blue-500 transition-colors" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg>
                </button>

                {/* QR Code */}
                <button type="button" onClick={() => handlePayWithQRCode(paymentMethodModal)}
                  className="w-full flex items-center gap-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-5 py-4 text-left hover:border-blue-500 hover:shadow-md transition-all group">
                  <div className="h-10 w-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center shrink-0">
                    <svg viewBox="0 0 24 24" className="h-5 w-5 text-emerald-600" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM17 17h3v3h-3zM14 20h3"/></svg>
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-extrabold text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors">Pay using QR Code</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Scan with any UPI app to pay instantly</p>
                  </div>
                  <svg className="h-4 w-4 text-slate-400 group-hover:text-blue-500 transition-colors" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg>
                </button>

                {/* All Methods */}
                <button type="button" onClick={() => handlePayWithAllMethods(paymentMethodModal)}
                  className="w-full flex items-center gap-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-5 py-4 text-left hover:border-blue-500 hover:shadow-md transition-all group">
                  <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 flex items-center justify-center shrink-0">
                    <svg viewBox="0 0 24 24" className="h-5 w-5 text-blue-600" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/></svg>
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-extrabold text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors">All Payment Methods</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Cards, Net Banking, Wallets, UPI &amp; more</p>
                  </div>
                  <svg className="h-4 w-4 text-slate-400 group-hover:text-blue-500 transition-colors" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg>
                </button>

                <p className="text-center text-[10px] text-slate-400 flex items-center justify-center gap-1.5 pt-1">
                  <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                  Secured by Razorpay — 256-bit SSL encryption
                </p>
              </>
            ) : (
              /* UPI ID sub-step */
              <div className="space-y-4">
                <button type="button" onClick={() => setUpiStep(false)}
                  className="flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors">
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>
                  Back
                </button>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">Enter your UPI ID</label>
                  <input
                    type="text"
                    autoFocus
                    placeholder="e.g. yourname@okaxis"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handlePayWithUPI(paymentMethodModal)}
                    className="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-sm font-medium outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white transition"
                  />
                  <p className="mt-1.5 text-[11px] text-slate-400">Format: username@bankname (e.g. ram@okhdfc)</p>
                </div>
                <div className="flex gap-3">
                  <button type="button"
                    onClick={() => { setPaymentMethodModal(null); setUpiStep(false); setUpiId(""); }}
                    className="flex-1 rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800 transition">
                    Cancel
                  </button>
                  <button type="button"
                    onClick={() => handlePayWithUPI(paymentMethodModal)}
                    disabled={!upiId.trim()}
                    className="flex-1 rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-blue-600/20 transition">
                    Pay ₹{paymentMethodModal.price} via UPI
                  </button>
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* ── QR Code Payment Modal ── */}
      {(qrData || qrLoading) && (
        <Modal
          open={true}
          title="Scan &amp; Pay"
          onClose={() => { stopQRPolling(); setQrData(null); setQrLoading(false); setQrPaid(false); }}
        >
          <div className="space-y-5 text-center">
            {qrLoading && (
              <div className="py-10 flex flex-col items-center gap-3">
                <div className="h-10 w-10 rounded-full border-4 border-blue-600 border-t-transparent animate-spin" />
                <p className="text-sm font-semibold text-slate-500">Generating QR code…</p>
              </div>
            )}
            {qrPaid && (
              <div className="py-8 flex flex-col items-center gap-3">
                <div className="h-16 w-16 rounded-full bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center">
                  <svg className="h-8 w-8 text-emerald-600" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg>
                </div>
                <p className="text-lg font-extrabold text-emerald-600">Payment Successful!</p>
                <p className="text-sm text-slate-500">Redirecting to your payment history…</p>
              </div>
            )}
            {qrData && !qrPaid && (
              <>
                <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 px-4 py-3 flex items-center justify-between text-left">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">Enrolling in</p>
                    <p className="text-sm font-extrabold text-slate-900 dark:text-white">{qrData.project?.title}</p>
                  </div>
                  <span className="text-lg font-extrabold text-blue-600">₹{qrData.project?.price}</span>
                </div>
                <div className="flex justify-center">
                  <div className="rounded-3xl border-4 border-slate-100 dark:border-slate-800 p-3 bg-white shadow-lg inline-block">
                    <img src={qrData.imageUrl} alt="UPI QR Code" className="h-56 w-56 object-contain rounded-xl" />
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-800 dark:text-white">Scan with any UPI app</p>
                  <p className="text-xs text-slate-400">Google Pay · PhonePe · Paytm · BHIM · any UPI bank app</p>
                </div>
                <div className="flex items-center justify-center gap-2 rounded-2xl bg-blue-50 dark:bg-blue-950/30 px-4 py-2.5">
                  <div className="h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
                  <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">Waiting for payment confirmation…</p>
                </div>
                <div className="flex flex-col gap-2">
                  {import.meta.env.DEV && (
                    <button type="button"
                      onClick={() => handleSimulateQRPayment(qrData?.orderId, qrData?.projectId)}
                      className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-600/20 transition">
                      Simulate QR Scan Success
                    </button>
                  )}
                  <button type="button"
                    onClick={() => handleCancelQR(qrData?.orderId)}
                    className="w-full rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800 transition">
                    Cancel Payment
                  </button>
                </div>
              </>
            )}
          </div>
        </Modal>
      )}

      {/* ── Project Detail Modal (Students) ── */}

      {detailProject && (
        <Modal
          open={Boolean(detailProject)}
          title="Project Details"
          onClose={() => setDetailProject(null)}
        >
          <div className="space-y-5 text-sm">
            {/* Banner */}
            {detailProject.image ? (
              <img
                src={getAssetUrl(detailProject.image)}
                alt={detailProject.title}
                className="w-full h-40 object-cover rounded-2xl"
              />
            ) : (
              <div className={`w-full h-40 rounded-2xl bg-gradient-to-br ${getDomainGradient(detailProject.domain)} flex items-center justify-center text-white/10`}>
                <FolderKanban size={72} className="stroke-[1.5]" />
              </div>
            )}

            {/* Title + Domain */}
            <div>
              <span className="rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                {detailProject.domain || "General"}
              </span>
              <h2 className="mt-2 text-xl font-extrabold text-slate-900 dark:text-white leading-snug">
                {detailProject.title}
              </h2>
            </div>

            {/* Info grid */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">Available Slots</p>
                <p className="text-base font-extrabold text-slate-900 dark:text-white">
                  {Math.max(0, detailProject.maxMembers - (detailProject.selectedCount || 0))} / {detailProject.maxMembers}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">Duration</p>
                <p className="text-base font-extrabold text-slate-900 dark:text-white">
                  {detailProject.duration || <span className="text-slate-400 font-semibold text-sm">Not specified</span>}
                </p>
              </div>
            </div>

            {/* Description */}
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Description</p>
              <p className="text-sm text-slate-600 dark:text-slate-300 font-medium leading-relaxed whitespace-pre-line">
                {detailProject.description}
              </p>
            </div>

            {/* Technologies */}
            {detailProject.technologies && detailProject.technologies.length > 0 && (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">Technologies Used</p>
                <div className="flex flex-wrap gap-1.5">
                  {detailProject.technologies.map((tech) => (
                    <span
                      key={tech}
                      className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 dark:text-slate-300"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Price */}
            <div className="rounded-2xl border border-slate-100 dark:border-slate-800 px-4 py-3 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">Enrollment Fee</span>
              <span className={`text-sm font-extrabold ${detailProject.price > 0 ? "text-blue-600" : "text-emerald-600"}`}>
                {detailProject.price > 0 ? `₹${detailProject.price}` : "Free"}
              </span>
            </div>

            {/* Action buttons */}
            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => setDetailProject(null)}
                className="flex-1 rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 transition"
              >
                Close
              </button>
              {(() => {
                const isSelected = studentProfile?.project &&
                  String(studentProfile.project._id || studentProfile.project) === String(detailProject._id);
                const pendingId = studentProfile?.pendingProject ? String(studentProfile.pendingProject._id || studentProfile.pendingProject) : null;
                const isPendingPayment = pendingId === String(detailProject._id) && studentProfile?.applicationStatus === "pending_payment";
                const isPaymentFailed = pendingId === String(detailProject._id) && studentProfile?.applicationStatus === "payment_failed";
                const isFull = (detailProject.selectedCount || 0) >= detailProject.maxMembers;

                if (isSelected) {
                  return detailProject.price === 0 ? (
                    <button
                      type="button"
                      onClick={() => { handleDeselectProject(); setDetailProject(null); }}
                      className="flex-1 rounded-xl border border-red-200 bg-red-50 py-2.5 text-xs font-bold text-red-600 hover:bg-red-100/50 dark:border-red-900 dark:bg-red-950/20 dark:text-red-400 transition"
                    >
                      Deselect Project
                    </button>
                  ) : (
                    <span className="flex-1 flex items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/40 py-2.5 text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                      ✓ Active
                    </span>
                  );
                }
                if (isPendingPayment) {
                  return (
                    <button
                      type="button"
                      onClick={() => { setDetailProject(null); handleRetryPayment(detailProject); }}
                      className="flex-1 rounded-xl bg-amber-500 py-2.5 text-xs font-extrabold text-white hover:bg-amber-600 shadow-md shadow-amber-500/20 transition"
                    >
                      ⏳ Complete Payment
                    </button>
                  );
                }
                if (isPaymentFailed) {
                  return (
                    <button
                      type="button"
                      onClick={() => { setDetailProject(null); handleRetryPayment(detailProject); }}
                      className="flex-1 rounded-xl bg-red-500 py-2.5 text-xs font-extrabold text-white hover:bg-red-600 shadow-md shadow-red-500/20 transition"
                    >
                      ✗ Retry Payment
                    </button>
                  );
                }
                if (isFull) {
                  return (
                    <button disabled className="flex-1 rounded-xl bg-slate-100 py-2.5 text-xs font-extrabold text-slate-400 dark:bg-slate-800 cursor-not-allowed">
                      No Slots Available
                    </button>
                  );
                }
                const hasOtherProject = !!(studentProfile?.project || (studentProfile?.pendingProject && !isPendingPayment && !isPaymentFailed));
                return (
                  <button
                    type="button"
                    disabled={hasOtherProject}
                    onClick={() => { setDetailProject(null); setConfirmProject(detailProject); }}
                    className={`flex-1 rounded-xl py-2.5 text-xs font-extrabold transition ${
                      hasOtherProject
                        ? "bg-slate-100 text-slate-400 dark:bg-slate-800 cursor-not-allowed"
                        : "bg-blue-600 text-white hover:bg-blue-700 shadow-md shadow-blue-600/20"
                    }`}
                  >
                    Select Project
                  </button>
                );
              })()}
            </div>
          </div>
        </Modal>
      )}

      {/* Student selection confirmation modal */}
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

      {/* Enrolled students list modal (Admins / Mentors) */}
      {studentsModalOpen && (
        <Modal
          open={studentsModalOpen}
          title={`Enrolled Students - ${selectedProjectForStudents?.title} (${selectedProjectForStudents?.price > 0 ? `Price: ₹${selectedProjectForStudents.price}` : "Free"})`}
          onClose={() => setStudentsModalOpen(false)}
        >
          <div className="space-y-6 text-sm text-slate-700 dark:text-slate-300">
            {/* Admin add student inline form */}
            {isAdmin && (
              <form onSubmit={handleAddStudent} className="flex flex-col sm:flex-row gap-3 items-end sm:items-center p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800/80">
                <div className="w-full flex-1">
                  <span className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5 text-xs">Enroll Student</span>
                  <select
                    value={selectedStudentToAdd}
                    onChange={(e) => setSelectedStudentToAdd(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                  >
                    <option value="">-- Choose Student --</option>
                    {allStudents
                      .filter(s => String(s.project?._id || s.project || "") !== String(selectedProjectForStudents?._id))
                      .map(s => (
                        <option key={s._id} value={s.studentProfileId}>
                          {s.name} ({s.internshipDomain || "No Domain"}) {s.rollNumber ? `- Roll: ${s.rollNumber}` : ""}
                        </option>
                      ))}
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={!selectedStudentToAdd}
                  className="w-full sm:w-auto shrink-0 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
                >
                  Add Student
                </button>
              </form>
            )}

            {/* Students list */}
            {studentsLoading ? (
              <div className="py-12 text-center text-xs font-semibold text-slate-500">Loading enrolled students...</div>
            ) : projectStudents.length === 0 ? (
              <div className="py-12 text-center text-xs font-semibold text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
                No students currently enrolled in this project.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold">
                      <th className="pb-3 pt-2">Name</th>
                      <th className="pb-3 pt-2">Email</th>
                      <th className="pb-3 pt-2">Roll Number / Intern ID</th>
                      <th className="pb-3 pt-2">Domain</th>
                      <th className="pb-3 pt-2">Payment Status</th>
                      {isAdmin && <th className="pb-3 pt-2 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {projectStudents.map((stud) => (
                      <tr key={stud._id} className="text-slate-700 dark:text-slate-300">
                        <td className="py-3.5 font-bold text-slate-900 dark:text-slate-100">{stud.name}</td>
                        <td className="py-3.5">{stud.email}</td>
                        <td className="py-3.5">{stud.rollNumber || stud.internId || "-"}</td>
                        <td className="py-3.5">
                          <span className="rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 px-2.5 py-0.5 text-[10px] font-bold">
                            {stud.internshipDomain || "General"}
                          </span>
                        </td>
                        <td className="py-3.5">
                          {selectedProjectForStudents?.price === 0 ? (
                            <span className="rounded-full bg-slate-100 dark:bg-slate-800 text-slate-650 dark:text-slate-350 px-2.5 py-0.5 text-[10px] font-bold">
                              Free
                            </span>
                          ) : stud.paymentStatus === "paid" ? (
                            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
                              Paid
                            </span>
                          ) : (
                            <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[10px] font-bold text-red-650 dark:bg-red-950/20 dark:text-red-400">
                              Unpaid
                            </span>
                          )}
                        </td>
                        {isAdmin && (
                          <td className="py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => handleRemoveStudent(stud._id)}
                              className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[10px] font-extrabold text-red-600 hover:bg-red-100/50 dark:border-red-900 dark:bg-red-950/20 dark:text-red-400 transition"
                            >
                              Remove
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setStudentsModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-850 dark:text-slate-305 dark:hover:bg-slate-800"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
    </main>
  );
};

export default ProjectsPage;
