"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useApp, uid, readFile, getYoutubeEmbedUrl, isRealCurrentMonth } from "../../lib/Provider";
import VideoPlayer from "../../components/VideoPlayer";

function getShortMonthLabel(monthStr, isSi) {
  const m = String(monthStr || "");
  const map = [
    ["ජනවාරි", isSi ? "ජන" : "Jan"],
    ["පෙබරවාරි", isSi ? "පෙබ" : "Feb"],
    ["මාර්තු", isSi ? "මාර්" : "Mar"],
    ["අප්‍රේල්", isSi ? "අප්‍රේ" : "Apr"],
    ["මැයි", isSi ? "මැයි" : "May"],
    ["ජූනි", isSi ? "ජූනි" : "Jun"],
    ["ජූලි", isSi ? "ජූලි" : "Jul"],
    ["අගෝස්තු", isSi ? "අගෝ" : "Aug"],
    ["සැප්තැම්බර්", isSi ? "සැප්" : "Sep"],
    ["ඔක්තෝබර්", isSi ? "ඔක්" : "Oct"],
    ["නොවැම්බර්", isSi ? "නොවැ" : "Nov"],
    ["දෙසැම්බර්", isSi ? "දෙසැ" : "Dec"],
  ];
  for (const [siName, short] of map) {
    if (m.includes(siName)) return short;
  }
  const words = m.replace(/\d+/g, "").trim().split(/\s+/);
  return (words[0] || m).slice(0, 4);
}

function getMonthSortValue(monthStr) {
  const m = String(monthStr || "").trim();
  const yearMatch = m.match(/(20\d{2})/);
  const year = yearMatch ? Number(yearMatch[1]) : 2026;
  const months = [
    ["ජනවාරි", "january", "jan"],
    ["පෙබරවාරි", "february", "feb"],
    ["මාර්තු", "march", "mar"],
    ["අප්‍රේල්", "april", "apr"],
    ["මැයි", "may"],
    ["ජූනි", "june", "jun"],
    ["ජූලි", "july", "jul"],
    ["අගෝස්තු", "august", "aug"],
    ["සැප්තැම්බර්", "september", "sep"],
    ["ඔක්තෝබර්", "october", "oct"],
    ["නොවැම්බර්", "november", "nov"],
    ["දෙසැම්බර්", "december", "dec"],
  ];
  const lower = m.toLowerCase();
  let monthNum = 99;
  for (let i = 0; i < months.length; i++) {
    if (months[i].some((token) => lower.includes(token))) {
      monthNum = i + 1;
      break;
    }
  }
  return year * 100 + monthNum;
}

function LockIcon({ unlocked }) {
  if (unlocked) {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 9.9-1" />
      </svg>
    );
  }
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

