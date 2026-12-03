import MMSTLogo from "./MMSTLogo.jsx";
import { Users, GraduationCap, Building2, Briefcase } from "lucide-react";
import ThemeToggle from "./ThemeToggle.jsx";

const AuthCard = ({ eyebrow, title, subtitle, children }) => {
  const stats = [
    {
      value: "500+",
      label: "Students Registered",
      icon: Users,
      color: "text-brand-blue",
      bgColor: "bg-blue-50/80 border-blue-100/50"
    },
    {
      value: "50+",
      label: "Industry Mentors",
      icon: GraduationCap,
      color: "text-brand-orange",
      bgColor: "bg-orange-50/80 border-orange-100/50"
    },
    {
      value: "30+",
      label: "Partner Companies",
      icon: Building2,
      color: "text-brand-sky",
      bgColor: "bg-sky-50/80 border-sky-100/50"
    },
    {
      value: "100+",
      label: "Active Internships",
      icon: Briefcase,
      color: "text-indigo-600",
      bgColor: "bg-indigo-50/80 border-indigo-100/50"
    }
  ];

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-between px-4 py-8 sm:px-6 lg:px-8 font-sans transition-colors duration-300">
      <div className="fixed right-4 top-4 z-20">
        <ThemeToggle />
      </div>
      <div className="mx-auto my-auto w-full max-w-6xl grid min-h-[calc(100vh-8rem)] items-center gap-10 lg:grid-cols-[1fr_460px] py-6">
        
        {/* Left Section: Company Branding, Stats, and Partners */}
        <section className="space-y-8 lg:pr-6">
          {/* Logo & Tagline Container */}
          <div className="space-y-4">
            <div className="inline-block p-4 bg-white rounded-3xl border border-slate-100 shadow-sm shadow-slate-100/80 transform hover:scale-[1.01] transition-transform duration-300">
              <MMSTLogo className="h-12 sm:h-14 w-auto shrink-0" variant="dark" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold tracking-widest text-brand-orange uppercase">
                Internship Portal
              </p>
              <p className="text-base sm:text-lg font-bold text-brand-navy italic">
                "Innovating Technology, Empowering Future Professionals."
              </p>
            </div>
          </div>

          {/* Welcome Message */}
          <div className="space-y-4">
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 leading-tight">
              Welcome to <span className="bg-gradient-to-r from-brand-navy to-brand-blue bg-clip-text text-transparent">TalentBridge</span>
            </h1>
            <p className="text-[14px] sm:text-base leading-relaxed text-slate-600 font-medium">
              Manage your internship journey efficiently through a single platform. Update your profile, track attendance, submit daily tasks, receive mentor feedback, monitor progress, and download certificates. Gain valuable industry experience and build skills that prepare you for a successful career.
            </p>
          </div>

          {/* Platform Statistics Grid */}
          <div className="grid grid-cols-2 gap-4">
            {stats.map((stat, idx) => {
              const Icon = stat.icon;
              return (
                <div
                  key={idx}
                  className="group p-4 bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md hover:border-slate-200/80 transition-all duration-300 transform hover:-translate-y-0.5 flex flex-col sm:flex-row items-center sm:items-start gap-3"
                >
                  <div className={`p-2.5 rounded-xl ${stat.bgColor} border shrink-0 transition-transform duration-300 group-hover:scale-110`}>
                    <Icon className={`h-5 w-5 ${stat.color}`} />
                  </div>
                  <div className="text-center sm:text-left">
                    <p className="text-xl sm:text-2xl font-black text-slate-800 tracking-tight">
                      {stat.value}
                    </p>
                    <p className="text-xs font-bold text-slate-400 mt-0.5 leading-tight">
                      {stat.label}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right Section: The Login / Auth Form */}
        <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-xl shadow-slate-200/40 sm:p-8 transform hover:scale-[1.005] transition-all duration-300">
          <div className="mb-6">
            <div className="inline-block px-3 py-1 text-xs font-bold text-brand-blue bg-brand-blueSoft rounded-full mb-3">
              {eyebrow || "Secure Access"}
            </div>
            <h2 className="text-2xl font-black text-slate-950 tracking-tight">{title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-500 font-medium">{subtitle}</p>
          </div>
          {children}
        </section>
      </div>

      {/* Professional Footer */}
      <footer className="mt-8 border-t border-slate-200/60 pt-6 text-center text-xs text-slate-400">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-0">
          <p className="font-semibold">
            © 2026 TalentBridge. All rights reserved.
          </p>
          <div className="flex flex-wrap justify-center gap-3 font-semibold text-slate-400">
            <a href="#" className="hover:text-brand-blue transition-colors">Privacy Policy</a>
            <span>•</span>
            <a href="#" className="hover:text-brand-blue transition-colors">Terms & Conditions</a>
            <span>•</span>
            <a href="#" className="hover:text-brand-blue transition-colors">Contact Support</a>
          </div>
        </div>
      </footer>
    </main>
  );
};

export default AuthCard;


