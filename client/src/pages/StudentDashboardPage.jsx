import { useEffect, useState } from "react";
import { BadgeCheck, BookOpen, BriefcaseBusiness, CalendarDays, Save, UserRoundCog } from "lucide-react";
import api from "../api/axios.js";
import { useAuth } from "../context/AuthContext.jsx";

const initialForm = {
  name: "",
  email: "",
  phone: "",
  rollNumber: "",
  internId: "",
  department: "",
  college: "",
  branch: "",
  internshipDomain: "",
  assignedMentor: "",
  joiningDate: "",
  skills: "",
  internshipPreferences: ""
};

const StudentDashboardPage = () => {
  const { user } = useAuth();
  const [form, setForm] = useState(initialForm);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const loadProfile = async () => {
      const { data } = await api.get("/students/profile");
      const student = data.student;
      setForm({
        name: student?.name || user?.name || "",
        email: student?.email || user?.email || "",
        phone: student?.phone || user?.phone || "",
        rollNumber: student?.rollNumber || "",
        internId: student?.internId || "",
        department: student?.department || user?.department || "",
        college: student?.college || "",
        branch: student?.branch || "",
        internshipDomain: student?.internshipDomain || "",
        assignedMentor: student?.assignedMentor || "",
        joiningDate: student?.joiningDate?.slice(0, 10) || "",
        skills: student?.skills?.join(", ") || "",
        internshipPreferences: student?.internshipPreferences?.join(", ") || ""
      });
    };

    loadProfile().catch(() => {
      setForm((current) => ({
        ...current,
        name: user?.name || "",
        email: user?.email || "",
        phone: user?.phone || ""
      }));
    });
  }, [user]);

  const updateField = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setSaving(true);
    setMessage("");

    try {
      const { data } = await api.post("/students/register", form);
      if (data?.student) {
        setForm((current) => ({
          ...current,
          rollNumber: data.student.rollNumber || current.rollNumber,
          internId: data.student.internId || current.internId
        }));
      }
      setMessage("Student profile saved successfully.");
    } catch (error) {
      setMessage(error.response?.data?.message || "Unable to save student profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <section className="mm-gradient-panel overflow-hidden p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.22em] text-blue-100">Student module</p>
            <h1 className="mt-3 text-3xl font-black tracking-tight text-white sm:text-4xl">Student Workspace</h1>
            <p className="mt-2 max-w-2xl text-sm font-semibold leading-6 text-blue-100">
              Keep your TalentBridge profile, internship identity, skills, and academic details ready for mentor reviews and certification.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 lg:min-w-[28rem]">
            {[
              ["Intern ID", form.internId || "Pending", BadgeCheck],
              ["Domain", form.internshipDomain || "Not set", BriefcaseBusiness],
              ["Joining", form.joiningDate || "Not set", CalendarDays]
            ].map(([label, value, Icon]) => (
              <div key={label} className="rounded-lg border border-white/15 bg-white/10 p-3 backdrop-blur">
                <div className="flex items-center justify-between text-blue-100">
                  <span className="text-[10px] font-black uppercase tracking-widest">{label}</span>
                  <Icon size={15} />
                </div>
                <p className="mt-2 truncate text-sm font-black text-white">{value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <form onSubmit={saveProfile} className="mm-card grid gap-5 p-6 lg:grid-cols-2">
        {[
          ["name", "Name"],
          ["email", "Email"],
          ["phone", "Phone"],
          ["rollNumber", "College Roll Number"],
          ["internId", "Intern ID"],
          ["department", "Department"],
          ["college", "College"],
          ["branch", "Branch"],
          ["internshipDomain", "Internship Domain"],
          ["assignedMentor", "Assigned Mentor"],
          ["joiningDate", "Joining Date"],
          ["skills", "Skills"],
          ["internshipPreferences", "Internship preferences"]
        ].map(([name, label]) => (
          <label key={name} className={name.includes("Preferences") || name === "skills" ? "lg:col-span-2" : ""}>
            <span className="mm-label">{label}</span>
            <input
              name={name}
              type={name === "email" ? "email" : name === "joiningDate" ? "date" : "text"}
              value={form[name]}
              onChange={updateField}
              readOnly={name === "internId"}
              className={`mm-input mt-2 ${
                name === "internId" ? "bg-slate-50 font-bold text-brand-blue" : ""
              }`}
            />
          </label>
        ))}

        <div className="flex flex-wrap items-center gap-3 lg:col-span-2">
          <button
            type="submit"
            disabled={saving}
            className="mm-button-primary"
          >
            <Save size={16} />
            {saving ? "Saving" : "Save Student"}
          </button>
          {message && <p className="rounded-md bg-blue-50 px-3 py-2 text-sm font-bold text-brand-blue dark:bg-blue-950/30">{message}</p>}
        </div>
      </form>

      <section className="mm-card flex flex-col gap-4 p-5 sm:flex-row sm:items-start">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-brand-orange dark:bg-orange-950/30">
          <UserRoundCog size={20} />
        </div>
        <div>
          <h2 className="text-base font-black text-slate-900 dark:text-slate-100">Profile Data Quality</h2>
          <p className="mt-1 max-w-3xl text-sm font-semibold leading-6 text-slate-500">
            Student records support registration, branch, college, skills, internship preferences, resume context, and mentor allocation across TalentBridge.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              ["Academic", form.college || "College pending", BookOpen],
              ["Mentor", form.assignedMentor || "Allocation pending", UserRoundCog],
              ["Skills", form.skills || "Add skill tags", BadgeCheck]
            ].map(([label, value, Icon]) => (
              <div key={label} className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-2 text-slate-400">
                  <Icon size={14} />
                  <span className="text-[10px] font-black uppercase tracking-widest">{label}</span>
                </div>
                <p className="mt-2 truncate text-xs font-black text-slate-700 dark:text-slate-200">{value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
};

export default StudentDashboardPage;

