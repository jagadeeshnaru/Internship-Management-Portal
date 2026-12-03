const ProgressBar = ({ value, label }) => {
  const safeValue = Math.max(0, Math.min(100, Number(value) || 0));

  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="font-bold text-slate-700 dark:text-slate-300">{label}</span>
        <span className="font-black text-brand-blue">{safeValue}%</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 ring-1 ring-slate-200/70 dark:bg-slate-800 dark:ring-slate-700">
        <div className="h-full rounded-full bg-gradient-to-r from-brand-blue to-brand-sky transition-all duration-500" style={{ width: `${safeValue}%` }} />
      </div>
    </div>
  );
};

export default ProgressBar;

