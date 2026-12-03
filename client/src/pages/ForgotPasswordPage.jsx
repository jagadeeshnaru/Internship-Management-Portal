import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/axios.js";
import AuthCard from "../components/AuthCard.jsx";
import FormField from "../components/FormField.jsx";

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!email) {
      setError("Email is required.");
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await api.post("/auth/forgot-password", { email });
      setMessage(data.message);
    } catch (apiError) {
      setError(apiError.response?.data?.message || "Unable to process request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCard
      eyebrow="Account recovery"
      title="Forgot password"
      subtitle="Enter your email to start the password reset workflow."
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        {message ? <div className="rounded-md bg-teal-50 px-4 py-3 text-sm text-teal-800">{message}</div> : null}
        {error ? <div className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}

        <FormField label="Email" name="email">
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-blue-100"
            placeholder="you@example.com"
          />
        </FormField>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-md bg-brand-blue px-4 py-2.5 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {submitting ? "Sending..." : "Send reset instructions"}
        </button>

        <Link className="block text-center text-sm font-medium text-brand-blue hover:text-brand-navy" to="/login">
          Back to login
        </Link>
      </form>
    </AuthCard>
  );
};

export default ForgotPasswordPage;

