import { useEffect, useMemo, useState } from "react";
import { Camera, FileUp, Github, Globe, KeyRound, Linkedin, Loader2, Save, UserRound } from "lucide-react";
import { getAssetUrl } from "../api/axios.js";
import Toast from "../components/Toast.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { portalService } from "../services/portalService.js";

const studentFields = {
  name: "",
  email: "",
  phone: "",
  internId: "",
  college: "",
  branch: "",
  year: "",
  internshipDomain: "",
  assignedMentor: "",
  startDate: "",
  endDate: "",
  skills: "",
  linkedin: "",
  github: "",
  portfolioUrl: ""
};

const ProfilePage = () => {
  const { user, updateProfile, uploadProfilePhoto, changePassword } = useAuth();
  const isStudent = user?.role === "student";
  const [form, setForm] = useState({
    ...studentFields,
    name: user?.name || "",
    email: user?.email || "",
    phone: user?.phone || "",
    college: user?.collegeName || "",
    year: user?.yearOfStudy || "",
    internshipDomain: user?.department || "",
    skills: user?.skills?.join(", ") || "",
    linkedin: user?.linkedin || "",
    github: user?.github || "",
    portfolioUrl: user?.portfolioUrl || ""
  });
  const [resume, setResume] = useState(null);
  const [resumeMeta, setResumeMeta] = useState(null);
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [toast, setToast] = useState({ message: "", type: "info" });
  const [loading, setLoading] = useState(isStudent);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user?.role === "mentor") {
      setResumeMeta(user?.resumeUrl ? { path: user.resumeUrl, originalName: "Mentor Resume" } : null);
      setLoading(false);
      return;
    }
    if (!isStudent) return;

    const loadStudentProfile = async () => {
      setLoading(true);
      try {
        const { data } = await portalService.studentProfile();
        const student = data.student || {};
        const internship = data.internship || {};
        setResumeMeta(student.resume || null);
        setForm((current) => ({
          ...current,
          name: student.name || user?.name || "",
          email: student.email || user?.email || "",
          phone: student.phone || user?.phone || "",
          internId: student.internId || "",
          college: student.college || user?.collegeName || "",
          branch: student.branch || "",
          year: user?.yearOfStudy || "",
          internshipDomain: internship.domain || student.internshipDomain || user?.department || "",
          assignedMentor: internship.mentor?.name || student.assignedMentor || "",
          startDate: internship.startDate?.slice(0, 10) || student.joiningDate?.slice(0, 10) || "",
          endDate: internship.endDate?.slice(0, 10) || "",
          skills: student.skills?.join(", ") || user?.skills?.join(", ") || "",
          linkedin: user?.linkedin || "",
          github: user?.github || "",
          portfolioUrl: user?.portfolioUrl || ""
        }));
      } catch (error) {
        setToast({ message: error.response?.data?.message || "Unable to load profile.", type: "error" });
      } finally {
        setLoading(false);
      }
    };

    loadStudentProfile();
  }, [isStudent, user]);

  const imageUrl = getAssetUrl(user?.profileImage);
  const skills = useMemo(() => form.skills.split(",").map((item) => item.trim()).filter(Boolean), [form.skills]);

  const updateField = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    if (isStudent || user?.role === "mentor") {
      if (user?.role === "mentor" && !form.github?.trim()) {
        setToast({ message: "GitHub URL is mandatory.", type: "error" });
        return;
      }
      if (!form.linkedin?.trim()) {
        setToast({ message: "LinkedIn URL is mandatory.", type: "error" });
        return;
      }
      if (user?.role === "mentor" && !resumeMeta?.path) {
        setToast({ message: "Mentor resume is mandatory. Please upload a resume first.", type: "error" });
        return;
      }
    }
    setSaving(true);
    setToast({ message: "", type: "info" });

    try {
      await updateProfile({
        name: form.name,
        phone: form.phone,
        department: form.internshipDomain,
        skills: form.skills,
        github: form.github,
        linkedin: form.linkedin,
        collegeName: form.college,
        yearOfStudy: form.year,
        portfolioUrl: form.portfolioUrl
      });

      if (isStudent) {
        const { data } = await portalService.updateStudentProfile({
          name: form.name,
          email: form.email,
          phone: form.phone,
          college: form.college,
          branch: form.branch,
          year: form.year,
          internshipDomain: form.internshipDomain,
          assignedMentor: form.assignedMentor,
          joiningDate: form.startDate,
          skills: form.skills,
          github: form.github,
          linkedin: form.linkedin,
          portfolioUrl: form.portfolioUrl
        });
        if (data.student?.internId) {
          setForm((current) => ({ ...current, internId: data.student.internId }));
        }
      }

      setToast({ message: "Profile updated successfully.", type: "info" });
    } catch (error) {
      setToast({ message: error.response?.data?.message || "Unable to update profile.", type: "error" });
    } finally {
      setSaving(false);
    }
  };

  const uploadPhoto = async (event) => {
    event.preventDefault();
    if (!profilePhoto) return;
    setSaving(true);
    try {
      const payload = new FormData();
      payload.append("profilePhoto", profilePhoto);
      await uploadProfilePhoto(payload);
      setProfilePhoto(null);
      setToast({ message: "Profile picture uploaded.", type: "info" });
    } catch (error) {
      setToast({ message: error.response?.data?.message || "Unable to upload profile picture.", type: "error" });
    } finally {
      setSaving(false);
    }
  };

  const uploadResume = async (event) => {
    event.preventDefault();
    if (!resume) return;
    setSaving(true);
    try {
      const payload = new FormData();
      payload.append("resume", resume);
      const { data } = isStudent
        ? await portalService.uploadStudentResume(payload)
        : await portalService.uploadMentorResume(payload);
      setResumeMeta(data.resume);
      setResume(null);
      setToast({ message: "Resume uploaded successfully.", type: "info" });
    } catch (error) {
      setToast({ message: error.response?.data?.message || "Unable to upload resume.", type: "error" });
    } finally {
      setSaving(false);
    }
  };

  const submitPassword = async (event) => {
    event.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setToast({ message: "New passwords do not match.", type: "error" });
      return;
    }

    try {
      await changePassword({ currentPassword: passwordForm.currentPassword, newPassword: passwordForm.newPassword });
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setToast({ message: "Password changed successfully.", type: "info" });
    } catch (error) {
      setToast({ message: error.response?.data?.message || "Unable to change password.", type: "error" });
    }
  };

  const Field = ({ name, label, type = "text", disabled = false }) => (
    <label>
      <span className="text-xs font-black uppercase tracking-wider text-slate-400">{label}</span>
      <input
        name={name}
        type={type}
        value={form[name]}
        onChange={updateField}
        disabled={disabled}
        className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:text-slate-400"
      />
    </label>
  );

  if (loading) {
    return (
      <main className="flex min-h-[calc(100vh-80px)] items-center justify-center bg-slate-50">
        <div className="text-center">
          <Loader2 className="mx-auto animate-spin text-[#0c4cb4]" size={34} />
          <p className="mt-3 text-sm font-bold text-slate-400">Loading profile...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-[calc(100vh-80px)] bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
      <Toast message={toast.message} type={toast.type} />

      <section className="mb-6">
        <p className="text-xs font-black uppercase tracking-[0.24em] text-[#0c4cb4]">MindMerge Soft Tech</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight text-blue-950">{isStudent ? "Student Profile" : "Profile"}</h1>
        <p className="mt-1 text-sm font-semibold text-slate-400">
          Manage identity, professional information, social links, uploads, and account settings.
        </p>
      </section>

      <section className="grid gap-5 xl:grid-cols-[22rem_1fr]">
        <aside className="space-y-5">
          <div className="rounded-2xl border border-slate-100 bg-white p-6 text-center shadow-sm">
            <div className="mx-auto flex h-28 w-28 items-center justify-center overflow-hidden rounded-2xl bg-blue-50 text-[#0c4cb4]">
              {imageUrl ? <img src={imageUrl} alt={user?.name || "Profile"} className="h-full w-full object-cover" /> : <UserRound size={42} />}
            </div>
            <h2 className="mt-4 text-xl font-black text-slate-900">{form.name || user?.name}</h2>
            <p className="text-sm font-semibold text-slate-400">{form.email || user?.email}</p>
            <span className="mt-3 inline-flex rounded-lg bg-blue-50 px-3 py-1 text-xs font-black uppercase tracking-widest text-[#0c4cb4]">{user?.role}</span>

            <dl className="mt-6 space-y-3 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-slate-400">Intern ID</dt><dd className="font-black text-slate-800">{form.internId || "Not assigned"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-slate-400">Domain</dt><dd className="text-right font-black text-slate-800">{form.internshipDomain || user?.department || "Not added"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-slate-400">Mentor</dt><dd className="text-right font-black text-slate-800">{form.assignedMentor || "Not assigned"}</dd></div>
            </dl>
          </div>

          {user?.role !== "mentor" && (
            <form onSubmit={uploadPhoto} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-2 text-base font-black text-slate-900"><Camera size={18} />Profile Picture</h2>
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => setProfilePhoto(event.target.files?.[0] || null)} className="mt-4 w-full rounded-xl border border-slate-200 px-3 py-3 text-xs font-semibold text-slate-500" />
              <button disabled={!profilePhoto || saving} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0c4cb4] py-3 text-sm font-black text-white transition hover:bg-blue-700 disabled:opacity-50">
                <Camera size={16} />
                Upload Picture
              </button>
            </form>
          )}

          {isStudent && (
            <form onSubmit={uploadResume} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-2 text-base font-black text-slate-900"><FileUp size={18} />Resume *</h2>
              {resumeMeta?.path && (
                <a href={getAssetUrl(resumeMeta.path)} target="_blank" rel="noreferrer" className="mt-3 block truncate rounded-xl bg-slate-50 px-3 py-2 text-xs font-bold text-[#0c4cb4]">
                  {resumeMeta.originalName || "View current resume"}
                </a>
              )}
              <input type="file" accept=".pdf,.doc,.docx" onChange={(event) => setResume(event.target.files?.[0] || null)} className="mt-4 w-full rounded-xl border border-slate-200 px-3 py-3 text-xs font-semibold text-slate-500" />
              <button disabled={!resume || saving} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0c4cb4] py-3 text-sm font-black text-white transition hover:bg-blue-700 disabled:opacity-50">
                <FileUp size={16} />
                Upload Resume
              </button>
            </form>
          )}
        </aside>

        <div className="space-y-5">
          <form onSubmit={saveProfile} className="space-y-5">
            <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-black text-slate-900">Personal Information</h2>
              <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                <Field name="name" label="Name" disabled={isStudent || user?.role === "mentor"} />
                <Field name="email" label="Email" type="email" disabled />
                <Field name="phone" label="Phone" disabled={isStudent || user?.role === "mentor"} />
                {isStudent && <Field name="internId" label="Intern ID" disabled />}
                {isStudent && <Field name="college" label="College" disabled={isStudent || user?.role === "mentor"} />}
                {isStudent && <Field name="branch" label="Branch" disabled={isStudent || user?.role === "mentor"} />}
                {isStudent && <Field name="year" label="Year" disabled={isStudent || user?.role === "mentor"} />}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-black text-slate-900">Professional Information</h2>
              <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                <Field name="internshipDomain" label={isStudent ? "Internship Domain" : "Department"} disabled={isStudent || user?.role === "mentor"} />
                {isStudent && <Field name="assignedMentor" label="Assigned Mentor" />}
                {isStudent && <Field name="startDate" label="Start Date" type="date" />}
                {isStudent && <Field name="endDate" label="End Date" type="date" disabled />}
                <label className="md:col-span-2 xl:col-span-3">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-400">Skills</span>
                  <input name="skills" value={form.skills} onChange={updateField} disabled={user?.role === "mentor"} placeholder="React, Node.js, MongoDB" className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:text-slate-400" />
                  <div className="mt-3 flex flex-wrap gap-2">
                    {skills.map((skill) => <span key={skill} className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-black text-slate-500">{skill}</span>)}
                  </div>
                </label>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-black text-slate-900">Social Links</h2>
              <div className="mt-4 grid gap-4 md:grid-cols-3">
                <label>
                  <span className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-400"><Linkedin size={14} />LinkedIn URL *</span>
                  <input required name="linkedin" value={form.linkedin} onChange={updateField} disabled={user?.role === "mentor"} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:text-slate-400" />
                </label>
                <label>
                  <span className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-400">
                    <Github size={14} />GitHub URL {!isStudent && " *"}
                  </span>
                  <input
                    required={!isStudent}
                    name="github"
                    value={form.github}
                    onChange={updateField}
                    disabled={user?.role === "mentor"}
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:text-slate-400"
                  />
                </label>
                <label>
                  <span className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-400"><Globe size={14} />Portfolio URL</span>
                  <input name="portfolioUrl" value={form.portfolioUrl} onChange={updateField} disabled={user?.role === "mentor"} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:text-slate-400" />
                </label>
              </div>
            </section>

            {user?.role !== "mentor" && (
              <button disabled={saving} type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0c4cb4] py-3 text-sm font-black text-white transition hover:bg-blue-700 disabled:opacity-50">
                <Save size={16} />
                {saving ? "Saving..." : "Edit Profile"}
              </button>
            )}
          </form>

          <form onSubmit={submitPassword} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-lg font-black text-slate-900"><KeyRound size={18} />Change Password</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              <input type="password" placeholder="Current password" value={passwordForm.currentPassword} onChange={(event) => setPasswordForm((current) => ({ ...current, currentPassword: event.target.value }))} className="rounded-xl border border-slate-200 px-3 py-3 text-sm font-semibold outline-none focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100" />
              <input type="password" placeholder="New password" value={passwordForm.newPassword} onChange={(event) => setPasswordForm((current) => ({ ...current, newPassword: event.target.value }))} className="rounded-xl border border-slate-200 px-3 py-3 text-sm font-semibold outline-none focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100" />
              <input type="password" placeholder="Confirm new password" value={passwordForm.confirmPassword} onChange={(event) => setPasswordForm((current) => ({ ...current, confirmPassword: event.target.value }))} className="rounded-xl border border-slate-200 px-3 py-3 text-sm font-semibold outline-none focus:border-[#0c4cb4] focus:ring-2 focus:ring-blue-100" />
            </div>
            <button className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-black text-white transition hover:bg-slate-800">
              <KeyRound size={16} />
              Change Password
            </button>
          </form>
        </div>
      </section>
    </main>
  );
};

export default ProfilePage;
