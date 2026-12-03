import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Award,
  BarChart3,
  Bell,
  BookOpenCheck,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileCheck2,
  GraduationCap,
  LineChart,
  Mail,
  MapPin,
  MessageSquareText,
  Phone,
  Rocket,
  Settings,
  ShieldCheck,
  Star,
  TrendingUp,
  Users,
  Zap
} from "lucide-react";
import MMSTLogo from "../components/MMSTLogo.jsx";
import { portalService } from "../services/portalService.js";

const stats = [
  [BookOpenCheck, "500+", "Students Trained"],
  [GraduationCap, "100+", "Active Internships"],
  [Users, "50+", "Industry Mentors"],
  [BriefcaseBusiness, "30+", "Partner Companies"],
  [Star, "95%", "Student Satisfaction"]
];

const featureGroups = [
  ["For Students", "text-blue-700 dark:text-blue-400", [[ClipboardList, "Task Management", "Submit and track your daily tasks"], [Bell, "Attendance Tracking", "Mark attendance and view history"], [LineChart, "Progress Dashboard", "Monitor your performance"], [Award, "Certificate Downloads", "Download achievement certificates"]]],
  ["For Mentors", "text-orange-600 dark:text-orange-400", [[Users, "Student Monitoring", "Track student progress in real-time"], [CheckCircle2, "Task Reviews", "Review and approve tasks"], [MessageSquareText, "Feedback System", "Provide detailed feedback"], [TrendingUp, "Performance Evaluation", "Evaluate and rate performance"]]],
  ["For Admins", "text-violet-700 dark:text-violet-400", [[Users, "User Management", "Manage students and mentors"], [Settings, "Internship Assignment", "Assign mentors and tasks"], [BarChart3, "Analytics Dashboard", "View insights and reports"], [FileCheck2, "Report Generation", "Generate detailed reports"]]]
];

const journey = [
  [Rocket, "Apply", "Submit your application"],
  [CheckCircle2, "Get Selected", "Our team reviews and selects you"],
  [Users, "Receive Mentor", "Get assigned to an industry expert"],
  [ClipboardList, "Complete Tasks", "Work on real-world assignments"],
  [LineChart, "Track Progress", "Monitor your growth and performance"],
  [Award, "Earn Certificate", "Receive your verified certificate"]
];

const whyCards = [
  [Users, "Industry Mentorship", "Learn from experienced professionals"],
  [GraduationCap, "Live Projects", "Work on real industry projects"],
  [ShieldCheck, "Skill Development", "Enhance your technical and soft skills"],
  [TrendingUp, "Performance Tracking", "Track and improve your performance"],
  [Award, "Professional Certificates", "Earn verified certificates for your work"],
  [BriefcaseBusiness, "Placement Support", "Get placement assistance and career guidance"]
];

const defaultTestimonials = [
  { name: "Priya Sharma", role: "Web Development Intern", mentor: "Amit Verma", rating: 5, quote: "TalentBridge gave me the perfect platform to learn, grow, and showcase my skills. The mentorship is excellent!" },
  { name: "Rahul Verma", role: "Backend Development Intern", mentor: "Sanjay Kumar", rating: 5, quote: "The live projects and real-time feedback helped me boost my confidence and technical knowledge." },
  { name: "Anjali Singh", role: "UI/UX Design Intern", mentor: "Neha Sharma", rating: 5, quote: "The internship experience was amazing and very professional. Highly recommended!" }
];

const partners = ["Microsoft", "Google", "amazon", "TATA", "Infosys", "wipro", "Tech Mahindra", "accenture"];

