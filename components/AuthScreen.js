"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useApp, uid } from "../lib/Provider";

function normalizePhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.startsWith("94") && digits.length === 11) return "0" + digits.slice(2);
  return digits;
}

export default function AuthScreen({ defaultMode = "login" }) {
  const { S, update, login, me, ready, lang, toggleLang } = useApp();
  const router = useRouter();
  const isSi = lang === "si";

  const [mode, setMode] = useState(defaultMode); // "login" | "signup"
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [grade, setGrade] = useState(5);
  const [adminPass, setAdminPass] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const [logoTaps, setLogoTaps] = useState(0);
  const [secretAdminMode, setSecretAdminMode] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("mode") === "reg" || params.get("mode") === "signup") {
        setMode("signup");
      }
      if (params.get("role") === "admin") {
        setMode("login");
        setPhone("admin");
        setSecretAdminMode(true);
      }
    }
  }, []);

  useEffect(() => {
    if (!ready || !me) return;
    router.replace(me.admin ? "/admin" : "/dashboard");
  }, [ready, me, router]);

  if (!ready || me) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#7a1c24",
          color: "#ffffff",
          fontFamily: "'Figtree', 'Noto Sans Sinhala', sans-serif",
          fontWeight: 700,
        }}
      >
        {isSi ? "පූරණය වෙමින්..." : "Loading..."}
      </div>
    );
  }

  const isAdminIdentifier = phone.trim().toLowerCase() === "admin";

  const handleSubmit = (e) => {
    e.preventDefault();
    setErr("");

    const rawPhone = phone.trim();
    const normPhone = normalizePhone(rawPhone);

    if (mode === "signup") {
      if (!name.trim() || normPhone.length < 9) {
        return setErr(
          isSi
            ? "කරුණාකර දරුවාගේ නම සහ නිවැරදි දුරකථන අංකය ඇතුළත් කරන්න."
            : "Please enter student name and a valid phone number."
        );
      }

      const exists = S.users.some(
        (u) => !u.admin && normalizePhone(u.phone) === normPhone
      );
      if (exists) {
        return setErr(
          isSi
            ? "මෙම දුරකථන අංකය දැනටමත් ලියාපදිංචි වී ඇත. Login වන්න."
            : "This phone number is already registered. Please login."
        );
      }

      const newUser = {
        id: uid(),
        name: name.trim(),
        phone: normPhone,
        pass: "1234",
        grade: Number(grade) || 5,
        admin: false,
      };

      update((s) => {
        s.users.push(newUser);
      });
      login(newUser.id);
      setLoading(true);
      router.push("/dashboard");
      return;
    }

    // Login Flow
    if (!rawPhone) {
      return setErr(
        isSi
          ? "කරුණාකර ඔබගේ දුරකථන අංකය ඇතුළත් කරන්න."
          : "Please enter your phone number."
      );
    }

    // Admin login support
    if (isAdminIdentifier) {
      const matchedAdmin =
        (adminPass === "admin123" &&
          (S.users.find((u) => u.admin) || { id: "admin", admin: true })) ||
        S.users.find(
          (u) =>
            u.admin &&
            (u.phone?.toLowerCase() === "admin" || u.id?.toLowerCase() === "admin") &&
            u.pass === adminPass
        );

      if (!matchedAdmin) {
        return setErr(
          isSi
            ? "පාලක මුරපදය (Admin Password) වැරදියි."
            : "Invalid admin password."
        );
      }
      login(matchedAdmin.id);
      setLoading(true);
      router.push("/admin");
      return;
    }

    if (normPhone.length < 9) {
      return setErr(
        isSi
          ? "කරුණාකර වලංගු දුරකථන අංකයක් ඇතුළත් කරන්න (උදා: 071 234 5678)."
          : "Please enter a valid phone number (e.g. 07X XXX XXXX)."
      );
    }

    const foundUser = S.users.find(
      (u) => normalizePhone(u.phone) === normPhone || u.phone?.trim() === rawPhone
    );

    if (!foundUser) {
      return setErr(
        isSi
          ? "මෙම දුරකථන අංකය ලියාපදිංචි වී නැත. කරුණාකර Sign Up වන්න."
          : "Phone number not found. Please Sign Up first."
      );
    }

    login(foundUser.id);
    setLoading(true);
    router.push(foundUser.admin ? "/admin" : "/dashboard");
  };

  const whatsappUrl = `https://wa.me/${(S.set?.hotline || "94705771778").replace(/\D/g, "")}`;

  return (
    <div className="pdh-auth-shell">
      {/* Left / Top Maroon Hero Panel */}
      <section className="pdh-auth-hero">
        <div className="pdh-bubble pdh-bubble-lg" aria-hidden="true" />
        <div className="pdh-bubble pdh-bubble-sm" aria-hidden="true" />
        <div className="pdh-bubble pdh-bubble-bl" aria-hidden="true" />

        <div className="pdh-auth-hero-top">
          <button
            type="button"
            className="pdh-lang-chip"
            onClick={toggleLang}
          >
            {isSi ? "English" : "සිංහල"}
          </button>
        </div>

        {/* Centered Circular Logo with Flickering Oil Lamp Flame */}
        <div className="pdh-hero-emblem-wrap">
          <div className="pdh-lamp-halo" aria-hidden="true" />
          <div className="pdh-flame-wrap" aria-hidden="true">
            <svg className="pdh-flame-svg" viewBox="0 0 40 56" fill="none">
              <defs>
                <radialGradient id="flameOuter" cx="50%" cy="68%" r="55%">
                  <stop offset="0%" stopColor="#fff7cc" />
                  <stop offset="45%" stopColor="#fbbf24" />
                  <stop offset="85%" stopColor="#ea580c" />
                  <stop offset="100%" stopColor="rgba(234,88,12,0)" />
                </radialGradient>
                <radialGradient id="flameInner" cx="50%" cy="72%" r="45%">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="70%" stopColor="#fde68a" />
                  <stop offset="100%" stopColor="#f59e0b" />
                </radialGradient>
              </defs>
              <path
                d="M20 3 C25 14, 34 24, 34 36 C34 45.5, 27.7 52, 20 52 C12.3 52, 6 45.5, 6 36 C6 24, 15 14, 20 3 Z"
                fill="url(#flameOuter)"
              />
              <path
                d="M20 17 C23 24, 27 30, 27 37 C27 42.5, 23.9 46.5, 20 46.5 C16.1 46.5, 13 42.5, 13 37 C13 30, 17 24, 20 17 Z"
                fill="url(#flameInner)"
              />
            </svg>
          </div>
          <div
            className="pdh-hero-circle-logo"
            onClick={() => {
              const next = logoTaps + 1;
              if (next >= 5) {
                setLogoTaps(0);
                setMode("login");
                setPhone("admin");
                setSecretAdminMode(true);
                setErr("");
              } else {
                setLogoTaps(next);
              }
            }}
          >
            <img src={S.set?.logo || "/logo.jpg"} alt="පහ දිනන හපන්නු" />
          </div>
        </div>

        <div className="pdh-auth-hero-copy">
          <h1>{isSi ? "සාදරයෙන් පිළිගනිමු!" : "Welcome back!"}</h1>
          <p>
            {isSi
              ? "සජීවී පන්තිවලට සම්බන්ධ වන්න, වීඩියෝ නරඹන්න සහ ඔබගේ PDF පේපර්ස් ලබාගන්න."
              : "Join your live class, watch videos and download your notes."}
          </p>
        </div>
      </section>

      {/* Right / Bottom White Form Panel */}
      <section className="pdh-auth-panel">
        <div className="pdh-auth-card">
          {/* Brand Logo + Title */}
          <div className="pdh-brand-lockup">
            <div
              className="pdh-brand-badge"
              onClick={() => {
                const next = logoTaps + 1;
                if (next >= 5) {
                  setLogoTaps(0);
                  setMode("login");
                  setPhone("admin");
                  setSecretAdminMode(true);
                  setErr("");
                } else {
                  setLogoTaps(next);
                }
              }}
            >
              <img src={S.set?.logo || "/logo.jpg"} alt="පහ දිනන හපන්නු" />
            </div>
            <div className="pdh-brand-title">
              {isSi ? "පහ දිනන හපන්නු" : "Paha Dinana Hapannu"}
            </div>
          </div>

          {/* Login / Sign Up Switcher */}
          <div className="pdh-auth-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              className={`pdh-auth-tab ${mode === "login" ? "active" : ""}`}
              onClick={() => {
                setMode("login");
                setErr("");
              }}
            >
              {isSi ? "Login වන්න" : "Login"}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signup"}
              className={`pdh-auth-tab ${mode === "signup" ? "active" : ""}`}
              onClick={() => {
                setMode("signup");
                setErr("");
              }}
            >
              {isSi ? "Sign Up වන්න" : "Sign Up"}
            </button>
          </div>

          <form onSubmit={handleSubmit} className="pdh-auth-form">
            {mode === "signup" && (
              <>
                <div className="pdh-field">
                  <label htmlFor="pdh-name">
                    {isSi ? "දරුවාගේ නම" : "Student Name"}
                  </label>
                  <input
                    id="pdh-name"
                    type="text"
                    placeholder={isSi ? "උදා: කවිඳු පෙරේරා" : "Enter student name"}
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (err) setErr("");
                    }}
                    required
                  />
                </div>

                <div className="pdh-field">
                  <label>{isSi ? "ශ්‍රේණිය තෝරන්න" : "Select Grade"}</label>
                  <div className="pdh-grade-pills">
                    {[5, 4, 3].map((g) => (
                      <button
                        key={g}
                        type="button"
                        className={`pdh-grade-pill ${Number(grade) === g ? "active" : ""}`}
                        onClick={() => setGrade(g)}
                      >
                        {isSi ? `${g} ශ්‍රේණිය` : `Grade ${g}`}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div className="pdh-field">
              <label htmlFor="pdh-phone">
                {isSi ? "දුරකථන අංකය" : "Phone Number"}
              </label>
              <input
                id="pdh-phone"
                type={mode === "login" ? "text" : "tel"}
                inputMode={mode === "login" ? "text" : "tel"}
                placeholder="07X XXX XXXX"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (err) setErr("");
                }}
                autoComplete="tel"
              />
            </div>

            {mode === "login" && (isAdminIdentifier || secretAdminMode) && (
              <div className="pdh-field">
                <label htmlFor="pdh-admin-pass">
                  {isSi ? "පාලක මුරපදය (Admin Password)" : "Admin Password"}
                </label>
                <input
                  id="pdh-admin-pass"
                  type="password"
                  placeholder="••••••••"
                  value={adminPass}
                  onChange={(e) => {
                    setAdminPass(e.target.value);
                    if (err) setErr("");
                  }}
                />
              </div>
            )}

            {err && <div className="pdh-auth-error">{err}</div>}

            <button
              type="submit"
              className="pdh-btn-maroon-full"
              disabled={loading}
            >
              {loading
                ? isSi
                  ? "පූරණය වෙමින්..."
                  : "Please wait..."
                : mode === "login"
                ? isSi
                  ? "Login"
                  : "Login"
                : isSi
                ? "Sign Up"
                : "Sign Up"}
            </button>
          </form>

          <div className="pdh-auth-footer">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="pdh-help-link"
            >
              {isSi ? "උදව් අවශ්‍යද? (Need help?)" : "Need help?"}
            </a>
            <button
              type="button"
              className="pdh-install-text-btn"
              onClick={() => window.dispatchEvent(new Event("pwa-open-install"))}
            >
              📲 {isSi ? "App එක Phone එකට ගන්න" : "Install Phone App"}
            </button>
          </div>
        </div>
      </section>

      <style jsx>{`
        .pdh-auth-shell {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          background: #ffffff;
          font-family: "Figtree", "Noto Sans Sinhala", sans-serif;
        }
        .pdh-auth-shell :global(h1),
        .pdh-auth-shell :global(h2),
        .pdh-auth-shell :global(h3) {
          font-family: "Figtree", "Noto Sans Sinhala", sans-serif;
          color: inherit;
        }
        .pdh-auth-hero {
          position: relative;
          overflow: hidden;
          background: #7a1c24;
          color: #ffffff;
          padding: 20px 24px 36px;
          min-height: 230px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
        }
        .pdh-bubble {
          position: absolute;
          border-radius: 9999px;
          background: rgba(255, 255, 255, 0.08);
          pointer-events: none;
        }
        .pdh-bubble-lg {
          width: 240px;
          height: 240px;
          top: -70px;
          right: -50px;
        }
        .pdh-bubble-sm {
          width: 110px;
          height: 110px;
          top: 90px;
          right: 65px;
          background: rgba(255, 255, 255, 0.11);
        }
        .pdh-bubble-bl {
          width: 180px;
          height: 180px;
          bottom: -85px;
          left: -55px;
          display: none;
        }
        .pdh-auth-hero-top {
          position: relative;
          z-index: 2;
          display: flex;
          justify-content: flex-end;
        }
        .pdh-lang-chip {
          background: rgba(255, 255, 255, 0.14);
          color: #ffffff;
          border: 1px solid rgba(255, 255, 255, 0.25);
          border-radius: 9999px;
          padding: 5px 14px;
          font-size: 0.78rem;
          font-weight: 600;
          cursor: pointer;
        }
        .pdh-auth-hero-copy {
          position: relative;
          z-index: 2;
          margin-top: 16px;
          max-width: 420px;
          text-align: center;
          align-self: center;
        }
        .pdh-hero-emblem-wrap {
          position: relative;
          z-index: 2;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          margin: 14px auto 4px;
        }
        .pdh-lamp-halo {
          position: absolute;
          top: 50%;
          left: 50%;
          width: 150px;
          height: 150px;
          transform: translate(-50%, -44%);
          border-radius: 9999px;
          background: radial-gradient(
            circle,
            rgba(253, 224, 71, 0.42) 0%,
            rgba(245, 158, 11, 0.22) 45%,
            rgba(245, 158, 11, 0) 72%
          );
          animation: lampGlow 2.4s ease-in-out infinite;
          pointer-events: none;
        }
        .pdh-flame-wrap {
          position: relative;
          z-index: 3;
          width: 34px;
          height: 44px;
          margin-bottom: -10px;
          transform-origin: 50% 90%;
          animation: pahanaFlicker 2.6s ease-in-out infinite;
          filter: drop-shadow(0 0 10px rgba(251, 191, 36, 0.85));
          pointer-events: none;
        }
        .pdh-flame-svg {
          width: 100%;
          height: 100%;
          display: block;
        }
        .pdh-hero-circle-logo {
          position: relative;
          z-index: 2;
          width: 96px;
          height: 96px;
          border-radius: 9999px;
          overflow: hidden;
          border: 3px solid rgba(253, 224, 71, 0.78);
          background: #ffffff;
          box-shadow: 0 10px 28px rgba(0, 0, 0, 0.35), 0 0 22px rgba(251, 191, 36, 0.4);
        }
        .pdh-hero-circle-logo img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          border-radius: 9999px;
        }
        @keyframes pahanaFlicker {
          0% {
            transform: rotate(-5deg) scale(1, 0.96);
          }
          25% {
            transform: rotate(4deg) scale(0.95, 1.06);
          }
          50% {
            transform: rotate(-3.5deg) scale(1.03, 1.01);
          }
          75% {
            transform: rotate(5.5deg) scale(0.97, 1.08);
          }
          100% {
            transform: rotate(-5deg) scale(1, 0.96);
          }
        }
        @keyframes lampGlow {
          0%, 100% {
            opacity: 0.78;
            transform: translate(-50%, -44%) scale(0.96);
          }
          50% {
            opacity: 1;
            transform: translate(-50%, -44%) scale(1.1);
          }
        }
        .pdh-auth-hero-copy h1 {
          margin: 0 0 8px;
          font-size: 2rem;
          font-weight: 800;
          line-height: 1.15;
          letter-spacing: -0.02em;
        }
        .pdh-auth-hero-copy p {
          margin: 0;
          font-size: 0.96rem;
          line-height: 1.5;
          color: rgba(255, 255, 255, 0.88);
        }
        .pdh-auth-panel {
          flex: 1;
          background: #ffffff;
          display: flex;
          align-items: flex-start;
          justify-content: center;
          padding: 32px 24px 40px;
        }
        .pdh-auth-card {
          width: 100%;
          max-width: 380px;
        }
        .pdh-brand-lockup {
          display: flex;
          flex-direction: row;
          align-items: center;
          justify-content: center;
          gap: 12px;
          margin-bottom: 24px;
        }
        .pdh-brand-badge {
          width: 54px;
          height: 54px;
          border-radius: 9999px;
          overflow: hidden;
          background: #7a1c24;
          border: 2px solid #7a1c24;
          flex-shrink: 0;
          box-shadow: 0 6px 16px rgba(122, 28, 36, 0.18);
        }
        .pdh-brand-badge img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }
        .pdh-brand-title {
          font-size: 1.25rem;
          font-weight: 800;
          color: #7a1c24;
          letter-spacing: -0.01em;
        }
        .pdh-auth-tabs {
          display: grid;
          grid-template-columns: 1fr 1fr;
          background: #fbf2f3;
          border: 1px solid #eedadf;
          border-radius: 12px;
          padding: 4px;
          margin-bottom: 20px;
        }
        .pdh-auth-tab {
          border: none;
          background: transparent;
          color: #6e6568;
          font-weight: 700;
          font-size: 0.9rem;
          padding: 9px 12px;
          border-radius: 9px;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .pdh-auth-tab.active {
          background: #7a1c24;
          color: #ffffff;
          box-shadow: 0 2px 8px rgba(122, 28, 36, 0.25);
        }
        .pdh-auth-form {
          display: flex;
          flex-direction: column;
          gap: 15px;
        }
        .pdh-field {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .pdh-field label {
          font-size: 0.85rem;
          font-weight: 700;
          color: #272224;
        }
        .pdh-field input {
          width: 100%;
          padding: 13px 15px;
          border-radius: 12px;
          border: 1.5px solid #e5d2d6;
          background: #ffffff;
          color: #1e1b1c;
          font-size: 1rem;
          outline: none;
          transition: border-color 0.15s ease, box-shadow 0.15s ease;
        }
        .pdh-field input::placeholder {
          color: #9e9497;
        }
        .pdh-field input:focus {
          border-color: #7a1c24;
          box-shadow: 0 0 0 3px rgba(122, 28, 36, 0.1);
        }
        .pdh-grade-pills {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 8px;
        }
        .pdh-grade-pill {
          padding: 10px 8px;
          border-radius: 10px;
          border: 1.5px solid #e5d2d6;
          background: #ffffff;
          color: #4b4245;
          font-size: 0.85rem;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .pdh-grade-pill.active {
          border-color: #7a1c24;
          background: #fbf2f3;
          color: #7a1c24;
        }
        .pdh-auth-error {
          background: #fef2f2;
          color: #991b1b;
          border: 1px solid #fecaca;
          border-radius: 10px;
          padding: 10px 12px;
          font-size: 0.85rem;
          font-weight: 600;
        }
        .pdh-btn-maroon-full {
          width: 100%;
          padding: 14px 20px;
          border-radius: 12px;
          border: none;
          background: #7a1c24;
          color: #ffffff;
          font-size: 1rem;
          font-weight: 700;
          cursor: pointer;
          margin-top: 4px;
          transition: background 0.15s ease, transform 0.1s ease;
        }
        .pdh-btn-maroon-full:hover {
          background: #63151c;
        }
        .pdh-btn-maroon-full:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }
        .pdh-auth-footer {
          margin-top: 22px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 12px;
        }
        .pdh-help-link {
          color: #7a1c24;
          font-size: 0.88rem;
          font-weight: 600;
          text-decoration: underline;
        }
        .pdh-install-text-btn {
          background: #fbf2f3;
          color: #7a1c24;
          border: 1px solid #eedadf;
          border-radius: 9999px;
          padding: 7px 14px;
          font-size: 0.8rem;
          font-weight: 700;
          cursor: pointer;
        }

        @media (min-width: 768px) {
          .pdh-auth-shell {
            flex-direction: row;
          }
          .pdh-auth-hero {
            width: 50%;
            min-height: 100vh;
            padding: 32px 48px 56px;
          }
          .pdh-bubble-lg {
            width: 340px;
            height: 340px;
            top: -80px;
            right: -70px;
          }
          .pdh-bubble-sm {
            width: 140px;
            height: 140px;
            top: 150px;
            right: 85px;
          }
          .pdh-bubble-bl {
            display: block;
          }
          .pdh-auth-hero-copy h1 {
            font-size: 2.6rem;
          }
          .pdh-auth-hero-copy p {
            font-size: 1.05rem;
          }
          .pdh-auth-panel {
            width: 50%;
            align-items: center;
            padding: 48px;
          }
          .pdh-brand-lockup {
            flex-direction: column;
            gap: 10px;
          }
          .pdh-hero-circle-logo {
            width: 132px;
            height: 132px;
          }
          .pdh-lamp-halo {
            width: 210px;
            height: 210px;
          }
          .pdh-flame-wrap {
            width: 40px;
            height: 54px;
            margin-bottom: -12px;
          }
          .pdh-brand-badge {
            width: 64px;
            height: 64px;
            border-radius: 9999px;
          }
        }
      `}</style>
    </div>
  );
}
