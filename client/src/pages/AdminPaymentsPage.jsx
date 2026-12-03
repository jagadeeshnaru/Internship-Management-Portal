import { useEffect, useState, useMemo } from "react";
import {
  TrendingUp, CreditCard, CheckCircle2, AlertCircle, Receipt, Search,
  Calendar, Filter, ArrowUpRight, Download, Printer, ChevronLeft, ChevronRight,
  ArrowUpDown, ArrowUp, ArrowDown, Copy, X, ExternalLink, Eye
} from "lucide-react";
import { portalService } from "../services/portalService.js";
import jsPDF from "jspdf";
import "jspdf-autotable";

const AdminPaymentsPage = () => {
  const [payments, setPayments] = useState([]);
  const [analytics, setAnalytics] = useState({
    totalRevenue: 0,
    todayRevenue: 0,
    monthlyRevenue: 0,
    totalTransactions: 0,
    successfulPayments: 0,
    failedPayments: 0
  });
  const [loading, setLoading] = useState(true);

  // Table state
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [methodFilter, setMethodFilter] = useState("");

  // Sorting
  const [sortConfig, setSortConfig] = useState({ key: "paymentDate", direction: "desc" });

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Modal
  const [selectedTx, setSelectedTx] = useState(null);

  const loadData = async () => {
    try {
      const [pmtRes, statRes] = await Promise.all([
        portalService.getAllPayments(),
        portalService.getPaymentAnalytics()
      ]);
      setPayments(pmtRes.data.payments || []);
      setAnalytics(statRes.data.analytics || {});
    } catch (error) {
      console.error("Failed to load payment reports", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const processedPayments = useMemo(() => {
    let filtered = payments.filter((pmt) => {
      const searchStr = searchQuery.toLowerCase();
      const studentName = pmt.userId?.name?.toLowerCase() || "";
      const studentEmail = pmt.userId?.email?.toLowerCase() || "";
      const projectName = pmt.projectId?.title?.toLowerCase() || "";
      const razorpayPayId = pmt.razorpayPaymentId?.toLowerCase() || "";
      const razorpayOrderId = pmt.razorpayOrderId?.toLowerCase() || "";

      const matchesSearch =
        studentName.includes(searchStr) ||
        studentEmail.includes(searchStr) ||
        projectName.includes(searchStr) ||
        razorpayPayId.includes(searchStr) ||
        razorpayOrderId.includes(searchStr);

      const matchesStatus = statusFilter === "" || pmt.status === statusFilter;
      const matchesMethod = methodFilter === "" || pmt.paymentMethod === methodFilter;

      return matchesSearch && matchesStatus && matchesMethod;
    });

    filtered.sort((a, b) => {
      let aVal = a[sortConfig.key];
      let bVal = b[sortConfig.key];

      if (sortConfig.key === "studentName") {
        aVal = a.userId?.name?.toLowerCase() || "";
        bVal = b.userId?.name?.toLowerCase() || "";
      }
      if (sortConfig.key === "projectName") {
        aVal = a.projectId?.title?.toLowerCase() || "";
        bVal = b.projectId?.title?.toLowerCase() || "";
      }

      if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
      if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
      return 0;
    });

    return filtered;
  }, [payments, searchQuery, statusFilter, methodFilter, sortConfig]);

  // Pagination Logic
  const totalPages = Math.ceil(processedPayments.length / itemsPerPage);
  const paginatedPayments = processedPayments.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, methodFilter]);

  const handleSort = (key) => {
    let direction = "asc";
    if (sortConfig.key === key && sortConfig.direction === "asc") {
      direction = "desc";
    }
    setSortConfig({ key, direction });
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
  };

  const handleExportCSV = () => {
    const headers = ["Date", "Student Name", "Student Email", "Project", "Amount", "Status", "Method", "Razorpay Payment ID", "Razorpay Order ID"];
    const rows = processedPayments.map(p => [
      new Date(p.paymentDate).toISOString(),
      `"${p.userId?.name || ""}"`,
      `"${p.userId?.email || ""}"`,
      `"${p.projectId?.title || ""}"`,
      p.amount,
      p.status,
      p.paymentMethod,
      p.razorpayPaymentId,
      p.razorpayOrderId
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `payments_export_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportPDF = () => {
    const doc = new jsPDF();
    doc.text("Payment Transactions Report", 14, 15);
    doc.setFontSize(10);
    doc.text(`Generated on: ${new Date().toLocaleString()}`, 14, 22);

    const tableColumn = ["Date", "Student", "Project", "Amount", "Status", "Pay ID"];
    const tableRows = [];

    processedPayments.forEach(pmt => {
      const pmtData = [
        new Date(pmt.paymentDate).toLocaleDateString(),
        pmt.userId?.name || "Unknown",
        pmt.projectId?.title || "Unknown",
        `Rs. ${pmt.amount}`,
        pmt.status,
        pmt.razorpayPaymentId
      ];
      tableRows.push(pmtData);
    });

    doc.autoTable({
      head: [tableColumn],
      body: tableRows,
      startY: 28,
      styles: { fontSize: 8 },
      headStyles: { fillColor: [59, 130, 246] }
    });

    doc.save(`payments_report_${Date.now()}.pdf`);
  };

  const RevenueChart = () => {
    const chartData = useMemo(() => {
      const days = [];
      const now = new Date();
      for (let i = 13; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        d.setHours(0, 0, 0, 0);
        days.push({
          date: d,
          label: d.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
          total: 0
        });
      }

      payments.forEach(p => {
        if (p.status !== "success") return;
        const pDate = new Date(p.paymentDate);
        pDate.setHours(0, 0, 0, 0);
        const day = days.find(d => d.date.getTime() === pDate.getTime());
        if (day) day.total += p.amount;
      });

      return days;
    }, [payments]);

    const maxTotal = Math.max(...chartData.map(d => d.total), 1);
    const height = 120;
    const width = 1000;
    const xStep = width / (Math.max(chartData.length - 1, 1));

    const points = chartData.map((d, i) => {
      const x = i * xStep;
      const y = height - ((d.total / maxTotal) * height);
      return `${x},${y}`;
    }).join(" ");

    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm mb-6 w-full">
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-6 flex items-center gap-2">
          <TrendingUp size={16} className="text-blue-500" /> Revenue Trend (Last 14 Days)
        </h3>
        <div className="w-full h-[120px] relative">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible preserve-aspect-ratio-none">
            <line x1="0" y1="0" x2={width} y2="0" stroke="currentColor" className="text-slate-100 dark:text-slate-800" strokeWidth="1" strokeDasharray="4 4" />
            <line x1="0" y1={height / 2} x2={width} y2={height / 2} stroke="currentColor" className="text-slate-100 dark:text-slate-800" strokeWidth="1" strokeDasharray="4 4" />
            <line x1="0" y1={height} x2={width} y2={height} stroke="currentColor" className="text-slate-100 dark:text-slate-800" strokeWidth="1" strokeDasharray="4 4" />

            <defs>
              <linearGradient id="revenueGradient" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.3" />
                <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
              </linearGradient>
            </defs>

            <polygon points={`0,${height} ${points} ${width},${height}`} fill="url(#revenueGradient)" />
            <polyline points={points} fill="none" stroke="#3b82f6" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

            {chartData.map((d, i) => (
              <circle
                key={i}
                cx={i * xStep}
                cy={height - ((d.total / maxTotal) * height)}
                r="4"
                className="fill-white dark:fill-slate-900 stroke-blue-500 hover:r-6 cursor-pointer transition-all duration-200"
                strokeWidth="2"
              >
                <title>{`${d.label}: ₹${d.total}`}</title>
              </circle>
            ))}
          </svg>
        </div>
        <div className="flex justify-between mt-4 text-[10px] font-semibold text-slate-400">
          {chartData.map((d, i) => (
            i % 2 === 0 || i === chartData.length - 1 ? <span key={i}>{d.label}</span> : <span key={i} className="hidden md:inline">{d.label}</span>
          ))}
        </div>
      </div>
    );
  };

  return (
    <main className="px-4 py-6 sm:px-6 lg:px-8 space-y-6 max-w-7xl mx-auto">
      {/* Header section */}
      <section className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-white flex items-center gap-2.5">
            <Receipt className="text-blue-600" size={28} />
            Payments Dashboard
          </h1>
          <p className="mt-2 max-w-2xl text-xs font-semibold text-slate-600 dark:text-slate-400">
            Real-time revenue monitoring and transaction logs.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm transition"
          >
            <Download size={14} /> Export CSV
          </button>
          <button
            onClick={handleExportPDF}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white border border-transparent rounded-xl text-xs font-bold hover:bg-blue-700 shadow-sm transition"
          >
            <Printer size={14} /> Export PDF
          </button>
        </div>
      </section>

      {/* Analytics Cards Grid */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          { label: "Total Revenue", value: `₹${analytics.totalRevenue?.toLocaleString("en-IN") || 0}`, desc: "Accumulated success payments", icon: TrendingUp, color: "bg-gradient-to-br from-blue-600 to-blue-500 border-blue-500", text: "text-white", subtext: "text-blue-100" },
          { label: "Today's Revenue", value: `₹${analytics.todayRevenue?.toLocaleString("en-IN") || 0}`, desc: "Settled payments today", icon: ArrowUpRight, color: "bg-gradient-to-br from-emerald-500 to-teal-500 border-teal-500", text: "text-white", subtext: "text-emerald-100" },
          { label: "Monthly Revenue", value: `₹${analytics.monthlyRevenue?.toLocaleString("en-IN") || 0}`, desc: "Settled in current billing cycle", icon: Calendar, color: "bg-gradient-to-br from-purple-500 to-indigo-500 border-indigo-500", text: "text-white", subtext: "text-purple-100" },
          { label: "Total Transactions", value: analytics.totalTransactions || 0, desc: "Aggregated transaction count", icon: CreditCard, color: "bg-gradient-to-br from-amber-500 to-orange-500 border-orange-500", text: "text-white", subtext: "text-amber-100" },
          { label: "Successful Payments", value: analytics.successfulPayments || 0, desc: "Successfully verified payments", icon: CheckCircle2, color: "bg-gradient-to-br from-teal-500 to-emerald-500 border-emerald-500", text: "text-white", subtext: "text-teal-100" },
          { label: "Failed Payments", value: analytics.failedPayments || 0, desc: "Aborted/Failed transactions", icon: AlertCircle, color: "bg-gradient-to-br from-rose-500 to-red-500 border-red-500", text: "text-white", subtext: "text-rose-100" }
        ].map((card, i) => {
          const Icon = card.icon;
          return (
            <div key={i} className={`rounded-2xl p-5 shadow-sm transition hover:shadow-md border ${card.color}`}>
              <div className="flex justify-between items-center">
                <span className={`text-xs font-black uppercase tracking-widest ${card.text}`}>{card.label}</span>
                <Icon size={18} className={card.text} />
              </div>
              <p className={`mt-3 text-2xl font-black leading-none ${card.text}`}>{card.value}</p>
              <p className={`mt-2 text-[10px] font-bold ${card.subtext}`}>{card.desc}</p>
            </div>
          );
        })}
      </section>

      {/* Revenue Chart */}
      {!loading && <RevenueChart />}

      {/* Filter and Table Section */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
        {/* Filters */}
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="w-full md:flex-1 relative">
            <Search className="absolute left-3.5 top-3.5 text-slate-500" size={16} />
            <input
              type="text"
              placeholder="Search by student, project, or Razorpay ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white outline-none focus:border-blue-500 transition-colors"
            />
          </div>
          <div className="w-full md:w-auto flex flex-wrap sm:flex-nowrap gap-3">
            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-1 text-slate-600 dark:text-slate-400 focus-within:border-blue-500 transition-colors">
              <Filter size={14} />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-transparent border-0 text-slate-700 dark:text-slate-300 text-xs outline-none py-1.5 pl-1 pr-6 cursor-pointer appearance-none"
              >
                <option value="" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">All Statuses</option>
                <option value="success" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">Success</option>
                <option value="failed" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">Failed</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-1 text-slate-600 dark:text-slate-400 focus-within:border-blue-500 transition-colors">
              <CreditCard size={14} />
              <select
                value={methodFilter}
                onChange={(e) => setMethodFilter(e.target.value)}
                className="bg-transparent border-0 text-slate-700 dark:text-slate-300 text-xs outline-none py-1.5 pl-1 pr-6 cursor-pointer appearance-none"
              >
                <option value="" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">All Methods</option>
                <option value="upi" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">UPI</option>
                <option value="card" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">Card</option>
                <option value="netbanking" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">Net Banking</option>
                <option value="wallet" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">Wallet</option>
              </select>
            </div>
          </div>
        </div>

        {/* Transaction Table */}
        {loading ? (
          <div className="py-20 text-center text-sm font-semibold text-slate-500">Loading invoice registers...</div>
        ) : processedPayments.length === 0 ? (
          <div className="py-20 text-center text-sm font-semibold text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
            No transactions found matching the filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                  <th className="pb-3.5 px-2 cursor-pointer hover:text-blue-500" onClick={() => handleSort("studentName")}>
                    <div className="flex items-center gap-1">Student {sortConfig.key === "studentName" && (sortConfig.direction === "asc" ? <ArrowUp size={12}/> : <ArrowDown size={12}/>)}</div>
                  </th>
                  <th className="pb-3.5 px-2 cursor-pointer hover:text-blue-500" onClick={() => handleSort("projectName")}>
                    <div className="flex items-center gap-1">Project {sortConfig.key === "projectName" && (sortConfig.direction === "asc" ? <ArrowUp size={12}/> : <ArrowDown size={12}/>)}</div>
                  </th>
                  <th className="pb-3.5 px-2 cursor-pointer hover:text-blue-500" onClick={() => handleSort("amount")}>
                    <div className="flex items-center gap-1">Amount {sortConfig.key === "amount" && (sortConfig.direction === "asc" ? <ArrowUp size={12}/> : <ArrowDown size={12}/>)}</div>
                  </th>
                  <th className="pb-3.5 px-2 cursor-pointer hover:text-blue-500" onClick={() => handleSort("status")}>
                    <div className="flex items-center gap-1">Status {sortConfig.key === "status" && (sortConfig.direction === "asc" ? <ArrowUp size={12}/> : <ArrowDown size={12}/>)}</div>
                  </th>
                  <th className="pb-3.5 px-2">Razorpay ID</th>
                  <th className="pb-3.5 px-2 cursor-pointer hover:text-blue-500" onClick={() => handleSort("paymentDate")}>
                    <div className="flex items-center gap-1">Date {sortConfig.key === "paymentDate" && (sortConfig.direction === "asc" ? <ArrowUp size={12}/> : <ArrowDown size={12}/>)}</div>
                  </th>
                  <th className="pb-3.5 px-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {paginatedPayments.map((pmt) => (
                  <tr key={pmt._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors group">
                    <td className="py-3 px-2">
                      <div className="font-bold text-slate-900 dark:text-white">{pmt.userId?.name || "Unknown User"}</div>
                      <div className="text-[10px] text-slate-500">{pmt.userId?.email || "No email"}</div>
                    </td>
                    <td className="py-3 px-2">
                      <div className="font-bold text-slate-800 dark:text-slate-200">{pmt.projectId?.title || "Deleted Project"}</div>
                      <div className="text-[9px] font-black text-blue-500 uppercase tracking-widest mt-0.5">
                        {pmt.projectId?.domain || "General"}
                      </div>
                    </td>
                    <td className="py-3 px-2 font-black text-slate-900 dark:text-white text-sm">₹{pmt.amount}</td>
                    <td className="py-3 px-2">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                        pmt.status === "success" ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20" : "bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-500/20"
                      }`}>
                        {pmt.status === "success" ? <CheckCircle2 size={10} /> : <AlertCircle size={10} />}
                        {pmt.status}
                      </span>
                    </td>
                    <td className="py-3 px-2 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                      <div className="flex items-center gap-1.5">
                        <span className="w-24 truncate block">{pmt.razorpayPaymentId}</span>
                        <button onClick={() => copyToClipboard(pmt.razorpayPaymentId)} className="opacity-0 group-hover:opacity-100 hover:text-blue-500 transition-all">
                          <Copy size={12} />
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-2 font-medium text-slate-600 dark:text-slate-400">
                      {new Date(pmt.paymentDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}{" "}
                      <span className="text-[10px] text-slate-400 block sm:inline sm:ml-1">
                        {new Date(pmt.paymentDate).toLocaleTimeString(undefined, { timeStyle: "short" })}
                      </span>
                    </td>
                    <td className="py-3 px-2 text-right">
                      <button 
                        onClick={() => setSelectedTx(pmt)}
                        className="p-1.5 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10 rounded-lg transition"
                      >
                        <Eye size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {!loading && totalPages > 1 && (
          <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
            <span className="text-xs text-slate-500">
              Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, processedPayments.length)} of {processedPayments.length} entries
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 disabled:opacity-50 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
              >
                <ChevronLeft size={14} />
              </button>
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 px-3">
                {currentPage} / {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 disabled:opacity-50 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Transaction Details Modal */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Receipt size={18} className="text-blue-500"/> Transaction Details
              </h2>
              <button onClick={() => setSelectedTx(null)} className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-xl transition">
                <X size={18} />
              </button>
            </div>
            
            <div className="p-6 space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Amount Paid</p>
                  <p className="text-3xl font-black text-slate-900 dark:text-white">₹{selectedTx.amount}</p>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${selectedTx.status === "success" ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20" : "bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-500/20"}`}>
                  {selectedTx.status}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Student Info</p>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{selectedTx.userId?.name || "Unknown User"}</p>
                  <p className="text-xs text-slate-500 break-all">{selectedTx.userId?.email}</p>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Project Assigned</p>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{selectedTx.projectId?.title || "Deleted Project"}</p>
                  <p className="text-[10px] font-black text-blue-500 uppercase mt-0.5">{selectedTx.projectId?.domain}</p>
                </div>
              </div>

              <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-500 font-medium">Payment Date</span>
                  <span className="text-slate-900 dark:text-white font-semibold">
                    {new Date(selectedTx.paymentDate).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-500 font-medium">Payment Method</span>
                  <span className="text-slate-900 dark:text-white font-semibold capitalize">{selectedTx.paymentMethod}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-500 font-medium">Razorpay Payment ID</span>
                  <span className="text-slate-900 dark:text-white font-mono text-xs bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded flex items-center gap-2">
                    {selectedTx.razorpayPaymentId}
                    <button onClick={() => copyToClipboard(selectedTx.razorpayPaymentId)} className="hover:text-blue-500 transition"><Copy size={12}/></button>
                  </span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-500 font-medium">Razorpay Order ID</span>
                  <span className="text-slate-900 dark:text-white font-mono text-xs bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded flex items-center gap-2">
                    {selectedTx.razorpayOrderId}
                    <button onClick={() => copyToClipboard(selectedTx.razorpayOrderId)} className="hover:text-blue-500 transition"><Copy size={12}/></button>
                  </span>
                </div>
              </div>
            </div>
            
            <div className="p-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-100 dark:border-slate-800 flex justify-end">
              <button 
                onClick={() => setSelectedTx(null)}
                className="px-5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition shadow-sm"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </main>
  );
};

export default AdminPaymentsPage;