const LandingPage = () => {
  const [chatOpen, setChatOpen] = useState(false);
  const [reviews, setReviews] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    const fetchReviews = async () => {
      try {
        const res = await portalService.reviews();
        const fetchedReviews = res.data?.reviews || [];
        if (fetchedReviews.length > 0) {
          const mapped = fetchedReviews.map(r => ({
            name: r.studentName,
            role: r.domain,
            mentor: r.mentorName,
            rating: r.rating || 5,
            quote: r.comment
          }));
          setReviews(mapped);
        } else {
          setReviews(defaultTestimonials);
        }
      } catch (err) {
        console.error("Failed to load reviews", err);
        setReviews(defaultTestimonials);
      }
    };
    fetchReviews();
  }, []);

  const visibleReviews = useMemo(() => {
    if (reviews.length === 0) return [];
    const sliced = [];
    const count = Math.min(reviews.length, 3);
    for (let i = 0; i < count; i++) {
      sliced.push(reviews[(currentIndex + i) % reviews.length]);
    }
    return sliced;
  }, [reviews, currentIndex]);

  const nextSlide = () => {
    setCurrentIndex((prevIndex) => 
      prevIndex + 1 >= reviews.length ? 0 : prevIndex + 1
    );
  };

  const prevSlide = () => {
    setCurrentIndex((prevIndex) => 
      prevIndex === 0 ? reviews.length - 1 : prevIndex - 1
    );
  };

  const [chatForm, setChatForm] = useState({ name: "", gmail: "", phone: "", reason: "" });
  const [chatSubmitted, setChatSubmitted] = useState(false);
  const [chatError, setChatError] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  const handleChatSubmit = async (e) => {
    e.preventDefault();
    const { name, gmail, phone, reason } = chatForm;
    if (!name.trim() || !gmail.trim() || !phone.trim() || !reason.trim()) {
      setChatError("All fields are required.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(gmail.trim())) {
      setChatError("Please enter a valid Gmail address.");
      return;
    }
    if (!/^\d{10}$/.test(phone.trim())) {
      setChatError("Please enter a valid 10-digit phone number.");
      return;
    }
    setChatError("");
    setChatLoading(true);
    try {
      await portalService.submitInquiry({
        name: name.trim(),
        email: gmail.trim(),
        phone: phone.trim(),
        reason: reason.trim()
      });
      setChatSubmitted(true);
    } catch (err) {
      setChatError(err.response?.data?.message || "Failed to submit inquiry. Please try again.");
    } finally {
      setChatLoading(false);
    }
  };

  const handleCloseChat = () => {
    setChatOpen(false);
    setChatSubmitted(false);
    setChatError("");
    setChatForm({ name: "", gmail: "", phone: "", reason: "" });
  };

  return (
    <main className="min-h-screen bg-white text-slate-800 dark:bg-[#07111f] dark:text-[#e5eefb]">
      <nav className="sticky top-0 z-50 border-b border-slate-100 bg-white/95 shadow-sm backdrop-blur dark:bg-[#07111f]/95 dark:border-slate-800">
        <div className="mx-auto flex h-[86px] max-w-7xl items-center justify-between px-5">
          <Link to="/" className="flex items-center gap-3 transition-transform duration-300 hover:scale-105">
            <MMSTLogo className="h-11 w-auto" variant="dark" />
          </Link>
          <div className="hidden items-center gap-10 text-sm font-extrabold text-slate-800 lg:flex dark:text-slate-200">
            {["Home", "About Us", "Internship Programs", "Services", "Contact"].map((item) => (
              <a key={item} href={`#${item.toLowerCase().replaceAll(" ", "-")}`} className={item === "Home" ? "text-[#0F4CFF] transition-colors duration-300 dark:text-blue-400" : "transition-colors duration-300 hover:text-[#0F4CFF] dark:hover:text-blue-400"}>
                {item}
              </a>
            ))}
          </div>
          <div className="flex items-center gap-4">
            <Link to="/login" className="rounded-xl border-2 border-[#0F4CFF]/30 px-7 py-3 text-sm font-black text-[#0F4CFF] dark:text-blue-400 dark:border-[#0F4CFF]/40 transition-all duration-300 hover:bg-blue-50 hover:scale-[1.02] active:scale-[0.98]">
              Login
            </Link>
            <Link to="/register" className="rounded-xl bg-[#0F4CFF] px-7 py-3 text-sm font-black text-white shadow-lg shadow-blue-600/20 transition-all duration-300 hover:bg-blue-700 hover:scale-[1.02] active:scale-[0.98]">
              Apply for Internship
            </Link>
          </div>
        </div>
      </nav>

      <section id="home" className="relative overflow-hidden px-5 pb-12 pt-14">
        <div className="mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-[0.85fr_1.15fr]">
          <div>
            <span className="inline-flex rounded-full bg-blue-50 px-4 py-2 text-xs font-black uppercase tracking-wide text-[#0F4CFF]">
              Internship Management Portal
            </span>
            <h1 className="mt-7 text-5xl font-black leading-tight tracking-tight text-slate-900 dark:text-white md:text-6xl">
              Launch Your Career <br />
              with <span className="text-[#FF6B00]">Industry-Driven</span> <br />
              <span className="text-[#0F4CFF] dark:text-blue-400">Internships</span>
            </h1>
            <p className="mt-6 max-w-2xl text-lg font-semibold leading-8 text-slate-600">
              Gain real-world experience, collaborate with mentors, complete live projects, track your progress, and earn verified certificates through the TalentBridge Internship Portal.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link to="/register" className="rounded-xl bg-[#0F4CFF] px-8 py-4 text-sm font-black text-white shadow-xl shadow-blue-600/20 transition-all duration-300 hover:bg-blue-700 hover:shadow-2xl hover:shadow-blue-600/30 hover:-translate-y-0.5 active:scale-[0.98]">
                Apply for Internship
              </Link>
              <a href="#internship-programs" className="rounded-xl border-2 border-[#0F4CFF]/30 px-8 py-4 text-sm font-black text-[#0F4CFF] dark:text-blue-400 dark:border-blue-500/30 transition-all duration-300 hover:bg-blue-50 hover:border-[#0F4CFF] hover:-translate-y-0.5 active:scale-[0.98]">
                Explore Programs
              </a>
            </div>
            <div className="mt-8 flex items-center gap-4">
              <div className="flex -space-x-3">
                {["P", "R", "A", "M", "S"].map((name) => (
                  <span key={name} className="flex h-11 w-11 items-center justify-center rounded-full border-4 border-white dark:border-[#07111f] bg-blue-100 dark:bg-blue-950/50 text-sm font-black text-[#0F4CFF] dark:text-blue-400">{name}</span>
                ))}
              </div>
              <p className="max-w-xs text-sm font-bold text-slate-600"><span className="text-[#0F4CFF] dark:text-blue-400">500+</span> students have already started their career journey with us</p>
            </div>
          </div>

          <div className="relative group">
            {/* Ambient Background Blur Glowing Blobs */}
            <div className="absolute -right-12 -bottom-12 h-64 w-64 rounded-full bg-fuchsia-100/70 blur-3xl transition-all duration-700 group-hover:scale-125 group-hover:bg-fuchsia-200/80 pointer-events-none" />
            <div className="absolute -left-12 -top-12 h-64 w-64 rounded-full bg-blue-100/70 blur-3xl transition-all duration-700 group-hover:scale-125 group-hover:bg-blue-200/80 pointer-events-none" />
            
            <div className="relative rounded-[2.5rem] border border-slate-100 bg-white p-5 shadow-2xl shadow-blue-950/10 transition-all duration-500 hover:-translate-y-2 hover:shadow-blue-950/20 hover:scale-[1.01] dark:bg-slate-900 dark:border-slate-800">
              <div className="grid min-h-[430px] overflow-hidden rounded-[2rem] border border-slate-100 bg-white lg:grid-cols-[130px_1fr]">
                <aside className="border-r border-slate-100 bg-slate-50/80 p-5">
                  <div className="mb-8 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 dark:bg-blue-950/50 text-[#0F4CFF] dark:text-blue-400"><Award size={20} /></div>
                  {["Dashboard", "Tasks", "Attendance", "Mentor", "Certificates", "Messages", "Settings"].map((item, index) => (
                    <div key={item} className={`mb-3 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-black ${index === 0 ? "bg-blue-100 dark:bg-blue-950/50 text-[#0F4CFF] dark:text-blue-400" : "text-slate-400 dark:text-slate-500"}`}>
                      <span className="h-2 w-2 rounded-full bg-current" />
                      {item}
                    </div>
                  ))}
                </aside>
                <div className="p-7">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-xl font-black text-slate-900 dark:text-white">Welcome back, Alex!</h2>
                      <p className="text-xs font-bold text-slate-400">Here is your internship overview</p>
                    </div>
                    <div className="h-11 w-11 rounded-full bg-slate-200 dark:bg-slate-700" />
                  </div>
                  <div className="mt-6 grid gap-4 md:grid-cols-4">
                    {[["Tasks Completed", "12/20"], ["Attendance", "92%"], ["Projects", "3"], ["Certificates", "1"]].map(([label, value]) => (
                      <div key={label} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                        <p className="text-[10px] font-black text-slate-400">{label}</p>
                        <p className="mt-2 text-xl font-black text-slate-900 dark:text-white">{value}</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-5 grid gap-5 md:grid-cols-[1.1fr_0.9fr]">
                    <div className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm">
                      <h3 className="font-black text-slate-900 dark:text-white">Progress Overview</h3>
                      <div className="mt-5 flex items-center gap-5">
                        <div className="flex h-24 w-24 items-center justify-center rounded-full border-[10px] border-blue-100 dark:border-blue-950 text-2xl font-black text-[#0F4CFF] dark:text-blue-400">75%</div>
                        <div className="flex-1">
                          <div className="h-2 rounded-full bg-slate-100"><div className="h-2 w-3/4 rounded-full bg-[#0F4CFF]" /></div>
                          <div className="mt-5 flex h-24 items-end gap-3">
                            {[30, 48, 42, 70, 62, 88].map((height, index) => <div key={index} className="flex-1 rounded-t-lg bg-[#0F4CFF]/80" style={{ height: `${height}%` }} />)}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="space-y-5">
                      <div className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm">
                        <h3 className="font-black text-slate-900 dark:text-white">Mentor Feedback</h3>
                        <p className="mt-5 text-4xl font-black text-slate-900 dark:text-white">4.8/5 <span className="text-sm text-[#FF6B00]">★★★★★</span></p>
                        <p className="mt-2 text-xs font-bold text-slate-400">Great work. Keep up the consistent performance.</p>
                      </div>
                      <div className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm">
                        <h3 className="font-black text-slate-900 dark:text-white">Recent Tasks</h3>
                        {["API Integration", "Database Design"].map((task) => <p key={task} className="mt-3 text-xs font-bold text-slate-500">{task}</p>)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="px-5 py-8">
        <div className="mx-auto grid max-w-7xl gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {stats.map(([Icon, value, label]) => (
            <div key={label} className="group flex items-center gap-5 rounded-2xl border border-slate-100 bg-white p-6 shadow-lg shadow-slate-200/50 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-[#0F4CFF] dark:text-blue-400 transition-transform duration-300 group-hover:scale-110"><Icon size={26} /></div>
              <div><p className="text-3xl font-black text-slate-900 dark:text-white">{value}</p><p className="text-sm font-bold text-slate-500">{label}</p></div>
            </div>
          ))}
        </div>
      </section>

      <section id="internship-programs" className="border-t border-slate-100 px-5 py-14">
        <div className="mx-auto max-w-7xl text-center">
          <h2 className="text-3xl font-black text-slate-900 dark:text-white">Powerful Features for <span className="text-[#0F4CFF] dark:text-blue-400">Everyone</span></h2>
          <p className="mt-2 text-sm font-bold text-slate-500">Everything you need to manage and grow your internship journey</p>
          <div className="mx-auto mt-8 grid max-w-6xl gap-8 text-left lg:grid-cols-3">
            {featureGroups.map(([title, color, items]) => (
              <div key={title} className="rounded-3xl bg-slate-50 p-8 transition-all duration-300 hover:shadow-lg hover:bg-slate-100/50">
                <h3 className={`text-xl font-black ${color}`}>{title}</h3>
                <div className="mt-6 space-y-5">
                  {items.map(([Icon, label, text]) => (
                    <div key={label} className="group flex gap-4 transition-transform duration-200 hover:translate-x-1">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#0F4CFF] transition-all duration-300 group-hover:bg-[#0F4CFF] group-hover:text-white"><Icon size={18} /></div>
                      <div><p className="font-black text-slate-850 dark:text-white">{label}</p><p className="text-xs font-semibold text-slate-500">{text}</p></div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="about-us" className="px-5 py-8 text-center">
        <h2 className="text-3xl font-black text-slate-900 dark:text-white">Your Internship Journey</h2>
        <p className="mt-2 text-sm font-bold text-slate-500">A simple process to build your successful career</p>
        <div className="relative mx-auto mt-10 max-w-7xl">
          {/* SVG Animated Wave Curve Overlay */}
          <div className="absolute top-0 left-[8.33%] right-[8.33%] hidden h-8 pointer-events-none xl:block z-0">
            <svg className="w-full h-full" viewBox="0 0 1000 32" fill="none" preserveAspectRatio="none">
              <path
                d="M 0 16 Q 100 0, 200 16 T 400 16 T 600 16 T 800 16 T 1000 16"
                stroke="#E2E8F0"
                strokeWidth="3"
                strokeLinecap="round"
                className="stroke-slate-200 dark:stroke-slate-700"
              />
              <path
                d="M 0 16 Q 100 0, 200 16 T 400 16 T 600 16 T 800 16 T 1000 16"
                stroke="#0F4CFF"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray="2000"
                strokeDashoffset="2000"
                className="animate-wave-draw"
              />
            </svg>
          </div>
          <div className="relative z-10 grid gap-5 md:grid-cols-3 xl:grid-cols-6">
            {journey.map(([Icon, title, text], index) => (
              <div key={title} className="group relative text-left transition-all duration-300 hover:-translate-y-1">
                <span className="relative z-10 flex h-8 w-8 items-center justify-center rounded-full bg-[#0F4CFF] text-xs font-black text-white">{index + 1}</span>
                <div className="mt-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-[#0F4CFF] dark:text-blue-400 transition-transform duration-300 group-hover:scale-110"><Icon size={24} /></div>
                <h3 className="mt-4 font-black text-slate-800 dark:text-white">{title}</h3>
                <p className="mt-1 text-xs font-semibold text-slate-500">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="services" className="px-5 py-12 text-center">
        <h2 className="text-3xl font-black text-slate-900 dark:text-white">Why Choose <span className="text-[#0F4CFF] dark:text-blue-400">TalentBridge?</span></h2>
        <p className="mt-2 text-sm font-bold text-slate-500">We are committed to your professional growth</p>
        <div className="mx-auto mt-8 grid max-w-7xl gap-5 sm:grid-cols-2 lg:grid-cols-6">
          {whyCards.map(([Icon, title, text]) => (
            <div key={title} className="group rounded-3xl bg-slate-50 p-7 transition-all duration-300 hover:-translate-y-1 hover:shadow-md hover:bg-slate-100/50">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-[#0F4CFF] dark:text-blue-400 transition-transform duration-300 group-hover:scale-110"><Icon size={24} /></div>
              <h3 className="mt-5 font-black text-slate-800 dark:text-white">{title}</h3>
              <p className="mt-3 text-xs font-semibold leading-5 text-slate-500">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="px-5 py-16 text-center bg-slate-50/50 dark:bg-slate-950/20">
        <h2 className="text-3xl font-black text-slate-900 dark:text-white">
          What Our <span className="text-[#0F4CFF] dark:text-blue-400">Interns</span> Say
        </h2>
        
        <div className="relative mx-auto mt-10 max-w-6xl px-12">
          {/* Left Arrow */}
          {reviews.length > 1 && (
            <button
              onClick={prevSlide}
              className="absolute left-0 top-1/2 -translate-y-1/2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-100 shadow-md text-slate-600 hover:text-[#0F4CFF] dark:bg-slate-900 dark:border-slate-800 dark:text-slate-400 hover:scale-105 active:scale-95 transition-all duration-200"
              aria-label="Previous Slide"
            >
              <ChevronLeft size={20} />
            </button>
          )}

          {/* Right Arrow */}
          {reviews.length > 1 && (
            <button
              onClick={nextSlide}
              className="absolute right-0 top-1/2 -translate-y-1/2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-100 shadow-md text-slate-600 hover:text-[#0F4CFF] dark:bg-slate-900 dark:border-slate-800 dark:text-slate-400 hover:scale-105 active:scale-95 transition-all duration-200"
              aria-label="Next Slide"
            >
              <ChevronRight size={20} />
            </button>
          )}

          {/* Carousel Cards Viewport */}
          <div className="grid gap-8 text-left sm:grid-cols-2 lg:grid-cols-3">
            {visibleReviews.map((rev, index) => (
              <div
                key={`${rev.name}-${index}`}
                className={`rounded-3xl border border-slate-100 bg-white p-7 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg dark:bg-slate-900 dark:border-slate-800 flex flex-col justify-between min-h-[220px] ${
                  index === 1 ? "hidden sm:flex" : index === 2 ? "hidden lg:flex" : "flex"
                }`}
              >
                <div>
                  <p className="text-[#FF6B00] text-sm tracking-wide">
                    {"★".repeat(rev.rating)}{"☆".repeat(5 - rev.rating)}
                  </p>
                  <p className="mt-4 text-xs font-bold leading-relaxed text-slate-600 dark:text-slate-300 italic">
                    "{rev.quote}"
                  </p>
                </div>
                <div className="mt-6 flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-50 dark:bg-blue-950 font-black text-[#0F4CFF] dark:text-blue-400 text-sm">
                    {rev.name ? rev.name[0].toUpperCase() : "I"}
                  </div>
                  <div className="overflow-hidden">
                    <p className="font-extrabold text-xs text-slate-800 dark:text-white truncate">{rev.name}</p>
                    <p className="text-[10px] font-extrabold text-slate-400 truncate">{rev.role}</p>
                    {rev.mentor && (
                      <p className="text-[9px] font-black text-blue-600 dark:text-blue-400 mt-1 uppercase tracking-wider truncate">
                        Mentored by: {rev.mentor}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>



      <section className="px-5 py-4">
        <div className="mx-auto grid max-w-7xl items-center gap-8 rounded-2xl bg-gradient-to-r from-[#0F4CFF] to-[#5142e8] px-10 py-8 text-white lg:grid-cols-[1fr_0.45fr]">
          <div>
            <h2 className="text-4xl font-black">Ready to Start Your Professional Journey?</h2>
            <p className="mt-3 text-lg font-semibold text-blue-100">Join thousands of students who are building their careers with TalentBridge</p>
            <div className="mt-7 flex flex-wrap gap-4">
              <Link to="/register" className="rounded-xl bg-white px-8 py-3 text-sm font-black text-[#0F4CFF] transition-all duration-300 hover:bg-blue-50 hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.98]">Apply Now</Link>
              <Link to="/login" className="rounded-xl border border-white/60 px-8 py-3 text-sm font-black text-white transition-all duration-300 hover:bg-white/10 hover:border-white hover:-translate-y-0.5 active:scale-[0.98]">Login to Portal</Link>
            </div>
          </div>
          <div className="hidden rounded-3xl bg-white/10 p-6 lg:block">
            <div className="mx-auto flex h-40 w-40 items-center justify-center rounded-full bg-white/15"><Zap size={72} /></div>
          </div>
        </div>
      </section>

      <footer id="contact" className="mt-8 rounded-t-2xl bg-[#081426] px-5 py-12 text-white">
        <div className="mx-auto grid max-w-7xl gap-10 md:grid-cols-5">
          <div>
            <MMSTLogo className="h-11 w-auto" variant="light" />
            <h4 className="mt-3 text-sm font-black text-white">TalentBridge</h4>
            <p className="mt-2 text-xs font-semibold leading-6 text-slate-300">TalentBridge is a modern internship management platform connecting students, mentors, and organizations for hands-on industry experience.</p>
          </div>
          <div><h3 className="font-black">Quick Links</h3><p className="mt-4 space-y-2 text-sm font-semibold text-slate-300">Home<br />About Us<br />Internship Programs<br />Services<br />Contact Us</p></div>
          <div><h3 className="font-black">Internship Programs</h3><p className="mt-4 space-y-2 text-sm font-semibold text-slate-300">Web Development<br />Mobile Development<br />UI/UX Design<br />Data Science<br />Digital Marketing</p></div>
          <div><h3 className="font-black">Support</h3><p className="mt-4 space-y-2 text-sm font-semibold text-slate-300">Help Center<br />Guidelines<br />Privacy Policy<br />Terms & Conditions<br />FAQ</p></div>
          <div>
            <h3 className="font-black">Contact Info</h3>
            <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-slate-300">
              <MapPin size={15} /> Hyderabad & Bengaluru
            </p>
            <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-slate-300">
              <Phone size={15} /> +91 9966500016
            </p>
            <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-slate-300">
              <Mail size={15} /> support@talentbridge.app
            </p>
          </div>
        </div>
        <p className="mx-auto mt-10 max-w-7xl border-t border-white/10 pt-6 text-center text-sm font-semibold text-slate-400">© 2026 TalentBridge. All rights reserved.</p>
      </footer>

      {/* ── Floating Action Buttons (bottom-right) ── */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">

        {/* WhatsApp Button */}
        <a
          href="https://wa.me/919032421581"
          target="_blank"
          rel="noopener noreferrer"
          title="Chat on WhatsApp"
          className="group relative flex h-14 w-14 items-center justify-center rounded-full shadow-lg shadow-green-500/40 transition-all duration-300 hover:scale-110 active:scale-95"
          style={{ background: "linear-gradient(135deg, #25D366 0%, #128C7E 100%)" }}
        >
          <svg viewBox="0 0 32 32" className="h-7 w-7 fill-white" xmlns="http://www.w3.org/2000/svg">
            <path d="M16.003 2.667C8.637 2.667 2.667 8.637 2.667 16c0 2.357.621 4.658 1.801 6.676L2.667 29.333l6.84-1.775A13.262 13.262 0 0 0 16.003 29.333C23.367 29.333 29.333 23.363 29.333 16S23.367 2.667 16.003 2.667zm0 2.4c5.865 0 10.933 5.071 10.933 10.933 0 5.863-5.068 10.933-10.933 10.933a10.9 10.9 0 0 1-5.549-1.515l-.397-.237-4.06 1.053 1.082-3.94-.261-.41A10.891 10.891 0 0 1 5.07 16c0-5.862 5.069-10.933 10.933-10.933zm-3.08 5.667c-.22 0-.577.082-.879.41-.302.327-1.154 1.126-1.154 2.746s1.182 3.186 1.346 3.407c.164.22 2.307 3.537 5.62 4.819 2.773 1.075 3.313.862 3.909.808.596-.054 1.924-.785 2.196-1.542.272-.757.272-1.406.19-1.542-.08-.136-.3-.217-.62-.38-.32-.163-1.924-.951-2.221-1.06-.3-.109-.516-.163-.734.163-.218.327-.846 1.06-1.037 1.277-.19.218-.38.245-.699.082-.32-.163-1.35-.497-2.573-1.587-.95-.848-1.591-1.895-1.779-2.215-.186-.32-.02-.494.14-.653.144-.143.32-.38.48-.57.163-.19.217-.327.327-.544.11-.218.055-.41-.027-.572-.082-.163-.717-1.78-.993-2.44-.245-.593-.502-.515-.697-.524l-.596-.01z"/>
          </svg>
          {/* Tooltip */}
          <span className="pointer-events-none absolute right-16 whitespace-nowrap rounded-xl bg-gray-900/90 px-3 py-1.5 text-xs font-bold text-white opacity-0 shadow-lg transition-all duration-200 group-hover:opacity-100">
            WhatsApp Us
          </span>
        </a>

        {/* Inquiry / Chat Button */}
        <button
          onClick={() => setChatOpen(true)}
          title="Send us an inquiry"
          className="group relative flex h-14 w-14 items-center justify-center rounded-full bg-[#0F4CFF] text-white shadow-lg shadow-blue-600/40 transition-all duration-300 hover:scale-110 hover:bg-blue-700 active:scale-95"
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6 fill-none stroke-white stroke-2" xmlns="http://www.w3.org/2000/svg" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
          {/* Tooltip */}
          <span className="pointer-events-none absolute right-16 whitespace-nowrap rounded-xl bg-gray-900/90 px-3 py-1.5 text-xs font-bold text-white opacity-0 shadow-lg transition-all duration-200 group-hover:opacity-100">
            Contact Us
          </span>
        </button>
      </div>

      {/* ── Inquiry Form Panel (slides in from top-right) ── */}
      {chatOpen && (
        <>
          {/* Dim Backdrop */}
          <div
            className="fixed inset-0 z-[55] bg-black/30 backdrop-blur-sm"
            onClick={handleCloseChat}
          />

          {/* Panel */}
          <div
            className="fixed top-4 right-4 z-[60] w-full max-w-[420px]"
            style={{ animation: "slideDownFadeIn 0.28s cubic-bezier(0.16,1,0.3,1) both" }}
          >
            <style>{`
              @keyframes slideDownFadeIn {
                from { opacity: 0; transform: translateY(-20px) scale(0.97); }
                to   { opacity: 1; transform: translateY(0)     scale(1);    }
              }
            `}</style>

            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl shadow-blue-950/20">

              {/* Header bar */}
              <div className="flex items-center justify-between bg-gradient-to-r from-[#0F4CFF] to-[#5142e8] px-6 py-4">
                <div>
                  <h2 className="text-[15px] font-black text-white tracking-tight">Get in Touch</h2>
                  <p className="mt-0.5 text-[11px] font-semibold text-blue-100">Fill in the form and we'll reach out soon</p>
                </div>
                <button
                  onClick={handleCloseChat}
                  aria-label="Close inquiry form"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-white transition hover:bg-white/35 active:scale-90"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4 stroke-white stroke-[2.5] fill-none" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 6L6 18M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Body */}
              <div className="px-6 py-5">
                {chatSubmitted ? (
                  /* Success state */
                  <div className="flex flex-col items-center gap-4 py-8 text-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
                      <svg viewBox="0 0 24 24" className="h-8 w-8 stroke-emerald-600 stroke-[2.5] fill-none" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 6L9 17l-5-5" />
                      </svg>
                    </div>
                    <h3 className="text-lg font-black text-slate-900 dark:text-white">Inquiry Submitted!</h3>
                    <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">Thank you for reaching out. Our team will contact you shortly.</p>
                    <button
                      onClick={handleCloseChat}
                      className="mt-2 rounded-xl bg-[#0F4CFF] px-7 py-2.5 text-sm font-black text-white shadow-md transition hover:bg-blue-700"
                    >
                      Close
                    </button>
                  </div>
                ) : (
                  /* Form state */
                  <form onSubmit={handleChatSubmit} className="space-y-4" noValidate>
                    {chatError && (
                      <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-600">
                        {chatError}
                      </div>
                    )}

                    {/* Name */}
                    <div>
                      <label className="mb-1.5 block text-xs font-black text-slate-700 dark:text-slate-300">
                        Full Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Ravi Kumar"
                        value={chatForm.name}
                        onChange={(e) => setChatForm((p) => ({ ...p, name: e.target.value }))}
                        className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800 outline-none placeholder:font-normal placeholder:text-slate-400 focus:border-[#0F4CFF] focus:bg-white focus:ring-2 focus:ring-blue-100 transition"
                      />
                    </div>

                    {/* Gmail */}
                    <div>
                      <label className="mb-1.5 block text-xs font-black text-slate-700 dark:text-slate-300">
                        Gmail Address <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="email"
                        required
                        placeholder="e.g. ravi@gmail.com"
                        value={chatForm.gmail}
                        onChange={(e) => setChatForm((p) => ({ ...p, gmail: e.target.value }))}
                        className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800 outline-none placeholder:font-normal placeholder:text-slate-400 focus:border-[#0F4CFF] focus:bg-white focus:ring-2 focus:ring-blue-100 transition"
                      />
                    </div>

                    {/* Phone */}
                    <div>
                      <label className="mb-1.5 block text-xs font-black text-slate-700 dark:text-slate-300">
                        Phone Number <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="tel"
                        required
                        maxLength={10}
                        placeholder="10-digit mobile number"
                        value={chatForm.phone}
                        onChange={(e) => setChatForm((p) => ({ ...p, phone: e.target.value.replace(/\D/g, "").slice(0, 10) }))}
                        className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800 outline-none placeholder:font-normal placeholder:text-slate-400 focus:border-[#0F4CFF] focus:bg-white focus:ring-2 focus:ring-blue-100 transition"
                      />
                    </div>

                    {/* Reason */}
                    <div>
                      <label className="mb-1.5 block text-xs font-black text-slate-700 dark:text-slate-300">
                        Reason / Message <span className="text-red-500">*</span>
                      </label>
                      <textarea
                        required
                        rows={3}
                        placeholder="Briefly describe the reason for your inquiry..."
                        value={chatForm.reason}
                        onChange={(e) => setChatForm((p) => ({ ...p, reason: e.target.value }))}
                        className="w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800 outline-none placeholder:font-normal placeholder:text-slate-400 focus:border-[#0F4CFF] focus:bg-white focus:ring-2 focus:ring-blue-100 transition"
                      />
                    </div>

                    {/* Actions */}
                    <div className="flex gap-3 pt-1">
                      <button
                        type="button"
                        onClick={handleCloseChat}
                        className="flex-1 rounded-xl border border-slate-200 py-3 text-xs font-black text-slate-600 dark:text-slate-350 transition hover:bg-slate-50 active:scale-[0.98]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={chatLoading}
                        className="flex-1 rounded-xl bg-[#0F4CFF] py-3 text-xs font-black text-white shadow-md shadow-blue-600/20 transition hover:bg-blue-700 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {chatLoading ? "Sending..." : "Send Inquiry"}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </main>
  );
};

export default LandingPage;