export default function Dash() {
  const { S, update, me, login, lang, toggleLang, ready } = useApp();
  const router = useRouter();
  const isSi = lang === "si";

  const [selectedFolderId, setSelectedFolderId] = useState(null);
  const [userPickedFolder, setUserPickedFolder] = useState(false);
  const [weekFilter, setWeekFilter] = useState("all");
  const [payModalFolder, setPayModalFolder] = useState(null);
  const [payBundleBoth, setPayBundleBoth] = useState(false);
  const [file, setFile] = useState(null);
  const [filePreview, setFilePreview] = useState(null);
  const [copiedBank, setCopiedBank] = useState(false);
  const [theaterVideo, setTheaterVideo] = useState(null);
  const [viewPdfItem, setViewPdfItem] = useState(null);
  const [showProfileModal, setShowProfileModal] = useState(false);

  useEffect(() => {
    if (!ready) return;
    const currentId =
      typeof window !== "undefined"
        ? localStorage.getItem("paha_dinana_me") || localStorage.getItem("cls_me")
        : null;
    const activeUser = S.users.find((u) => u.id === currentId || u.id === me?.id);

    if (!activeUser) {
      router.replace("/login");
      return;
    }
    if (activeUser.admin) {
      router.replace("/admin");
      return;
    }
    if (!me && activeUser) {
      login(activeUser.id);
    }
    if (typeof window !== "undefined") {
      const openParam = new URLSearchParams(window.location.search).get("open");
      if (openParam) {
        setSelectedFolderId(openParam);
        setUserPickedFolder(true);
      }
    }
  }, [ready, me, S.users, router, login]);

  const currentMe =
    me ||
    S.users.find(
      (u) =>
        u.id ===
        (typeof window !== "undefined" ? localStorage.getItem("paha_dinana_me") : null)
    );

  const selectedGrade = [5, 4, 3].includes(Number(currentMe?.grade))
    ? Number(currentMe.grade)
    : 5;

  const gradeFolders = (S.folders || [])
    .filter((f) => Number(f.grade || 5) === Number(selectedGrade))
    .slice()
    .sort((a, b) => {
      const diff = getMonthSortValue(b.month) - getMonthSortValue(a.month);
      if (diff !== 0) return diff;
      const aSpec = a.category === "විභව්‍යතාමාන පන්තිය" ? 1 : 0;
      const bSpec = b.category === "විභව්‍යතාමාන පන්තිය" ? 1 : 0;
      return aSpec - bSpec;
    });

  // Pick initial active folder cleanly (real calendar current month first, else newest at top)
  useEffect(() => {
    if (gradeFolders.length === 0) {
      setSelectedFolderId(null);
      return;
    }
    if (userPickedFolder && selectedFolderId && gradeFolders.some((f) => f.id === selectedFolderId)) {
      return;
    }
    const currentMonth =
      gradeFolders.find((f) => isRealCurrentMonth(f.month)) ||
      gradeFolders.find((f) => f.isCurrentMonth || f.is_current_month) ||
      gradeFolders[0];
    if (currentMonth && currentMonth.id !== selectedFolderId) {
      setSelectedFolderId(currentMonth.id);
    }
  }, [selectedGrade, gradeFolders, selectedFolderId, userPickedFolder]);

  if (!ready || !currentMe || currentMe.admin) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#ffffff",
          color: "#7a1c24",
          fontFamily: "'Figtree', 'Noto Sans Sinhala', sans-serif",
          fontWeight: 700,
        }}
      >
        {isSi ? "පූරණය වෙමින්..." : "Loading..."}
      </div>
    );
  }

  const getPayStatus = (fid) => {
    const matches = S.pays.filter((p) => p.uid === currentMe.id && p.fid === fid);
    if (matches.some((p) => p.status === "approved")) return "approved";
    if (matches.some((p) => p.status === "pending")) return "pending";

    // Also unlock if student paid Rs. 1,500 bundle ("පන්ති 2ම") for sibling class in the same month & grade
    const targetFolder = (S.folders || []).find((f) => f.id === fid);
    if (targetFolder) {
      const siblingIds = (S.folders || [])
        .filter(
          (f) =>
            f.id !== fid &&
            Number(f.grade || 5) === Number(targetFolder.grade || 5) &&
            String(f.month || "").trim() === String(targetFolder.month || "").trim()
        )
        .map((f) => f.id);
      if (siblingIds.length > 0) {
        const bundlePays = S.pays.filter(
          (p) =>
            p.uid === currentMe.id &&
            siblingIds.includes(p.fid) &&
            String(p.date || "").includes("පන්ති 2ම")
        );
        if (bundlePays.some((p) => p.status === "approved")) return "approved";
        if (bundlePays.some((p) => p.status === "pending")) return "pending";
      }
    }

    return (matches[matches.length - 1] || {}).status || "none";
  };

  const activeFolder =
    gradeFolders.find((f) => f.id === selectedFolderId) || gradeFolders[0] || null;
  const activeStatus = activeFolder ? getPayStatus(activeFolder.id) : "none";
  const isUnlocked = activeStatus === "approved";

  const folderItems = activeFolder
    ? (S.items || []).filter((i) => i.fid === activeFolder.id)
    : [];
  const matchesWeek = (item) => {
    if (weekFilter === "all") return true;
    const w = String(item.week || "");
    if (weekFilter === "විශේෂ පන්ති") return w.includes("විශේෂ");
    const num = weekFilter.charAt(0); // "1", "2", "3", "4"
    return w === weekFilter || w.includes(num);
  };
  const filteredFolderItems = folderItems.filter(matchesWeek);
  const zoomItems = filteredFolderItems.filter((i) => i.type === "zoom");
  const videoItems = filteredFolderItems.filter(
    (i) => i.type === "video" || (i.type !== "zoom" && i.type !== "pdf" && getYoutubeEmbedUrl(i.url))
  );
  const pdfItems = filteredFolderItems.filter((i) => i.type === "pdf");

  const zoomUrl =
    zoomItems[0]?.url ||
    folderItems.find((i) => i.type === "zoom")?.url ||
    activeFolder?.zoomUrl ||
    activeFolder?.zoom_url ||
    "";
  const zoomSchedule =
    activeFolder?.zoomSchedule ||
    activeFolder?.zoom_schedule ||
    zoomItems[0]?.schedule ||
    (isSi ? "සෑම සතියකම සජීවී පන්තිය" : "Weekly Live Class");

  const whatsappUrl = `https://wa.me/${(S.set?.hotline || "94705771778").replace(/\D/g, "")}`;
  const studentInitial = (currentMe.name || "S").trim().charAt(0).toUpperCase();

  const recordZoomAttendance = (folderId) => {
    if (!currentMe || !folderId) return;
    const todayStr = new Date().toLocaleDateString();
    update((s) => {
      if (!s.attendance) s.attendance = {};
      const key = `${folderId}__${currentMe.id}`;
      const existing = s.attendance[key] || { sessions: {}, lastJoined: "", weekDates: {} };
      s.attendance[key] = {
        ...existing,
        sessions: { ...(existing.sessions || {}), "Live Zoom": true },
        weekDates: { ...(existing.weekDates || {}), "Live Zoom": todayStr },
        lastJoined: new Date().toLocaleString(),
      };
    });
  };

  const onFileChange = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    const reader = new FileReader();
    reader.onload = (ev) => setFilePreview(ev.target.result);
    reader.readAsDataURL(f);
  };

  const openPaymentModal = (folder) => {
    const isVib = folder?.category === "විභව්‍යතාමාන පන්තිය";
    const hasNormalSiblingPaid = (S.folders || []).some(
      (f) =>
        f.id !== folder.id &&
        Number(f.grade || 5) === Number(folder.grade || 5) &&
        String(f.month || "").trim() === String(folder.month || "").trim() &&
        f.category !== "විභව්‍යතාමාන පන්තිය" &&
        getPayStatus(f.id) === "approved"
    );
    // Default to bundle (Rs. 1,500) if opening Vibhavyathamana without having paid normal class yet
    setPayBundleBoth(isVib && !hasNormalSiblingPaid);
    setPayModalFolder(folder);
  };

  const submitPaymentSlip = () => {
    if (!file) {
      return alert(
        isSi
          ? "කරුණාකර ගෙවීම් රිසිට්පත තෝරන්න."
          : "Please select your payment slip image."
      );
    }
    if (file.size > 5 * 1024 * 1024) {
      return alert(
        isSi
          ? "රූපයේ ප්‍රමාණය 5MB ට අඩු විය යුතුය."
          : "Image size must be under 5MB."
      );
    }
    const dateTag = payBundleBoth
      ? `${new Date().toLocaleDateString()} · රු. 1500 (පන්ති 2ම)`
      : new Date().toLocaleDateString();

    readFile(file, (d) => {
      update((s) => {
        s.pays.push({
          id: uid(),
          uid: currentMe.id,
          fid: payModalFolder.id,
          slip: d,
          status: "pending",
          date: dateTag,
        });
      });
      setPayModalFolder(null);
      setPayBundleBoth(false);
      setFile(null);
      setFilePreview(null);
      alert(
        isSi
          ? "රිසිට්පත සාර්ථකව යවන ලදී! ගුරුතුමා අනුමත කළ විගස මෙම මාසය විවෘත වේ."
          : "Payment slip submitted! Your month will unlock as soon as the teacher approves it."
      );
    });
  };

  const copyBankInfo = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(S.set?.bank || "");
      setCopiedBank(true);
      setTimeout(() => setCopiedBank(false), 2200);
    }
  };

  const handleJoinLiveOrUnlock = () => {
    if (!activeFolder) return;
    if (!isUnlocked) {
      if (activeStatus === "pending") {
        alert(
          isSi
            ? "ඔබගේ රිසිට්පත පරීක්ෂා කරමින් පවතී. ඉක්මනින් අනුමත වනු ඇත."
            : "Your payment slip is pending approval."
        );
      } else {
        openPaymentModal(activeFolder);
      }
      return;
    }
    if (zoomUrl) {
      recordZoomAttendance(activeFolder.id);
      window.open(zoomUrl, "_blank", "noopener,noreferrer");
    } else {
      alert(
        isSi
          ? "සජීවී Zoom සබැඳිය පන්ති වේලාවට පෙර මෙහි යාවත්කාලීන කෙරේ."
          : "Zoom link will be updated here before the live class."
      );
    }
  };

  const handleOpenVideo = (item) => {
    if (!isUnlocked) {
      if (activeStatus === "pending") {
        alert(
          isSi
            ? "ඔබගේ රිසිට්පත අනුමත වූ වහාම වීඩියෝ නැරඹිය හැක."
            : "Videos will unlock once your payment is approved."
        );
      } else if (activeFolder) {
        openPaymentModal(activeFolder);
      }
      return;
    }
    setTheaterVideo(item);
  };

  const handleOpenPdf = (item) => {
    if (!isUnlocked) {
      if (activeStatus === "pending") {
        alert(
          isSi
            ? "ඔබගේ රිසිට්පත අනුමත වූ වහාම PDF ලබාගත හැක."
            : "PDFs will unlock once your payment is approved."
        );
      } else if (activeFolder) {
        openPaymentModal(activeFolder);
      }
      return;
    }
    setViewPdfItem(item);
  };

  const handleLogout = () => {
    login(null);
    router.replace("/login");
  };

  const statusBadgeText =
    activeStatus === "approved"
      ? isSi
        ? "Paid"
        : "Paid"
      : activeStatus === "pending"
      ? isSi
        ? "Pending"
        : "Pending"
      : isSi
      ? "Pay to unlock"
      : "Pay to unlock";

  return (
    <div className="pdh-dash-shell">
      {/* Mobile Top Maroon Header */}
      <header className="pdh-mobile-topbar">
        <div>
          <div className="pdh-mobile-title">
            {isSi ? "190+ පේපර් පන්තිය" : "190+ Paper Class"}
          </div>
          <div className="pdh-mobile-sub">
            {isSi ? `${selectedGrade} ශ්‍රේණිය` : `Grade ${selectedGrade}`}
          </div>
        </div>
        <button
          type="button"
          className="pdh-mobile-avatar"
          onClick={() => setShowProfileModal(true)}
          aria-label="Profile"
        >
          {studentInitial}
        </button>
      </header>

      <div className="pdh-dash-body">
        {/* Desktop Sidebar + Mobile Narrow Rail */}
        <aside className="pdh-sidebar">
          {/* Desktop Brand Lockup */}
          <div className="pdh-side-brand">
            <div className="pdh-side-logo">
              <img src={S.set?.logo || "/logo.jpg"} alt="Logo" />
            </div>
            <span className="pdh-side-brand-name">
              {isSi ? "පහ දිනන හපන්නු" : "Paha Dinana Hapannu"}
            </span>
          </div>

          <div className="pdh-side-section-label">
            {isSi ? "මගේ මාස (MY MONTHS)" : "MY MONTHS"}
          </div>

          <nav className="pdh-month-list" aria-label="Monthly classes">
            {gradeFolders.map((f) => {
              const st = getPayStatus(f.id);
              const unlocked = st === "approved";
              const isActive = activeFolder?.id === f.id;
              const statusLabel =
                st === "approved"
                  ? "Paid"
                  : st === "pending"
                  ? "Pending"
                  : "Pay to unlock";

              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setSelectedFolderId(f.id);
                    setUserPickedFolder(true);
                    setWeekFilter("all");
                  }}
                  className={`pdh-month-item ${isActive ? "active" : ""} ${
                    !unlocked && !isActive ? "locked" : ""
                  }`}
                >
                  <span className="pdh-month-icon">
                    <LockIcon unlocked={unlocked} />
                  </span>
                  <span className="pdh-month-text-desktop">
                    <span className="pdh-month-name">
                      {f.month}
                      {f.category === "විභව්‍යතාමාන පන්තිය" && (
                        <span style={{ display: "block", fontSize: "0.72rem", opacity: 0.9, fontWeight: 700 }}>
                          ⭐ විභව්‍යතාමාන · රු. {f.price || 1500}
                        </span>
                      )}
                    </span>
                    <span className="pdh-month-status">{statusLabel}</span>
                  </span>
                  <span className="pdh-month-text-mobile">
                    {f.category === "විභව්‍යතාමාන පන්තිය"
                      ? `⭐ ${getShortMonthLabel(f.month, isSi)}`
                      : getShortMonthLabel(f.month, isSi)}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Desktop Bottom Sidebar Links */}
          <div className="pdh-side-footer">
            <button
              type="button"
              className="pdh-side-link"
              onClick={() => setShowProfileModal(true)}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              <span>{isSi ? "මගේ ගිණුම (My Profile)" : "My Profile"}</span>
            </button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="pdh-side-link"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
              <span>{isSi ? "උදව් (Help)" : "Help"}</span>
            </a>
            <button
              type="button"
              className="pdh-side-link pdh-side-logout"
              onClick={handleLogout}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              <span>{isSi ? "ඉවත් වන්න (Logout)" : "Logout"}</span>
            </button>
          </div>
        </aside>

        {/* Main White Content Area */}
        <main className="pdh-main">
          {/* Desktop Top Header Row */}
          <div className="pdh-desktop-header">
            <div>
              <h1 className="pdh-page-title">
                {activeFolder?.category === "විභව්‍යතාමාන පන්තිය"
                  ? isSi
                    ? `⭐ විභව්‍යතාමාන පන්තිය – ${selectedGrade} ශ්‍රේණිය`
                    : `⭐ Aptitude Class – Grade ${selectedGrade}`
                  : isSi
                  ? `190+ පේපර් පන්තිය – ${selectedGrade} ශ්‍රේණිය`
                  : `190+ Paper Class – Grade ${selectedGrade}`}
              </h1>
              <div className="pdh-page-sub">
                {activeFolder ? `${activeFolder.month} · ${statusBadgeText}` : ""}
              </div>
            </div>

            <button
              type="button"
              className="pdh-student-pill"
              onClick={() => setShowProfileModal(true)}
            >
              <span className="pdh-student-avatar">{studentInitial}</span>
              <span className="pdh-student-name">{currentMe.name}</span>
            </button>
          </div>

          {!activeFolder ? (
            <div className="pdh-empty-box">
              {isSi
                ? `${selectedGrade} ශ්‍රේණිය සඳහා දැනට පන්ති නොමැත.`
                : `No classes available yet for Grade ${selectedGrade}.`}
            </div>
          ) : (
            <>
              {/* Maroon Live Class Card */}
              <section className="pdh-live-card">
                <div className="pdh-live-left">
                  <div className="pdh-live-cam-box" aria-hidden="true">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#7a1c24" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="23 7 16 12 23 17 23 7" />
                      <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                    </svg>
                  </div>
                  <div>
                    <div className="pdh-live-kicker">
                      LIVE CLASS · {activeFolder.month.toUpperCase()}
                    </div>
                    <div className="pdh-live-schedule">{zoomSchedule}</div>
                    {activeFolder.description && (
                      <div className="pdh-live-note">
                        {activeFolder.description}
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleJoinLiveOrUnlock}
                  className="pdh-live-cta"
                >
                  {isUnlocked
                    ? zoomUrl
                      ? isSi
                        ? "Zoom පන්තියට එක්වන්න"
                        : "Join Zoom Class"
                      : isSi
                      ? "විවෘතයි ✓"
                      : "Unlocked ✓"
                    : activeStatus === "pending"
                    ? isSi
                      ? "අනුමැතිය පොරොත්තු..."
                      : "Pending Approval"
                    : isSi
                    ? `ගෙවා විවෘත කරන්න (රු. ${activeFolder.price || 1000})`
                    : `Pay to Unlock (Rs. ${activeFolder.price || 1000})`}
                </button>
              </section>

              {/* Approved-only WhatsApp Group Join Banner (hidden until payment is approved) */}
              {isUnlocked && (() => {
                const userApproved = (S.pays || []).filter(
                  (p) => p.uid === currentMe.id && p.status === "approved"
                );
                const hasBundle = userApproved.some((p) =>
                  String(p.date || "").includes("පන්ති 2ම")
                );
                const hasNormalApproved =
                  hasBundle ||
                  userApproved.some((p) => {
                    const fl = (S.folders || []).find((f) => f.id === p.fid);
                    return (
                      Number(fl?.grade || 5) === Number(selectedGrade) &&
                      fl?.category !== "විභව්‍යතාමාන පන්තිය"
                    );
                  });
                const hasVibApproved =
                  hasBundle ||
                  userApproved.some((p) => {
                    const fl = (S.folders || []).find((f) => f.id === p.fid);
                    return (
                      Number(fl?.grade || 5) === Number(selectedGrade) &&
                      fl?.category === "විභව්‍යතාමාන පන්තිය"
                    );
                  });

                const waButtons = [];
                if (selectedGrade === 3 && S.set?.waGroupG3) {
                  waButtons.push({
                    label: isSi
                      ? "3 ශ්‍රේණිය WhatsApp සමූහයට එක්වන්න"
                      : "Join Grade 3 WhatsApp Group",
                    url: S.set.waGroupG3,
                  });
                } else if (selectedGrade === 4 || selectedGrade === 5) {
                  const normalUrl =
                    selectedGrade === 4 ? S.set?.waGroupG4 : S.set?.waGroupG5;
                  const vibUrl =
                    selectedGrade === 4 ? S.set?.waGroupG4Vib : S.set?.waGroupG5Vib;
                  if (hasNormalApproved && normalUrl) {
                    waButtons.push({
                      label: isSi
                        ? `${selectedGrade} ශ්‍රේණිය පේපර් පන්තිය WhatsApp සමූහය`
                        : `Grade ${selectedGrade} Paper Class WhatsApp`,
                      url: normalUrl,
                    });
                  }
                  if (hasVibApproved && vibUrl) {
                    waButtons.push({
                      label: isSi
                        ? `⭐ ${selectedGrade} ශ්‍රේණිය විභව්‍යතාමාන WhatsApp සමූහය`
                        : `⭐ Grade ${selectedGrade} Vibhavyathamana WhatsApp`,
                      url: vibUrl,
                    });
                  }
                }

                if (waButtons.length === 0) return null;
                return (
                  <div
                    style={{
                      background: "#ecfdf5",
                      border: "1px solid #a7f3d0",
                      borderRadius: "16px",
                      padding: "14px 16px",
                      marginBottom: "18px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: "10px",
                    }}
                  >
                    <div style={{ fontSize: "0.88rem", fontWeight: 800, color: "#065f46" }}>
                      💬 {isSi ? "ඔබගේ පන්ති WhatsApp සමූහයට එක්වන්න:" : "Join your class WhatsApp group:"}
                    </div>
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      {waButtons.map((btn, idx) => (
                        <a
                          key={idx}
                          href={btn.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            background: "#16a34a",
                            color: "#ffffff",
                            textDecoration: "none",
                            borderRadius: "9999px",
                            padding: "8px 16px",
                            fontSize: "0.82rem",
                            fontWeight: 700,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                          }}
                        >
                          💬 {btn.label}
                        </a>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Week 1-4 & Special Class Filter Pills */}
              <div className="pdh-week-pills" role="tablist" aria-label="Filter by week">
                {[
                  ["all", isSi ? "සියල්ල" : "All"],
                  ["1 වන සතිය", isSi ? "1 වන සතිය" : "Week 1"],
                  ["2 වන සතිය", isSi ? "2 වන සතිය" : "Week 2"],
                  ["3 වන සතිය", isSi ? "3 වන සතිය" : "Week 3"],
                  ["4 වන සතිය", isSi ? "4 වන සතිය" : "Week 4"],
                  ["විශේෂ පන්ති", isSi ? "⭐ විශේෂ පන්ති" : "⭐ Special Class"],
                ].map(([wKey, wLabel]) => (
                  <button
                    key={wKey}
                    type="button"
                    role="tab"
                    aria-selected={weekFilter === wKey}
                    className={`pdh-week-pill ${weekFilter === wKey ? "active" : ""} ${
                      wKey === "විශේෂ පන්ති" ? "special" : ""
                    }`}
                    onClick={() => setWeekFilter(wKey)}
                  >
                    {wLabel}
                  </button>
                ))}
              </div>

              {/* Videos Section */}
              <section className="pdh-section">
                <h2 className="pdh-section-title">
                  {isSi ? "වීඩියෝ පාඩම් (Videos)" : "Videos"}
                </h2>

                {videoItems.length === 0 ? (
                  <div className="pdh-empty-row">
                    {isSi
                      ? "මෙම මාසය සඳහා වීඩියෝ ඉක්මනින් එක් කෙරේ."
                      : "Videos for this month will be added soon."}
                  </div>
                ) : (
                  <div className="pdh-videos-grid">
                    {videoItems.map((vid) => (
                      <button
                        key={vid.id}
                        type="button"
                        className="pdh-video-card"
                        onClick={() => handleOpenVideo(vid)}
                      >
                        <div className="pdh-video-thumb">
                          <span className="pdh-play-circle">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="#ffffff" aria-hidden="true">
                              <polygon points="6 3 20 12 6 21 6 3" />
                            </svg>
                          </span>
                        </div>
                        <div className="pdh-video-meta">
                          <div className="pdh-video-title">{vid.title}</div>
                          <div className="pdh-video-sub">
                            {vid.schedule || vid.week || (isSi ? "වීඩියෝ පාඩම" : "Video Lesson")}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {/* PDF Notes & Worksheets Section */}
              <section className="pdh-section">
                <h2 className="pdh-section-title">
                  {isSi ? "PDF පේපර්ස් සහ සටහන් (PDF Notes)" : "PDF Notes & Worksheets"}
                </h2>

                {pdfItems.length === 0 ? (
                  <div className="pdh-empty-row">
                    {isSi
                      ? "මෙම මාසය සඳහා PDF ගොනු ඉක්මනින් එක් කෙරේ."
                      : "PDF notes for this month will be added soon."}
                  </div>
                ) : (
                  <div className="pdh-pdf-list">
                    {pdfItems.map((pdf) => (
                      <div key={pdf.id} className="pdh-pdf-row">
                        <div className="pdh-pdf-left">
                          <span className="pdh-pdf-badge">PDF</span>
                          <div>
                            <div className="pdh-pdf-title">{pdf.title}</div>
                            {(pdf.schedule || pdf.subject) && (
                              <div className="pdh-pdf-sub">
                                {pdf.subject ? `${pdf.subject}` : ""}
                                {pdf.subject && pdf.schedule ? " · " : ""}
                                {pdf.schedule || ""}
                              </div>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="pdh-pdf-btn"
                          onClick={() => handleOpenPdf(pdf)}
                        >
                          <span className="pdh-btn-desktop-label">
                            {isUnlocked
                              ? isSi
                                ? "Download"
                                : "Download"
                              : isSi
                              ? "Unlock"
                              : "Unlock"}
                          </span>
                          <span className="pdh-btn-mobile-label">
                            {isUnlocked ? "Get" : "Pay"}
                          </span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </main>
      </div>

      {/* Payment Slip Upload Modal */}
      {payModalFolder && (() => {
        const hasSiblingClass = (S.folders || []).some(
          (f) =>
            f.id !== payModalFolder.id &&
            Number(f.grade || 5) === Number(payModalFolder.grade || 5) &&
            String(f.month || "").trim() === String(payModalFolder.month || "").trim() &&
            (f.category === "විභව්‍යතාමාන පන්තිය" || payModalFolder.category === "විභව්‍යතාමාන පන්තිය")
        );
        const normalPaid = (S.folders || []).some(
          (f) =>
            f.id !== payModalFolder.id &&
            Number(f.grade || 5) === Number(payModalFolder.grade || 5) &&
            String(f.month || "").trim() === String(payModalFolder.month || "").trim() &&
            f.category !== "විභව්‍යතාමාන පන්තිය" &&
            getPayStatus(f.id) === "approved"
        );
        const isVibFolder = payModalFolder.category === "විභව්‍යතාමාන පන්තිය";
        const displayFee = payBundleBoth
          ? 1500
          : isVibFolder && normalPaid
          ? 500
          : payModalFolder.price || 1000;

        return (
          <div className="pdh-modal-backdrop" onClick={() => setPayModalFolder(null)}>
            <div className="pdh-modal" onClick={(e) => e.stopPropagation()}>
              <div className="pdh-modal-head">
                <h3>
                  {isSi
                    ? `${payModalFolder.month} පන්තිය විවෘත කරන්න`
                    : `Unlock ${payModalFolder.month}`}
                </h3>
                <button type="button" onClick={() => setPayModalFolder(null)}>✕</button>
              </div>

              {hasSiblingClass && !(isVibFolder && normalPaid) && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "12px" }}>
                  <button
                    type="button"
                    onClick={() => setPayBundleBoth(false)}
                    className={`pdh-grade-btn ${!payBundleBoth ? "active" : ""}`}
                    style={{ textAlign: "left", padding: "10px" }}
                  >
                    <div style={{ fontWeight: 800 }}>
                      {isVibFolder ? "විභව්‍යතාමාන පමණක්" : "පේපර් පන්තිය පමණක්"}
                    </div>
                    <div style={{ fontSize: "0.78rem", opacity: 0.85 }}>
                      රු. {payModalFolder.price || 1000}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayBundleBoth(true)}
                    className={`pdh-grade-btn ${payBundleBoth ? "active" : ""}`}
                    style={{ textAlign: "left", padding: "10px" }}
                  >
                    <div style={{ fontWeight: 800 }}>⭐ පන්ති 2ම (පේපර් + විභව්‍ය)</div>
                    <div style={{ fontSize: "0.78rem", opacity: 0.85 }}>
                      රු. 1,500 (1000 + 500)
                    </div>
                  </button>
                </div>
              )}

              {isVibFolder && normalPaid && (
                <div
                  style={{
                    background: "#fffbeb",
                    border: "1px solid rgba(245, 158, 11, 0.5)",
                    color: "#92400e",
                    borderRadius: "10px",
                    padding: "8px 12px",
                    fontSize: "0.82rem",
                    fontWeight: 700,
                    marginBottom: "12px",
                  }}
                >
                  ✓ සාමාන්‍ය පේපර් පන්තිය ගෙවා ඇති බැවින් අමතර <strong>රු. 500</strong> ක් පමණක් ගෙවන්න.
                </div>
              )}

              <div className="pdh-bank-card">
                <div className="pdh-bank-fee">
                  {isSi ? "ගෙවිය යුතු ගාස්තුව:" : "Amount to Pay:"}{" "}
                  <strong>රු. {displayFee}</strong>
                </div>
                <pre className="pdh-bank-text">{S.set?.bank}</pre>
                <button type="button" className="pdh-copy-btn" onClick={copyBankInfo}>
                  {copiedBank
                    ? isSi
                      ? "පිටපත් විය ✓"
                      : "Copied ✓"
                    : isSi
                    ? "බැංකු විස්තර පිටපත් කරන්න"
                    : "Copy Bank Details"}
                </button>
              </div>

              <div className="pdh-upload-area">
                <label className="pdh-upload-label">
                  {isSi
                    ? "ගෙවීම් රිසිට්පත (Slip Photo) තෝරන්න:"
                    : "Upload Payment Slip Image:"}
                </label>
                <input type="file" accept="image/*" onChange={onFileChange} />
                {filePreview && (
                  <img src={filePreview} alt="Slip preview" className="pdh-slip-preview" />
                )}
              </div>

              <button type="button" className="pdh-modal-primary" onClick={submitPaymentSlip}>
                {isSi ? "රිසිට්පත යවන්න" : "Submit Payment Slip"}
              </button>
            </div>
          </div>
        );
      })()}

      {/* Video Player Modal */}
      {theaterVideo && (
        <div className="pdh-modal-backdrop" onClick={() => setTheaterVideo(null)}>
          <div className="pdh-modal pdh-modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="pdh-modal-head">
              <h3>{theaterVideo.title}</h3>
              <button type="button" onClick={() => setTheaterVideo(null)}>✕</button>
            </div>
            <VideoPlayer url={theaterVideo.url} title={theaterVideo.title} />
          </div>
        </div>
      )}

      {/* PDF Viewer & Download Modal */}
      {viewPdfItem && (
        <div className="pdh-modal-backdrop" onClick={() => setViewPdfItem(null)}>
          <div className="pdh-modal pdh-modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="pdh-modal-head">
              <h3>{viewPdfItem.title}</h3>
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <a
                  href={viewPdfItem.url}
                  download
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pdh-pdf-btn"
                  style={{ textDecoration: "none", padding: "7px 14px", fontSize: "0.82rem" }}
                >
                  {isSi ? "Download PDF" : "Download PDF"}
                </a>
                <button type="button" onClick={() => setViewPdfItem(null)}>✕</button>
              </div>
            </div>
            <iframe
              src={viewPdfItem.url}
              title={viewPdfItem.title}
              style={{
                width: "100%",
                height: "70vh",
                border: "1px solid #eedadf",
                borderRadius: "12px",
              }}
            />
          </div>
        </div>
      )}

      {/* Profile / Grade Switcher / Logout Modal */}
      {showProfileModal && (
        <div className="pdh-modal-backdrop" onClick={() => setShowProfileModal(false)}>
          <div className="pdh-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pdh-modal-head">
              <h3>{isSi ? "මගේ ගිණුම (My Profile)" : "My Profile"}</h3>
              <button type="button" onClick={() => setShowProfileModal(false)}>✕</button>
            </div>

            <div className="pdh-profile-summary">
              <div className="pdh-profile-avatar-lg">{studentInitial}</div>
              <div>
                <div style={{ fontWeight: 800, fontSize: "1.05rem", color: "#1e1b1c" }}>
                  {currentMe.name}
                </div>
                <div style={{ fontSize: "0.86rem", color: "#6e6568" }}>
                  {currentMe.phone} · {isSi ? `${selectedGrade} ශ්‍රේණිය` : `Grade ${selectedGrade}`}
                </div>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <button type="button" className="pdh-outline-btn" onClick={toggleLang}>
                🌐 {isSi ? "Switch to English" : "භාෂාව සිංහලට මාරු කරන්න"}
              </button>
              <button
                type="button"
                className="pdh-outline-btn"
                onClick={() => {
                  setShowProfileModal(false);
                  window.dispatchEvent(new Event("pwa-open-install"));
                }}
              >
                📲 {isSi ? "Phone App Install කරන්න" : "Install Phone App"}
              </button>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="pdh-outline-btn"
                style={{ textDecoration: "none", textAlign: "center" }}
              >
                💬 {isSi ? "WhatsApp උදව් (Need Help)" : "WhatsApp Support"}
              </a>
              <button type="button" className="pdh-modal-primary" onClick={handleLogout}>
                {isSi ? "ඉවත් වන්න (Logout)" : "Logout"}
              </button>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .pdh-dash-shell {
          min-height: 100vh;
          background: #ffffff;
          color: #1e1b1c;
          font-family: "Figtree", "Noto Sans Sinhala", sans-serif;
          display: flex;
          flex-direction: column;
        }
        .pdh-dash-shell :global(h1),
        .pdh-dash-shell :global(h2),
        .pdh-dash-shell :global(h3),
        .pdh-dash-shell :global(h4) {
          font-family: "Figtree", "Noto Sans Sinhala", sans-serif;
          color: inherit;
        }
        .pdh-mobile-topbar {
          background: #7a1c24;
          color: #ffffff;
          padding: 14px 16px;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .pdh-mobile-title {
          font-size: 1.08rem;
          font-weight: 800;
        }
        .pdh-mobile-sub {
          font-size: 0.78rem;
          color: rgba(255, 255, 255, 0.85);
        }
        .pdh-mobile-avatar {
          width: 36px;
          height: 36px;
          border-radius: 9999px;
          background: #ffffff;
          color: #7a1c24;
          border: none;
          font-weight: 800;
          font-size: 0.95rem;
          cursor: pointer;
        }
        .pdh-dash-body {
          flex: 1;
          display: flex;
          min-height: 0;
        }
        .pdh-sidebar {
          width: 72px;
          flex-shrink: 0;
          background: #7a1c24;
          color: #ffffff;
          padding: 12px 6px;
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .pdh-side-brand,
        .pdh-side-section-label,
        .pdh-side-footer {
          display: none;
        }
        .pdh-month-list {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .pdh-month-item {
          width: 100%;
          border: 1px solid transparent;
          background: transparent;
          color: rgba(255, 255, 255, 0.92);
          border-radius: 12px;
          padding: 9px 4px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .pdh-month-item.locked {
          border: 1px dashed rgba(255, 255, 255, 0.35);
        }
        .pdh-month-item.active {
          background: #ffffff;
          color: #7a1c24;
          font-weight: 800;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        }
        .pdh-month-text-desktop {
          display: none;
        }
        .pdh-month-text-mobile {
          font-size: 0.76rem;
          font-weight: 700;
        }
        .pdh-main {
          flex: 1;
          min-width: 0;
          padding: 14px 14px 40px;
          background: #ffffff;
        }
        .pdh-desktop-header {
          display: none;
        }
        .pdh-live-card {
          background: #7a1c24;
          color: #ffffff;
          border-radius: 18px;
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 14px;
          margin-bottom: 22px;
        }
        .pdh-live-left {
          display: flex;
          align-items: flex-start;
          gap: 12px;
        }
        .pdh-live-cam-box {
          display: none;
          width: 48px;
          height: 48px;
          border-radius: 14px;
          background: #ffffff;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .pdh-live-kicker {
          font-size: 0.7rem;
          font-weight: 700;
          letter-spacing: 0.04em;
          color: rgba(255, 255, 255, 0.85);
          margin-bottom: 4px;
        }
        .pdh-live-schedule {
          font-size: 1.05rem;
          font-weight: 800;
          line-height: 1.25;
        }
        .pdh-live-note {
          font-size: 0.8rem;
          color: rgba(255, 255, 255, 0.88);
          margin-top: 6px;
          line-height: 1.45;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .pdh-live-cta {
          background: #ffffff;
          color: #7a1c24;
          border: none;
          border-radius: 9999px;
          padding: 11px 18px;
          font-weight: 800;
          font-size: 0.88rem;
          cursor: pointer;
          white-space: nowrap;
        }
        .pdh-section {
          margin-bottom: 24px;
        }
        .pdh-week-pills {
          display: flex;
          gap: 8px;
          overflow-x: auto;
          padding-bottom: 4px;
          margin-bottom: 18px;
        }
        .pdh-week-pill {
          background: #fbf2f3;
          color: #6e6568;
          border: 1px solid #eedadf;
          border-radius: 9999px;
          padding: 7px 14px;
          font-size: 0.8rem;
          font-weight: 700;
          white-space: nowrap;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .pdh-week-pill.special {
          border-color: rgba(245, 158, 11, 0.55);
          color: #92400e;
          background: #fffbeb;
        }
        .pdh-week-pill.active {
          background: #7a1c24;
          color: #ffffff;
          border-color: #7a1c24;
        }
        .pdh-section-title {
          font-size: 1.05rem;
          font-weight: 800;
          color: #1e1b1c;
          margin: 0 0 12px;
        }
        .pdh-videos-grid {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .pdh-video-card {
          width: 100%;
          text-align: left;
          background: #ffffff;
          border: 1px solid #eedadf;
          border-radius: 14px;
          padding: 10px 12px;
          display: flex;
          flex-direction: row;
          align-items: center;
          gap: 12px;
          cursor: pointer;
          transition: border-color 0.15s ease, transform 0.1s ease;
        }
        .pdh-video-card:hover {
          border-color: #7a1c24;
        }
        .pdh-video-thumb {
          width: 44px;
          height: 44px;
          border-radius: 12px;
          background: #fbf2f3;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .pdh-play-circle {
          width: 32px;
          height: 32px;
          border-radius: 9999px;
          background: #7a1c24;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .pdh-video-title {
          font-size: 0.9rem;
          font-weight: 700;
          color: #1e1b1c;
          line-height: 1.3;
        }
        .pdh-video-sub {
          font-size: 0.76rem;
          color: #6e6568;
          margin-top: 2px;
        }
        .pdh-pdf-list {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .pdh-pdf-row {
          background: #ffffff;
          border: 1px solid #eedadf;
          border-radius: 14px;
          padding: 10px 12px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }
        .pdh-pdf-left {
          display: flex;
          align-items: center;
          gap: 12px;
          min-width: 0;
        }
        .pdh-pdf-badge {
          background: #fbf2f3;
          color: #7a1c24;
          font-weight: 800;
          font-size: 0.72rem;
          padding: 9px 8px;
          border-radius: 10px;
          flex-shrink: 0;
        }
        .pdh-pdf-title {
          font-size: 0.88rem;
          font-weight: 700;
          color: #1e1b1c;
          line-height: 1.3;
        }
        .pdh-pdf-sub {
          font-size: 0.75rem;
          color: #6e6568;
          margin-top: 2px;
        }
        .pdh-pdf-btn {
          background: #7a1c24;
          color: #ffffff;
          border: none;
          border-radius: 9999px;
          padding: 8px 16px;
          font-size: 0.8rem;
          font-weight: 700;
          cursor: pointer;
          flex-shrink: 0;
        }
        .pdh-btn-desktop-label {
          display: none;
        }
        .pdh-empty-box,
        .pdh-empty-row {
          padding: 18px;
          border-radius: 14px;
          border: 1px dashed #e5d2d6;
          color: #6e6568;
          font-size: 0.9rem;
          text-align: center;
        }

        /* Modals */
        .pdh-modal-backdrop {
          position: fixed;
          inset: 0;
          z-index: 1000;
          background: rgba(15, 10, 12, 0.65);
          backdrop-filter: blur(4px);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
        }
        .pdh-modal {
          background: #ffffff;
          color: #1e1b1c;
          border-radius: 20px;
          width: 100%;
          max-width: 440px;
          padding: 20px;
          box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35);
          max-height: 90vh;
          overflow-y: auto;
        }
        .pdh-modal-wide {
          max-width: 820px;
        }
        .pdh-modal-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 14px;
          gap: 12px;
        }
        .pdh-modal-head h3 {
          margin: 0;
          font-size: 1.05rem;
          font-weight: 800;
          color: #7a1c24;
        }
        .pdh-modal-head button {
          background: #fbf2f3;
          color: #7a1c24;
          border: none;
          width: 30px;
          height: 30px;
          border-radius: 9999px;
          font-weight: 800;
          cursor: pointer;
        }
        .pdh-bank-card {
          background: #fbf2f3;
          border: 1px solid #eedadf;
          border-radius: 14px;
          padding: 14px;
          margin-bottom: 14px;
        }
        .pdh-bank-fee {
          font-size: 0.92rem;
          margin-bottom: 8px;
          color: #7a1c24;
        }
        .pdh-bank-text {
          margin: 0 0 10px;
          font-family: inherit;
          font-size: 0.85rem;
          white-space: pre-wrap;
          color: #272224;
        }
        .pdh-copy-btn {
          background: #ffffff;
          color: #7a1c24;
          border: 1px solid #7a1c24;
          border-radius: 8px;
          padding: 6px 12px;
          font-size: 0.78rem;
          font-weight: 700;
          cursor: pointer;
        }
        .pdh-upload-area {
          margin-bottom: 16px;
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .pdh-upload-label {
          font-size: 0.85rem;
          font-weight: 700;
        }
        .pdh-slip-preview {
          max-height: 180px;
          object-fit: contain;
          border-radius: 10px;
          border: 1px solid #eedadf;
        }
        .pdh-modal-primary {
          width: 100%;
          background: #7a1c24;
          color: #ffffff;
          border: none;
          border-radius: 12px;
          padding: 12px;
          font-weight: 700;
          font-size: 0.95rem;
          cursor: pointer;
        }
        .pdh-profile-summary {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px;
          background: #fbf2f3;
          border-radius: 14px;
          margin-bottom: 16px;
        }
        .pdh-profile-avatar-lg {
          width: 44px;
          height: 44px;
          border-radius: 9999px;
          background: #7a1c24;
          color: #ffffff;
          display: grid;
          place-items: center;
          font-weight: 800;
          font-size: 1.1rem;
        }
        .pdh-grade-btn {
          padding: 9px 8px;
          border-radius: 10px;
          border: 1.5px solid #e5d2d6;
          background: #ffffff;
          color: #4b4245;
          font-weight: 700;
          font-size: 0.82rem;
          cursor: pointer;
        }
        .pdh-grade-btn.active {
          border-color: #7a1c24;
          background: #fbf2f3;
          color: #7a1c24;
        }
        .pdh-outline-btn {
          width: 100%;
          background: #ffffff;
          color: #7a1c24;
          border: 1px solid #e5d2d6;
          border-radius: 12px;
          padding: 10px;
          font-weight: 700;
          font-size: 0.88rem;
          cursor: pointer;
        }

        /* Desktop Styles (>= 768px) */
        @media (min-width: 768px) {
          .pdh-mobile-topbar {
            display: none;
          }
          .pdh-sidebar {
            width: 245px;
            padding: 22px 14px;
            min-height: 100vh;
          }
          .pdh-side-brand {
            display: flex;
            align-items: center;
            gap: 10px;
            margin-bottom: 24px;
            padding: 0 6px;
          }
          .pdh-side-logo {
            width: 36px;
            height: 36px;
            border-radius: 10px;
            overflow: hidden;
            background: #ffffff;
            flex-shrink: 0;
          }
          .pdh-side-logo img {
            width: 100%;
            height: 100%;
            object-fit: cover;
          }
          .pdh-side-brand-name {
            font-weight: 800;
            font-size: 0.98rem;
            color: #ffffff;
          }
          .pdh-side-section-label {
            display: block;
            font-size: 0.7rem;
            font-weight: 700;
            letter-spacing: 0.06em;
            color: rgba(255, 255, 255, 0.72);
            padding: 0 8px 6px;
          }
          .pdh-month-item {
            flex-direction: row;
            align-items: center;
            gap: 10px;
            padding: 10px 12px;
            text-align: left;
          }
          .pdh-month-text-mobile {
            display: none;
          }
          .pdh-month-text-desktop {
            display: flex;
            flex-direction: column;
            min-width: 0;
          }
          .pdh-month-name {
            font-size: 0.88rem;
            font-weight: 700;
            line-height: 1.2;
          }
          .pdh-month-status {
            font-size: 0.72rem;
            opacity: 0.82;
          }
          .pdh-side-footer {
            margin-top: auto;
            padding-top: 14px;
            border-top: 1px solid rgba(255, 255, 255, 0.16);
            display: flex;
            flex-direction: column;
            gap: 4px;
          }
          :global(.pdh-side-link) {
            width: 100%;
            display: flex;
            align-items: center;
            gap: 10px;
            background: transparent;
            border: none;
            color: rgba(255, 255, 255, 0.92);
            text-align: left;
            padding: 9px 12px;
            font-family: "Figtree", "Noto Sans Sinhala", sans-serif;
            font-size: 0.86rem;
            font-weight: 600;
            line-height: 1.25;
            cursor: pointer;
            text-decoration: none;
            border-radius: 10px;
            transition: background 0.15s ease, color 0.15s ease;
          }
          :global(.pdh-side-link:hover) {
            background: rgba(255, 255, 255, 0.12);
            color: #ffffff;
          }
          :global(.pdh-side-logout) {
            color: rgba(255, 255, 255, 0.76);
            margin-top: 2px;
          }
          .pdh-main {
            padding: 28px 36px 48px;
          }
          .pdh-desktop-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-bottom: 22px;
          }
          .pdh-page-title {
            margin: 0;
            font-size: 1.6rem;
            font-weight: 800;
            color: #7a1c24;
          }
          .pdh-page-sub {
            font-size: 0.88rem;
            color: #6e6568;
            margin-top: 3px;
          }
          .pdh-grade-switch {
            display: flex;
            background: #fbf2f3;
            border: 1px solid #eedadf;
            border-radius: 9999px;
            padding: 3px;
            gap: 2px;
          }
          .pdh-grade-chip {
            border: none;
            background: transparent;
            color: #6e6568;
            font-size: 0.78rem;
            font-weight: 700;
            padding: 5px 11px;
            border-radius: 9999px;
            cursor: pointer;
          }
          .pdh-grade-chip.active {
            background: #7a1c24;
            color: #ffffff;
          }
          .pdh-student-pill {
            display: flex;
            align-items: center;
            gap: 10px;
            background: #fbf2f3;
            border: 1px solid #eedadf;
            border-radius: 9999px;
            padding: 5px 14px 5px 6px;
            cursor: pointer;
          }
          .pdh-student-avatar {
            width: 30px;
            height: 30px;
            border-radius: 9999px;
            background: #7a1c24;
            color: #ffffff;
            display: grid;
            place-items: center;
            font-weight: 800;
            font-size: 0.85rem;
          }
          .pdh-student-name {
            font-size: 0.86rem;
            font-weight: 700;
            color: #1e1b1c;
          }
          .pdh-live-card {
            flex-direction: row;
            align-items: center;
            justify-content: space-between;
            padding: 22px 26px;
            margin-bottom: 28px;
          }
          .pdh-live-cam-box {
            display: flex;
          }
          .pdh-live-schedule {
            font-size: 1.25rem;
          }
          .pdh-videos-grid {
            display: grid;
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 16px;
          }
          .pdh-video-card {
            flex-direction: column;
            align-items: stretch;
            padding: 0;
            overflow: hidden;
          }
          .pdh-video-thumb {
            width: 100%;
            height: 112px;
            border-radius: 0;
          }
          .pdh-play-circle {
            width: 42px;
            height: 42px;
          }
          .pdh-video-meta {
            padding: 12px 14px 14px;
          }
          .pdh-pdf-row {
            padding: 12px 18px;
          }
          .pdh-btn-mobile-label {
            display: none;
          }
          .pdh-btn-desktop-label {
            display: inline;
          }
        }
      `}</style>
    </div>
  );
}
