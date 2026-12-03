import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthCard from "../components/AuthCard.jsx";
import FormField from "../components/FormField.jsx";
import Modal from "../components/Modal.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { defaultDashboardPath } from "../routes/roleAccess.js";
import { Eye, EyeOff } from "lucide-react";

const LoginPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({ email: "", password: "" });
  const [showNoAccountModal, setShowNoAccountModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: "" }));
    setError("");
  };

  const validateForm = () => {
    const errors = { email: "", password: "" };
    let isValid = true;

    if (!form.email) {
      errors.email = "Email address is required.";
      isValid = false;
    } else {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(form.email)) {
        errors.email = "Please enter a valid email address (e.g., name@example.com).";
        isValid = false;
      }
    }

    if (!form.password) {
      errors.password = "Password is required.";
      isValid = false;
    } else if (form.password.length < 6) {
      errors.password = "Password must be at least 6 characters.";
      isValid = false;
    }

    setFieldErrors(errors);
    return isValid;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!validateForm()) {
      return;
    }

    setSubmitting(true);
    try {
      const loggedInUser = await login(form);
      navigate(location.state?.from?.pathname || defaultDashboardPath(loggedInUser.role), { replace: true });
    } catch (apiError) {
      const msg = apiError.response?.data?.message || "";
      if (apiError.response?.status === 404 || msg.toLowerCase().includes("not registered")) {
        setShowNoAccountModal(true);
      } else {
        setError(msg || "Login failed. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <AuthCard
      eyebrow="Secure Sign In"
      title="Login"
      subtitle="Access your internship workspace using your registered email."
    >
      <form className="space-y-5" onSubmit={handleSubmit}>
        {error ? (
          <div className="rounded-2xl bg-red-50 border border-red-100 px-4 py-3 text-sm font-semibold text-red-600 animate-pulse">
            {error}
          </div>
        ) : null}

        <FormField label="Email" name="email" error={fieldErrors.email}>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={handleChange}
            className={`w-full rounded-xl border px-4 py-3.5 focus:outline-none focus:ring-2 focus:ring-blue-100 transition-all duration-200 font-semibold ${
              fieldErrors.email
                ? "border-red-400 focus:border-red-500 focus:ring-red-100"
                : "border-slate-200 focus:border-brand-blue"
            }`}
            placeholder="you@example.com"
          />
        </FormField>

        <FormField label="Password" name="password" error={fieldErrors.password}>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={form.password}
              onChange={handleChange}
              className={`w-full rounded-xl border px-4 py-3.5 pr-12 focus:outline-none focus:ring-2 focus:ring-blue-100 transition-all duration-200 font-semibold ${
                fieldErrors.password
                  ? "border-red-400 focus:border-red-500 focus:ring-red-100"
                  : "border-slate-200 focus:border-brand-blue"
              }`}
              placeholder="Enter your password"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute inset-y-0 right-0 flex items-center pr-4 text-slate-400 hover:text-slate-600 transition-colors"
            >
              {showPassword ? (
                <EyeOff className="h-5 w-5" />
              ) : (
                <Eye className="h-5 w-5" />
              )}
            </button>
          </div>
        </FormField>

        <div className="flex flex-wrap items-center justify-between gap-3 text-sm select-none">
          <Link className="font-bold text-slate-500 hover:text-brand-blue transition-colors" to="/forgot-password">
            Forgot password?
          </Link>
          <p className="text-slate-400 font-bold text-xs sm:text-sm">
            Don't have an account?{" "}
            <Link className="font-extrabold text-brand-orange hover:underline" to="/register">
              Apply for Internship
            </Link>
          </p>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="relative w-full flex items-center justify-center gap-2 rounded-xl bg-brand-blue hover:bg-blue-700 py-3.5 font-bold text-white shadow-lg shadow-blue-600/20 active:scale-[0.98] transition-all disabled:cursor-not-allowed disabled:opacity-75 select-none"
        >
          {submitting ? (
            <>
              <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              Logging in...
            </>
          ) : (
            "Login"
          )}
        </button>
      </form>
    </AuthCard>

    <Modal
      open={showNoAccountModal}
      title="Account Not Found"
      onClose={() => setShowNoAccountModal(false)}
    >
      <div className="text-center py-4">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-orange-100 dark:bg-orange-950/30 text-[#ff6600] mb-4">
          <svg viewBox="0 0 24 24" className="h-8 w-8 stroke-current fill-none stroke-[2.5]" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        </div>
        <h3 className="text-lg font-black text-slate-900 dark:text-white mb-2">
          You don't have an account
        </h3>
        <p className="text-sm font-semibold text-slate-500 dark:text-slate-400 mb-6 max-w-sm mx-auto">
          This email is not registered with us. Please apply for the internship to register and create your account.
        </p>
        <div className="flex gap-4">
          <button
            type="button"
            onClick={() => setShowNoAccountModal(false)}
            className="flex-1 rounded-xl border border-slate-200 dark:border-slate-800 py-3 text-sm font-black text-slate-650 dark:text-slate-350 hover:bg-slate-50 dark:hover:bg-slate-900 transition active:scale-[0.98]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              setShowNoAccountModal(false);
              navigate("/register");
            }}
            className="flex-1 rounded-xl bg-brand-orange hover:bg-[#e65c00] py-3 text-sm font-black text-white shadow-lg shadow-orange-500/20 transition active:scale-[0.98]"
          >
            Apply for Internship
          </button>
        </div>
      </div>
    </Modal>
  </>
  );
};

export default LoginPage;


