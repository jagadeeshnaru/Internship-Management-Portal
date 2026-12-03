import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthCard from "../components/AuthCard.jsx";
import FormField from "../components/FormField.jsx";
import Modal from "../components/Modal.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import MMSTLogo from "../components/MMSTLogo.jsx";
import ThemeToggle from "../components/ThemeToggle.jsx";
import MultiSelect from "../components/MultiSelect.jsx";
import { Plus, Trash2 } from "lucide-react";

const TECHNICAL_SKILLS_OPTIONS = [
  "Java", "Python", "C", "C++", "JavaScript", "TypeScript", "HTML", "CSS", "React", "Angular", "Vue", "Node.js", "Express.js", "Next.js", "SQL", "MySQL", "PostgreSQL", "MongoDB", "Git", "GitHub", "Docker", "AWS", "Firebase", "Kubernetes"
];

const SOFT_SKILLS_OPTIONS = [
  "Communication", "Teamwork", "Leadership", "Problem Solving", "Time Management", "Adaptability", "Critical Thinking", "Conflict Resolution", "Work Ethic"
];

const INTERESTED_DOMAINS_OPTIONS = [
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
  "IoT"
];

const initialForm = {
  name: "",
  gender: "",
  phone: "",
  email: "",
  collegeName: "",
  rollNumber: "",
  department: "",
  yearOfStudy: "",
  internshipMode: "",
  resumeName: "",
  portfolioUrl: "",
  github: "",
  linkedin: "",
  password: "",
  // New fields:
  cgpa: "",
  technicalSkills: [],
  softSkills: [],
  customSkills: [],
  projectsCompleted: [],
  emergencyContact: {
    name: "",
    relationship: "",
    phone: "",
    alternatePhone: ""
  },
  interestedDomains: []
};

