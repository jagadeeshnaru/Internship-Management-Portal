import { useEffect, useMemo, useState } from "react";

const AnimatedValue = ({ value }) => {
  const parsed = useMemo(() => {
    const match = String(value).match(/^(\d+(?:\.\d+)?)(.*)$/);
    return match ? { number: Number(match[1]), suffix: match[2] || "" } : null;
  }, [value]);
  const [display, setDisplay] = useState(parsed ? 0 : value);

  useEffect(() => {
    if (!parsed) {
      setDisplay(value);
      return undefined;
    }

    let frameId;
    const start = performance.now();
    const duration = 800;
    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(parsed.number * eased));
      if (progress < 1) frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [parsed, value]);

  return <>{parsed ? `${display}${parsed.suffix}` : display}</>;
};

const DashboardCard = ({ label, value, icon: Icon, tone = "blue", helper }) => {
  const tones = {
    blue: "bg-blue-50 text-brand-blue dark:bg-blue-950/30 dark:text-blue-300",
    accent: "bg-orange-50 text-brand-orange dark:bg-orange-950/30 dark:text-orange-300",
    sky: "bg-sky-50 text-brand-sky dark:bg-sky-950/30 dark:text-sky-300",
    slate: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
  };

  return (
    <article className="group mm-card relative overflow-hidden p-5">
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-blue via-brand-sky to-brand-orange opacity-80" />
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">{label}</p>
          <p className="mt-3 text-3xl font-black tracking-tight text-brand-navy">
            <AnimatedValue value={value} />
          </p>
          {helper ? <p className="mt-2 text-sm font-semibold text-slate-500">{helper}</p> : null}
        </div>
        {Icon ? (
          <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ring-1 ring-black/5 transition duration-300 group-hover:scale-110 group-hover:-rotate-3 ${tones[tone]}`}>
            <Icon size={22} />
          </span>
        ) : null}
      </div>
      <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-brand-blue via-indigo-500 to-brand-orange transition-all duration-700 group-hover:w-full" />
      </div>
    </article>
  );
};

export default DashboardCard;
