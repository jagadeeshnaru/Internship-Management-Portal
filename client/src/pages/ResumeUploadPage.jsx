import { useEffect, useState } from "react";
import { FileText, UploadCloud } from "lucide-react";
import api from "../api/axios.js";

const ResumeUploadPage = () => {
  const [file, setFile] = useState(null);
  const [resume, setResume] = useState(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    api
      .get("/students/profile")
      .then(({ data }) => setResume(data.student?.resume || null))
      .catch(() => setResume(null));
  }, []);

  const uploadResume = async (event) => {
    event.preventDefault();
    setMessage("");

    if (!file) {
      setMessage("Choose a resume file first.");
      return;
    }

    const formData = new FormData();
    formData.append("resume", file);

    try {
      const { data } = await api.post("/students/resume", formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      setResume(data.resume);
      setFile(null);
      setMessage("Resume uploaded successfully.");
    } catch (error) {
      setMessage(error.response?.data?.message || "Unable to upload resume.");
    }
  };

  return (
    <main className="px-4 py-6 sm:px-6 lg:px-8">
      <section className="mb-6">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-blue">Resume</p>
        <h1 className="mt-2 text-3xl font-bold text-brand-navy">Resume Upload Page</h1>
      </section>

      <form onSubmit={uploadResume} className="rounded-lg border border-dashed border-brand-blue bg-white p-6 shadow-sm">
        <label className="flex min-h-44 cursor-pointer flex-col items-center justify-center rounded-md bg-slate-50 px-4 text-center hover:bg-blue-50">
          <UploadCloud className="text-brand-blue" size={34} />
          <span className="mt-3 font-semibold text-brand-navy">{file?.name || "Select PDF, DOC, or DOCX resume"}</span>
          <input
            type="file"
            accept=".pdf,.doc,.docx"
            onChange={(event) => setFile(event.target.files?.[0] || null)}
            className="sr-only"
          />
        </label>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button type="submit" className="inline-flex items-center gap-2 rounded-md bg-brand-blue px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
            <UploadCloud size={16} />
            Upload Resume
          </button>
          {message && <p className="text-sm font-medium text-brand-blue">{message}</p>}
        </div>
      </form>

      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-md bg-brand-blueSoft text-brand-blue">
            <FileText size={22} />
          </span>
          <div>
            <h2 className="font-semibold text-brand-navy">Current Resume</h2>
            <p className="text-sm text-slate-500">{resume?.originalName || "No resume uploaded yet."}</p>
          </div>
        </div>
      </section>
    </main>
  );
};

export default ResumeUploadPage;

