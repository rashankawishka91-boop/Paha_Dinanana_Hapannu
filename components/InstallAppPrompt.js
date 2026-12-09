"use client";
import { useEffect, useState } from "react";
import { useApp } from "../lib/Provider";

const DISMISS_KEY = "paha_dinana_pwa_dismissed_v1";

export default function InstallAppPrompt() {
  const { lang } = useApp();
  const isSi = lang === "si";

  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [showBanner, setShowBanner] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Register service worker for PWA installability
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
    if (standalone) {
      setIsInstalled(true);
      return;
    }

    const ua = window.navigator.userAgent || "";
    const iosDevice = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
    setIsIos(iosDevice);

    const dismissed = localStorage.getItem(DISMISS_KEY) === "1";

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      window.__pwaInstallPrompt = e;
      setDeferredPrompt(e);
      if (!dismissed) setShowBanner(true);
      window.dispatchEvent(new Event("pwa-install-state"));
    };

    const handleInstalled = () => {
      window.__pwaInstallPrompt = null;
      setDeferredPrompt(null);
      setIsInstalled(true);
      setShowBanner(false);
      setShowGuideModal(false);
      window.dispatchEvent(new Event("pwa-install-state"));
    };

    const handleOpenInstall = async () => {
      const promptEvent = window.__pwaInstallPrompt || deferredPrompt;
      if (promptEvent) {
        promptEvent.prompt();
        const choice = await promptEvent.userChoice.catch(() => null);
        if (choice && choice.outcome === "accepted") {
          handleInstalled();
        }
        window.__pwaInstallPrompt = null;
        setDeferredPrompt(null);
      } else {
        setShowGuideModal(true);
      }
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    window.addEventListener("pwa-open-install", handleOpenInstall);

    // Show gentle banner on iOS Safari or mobile browsers if not dismissed
    let timer = null;
    if (!dismissed && (iosDevice || /Android|Mobile/i.test(ua))) {
      timer = setTimeout(() => {
        setShowBanner(true);
      }, 2500);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
      window.removeEventListener("pwa-open-install", handleOpenInstall);
      if (timer) clearTimeout(timer);
    };
  }, [deferredPrompt]);

  const handleInstallClick = async () => {
    const promptEvent = window.__pwaInstallPrompt || deferredPrompt;
    if (promptEvent) {
      promptEvent.prompt();
      const choice = await promptEvent.userChoice.catch(() => null);
      if (choice && choice.outcome === "accepted") {
        setIsInstalled(true);
        setShowBanner(false);
      }
      window.__pwaInstallPrompt = null;
      setDeferredPrompt(null);
    } else {
      setShowGuideModal(true);
    }
  };

  const handleDismiss = () => {
    setShowBanner(false);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {}
  };

  if (isInstalled) return null;

  return (
    <>
      {showBanner && (
        <div
          role="dialog"
          aria-label={isSi ? "App Install කරන්න" : "Install App"}
          style={{
            position: "fixed",
            bottom: "18px",
            left: "18px",
            zIndex: 950,
            maxWidth: "340px",
            width: "calc(100vw - 96px)",
            background: "linear-gradient(135deg, #0f172a 0%, #1e293b 100%)",
            color: "#f8fafc",
            border: "1px solid rgba(245, 158, 11, 0.55)",
            borderRadius: "16px",
            padding: "12px 14px",
            boxShadow: "0 14px 36px rgba(0, 0, 0, 0.45)",
            display: "flex",
            alignItems: "center",
            gap: "12px",
          }}
        >
          <img
            src="/icon-192.png"
            alt="App Icon"
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "10px",
              flexShrink: 0,
              border: "1px solid rgba(245,158,11,0.4)",
            }}
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: "0.9rem", color: "#fbbf24" }}>
              {isSi ? "පහ දිනන හපන්නු App" : "Paha Dinana Hapannu App"}
            </div>
            <div style={{ fontSize: "0.78rem", color: "#cbd5e1", lineHeight: 1.35, marginTop: "2px" }}>
              {isSi
                ? "Phone එකේ Home Screen එකට App එකක් ලෙස Install කරගන්න."
                : "Install on your phone home screen for quick access."}
            </div>
            <div style={{ display: "flex", gap: "8px", marginTop: "8px" }}>
              <button
                type="button"
                onClick={handleInstallClick}
                style={{
                  background: "linear-gradient(135deg, #f59e0b, #d97706)",
                  color: "#0f172a",
                  border: "none",
                  borderRadius: "8px",
                  padding: "6px 12px",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {isSi ? "📲 Install කරන්න" : "📲 Install App"}
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                style={{
                  background: "transparent",
                  color: "#94a3b8",
                  border: "1px solid rgba(148,163,184,0.3)",
                  borderRadius: "8px",
                  padding: "6px 10px",
                  fontSize: "0.76rem",
                  cursor: "pointer",
                }}
              >
                {isSi ? "පසුව" : "Later"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showGuideModal && (
        <div
          onClick={() => setShowGuideModal(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1100,
            background: "rgba(2, 6, 23, 0.72)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#0f172a",
              color: "#f8fafc",
              border: "1px solid rgba(245, 158, 11, 0.5)",
              borderRadius: "18px",
              maxWidth: "400px",
              width: "100%",
              padding: "20px",
              boxShadow: "0 20px 50px rgba(0, 0, 0, 0.6)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "12px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <img src="/icon-192.png" alt="App" style={{ width: "36px", height: "36px", borderRadius: "8px" }} />
                <h3 style={{ margin: 0, fontSize: "1.05rem", color: "#fbbf24" }}>
                  {isSi ? "Phone එකට App එක Install කරන ආකාරය" : "How to Install as Phone App"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#94a3b8",
                  fontSize: "1.2rem",
                  cursor: "pointer",
                }}
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            {isIos ? (
              <ol style={{ paddingLeft: "18px", margin: "0 0 16px", fontSize: "0.9rem", lineHeight: 1.65, color: "#e2e8f0" }}>
                <li>
                  {isSi
                    ? "Safari browser එකේ පහළ ඇති Share (⬆️) බොත්තම ඔබන්න."
                    : "Tap the Share (⬆️) button at the bottom of Safari."}
                </li>
                <li>
                  {isSi
                    ? '"Add to Home Screen" තෝරා "Add" ඔබන්න.'
                    : 'Scroll down, tap "Add to Home Screen", then tap "Add".'}
                </li>
              </ol>
            ) : (
              <ol style={{ paddingLeft: "18px", margin: "0 0 16px", fontSize: "0.9rem", lineHeight: 1.65, color: "#e2e8f0" }}>
                <li>
                  {isSi
                    ? "Chrome browser එකේ ඉහළ දකුණු කෙළවරේ ඇති තිත් 3 (⋮) මෙනුව ඔබන්න."
                    : "Tap the three-dot menu (⋮) at the top-right of Chrome."}
                </li>
                <li>
                  {isSi
                    ? '"Install app" හෝ "Add to Home screen" තෝරා Install ඔබන්න.'
                    : 'Select "Install app" or "Add to Home screen" and confirm.'}
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              style={{
                width: "100%",
                background: "linear-gradient(135deg, #f59e0b, #d97706)",
                color: "#0f172a",
                border: "none",
                borderRadius: "10px",
                padding: "10px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {isSi ? "හරි, තේරුණා" : "Got it"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
