import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { CheckCircle2, Calendar, CreditCard, Receipt, FileText, ArrowRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { portalService } from "../services/portalService.js";

const StudentPaymentsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const showSuccess = searchParams.get("success") === "true";
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPayments = async () => {
      try {
        const { data } = await portalService.getMyPayments();
        setPayments(data.payments || []);
      } catch (error) {
        console.error("Failed to load payment history", error);
      } finally {
        setLoading(false);
      }
    };
    fetchPayments();
  }, []);

  const handleDismissSuccess = () => {
    searchParams.delete("success");
    setSearchParams(searchParams);
  };

  return (
    <main className="px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      {/* Toast / Banner for Successful Payment */}
      <AnimatePresence>
        {showSuccess && (
          <motion.section
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="p-6 rounded-3xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 dark:border-emerald-900/40 dark:from-emerald-950/20 dark:to-teal-950/10 backdrop-blur shadow-lg shadow-emerald-500/5 max-w-3xl mx-auto flex flex-col sm:flex-row gap-5 items-center justify-between"
          >
            <div className="flex items-center gap-4 text-center sm:text-left flex-col sm:flex-row">
              <div className="p-3 bg-emerald-500 text-white rounded-2xl shadow-lg shadow-emerald-500/30 animate-bounce">
                <CheckCircle2 size={28} />
              </div>
              <div>
                <h2 className="text-lg font-black text-emerald-950 dark:text-emerald-300">Payment Successful!</h2>
                <p className="mt-1 text-xs font-semibold text-emerald-800/80 dark:text-emerald-400/80">
                  Your enrollment fee has been verified, and your project assignment is active.
                </p>
              </div>
            </div>
            <div className="flex gap-3 shrink-0">
              <Link
                to="/student/projects"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 shadow-md shadow-emerald-600/10 transition"
              >
                Go to Workspace <ArrowRight size={14} />
              </Link>
              <button
                onClick={handleDismissSuccess}
                className="rounded-xl border border-emerald-200 px-3 py-2.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100/50 dark:border-emerald-900 dark:text-emerald-400 transition"
              >
                Dismiss
              </button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Header section */}
      <section className="mb-4">
        <p className="text-xs font-black uppercase tracking-[0.2em] text-brand-blue">Billing records</p>
        <h1 className="mt-2 text-3xl font-black text-brand-navy dark:text-slate-100 flex items-center gap-2.5">
          <Receipt className="text-blue-600" size={28} />
          My Payments
        </h1>
        <p className="mt-2 max-w-2xl text-xs font-semibold text-slate-500 dark:text-slate-400">
          View all your live transaction invoices, order references, and active subscription details.
        </p>
      </section>

      {/* Payments History List */}
      {loading ? (
        <div className="py-20 text-center text-sm font-semibold text-slate-500">Loading invoice history...</div>
      ) : payments.length === 0 ? (
        <section className="rounded-3xl border border-slate-200 bg-white p-16 text-center text-sm font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-900 shadow-sm">
          <div className="max-w-md mx-auto">
            <CreditCard className="mx-auto text-slate-300 dark:text-slate-700 mb-4 stroke-[1.5]" size={48} />
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-200 mb-1">No payment transactions found</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
              You haven't completed any paid project enrollments yet. If you have selected a free project, no payment is required.
            </p>
            <Link
              to="/student/projects"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-700 shadow-md shadow-blue-600/15 transition"
            >
              Browse Projects
            </Link>
          </div>
        </section>
      ) : (
        <section className="grid gap-5">
          {payments.map((pmt) => (
            <article
              key={pmt._id}
              className="mm-card p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-6"
            >
              <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                <div className="p-3 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 rounded-2xl shrink-0">
                  <CreditCard size={24} />
                </div>
                <div>
                  <span className="rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider block w-fit mb-1.5">
                    {pmt.status === "success" ? "Paid" : pmt.status}
                  </span>
                  <h3 className="font-extrabold text-slate-950 dark:text-white text-base leading-tight">
                    {pmt.projectId?.title || "Unknown Project"}
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1">
                      <Calendar size={13} /> {new Date(pmt.paymentDate).toLocaleDateString(undefined, { dateStyle: "medium" })}
                    </span>
                    <span className="font-mono">
                      Pay ID: {pmt.razorpayPaymentId}
                    </span>
                    <span className="font-mono">
                      Order ID: {pmt.razorpayOrderId}
                    </span>
                  </div>
                </div>
              </div>

              <div className="w-full md:w-auto flex flex-row md:flex-col justify-between items-center md:items-end border-t md:border-t-0 pt-4 md:pt-0 border-slate-100 dark:border-slate-800 shrink-0">
                <div className="text-xs font-bold text-slate-400 dark:text-slate-500 mb-0.5">Enrollment Fee</div>
                <div className="text-xl font-black text-slate-900 dark:text-white flex items-baseline gap-1">
                  ₹{pmt.amount} <span className="text-[10px] font-bold text-slate-400">INR</span>
                </div>
                <div className="hidden md:block mt-1 text-[10px] font-bold text-blue-600 dark:text-blue-400 capitalize">
                  via {pmt.paymentMethod}
                </div>
              </div>
            </article>
          ))}
        </section>
      )}
    </main>
  );
};

export default StudentPaymentsPage;