const RegisterPage = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(initialForm);
  const [resumeFile, setResumeFile] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [successModal, setSuccessModal] = useState(false);

  const playChime = () => {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      
      // Chime note 1 (C5)
      const osc1 = audioCtx.createOscillator();
      const gain1 = audioCtx.createGain();
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(523.25, audioCtx.currentTime);
      gain1.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gain1.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.3);
      osc1.connect(gain1);
      gain1.connect(audioCtx.destination);
      osc1.start();
      osc1.stop(audioCtx.currentTime + 0.3);

      // Chime note 2 (E5, delayed)
      setTimeout(() => {
        const osc2 = audioCtx.createOscillator();
        const gain2 = audioCtx.createGain();
        osc2.type = "sine";
        osc2.frequency.setValueAtTime(659.25, audioCtx.currentTime);
        gain2.gain.setValueAtTime(0.08, audioCtx.currentTime);
        gain2.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.4);
        osc2.connect(gain2);
        gain2.connect(audioCtx.destination);
        osc2.start();
        osc2.stop(audioCtx.currentTime + 0.4);
      }, 100);
    } catch (e) {
      console.warn("Audio Context chime failed to play: browser permissions required", e);
    }
  };

  const handleChange = (e) => {
    setForm((current) => ({ ...current, [e.target.name]: e.target.value }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setResumeFile(file);
      setForm((current) => ({ ...current, resumeName: file.name }));
    } else {
      setResumeFile(null);
      setForm((current) => ({ ...current, resumeName: "" }));
    }
  };

  const handleMultiSelectChange = (fieldName, newSelected) => {
    setForm((current) => ({ ...current, [fieldName]: newSelected }));
  };

  const handleEmergencyFieldChange = (e) => {
    const { name, value } = e.target;
    setForm((current) => ({
      ...current,
      emergencyContact: {
        ...current.emergencyContact,
        [name]: value
      }
    }));
  };

  const handleAddProject = () => {
    setForm((current) => ({
      ...current,
      projectsCompleted: [
        ...current.projectsCompleted,
        { title: "", description: "", technologiesUsed: [], githubUrl: "", liveUrl: "" }
      ]
    }));
  };

  const handleRemoveProject = (index) => {
    setForm((current) => ({
      ...current,
      projectsCompleted: current.projectsCompleted.filter((_, idx) => idx !== index)
    }));
  };

  const handleProjectFieldChange = (index, fieldName, value) => {
    setForm((current) => {
      const updatedProjects = [...current.projectsCompleted];
      updatedProjects[index] = { ...updatedProjects[index], [fieldName]: value };
      return { ...current, projectsCompleted: updatedProjects };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    // 1. Mandatory Fields Validation
    const requiredFields = [
      "name",
      "gender",
      "phone",
      "email",
      "collegeName",
      "rollNumber",
      "department",
      "yearOfStudy",
      "internshipMode",
      "resumeName",
      "linkedin",
      "password"
    ];

    for (const field of requiredFields) {
      if (!form[field]) {
        setError(`Please fill in the mandatory field: ${field.replace(/([A-Z])/g, " $1").toLowerCase()}`);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
    }

    // 2. Interested Domains Validation
    if (form.interestedDomains.length === 0) {
      setError("Please select at least one Interested Domain.");
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (form.interestedDomains.length > 4) {
      setError("Maximum 4 interested domains allowed.");
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // 3. Technical Skills Validation
    if (form.technicalSkills.length === 0 && form.customSkills.length === 0) {
      setError("Please select at least one Technical Skill.");
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // 4. Soft Skills Validation
    if (form.softSkills.length === 0) {
      setError("Please select at least one Soft Skill.");
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // 5. CGPA Validation
    const cgpaVal = parseFloat(form.cgpa);
    if (!form.cgpa || isNaN(cgpaVal) || cgpaVal < 0 || cgpaVal > 10) {
      setError("CGPA must be a valid decimal value between 0.00 and 10.00.");
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // 6. Mobile number validation (exactly 10 digits, only numbers)
    const phoneRegex = /^\d{10}$/;
    if (!phoneRegex.test(form.phone)) {
      setError("Mobile number must be exactly 10 digits and contain no special characters.");
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // 7. Email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(form.email)) {
      setError("Please enter a valid email address (e.g. user@example.com).");
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // 8. Password length validation
    if (form.password.length < 6) {
      setError("Login password must be at least 6 characters.");
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // 9. Emergency Contact Validation
    const { name: ecName, relationship: ecRel, phone: ecPhone, alternatePhone: ecAlt } = form.emergencyContact;
    if (!ecName?.trim() || !ecRel?.trim() || !ecPhone?.trim()) {
      setError("Please fill in all mandatory Emergency Contact Details (Name, Relationship, and Mobile Number).");
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (!phoneRegex.test(ecPhone)) {
      setError("Emergency contact mobile number must be exactly 10 digits.");
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (ecAlt && !phoneRegex.test(ecAlt)) {
      setError("Emergency contact alternate mobile number must be exactly 10 digits.");
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // 10. Projects Validation
    for (let i = 0; i < form.projectsCompleted.length; i++) {
      const proj = form.projectsCompleted[i];
      if (!proj.title?.trim() || !proj.description?.trim()) {
        setError(`Please fill in the Title and Description for Project #${i + 1}.`);
        window.scrollTo({ top: 300, behavior: 'smooth' });
        return;
      }
      if (proj.technologiesUsed.length === 0) {
        setError(`Please add at least one technology used in Project #${i + 1}.`);
        window.scrollTo({ top: 300, behavior: 'smooth' });
        return;
      }
    }

    setSubmitting(true);
    try {
      const resolvedSkills = [
        ...form.technicalSkills,
        ...form.softSkills,
        ...form.customSkills
      ];
      
      const formData = new FormData();
      formData.append("name", form.name);
      formData.append("email", form.email);
      formData.append("password", form.password);
      formData.append("phone", form.phone);
      formData.append("rollNumber", form.rollNumber);
      formData.append("role", "student");
      formData.append("gender", form.gender);
      formData.append("collegeName", form.collegeName);
      formData.append("yearOfStudy", form.yearOfStudy);
      formData.append("department", form.interestedDomains.join(", "));
      formData.append("skills", JSON.stringify(resolvedSkills));
      formData.append("internshipMode", form.internshipMode);
      formData.append("portfolioUrl", form.portfolioUrl);
      formData.append("github", form.github);
      formData.append("linkedin", form.linkedin);
      formData.append("technicalSkills", JSON.stringify(form.technicalSkills));
      formData.append("softSkills", JSON.stringify(form.softSkills));
      formData.append("customSkills", JSON.stringify(form.customSkills));
      formData.append("cgpa", cgpaVal);
      formData.append("projectsCompleted", JSON.stringify(form.projectsCompleted));
      formData.append("emergencyContact", JSON.stringify(form.emergencyContact));
      formData.append("interestedDomains", JSON.stringify(form.interestedDomains));
      
      if (resumeFile) {
        formData.append("resume", resumeFile);
      }

      await register(formData);
      
      // Stop session and clear user right away (since application is pending approval!)
      localStorage.removeItem("mindmerge_token");
      localStorage.removeItem("mindmerge_user");
      
      playChime();
      setSuccessModal(true);
    } catch (apiError) {
      setError(apiError.response?.data?.message || "Application submission failed. Please try again.");
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-slate-950 px-4 py-8 sm:px-6 lg:px-8 font-sans transition-colors duration-300">
      <div className="fixed right-4 top-4 z-20">
        <ThemeToggle />
      </div>
      <div className="mx-auto max-w-4xl bg-white rounded-3xl border border-slate-100 p-8 shadow-sm select-none">
        
        {/* Header - TalentBridge branding */}
        <header className="border-b border-slate-100 pb-6 mb-8 text-center sm:text-left flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <div className="p-2 bg-white rounded-2xl border border-slate-100 shadow-sm shrink-0">
              <MMSTLogo className="h-11 w-auto" variant="dark" />
            </div>
            <div className="text-center sm:text-left">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest block">
                TalentBridge • Internship Portal
              </span>
            </div>
          </div>
          <p className="text-slate-400 font-semibold text-sm">
            Complete the application form below. All fields are mandatory unless marked optional.
          </p>
        </header>

        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="rounded-2xl bg-rose-50 border border-rose-100/50 px-4 py-3 text-sm font-semibold text-rose-600">
              {error}
            </div>
          )}

          {/* Section 1: Personal Details */}
          <section className="space-y-4">
            <h3 className="text-sm font-extrabold uppercase tracking-widest text-blue-800 dark:text-blue-400">
              1. Personal Information
            </h3>
            <div className="grid gap-4 md:grid-cols-2">
              <FormField label="Full Name *" name="name">
                <input
                  name="name"
                  type="text"
                  value={form.name}
                  onChange={handleChange}
                  className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3.5 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  placeholder="e.g. Aarav Sharma"
                />
              </FormField>

              <FormField label="Gender *" name="gender">
                <select
                  name="gender"
                  value={form.gender}
                  onChange={handleChange}
                  className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3.5 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 bg-white dark:bg-slate-900"
                >
                  <option value="">Select Gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </FormField>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <FormField label="Mobile Number (10 digits) *" name="phone">
                <input
                  name="phone"
                  type="text"
                  maxLength={10}
                  value={form.phone}
                  onChange={handleChange}
                  className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3.5 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  placeholder="e.g. 9876543210"
                />
              </FormField>

              <FormField label="Email Address *" name="email">
                <input
                  name="email"
                  type="text"
                  value={form.email}
                  onChange={handleChange}
                  className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3.5 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  placeholder="e.g. aarav@example.com"
                />
              </FormField>
            </div>
          </section>

          {/* Section 2: Academic Details */}
          <section className="space-y-4 pt-4 border-t border-slate-50">
            <h3 className="text-sm font-extrabold uppercase tracking-widest text-blue-800 dark:text-blue-400">
              2. Academic Information
            </h3>
            <div className="grid gap-4 md:grid-cols-2">
              <FormField label="College Name *" name="collegeName">
                <input
                  name="collegeName"
                  type="text"
                  value={form.collegeName}
                  onChange={handleChange}
                  className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3.5 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  placeholder="e.g. Stanford University"
                />
              </FormField>

              <FormField label="College Roll Number *" name="rollNumber">
                <input
                  name="rollNumber"
                  type="text"
                  value={form.rollNumber}
                  onChange={handleChange}
                  className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3.5 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  placeholder="e.g. 22CS1045"
                />
              </FormField>

              <FormField label="Department *" name="department">
                <input
                  name="department"
                  type="text"
                  value={form.department}
                  onChange={handleChange}
                  className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3.5 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  placeholder="e.g. Computer Science"
                />
              </FormField>

              <FormField label="Year of Study *" name="yearOfStudy">
                <select
                  name="yearOfStudy"
                  value={form.yearOfStudy}
                  onChange={handleChange}
                  className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3.5 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 bg-white dark:bg-slate-900"
                >
                  <option value="">Select Year</option>
                  <option value="1st Year">1st Year</option>
                  <option value="2nd Year">2nd Year</option>
                  <option value="3rd Year">3rd Year</option>
                  <option value="4th Year">4th Year</option>
                </select>
              </FormField>

              <FormField label="Current CGPA *" name="cgpa">
                <input
                  name="cgpa"
                  type="number"
                  step="0.01"
                  min="0.00"
                  max="10.00"
                  value={form.cgpa}
                  onChange={handleChange}
                  className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3.5 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  placeholder="e.g. 8.52"
                />
              </FormField>
            </div>
          </section>

          {/* Section 3: Internship Preferences */}
          <section className="space-y-4 pt-4 border-t border-slate-50">
            <h3 className="text-sm font-extrabold uppercase tracking-widest text-blue-800 dark:text-blue-400">
              3. Internship Preferences
            </h3>
            <div className="grid gap-4 md:grid-cols-2">
              <FormField label="Interested Domains *" name="interestedDomains">
                <MultiSelect
                  placeholder="Select up to 4 interested domains..."
                  options={INTERESTED_DOMAINS_OPTIONS}
                  selected={form.interestedDomains}
                  onChange={(selected) => {
                     if (selected.length <= 4) {
                        handleMultiSelectChange("interestedDomains", selected);
                    } else {
                        setError("Maximum 4 interested domains allowed.");
                     }
                  }}
                  allowCustom={true}
                />
              </FormField>

              <FormField label="Internship Mode *" name="internshipMode">
                <select
                  name="internshipMode"
                  value={form.internshipMode}
                  onChange={handleChange}
                  className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3.5 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 bg-white dark:bg-slate-900"
                >
                  <option value="">Select Mode</option>
                  <option value="work-from-home">Work from Home</option>
                  <option value="work-from-office">Work from Office</option>
                  <option value="Remote">Remote</option>
                </select>
              </FormField>
            </div>
          </section>

          {/* Section 4: Skills */}
          <section className="space-y-4 pt-4 border-t border-slate-50">
            <h3 className="text-sm font-extrabold uppercase tracking-widest text-blue-800 dark:text-blue-400">
              4. Skills
            </h3>
            <div className="space-y-4">
              <FormField label="Technical Skills *" name="technicalSkills">
                <MultiSelect
                  placeholder="Select technical skills..."
                  options={TECHNICAL_SKILLS_OPTIONS}
                  selected={form.technicalSkills}
                  onChange={(selected) => handleMultiSelectChange("technicalSkills", selected)}
                  allowCustom={false}
                />
              </FormField>

              <FormField label="Soft Skills *" name="softSkills">
                <MultiSelect
                  placeholder="Select soft skills..."
                  options={SOFT_SKILLS_OPTIONS}
                  selected={form.softSkills}
                  onChange={(selected) => handleMultiSelectChange("softSkills", selected)}
                  allowCustom={false}
                />
              </FormField>

              <FormField label="Custom Skill Input (Type & press Enter)" name="customSkills">
                <MultiSelect
                  placeholder="Type a skill and press Enter..."
                  options={[]}
                  selected={form.customSkills}
                  onChange={(selected) => handleMultiSelectChange("customSkills", selected)}
                  allowCustom={true}
                />
              </FormField>
            </div>
          </section>

          {/* Section 5: Projects Completed */}
          <section className="space-y-4 pt-4 border-t border-slate-50">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-extrabold uppercase tracking-widest text-blue-800 dark:text-blue-400">
                5. Projects Completed
              </h3>
              <button
                type="button"
                onClick={handleAddProject}
                className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-blue-300 px-3 py-1.5 text-xs font-bold text-blue-600 hover:bg-blue-50/50 transition-colors"
              >
                <Plus size={14} />
                Add Project
              </button>
            </div>

            {form.projectsCompleted.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 py-8 text-center text-sm font-bold text-slate-400 dark:border-slate-800">
                No projects added yet. Click "Add Project" to add your work.
              </div>
            ) : (
              <div className="space-y-4">
                {form.projectsCompleted.map((project, index) => (
                  <div
                    key={index}
                    className="rounded-2xl border border-slate-100 dark:border-slate-800 p-5 bg-slate-50/30 dark:bg-slate-900/10 space-y-4 relative"
                  >
                    <div className="flex justify-between items-center">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Project #{index + 1}
                      </h4>
                      <button
                        type="button"
                        onClick={() => handleRemoveProject(index)}
                        className="text-rose-500 hover:text-rose-700 transition-colors p-1"
                        title="Remove Project"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <FormField label="Project Title *" name={`project-title-${index}`}>
                        <input
                          type="text"
                          value={project.title}
                          onChange={(e) => handleProjectFieldChange(index, "title", e.target.value)}
                          className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                          placeholder="e.g. Portfolio Website"
                        />
                      </FormField>

                      <FormField label="Technologies Used *" name={`project-tech-${index}`}>
                        <MultiSelect
                          placeholder="Technologies..."
                          options={TECHNICAL_SKILLS_OPTIONS}
                          selected={project.technologiesUsed}
                          onChange={(selected) => handleProjectFieldChange(index, "technologiesUsed", selected)}
                          allowCustom={true}
                        />
                      </FormField>
                    </div>

                    <FormField label="Project Description *" name={`project-desc-${index}`}>
                      <textarea
                        rows={2}
                        value={project.description}
                        onChange={(e) => handleProjectFieldChange(index, "description", e.target.value)}
                        className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 resize-none"
                        placeholder="Brief description of your project's features and your role..."
                      />
                    </FormField>

                    <div className="grid gap-4 md:grid-cols-2">
                      <FormField label="GitHub Repository URL (Optional)" name={`project-git-${index}`}>
                        <input
                          type="url"
                          value={project.githubUrl}
                          onChange={(e) => handleProjectFieldChange(index, "githubUrl", e.target.value)}
                          className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                          placeholder="https://github.com/username/project"
                        />
                      </FormField>

                      <FormField label="Live Demo URL (Optional)" name={`project-live-${index}`}>
                        <input
                          type="url"
                          value={project.liveUrl}
                          onChange={(e) => handleProjectFieldChange(index, "liveUrl", e.target.value)}
                          className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                          placeholder="https://project-demo.com"
                        />
                      </FormField>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Section 6: Emergency Contact Details */}
          <section className="space-y-4 pt-4 border-t border-slate-50">
            <h3 className="text-sm font-extrabold uppercase tracking-widest text-blue-800 dark:text-blue-400">
              6. Emergency Contact Details
            </h3>
            <div className="grid gap-4 md:grid-cols-2">
              <FormField label="Emergency Contact Name *" name="ec-name">
                <input
                  name="name"
                  type="text"
                  value={form.emergencyContact.name}
                  onChange={handleEmergencyFieldChange}
                  className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3.5 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  placeholder="e.g. Ramesh Sharma"
                />
              </FormField>

              <FormField label="Relationship *" name="ec-rel">
                <input
                  name="relationship"
                  type="text"
                  value={form.emergencyContact.relationship}
                  onChange={handleEmergencyFieldChange}
                  className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3.5 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  placeholder="e.g. Father / Mother"
                />
              </FormField>

              <FormField label="Mobile Number (10 digits) *" name="ec-phone">
                <input
                  name="phone"
                  type="text"
                  maxLength={10}
                  value={form.emergencyContact.phone}
                  onChange={handleEmergencyFieldChange}
                  className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3.5 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  placeholder="e.g. 9876543211"
                />
              </FormField>

              <FormField label="Alternate Mobile Number (Optional)" name="ec-alt">
                <input
                  name="alternatePhone"
                  type="text"
                  maxLength={10}
                  value={form.emergencyContact.alternatePhone}
                  onChange={handleEmergencyFieldChange}
                  className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3.5 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  placeholder="e.g. 9876543212"
                />
              </FormField>
            </div>
          </section>

          {/* Section 7: Attachments */}
          <section className="space-y-4 pt-4 border-t border-slate-50">
            <h3 className="text-sm font-extrabold uppercase tracking-widest text-blue-800 dark:text-blue-400">
              7. Document Attachments
            </h3>
            <FormField label="Resume Upload (PDF / Doc) *" name="resume">
              <input
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={handleFileChange}
                required
                className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 transition-colors"
              />
            </FormField>
          </section>

          {/* Section 8: Social Links */}
          <section className="space-y-4 pt-4 border-t border-slate-50">
            <h3 className="text-sm font-extrabold uppercase tracking-widest text-blue-800 dark:text-blue-400">
              8. Professional Social Media Links
            </h3>
            <div className="grid gap-4 md:grid-cols-3">
              <FormField label="LinkedIn Profile URL *" name="linkedin">
                <input
                  name="linkedin"
                  type="url"
                  required
                  value={form.linkedin}
                  onChange={handleChange}
                  className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3.5 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  placeholder="https://linkedin.com/in/username"
                />
              </FormField>

              <FormField label="GitHub Profile URL" name="github">
                <input
                  name="github"
                  type="url"
                  value={form.github}
                  onChange={handleChange}
                  className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3.5 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  placeholder="https://github.com/username"
                />
              </FormField>

              <FormField label="Portfolio URL" name="portfolioUrl">
                <input
                  name="portfolioUrl"
                  type="url"
                  value={form.portfolioUrl}
                  onChange={handleChange}
                  className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3.5 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  placeholder="https://yourportfolio.com"
                />
              </FormField>
            </div>
          </section>

          {/* Section 9: Security */}
          <section className="space-y-4 pt-4 border-t border-slate-50">
            <h3 className="text-sm font-extrabold uppercase tracking-widest text-blue-800 dark:text-blue-400">
              9. Security Login Details
            </h3>
            <FormField label="Choose Login Password (Min. 6 characters) *" name="password">
              <input
                name="password"
                type="password"
                value={form.password}
                onChange={handleChange}
                className="mt-1 w-full rounded-2xl border border-slate-200 px-4 py-3.5 text-sm font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                placeholder="••••••••"
              />
            </FormField>
          </section>

          {/* Submission and Back Button */}
          <div className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row gap-4 justify-between items-center">
            <Link
              to="/login"
              className="text-sm font-bold text-slate-400 hover:text-slate-700 transition-colors"
            >
              Back to Login
            </Link>
            
            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto flex items-center justify-center gap-2 rounded-2xl bg-blue-600 px-8 py-4 text-sm font-extrabold text-white hover:bg-blue-700 active:scale-[0.98] transition-all shadow-md shadow-blue-500/10"
            >
              {submitting ? "Submitting Application..." : "Submit Application"}
            </button>
          </div>
        </form>
      </div>

      {/* Success Popup Modal */}
      <Modal open={successModal} title="Application Submitted" onClose={() => {}}>
        <div className="text-center p-4 select-none">
          <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-emerald-50 text-emerald-500 mb-4 border border-emerald-100">
            <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h3 className="text-lg font-black text-slate-800 font-sans mb-3">
            Submission Successful!
          </h3>
          <p className="text-sm font-semibold text-slate-500 leading-relaxed mb-6">
            Your application was successfully submitted, and you will get the updates to the mail.
          </p>
          <button
            onClick={() => {
              setSuccessModal(false);
              navigate("/login");
            }}
            className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold text-sm active:scale-[0.98] transition-all"
          >
            Go to Login
          </button>
        </div>
      </Modal>

    </main>
  );
};

export default RegisterPage;
