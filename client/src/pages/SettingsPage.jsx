import { useCallback, useEffect, useState } from "react";
import { Globe2, Save } from "lucide-react";
import Toast from "../components/Toast.jsx";
import { useAsyncData } from "../hooks/useAsyncData.js";
import { portalService } from "../services/portalService.js";

const SettingsPage = () => {
  const [toast, setToast] = useState("");
  const [showLandingPage, setShowLandingPage] = useState(true);
  const [saving, setSaving] = useState(false);
  const loadConfig = useCallback(async () => (await portalService.websiteConfig()).data.config, []);
  const { data: config, loading, error, reload } = useAsyncData(loadConfig, null);

  useEffect(() => {
    if (config) {
      setShowLandingPage(Boolean(config.showLandingPage));
    }
  }, [config]);

  const updateLandingPage = async () => {
    setSaving(true);
    try {
      await portalService.updateWebsiteConfig({ showLandingPage });
      localStorage.setItem("mindmerge_show_landing_page", JSON.stringify(showLandingPage));
      setToast("Website configuration updated.");
      reload();
    } catch (apiError) {
      setToast(apiError.response?.data?.message || "Unable to update website configuration.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="space-y-6 px-6 py-8">
      <Toast message={toast || error} type={error ? "error" : "info"} />
      <section>
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-blue">Settings</p>
        <h1 className="mt-2 text-3xl font-bold text-brand-navy dark:text-white">Website Configuration</h1>
      </section>

      <section className="max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-brand-blue dark:bg-blue-950/40">
            <Globe2 size={22} />
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-black text-slate-900 dark:text-white">Landing Page Before Login</h2>
            <p className="mt-2 text-sm font-semibold leading-6 text-slate-500 dark:text-slate-300">
              Enable the marketing website before login, or disable it to send visitors directly to the login page.
            </p>

            {loading ? (
              <p className="mt-5 text-sm font-semibold text-slate-400">Loading website configuration...</p>
            ) : (
              <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <span>
                    <span className="block text-sm font-black text-slate-800 dark:text-slate-100">Show Landing Page Before Login</span>
                    <span className="mt-1 block text-xs font-semibold text-slate-500">
                      {showLandingPage ? "ON: Visitors see the landing page first." : "OFF: Visitors go directly to login."}
                    </span>
                  </span>

                  <div className="grid grid-cols-2 rounded-full border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                    <button
                      type="button"
                      onClick={() => setShowLandingPage(true)}
                      className={`rounded-full px-5 py-2 text-xs font-black transition ${
                        showLandingPage ? "bg-brand-blue text-white shadow-sm" : "text-slate-500 hover:text-slate-900 dark:text-slate-300"
                      }`}
                    >
                      ON
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowLandingPage(false)}
                      className={`rounded-full px-5 py-2 text-xs font-black transition ${
                        !showLandingPage ? "bg-slate-900 text-white shadow-sm dark:bg-white dark:text-slate-950" : "text-slate-500 hover:text-slate-900 dark:text-slate-300"
                      }`}
                    >
                      OFF
                    </button>
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={updateLandingPage}
              disabled={loading || saving}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-brand-blue px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
            >
              <Save size={16} />
              {saving ? "Saving..." : "Save Configuration"}
            </button>
          </div>
        </div>
      </section>
    </main>
  );
};

export default SettingsPage;
