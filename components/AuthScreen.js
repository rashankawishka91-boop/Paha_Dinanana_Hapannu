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
  const [heroSlide, setHeroSlide] = useState(0);

  // SMS OTP verification states
  const [otpStep, setOtpStep] = useState("form"); // "form" | "otp"
  const [otpCode, setOtpCode] = useState("");
  const [otpToken, setOtpToken] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [otpExpiresIn, setOtpExpiresIn] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  useEffect(() => {
    if (otpStep !== "otp" || otpExpiresIn <= 0) return;
    const t = setTimeout(() => setOtpExpiresIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [otpStep, otpExpiresIn]);

  useEffect(() => {
    const timer = setInterval(() => {
      setHeroSlide((prev) => (prev + 1) % 2);
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("mode") === "reg" || params.get("mode") === "signup") {
        setMode("signup");
      }
      if (params.get("role") === "admin") {
        setMode("login");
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

  const sendOtpToPhone = async (rawPhone) => {
    setLoading(true);
    setErr("");
    try {
      const res = await fetch("/api/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send",
          phone: rawPhone,
          gatewayUrl: S.set?.smsGatewayUrl || "",
          apiKey: S.set?.smsApiKey || "",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErr(
          data.error ||
            (isSi
              ? "OTP පණිවිඩය යැවීමට නොහැකි විය. Traccar SMS Gateway app එක පරීක්ෂා කරන්න."
              : "Failed to send OTP via Traccar SMS Gateway.")
        );
        return false;
      }
      setOtpToken(data.otpToken);
      setOtpCode("");
      setOtpStep("otp");
      setResendCooldown(30);
      setOtpExpiresIn(Number(data.expiresIn) || 300);
      return true;
    } catch {
      setErr(
        isSi
          ? "සේවාදායකය සමඟ සම්බන්ධ වීමට නොහැකි විය."
          : "Network error while sending OTP."
      );
      return false;
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr("");

    const rawPhone = phone.trim();
    const normPhone = normalizePhone(rawPhone);

    // Admin login support (direct password, no OTP required)
    if (mode === "login" && (isAdminIdentifier || secretAdminMode)) {
      const matchedAdmin =
        (adminPass === "admin123" &&
          (S.users.find((u) => u.admin) || { id: "admin", admin: true })) ||
        S.users.find((u) => u.admin && u.pass === adminPass);

      if (!matchedAdmin) {
        return setErr(isSi ? "මුරපදය වැරදියි." : "Invalid password.");
      }
      login(matchedAdmin.id);
      setLoading(true);
      router.push("/admin");
      return;
    }

    // Step 2: Verify OTP for Sign Up or Login
    if (otpStep === "otp") {
      if (otpCode.trim().length < 6) {
        return setErr(
          isSi
            ? "කරුණාකර ඉලක්කම් 6ක OTP කේතය ඇතුළත් කරන්න."
            : "Please enter the 6-digit OTP code."
        );
      }
      setLoading(true);
      try {
        const res = await fetch("/api/otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "verify",
            phone: normPhone,
            code: otpCode.trim(),
            otpToken,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          setLoading(false);
          return setErr(
            data.error || (isSi ? "OTP කේතය වැරදියි." : "Invalid OTP code.")
          );
        }

        if (mode === "signup") {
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
          router.push("/dashboard");
          return;
        } else {
          const foundUser = S.users.find(
            (u) => normalizePhone(u.phone) === normPhone || u.phone?.trim() === rawPhone
          );
          if (!foundUser) {
            setLoading(false);
            return setErr(
              isSi
                ? "මෙම දුරකථන අංකය හමු නොවීය."
                : "Phone number not found."
            );
          }
          login(foundUser.id);
          router.push(foundUser.admin ? "/admin" : "/dashboard");
          return;
        }
      } catch {
        setLoading(false);
        return setErr(
          isSi ? "OTP පරීක්ෂා කිරීමේදී දෝෂයක් ඇති විය." : "Error verifying OTP."
        );
      }
    }

    // Step 1: Validate fields and send OTP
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

      await sendOtpToPhone(normPhone);
      return;
    }

    // Login Step 1: Validate phone exists and send OTP
    if (!rawPhone || normPhone.length < 9) {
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

    await sendOtpToPhone(normPhone);
  };

  const whatsappUrl = `https://wa.me/${(S.set?.hotline || "94705771778").replace(/\D/g, "")}`;

  return (
    <div className="pdh-auth-shell">
      {/* Left / Top Maroon Hero Panel */}
      <section className="pdh-auth-hero">
        {/* Background Slideshow shaded under Maroon overlay */}
        <img
          src="/auth-bg-1.jpg"
          alt=""
          aria-hidden="true"
          className={`pdh-hero-bg-img ${heroSlide === 0 ? "visible" : ""}`}
        />
        <img
          src="/auth-bg-2.jpg"
          alt=""
          aria-hidden="true"
          className={`pdh-hero-bg-img ${heroSlide === 1 ? "visible" : ""}`}
        />
        <div className="pdh-hero-maroon-overlay" aria-hidden="true" />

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

        {/* Centered Large Circular Logo with Inner Oil Lamp Flame Flicker */}
        <div className="pdh-hero-emblem-wrap">
          <div className="pdh-lamp-halo" aria-hidden="true" />
          <div
            className="pdh-hero-circle-logo"
            onClick={() => {
              const next = logoTaps + 1;
              if (next >= 5) {
                setLogoTaps(0);
                setMode("login");
                setSecretAdminMode(true);
                setErr("");
              } else {
                setLogoTaps(next);
              }
            }}
          >
            <img src={S.set?.logo || "/logo.jpg"} alt="පහ දිනන හපන්නු" />
            {/* Animated flickering glow & sway directly over the oil lamp flame inside the logo */}
            <div className="pdh-inner-flame-glow" aria-hidden="true" />
            <div className="pdh-inner-flame-sway" aria-hidden="true" />
          </div>
          <div className="pdh-hero-brand-name">
            {isSi ? "පහ දිනන හපන්නු" : "Paha Dinana Hapannu"}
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
                setOtpStep("form");
                setOtpCode("");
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
                setOtpStep("form");
                setOtpCode("");
                setSecretAdminMode(false);
                if (phone.trim().toLowerCase() === "admin") setPhone("");
                setAdminPass("");
                setErr("");
              }}
            >
              {isSi ? "Sign Up වන්න" : "Sign Up"}
            </button>
          </div>

          <form onSubmit={handleSubmit} className="pdh-auth-form">
            {otpStep === "otp" ? (
              <>
                <div
                  style={{
                    background: "#fbf2f3",
                    border: "1px solid #eedadf",
                    borderRadius: "12px",
                    padding: "12px 14px",
                    fontSize: "0.86rem",
                    color: "#272224",
                    lineHeight: 1.45,
                  }}
                >
                  {isSi ? (
                    <>
                      <strong>{phone}</strong> වෙත SMS මඟින් එවූ ඉලක්කම් 6ක <strong>OTP කේතය</strong> ඇතුළත් කරන්න.{" "}
                      <span style={{ color: "#7a1c24", fontWeight: 700 }}>
                        (වලංගු කාලය: {Math.floor(otpExpiresIn / 60)}:
                        {String(otpExpiresIn % 60).padStart(2, "0")})
                      </span>
                    </>
                  ) : (
                    <>
                      Enter the 6-digit <strong>OTP code</strong> sent via SMS to <strong>{phone}</strong>.{" "}
                      <span style={{ color: "#7a1c24", fontWeight: 700 }}>
                        (Valid for {Math.floor(otpExpiresIn / 60)}:
                        {String(otpExpiresIn % 60).padStart(2, "0")})
                      </span>
                    </>
                  )}
                </div>

                <div className="pdh-field">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <label htmlFor="pdh-otp">
                      {isSi ? "OTP කේතය" : "OTP Code"}
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setOtpStep("form");
                        setOtpCode("");
                        setErr("");
                      }}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: "#7a1c24",
                        fontSize: "0.78rem",
                        fontWeight: 700,
                        cursor: "pointer",
                        textDecoration: "underline",
                        padding: 0,
                      }}
                    >
                      {isSi ? "← අංකය වෙනස් කරන්න" : "← Change number"}
                    </button>
                  </div>
                  <input
                    id="pdh-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="••••••"
                    value={otpCode}
                    onChange={(e) => {
                      setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                      if (err) setErr("");
                    }}
                    style={{
                      textAlign: "center",
                      letterSpacing: "0.45em",
                      fontSize: "1.35rem",
                      fontWeight: 800,
                    }}
                    autoFocus
                  />
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button
                    type="button"
                    disabled={resendCooldown > 0 || loading}
                    onClick={() => sendOtpToPhone(normalizePhone(phone))}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: resendCooldown > 0 ? "#9e9497" : "#7a1c24",
                      fontSize: "0.8rem",
                      fontWeight: 700,
                      cursor: resendCooldown > 0 ? "not-allowed" : "pointer",
                      textDecoration: "underline",
                      padding: 0,
                    }}
                  >
                    {resendCooldown > 0
                      ? isSi
                        ? `නැවත OTP එවන්න (${resendCooldown}s)`
                        : `Resend OTP (${resendCooldown}s)`
                      : isSi
                      ? "නැවත OTP එවන්න"
                      : "Resend OTP"}
                  </button>
                </div>
              </>
            ) : (
              <>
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

                {!(mode === "login" && secretAdminMode) && (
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
                      autoComplete="off"
                    />
                  </div>
                )}

                {mode === "login" && (isAdminIdentifier || secretAdminMode) && (
                  <div className="pdh-field">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <label htmlFor="pdh-admin-pass">
                        {isSi ? "මුරපදය" : "Password"}
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setSecretAdminMode(false);
                          setPhone("");
                          setAdminPass("");
                          setErr("");
                          if (typeof window !== "undefined" && window.location.search.includes("role=admin")) {
                            router.replace("/login");
                          }
                        }}
                        style={{
                          background: "transparent",
                          border: "none",
                          color: "#7a1c24",
                          fontSize: "0.78rem",
                          fontWeight: 700,
                          cursor: "pointer",
                          textDecoration: "underline",
                          padding: 0,
                        }}
                      >
                        {isSi ? "← ආපසු" : "← Back"}
                      </button>
                    </div>
                    <input
                      id="pdh-admin-pass"
                      type="password"
                      placeholder="••••••••"
                      autoComplete="new-password"
                      value={adminPass}
                      onChange={(e) => {
                        setAdminPass(e.target.value);
                        if (err) setErr("");
                      }}
                    />
                  </div>
                )}
              </>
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
                : mode === "login" && (isAdminIdentifier || secretAdminMode)
                ? "Login"
                : otpStep === "otp"
                ? isSi
                  ? mode === "login"
                    ? "තහවුරු කර Login වන්න"
                    : "තහවුරු කර Sign Up වන්න"
                  : mode === "login"
                  ? "Verify & Login"
                  : "Verify & Sign Up"
                : isSi
                ? "OTP කේතය ලබාගන්න"
                : "Send OTP"}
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
          padding: 14px 20px 22px;
          min-height: 185px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
        }
        .pdh-hero-bg-img {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center 20%;
          opacity: 0;
          transition: opacity 1s ease-in-out;
          pointer-events: none;
          z-index: 0;
        }
        .pdh-hero-bg-img.visible {
          opacity: 1;
        }
        .pdh-hero-maroon-overlay {
          position: absolute;
          inset: 0;
          background: linear-gradient(
            180deg,
            rgba(122, 28, 36, 0.78) 0%,
            rgba(92, 17, 24, 0.86) 100%
          );
          pointer-events: none;
          z-index: 1;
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
          top: 42%;
          left: 50%;
          width: 120px;
          height: 120px;
          transform: translate(-50%, -50%);
          border-radius: 9999px;
          background: radial-gradient(
            circle,
            rgba(253, 224, 71, 0.36) 0%,
            rgba(245, 158, 11, 0.16) 48%,
            rgba(245, 158, 11, 0) 72%
          );
          animation: lampGlow 2.4s ease-in-out infinite;
          pointer-events: none;
        }
        .pdh-hero-circle-logo {
          position: relative;
          z-index: 2;
          width: 82px;
          height: 82px;
          border-radius: 9999px;
          overflow: hidden;
          border: 2.5px solid rgba(253, 224, 71, 0.85);
          background: #ffffff;
          box-shadow: 0 10px 24px rgba(0, 0, 0, 0.35), 0 0 20px rgba(251, 191, 36, 0.38);
          cursor: pointer;
        }
        .pdh-hero-circle-logo img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          border-radius: 9999px;
        }
        .pdh-inner-flame-glow {
          position: absolute;
          left: 50%;
          top: 38%;
          width: 44%;
          height: 44%;
          transform: translate(-50%, -50%);
          border-radius: 9999px;
          background: radial-gradient(
            circle,
            rgba(255, 255, 220, 0.85) 0%,
            rgba(251, 191, 36, 0.55) 45%,
            rgba(245, 158, 11, 0) 75%
          );
          mix-blend-mode: screen;
          animation: lampGlow 1.9s ease-in-out infinite;
          pointer-events: none;
        }
        .pdh-inner-flame-sway {
          position: absolute;
          left: 50%;
          top: 37%;
          width: 16%;
          height: 28%;
          transform-origin: 50% 88%;
          border-radius: 50% 50% 45% 45%;
          background: radial-gradient(
            ellipse at 50% 65%,
            rgba(255, 255, 255, 0.9) 0%,
            rgba(253, 224, 71, 0.65) 55%,
            rgba(249, 115, 22, 0) 100%
          );
          mix-blend-mode: screen;
          filter: blur(1px);
          animation: pahanaFlicker 2.2s ease-in-out infinite;
          pointer-events: none;
        }
        .pdh-hero-brand-name {
          position: relative;
          z-index: 2;
          margin-top: 8px;
          font-size: 1.05rem;
          font-weight: 800;
          color: #fde68a;
          letter-spacing: 0.01em;
          text-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);
          text-align: center;
        }
        @keyframes pahanaFlicker {
          0% {
            transform: translate(-50%, -50%) rotate(-7deg) scale(0.95, 0.96);
            opacity: 0.82;
          }
          25% {
            transform: translate(-48%, -52%) rotate(6deg) scale(1.06, 1.08);
            opacity: 1;
          }
          50% {
            transform: translate(-52%, -49%) rotate(-5deg) scale(0.98, 1.02);
            opacity: 0.88;
          }
          75% {
            transform: translate(-49%, -53%) rotate(7deg) scale(1.05, 1.1);
            opacity: 1;
          }
          100% {
            transform: translate(-50%, -50%) rotate(-7deg) scale(0.95, 0.96);
            opacity: 0.82;
          }
        }
        @keyframes lampGlow {
          0%, 100% {
            opacity: 0.72;
            transform: translate(-50%, -50%) scale(0.94);
          }
          50% {
            opacity: 1;
            transform: translate(-50%, -50%) scale(1.12);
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
            width: 58%;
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
            width: 42%;
            align-items: center;
            padding: 40px;
          }
          .pdh-brand-lockup {
            flex-direction: column;
            gap: 10px;
          }
          .pdh-hero-circle-logo {
            width: 215px;
            height: 215px;
          }
          .pdh-lamp-halo {
            width: 300px;
            height: 300px;
          }
          .pdh-hero-brand-name {
            font-size: 1.75rem;
            margin-top: 18px;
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
