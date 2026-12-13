"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useApp, uid, readFile, MONTH_OPTIONS, isRealCurrentMonth } from "../../lib/Provider";
import { deleteSupabaseUser, updateSupabasePayStatus, deleteSupabaseFolder, deleteSupabaseItem, fetchSupabasePaySlip } from "../../lib/supabase";
import VideoPlayer from "../../components/VideoPlayer";

const WEEK_OPTIONS = [
  "1 වන සතිය",
  "2 වන සතිය",
  "3 වන සතිය",
  "4 වන සතිය",
  "විශේෂ පන්ති",
];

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

export default function Admin() {
  const { S, update, me, login, lang, toggleLang, ready } = useApp();
  const router = useRouter();
  const isSi = lang === "si";

  const [tab, setTab] = useState("receipts"); // receipts | months | content | students | settings
  const [gradeFilter, setGradeFilter] = useState(5);
  const [payFilter, setPayFilter] = useState("pending"); // pending | approved | rejected | all
  const [studentSearch, setStudentSearch] = useState("");
  const [studentClassFilter, setStudentClassFilter] = useState("all"); // all | normal | both
  const [viewSlip, setViewSlip] = useState(null);
  const [loadingSlip, setLoadingSlip] = useState(false);
  const [previewItem, setPreviewItem] = useState(null);

  const openSlipViewer = async (p, stUser, folder) => {
    const meta = {
      ...p,
      studentName: stUser?.name || p.uid,
      studentGrade: Number(stUser?.grade || 5),
      monthName: folder?.month || p.fid,
    };
    setViewSlip(meta);
    if (!p.slip) {
      setLoadingSlip(true);
      const fetched = await fetchSupabasePaySlip(p.id);
      setLoadingSlip(false);
      if (fetched) {
        setViewSlip((prev) => (prev && prev.id === p.id ? { ...prev, slip: fetched } : prev));
      }
    }
  };

  // Add/Edit Month form
  const [showMonthModal, setShowMonthModal] = useState(false);
  const [editingFolderId, setEditingFolderId] = useState(null);
  const [mf, setMf] = useState({
    grade: 5,
    month: "2026 දෙසැම්බර්",
    category: "පේපර් පන්තිය",
    price: "1000",
    zoomUrl: "",
    zoomSchedule: "",
    description: "",
    isCurrentMonth: true,
  });

  // Add Content (Video / PDF / Zoom) form
  const [selectedFid, setSelectedFid] = useState("");
  const [contentClassType, setContentClassType] = useState("පේපර් පන්තිය"); // "පේපර් පන්තිය" | "විභව්‍යතාමාන පන්තිය"
  const [inputMode, setInputMode] = useState("link"); // "link" | "upload"
  const [uploadedFileName, setUploadedFileName] = useState("");
  const [fileInputKey, setFileInputKey] = useState(0);
  const [ci, setCi] = useState({
    type: "video", // video | pdf | zoom
    week: "1 වන සතිය",
    title: "",
    url: "",
    subject: "",
    schedule: "",
  });
  const [contentMsg, setContentMsg] = useState("");
  const [settingsForm, setSettingsForm] = useState({
    name: "",
    hotline: "",
    bank: "",
    smsGatewayUrl: "https://www.traccar.org/sms/",
    smsApiKey:
      "cZSDTOYuSESgtZuHOKgtkU:APA91bH6knVZcDsCNMwEf3D0M74Hq-rpyLTZc6MYcNW8GtXA-nSxmmMaWbH3N0rcAvCfjsUg8TKh6cDhy2f81YT64_oDX1gBjJIR4tqdfRd4eTfc11qCqWg",
    waGroupG3: "",
    waGroupG4: "",
    waGroupG4Vib: "",
    waGroupG5: "",
    waGroupG5Vib: "",
    newAdminPass: "",
  });
  const [settingsMsg, setSettingsMsg] = useState("");
  const settingsInitRef = useRef(false);

  useEffect(() => {
    if (ready && S.set && !settingsInitRef.current) {
      settingsInitRef.current = true;
      setSettingsForm((p) => ({
        ...p,
        name: S.set.name || "පහ දිනන හපන්නු",
        hotline: S.set.hotline || "0705 771 778",
        bank: S.set.bank || "",
        smsGatewayUrl: S.set.smsGatewayUrl || "https://www.traccar.org/sms/",
        smsApiKey:
          S.set.smsApiKey ||
          "cZSDTOYuSESgtZuHOKgtkU:APA91bH6knVZcDsCNMwEf3D0M74Hq-rpyLTZc6MYcNW8GtXA-nSxmmMaWbH3N0rcAvCfjsUg8TKh6cDhy2f81YT64_oDX1gBjJIR4tqdfRd4eTfc11qCqWg",
        waGroupG3: S.set.waGroupG3 || "",
        waGroupG4: S.set.waGroupG4 || "",
        waGroupG4Vib: S.set.waGroupG4Vib || "",
        waGroupG5: S.set.waGroupG5 || "",
        waGroupG5Vib: S.set.waGroupG5Vib || "",
      }));
    }
  }, [ready, S.set]);

  // Admin verification
  useEffect(() => {
    if (!ready) return;
    const currentId =
      typeof window !== "undefined"
        ? localStorage.getItem("paha_dinana_me") || localStorage.getItem("cls_me")
        : null;
    const activeUser = currentId
      ? S.users.find((u) => u.id === currentId || u.id === me?.id)
      : me;

    if (!activeUser || !activeUser.admin) {
      router.replace("/login?role=admin");
    } else if (!me && activeUser) {
      login(activeUser.id);
    }
  }, [ready, me, S.users, router, login]);

  const gradeFolders = (S.folders || [])
    .filter((f) => Number(f.grade || 5) === Number(gradeFilter))
    .slice()
    .sort((a, b) => getMonthSortValue(a.month) - getMonthSortValue(b.month));

  const contentFolders = gradeFolders.filter((f) => {
    if (gradeFilter === 3) return f.category !== "විභව්‍යතාමාන පන්තිය";
    return contentClassType === "විභව්‍යතාමාන පන්තිය"
      ? f.category === "විභව්‍යතාමාන පන්තිය"
      : f.category !== "විභව්‍යතාමාන පන්තිය";
  });

  // Unique months in current grade so Admin can always pick any month for Vibhavyathamana too
  const gradeMonthNames = Array.from(
    new Set(gradeFolders.map((f) => String(f.month || "").trim()).filter(Boolean))
  );

  useEffect(() => {
    if (gradeFilter === 3 && contentClassType !== "පේපර් පන්තිය") {
      setContentClassType("පේපර් පන්තිය");
    }
  }, [gradeFilter, contentClassType]);

  useEffect(() => {
    const pool = contentFolders.length > 0 ? contentFolders : gradeFolders;
    if (pool.length === 0) {
      setSelectedFid("");
      return;
    }
    if (!selectedFid || !pool.some((f) => f.id === selectedFid)) {
      const curr =
        pool.find((f) => isRealCurrentMonth(f.month)) ||
        pool.find((f) => f.isCurrentMonth || f.is_current_month) ||
        pool[pool.length - 1];
      setSelectedFid(curr.id);
    }
  }, [gradeFilter, contentClassType, gradeFolders, contentFolders, selectedFid]);

  if (!ready || !me || !me.admin) {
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

  const pendingCount = (S.pays || []).filter((p) => p.status === "pending").length;
  const studentsInGrade = (S.users || []).filter(
    (u) =>
      !u.admin &&
      Number(u.grade || 5) === Number(gradeFilter) &&
      (!studentSearch.trim() ||
        u.name?.toLowerCase().includes(studentSearch.toLowerCase()) ||
        u.phone?.includes(studentSearch.trim()))
  );

  const filteredPays = (S.pays || [])
    .slice()
    .reverse()
    .filter((p) => payFilter === "all" || p.status === payFilter);

  const openAddMonth = () => {
    setEditingFolderId(null);
    setMf({
      grade: gradeFilter,
      month: MONTH_OPTIONS[0] || "2026 දෙසැම්බර්",
      category: "පේපර් පන්තිය",
      price: gradeFilter === 3 ? "800" : "1000",
      zoomUrl: "",
      zoomSchedule: "",
      description: "",
      isCurrentMonth: true,
    });
    setShowMonthModal(true);
  };

  const openEditMonth = (f) => {
    setEditingFolderId(f.id);
    setMf({
      grade: Number(f.grade || 5),
      month: f.month || "",
      category: f.category || "පේපර් පන්තිය",
      price: String(f.price || 1000),
      zoomUrl: f.zoomUrl || f.zoom_url || "",
      zoomSchedule: f.zoomSchedule || f.zoom_schedule || "",
      description: f.description || f.desc || "",
      isCurrentMonth: Boolean(f.isCurrentMonth || f.is_current_month),
    });
    setShowMonthModal(true);
  };

  const saveMonth = (e) => {
    e.preventDefault();
    if (!mf.month.trim()) return;
    const gNum = Number(mf.grade) || 5;
    const cat = mf.category || "පේපර් පන්තිය";
    update((s) => {
      if (mf.isCurrentMonth) {
        s.folders.forEach((x) => {
          if (Number(x.grade || 5) === gNum) {
            x.isCurrentMonth = false;
            x.is_current_month = false;
          }
        });
      }
      if (editingFolderId) {
        const target = s.folders.find((x) => x.id === editingFolderId);
        if (target) {
          target.grade = gNum;
          target.month = mf.month.trim();
          target.category = cat;
          target.name = `${mf.month.trim()} · ${cat} (${gNum} ශ්‍රේණිය)`;
          target.price = Number(mf.price) || 1000;
          target.zoomUrl = mf.zoomUrl.trim();
          target.zoom_url = mf.zoomUrl.trim();
          target.zoomSchedule = mf.zoomSchedule.trim();
          target.zoom_schedule = mf.zoomSchedule.trim();
          target.description = mf.description.trim();
          target.desc = mf.description.trim();
          target.isCurrentMonth = Boolean(mf.isCurrentMonth);
          target.is_current_month = Boolean(mf.isCurrentMonth);
        }
      } else {
        s.folders.push({
          id: uid(),
          grade: gNum,
          month: mf.month.trim(),
          name: `${mf.month.trim()} · ${cat} (${gNum} ශ්‍රේණිය)`,
          category: cat,
          price: Number(mf.price) || 1000,
          zoomUrl: mf.zoomUrl.trim(),
          zoom_url: mf.zoomUrl.trim(),
          zoomSchedule: mf.zoomSchedule.trim(),
          zoom_schedule: mf.zoomSchedule.trim(),
          description: mf.description.trim(),
          desc: mf.description.trim(),
          isCurrentMonth: Boolean(mf.isCurrentMonth),
          is_current_month: Boolean(mf.isCurrentMonth),
        });
      }
    });
    setGradeFilter(gNum);
    setShowMonthModal(false);
  };

  const deleteMonth = (fid) => {
    if (!confirm(isSi ? "මෙම මාසය මකා දමන්නද?" : "Delete this month?")) return;
    deleteSupabaseFolder(fid);
    update((s) => {
      s.folders = s.folders.filter((f) => f.id !== fid);
      s.items = s.items.filter((i) => i.fid !== fid);
    });
  };

  const handleContentFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3.5e6) {
      return alert(
        isSi
          ? "ගොනුව 3.5MB ට අඩු විය යුතුය. විශාල වීඩියෝ/PDF සඳහා Link එකක් යොදන්න."
          : "File must be under 3.5MB. Use a URL link for larger videos/PDFs."
      );
    }
    setUploadedFileName(file.name);
    readFile(file, (dataUrl) => {
      setCi((prev) => ({
        ...prev,
        url: dataUrl,
        title: prev.title || file.name.replace(/\.(pdf|mp4|webm|mov)$/i, ""),
      }));
    });
  };

  const addContentItem = (e) => {
    e.preventDefault();
    if (!selectedFid) {
      return alert(isSi ? "කරුණාකර පළමුව මාසය තෝරන්න." : "Please select a month first.");
    }
    if (!ci.title.trim() || !ci.url.trim()) {
      return alert(
        isSi
          ? "කරුණාකර මාතෘකාව සහ Link හෝ ගොනුව (File) එක් කරන්න."
          : "Please enter title and URL or upload a file."
      );
    }

    const baseFolder = (S.folders || []).find((f) => f.id === selectedFid);
    let targetFolderId = selectedFid;

    update((s) => {
      // If Admin chose Vibhavyathamana class for a month that only had a Normal folder, auto-create the Vibhavyathamana folder
      if (
        (gradeFilter === 4 || gradeFilter === 5) &&
        contentClassType === "විභව්‍යතාමාන පන්තිය" &&
        baseFolder &&
        baseFolder.category !== "විභව්‍යතාමාන පන්තිය"
      ) {
        let vibFolder = s.folders.find(
          (f) =>
            Number(f.grade || 5) === Number(gradeFilter) &&
            String(f.month || "").trim() === String(baseFolder.month || "").trim() &&
            f.category === "විභව්‍යතාමාන පන්තිය"
        );
        if (!vibFolder) {
          vibFolder = {
            id: uid(),
            grade: Number(gradeFilter),
            month: baseFolder.month,
            name: `${baseFolder.month} · විභව්‍යතාමාන පන්තිය (${gradeFilter} ශ්‍රේණිය)`,
            category: "විභව්‍යතාමාන පන්තිය",
            price: 1500,
            zoomUrl: "",
            zoom_url: "",
            zoomSchedule: "",
            zoom_schedule: "",
            description: "4 සහ 5 ශ්‍රේණි විභව්‍යතාමාන විශේෂ පන්තිය",
            desc: "4 සහ 5 ශ්‍රේණි විභව්‍යතාමාන විශේෂ පන්තිය",
            isCurrentMonth: Boolean(baseFolder.isCurrentMonth || baseFolder.is_current_month),
            is_current_month: Boolean(baseFolder.isCurrentMonth || baseFolder.is_current_month),
          };
          s.folders.push(vibFolder);
        }
        targetFolderId = vibFolder.id;
      }

      s.items.push({
        id: uid(),
        fid: targetFolderId,
        type: ci.type,
        week: ci.week || "1 වන සතිය",
        title: ci.title.trim(),
        url: ci.url.trim(),
        subject: ci.subject.trim(),
        schedule: ci.schedule.trim(),
      });
    });

    if (targetFolderId !== selectedFid) {
      setSelectedFid(targetFolderId);
    }
    setCi((p) => ({ ...p, title: "", url: "", subject: "", schedule: "" }));
    setUploadedFileName("");
    setFileInputKey((k) => k + 1);
    setContentMsg(isSi ? "සාර්ථකව එක් කරන ලදී ✓" : "Added successfully ✓");
    setTimeout(() => setContentMsg(""), 2500);
  };

  const deleteItem = (itemId) => {
    deleteSupabaseItem(itemId);
    update((s) => {
      s.items = s.items.filter((i) => i.id !== itemId);
    });
  };

  const updatePayStatus = (payId, status, classMode = null) => {
    const currentPay = (S.pays || []).find((x) => x.id === payId);
    const baseDate = String(currentPay?.date || new Date().toLocaleDateString())
      .replace(/\s*·\s*රු\.\s*1500\s*\(පන්ති 2ම\)/g, "")
      .trim();
    const nextDate =
      classMode === "both"
        ? `${baseDate} · රු. 1500 (පන්ති 2ම)`
        : classMode === "normal"
        ? baseDate
        : currentPay?.date || baseDate;

    update((s) => {
      const p = s.pays.find((x) => x.id === payId);
      if (p) {
        p.status = status;
        if (classMode) p.date = nextDate;
      }
    });
    updateSupabasePayStatus(payId, status, classMode ? nextDate : null);
    if (viewSlip?.id === payId) setViewSlip(null);
  };

  const handleDeleteStudent = async (u) => {
    if (!confirm(isSi ? `${u.name} ඉවත් කරන්නද?` : `Remove ${u.name}?`)) return;
    await deleteSupabaseUser(u.id).catch(() => {});
    update((s) => {
      s.users = s.users.filter((x) => x.id !== u.id);
      s.pays = s.pays.filter((p) => p.uid !== u.id);
    });
  };

  const saveSettings = (e) => {
    e.preventDefault();
    update((s) => {
      s.set = {
        ...(s.set || {}),
        name: settingsForm.name.trim() || "පහ දිනන හපන්නු",
        hotline: settingsForm.hotline.trim() || "0705 771 778",
        bank: settingsForm.bank.trim(),
        smsGatewayUrl: settingsForm.smsGatewayUrl.trim(),
        smsApiKey: settingsForm.smsApiKey.trim(),
        waGroupG3: settingsForm.waGroupG3.trim(),
        waGroupG4: settingsForm.waGroupG4.trim(),
        waGroupG4Vib: settingsForm.waGroupG4Vib.trim(),
        waGroupG5: settingsForm.waGroupG5.trim(),
        waGroupG5Vib: settingsForm.waGroupG5Vib.trim(),
      };
      if (settingsForm.newAdminPass.trim()) {
        const adm = s.users.find((u) => u.admin);
        if (adm) adm.pass = settingsForm.newAdminPass.trim();
      }
    });
    setSettingsForm((p) => ({ ...p, newAdminPass: "" }));
    setSettingsMsg(isSi ? "සැකසුම් සුරකින ලදී ✓" : "Settings saved ✓");
    setTimeout(() => setSettingsMsg(""), 2500);
  };

  const handleLogout = () => {
    login(null);
    router.replace("/login");
  };

  const activeContentFolder =
    contentFolders.find((f) => f.id === selectedFid) || null;
  const monthItems = activeContentFolder
    ? (S.items || []).filter((i) => i.fid === activeContentFolder.id)
    : [];

  return (
    <div className="pdh-adm-shell">
      {/* Mobile Header */}
      <header className="pdh-adm-mhead">
        <div>
          <div style={{ fontWeight: 800, fontSize: "1.02rem" }}>
            {isSi ? "පහ දිනන හපන්නු · Admin" : "Admin Panel"}
          </div>
          <div style={{ fontSize: "0.75rem", opacity: 0.85 }}>
            {isSi ? `පොරොත්තු රිසිට්පත්: ${pendingCount}` : `Pending Receipts: ${pendingCount}`}
          </div>
        </div>
        <button type="button" className="pdh-adm-logout-sm" onClick={handleLogout}>
          {isSi ? "Logout" : "Logout"}
        </button>
      </header>

      <div className="pdh-adm-body">
        {/* Maroon Left Sidebar */}
        <aside className="pdh-adm-side">
          <div className="pdh-adm-brand">
            <div className="pdh-adm-logo">
              <img src={S.set?.logo || "/logo.jpg"} alt="Logo" />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: "0.95rem" }}>පහ දිනන හපන්නු</div>
              <div style={{ fontSize: "0.72rem", opacity: 0.8 }}>Admin Panel</div>
            </div>
          </div>

          <nav className="pdh-adm-nav">
            <button
              type="button"
              className={`pdh-adm-nav-btn ${tab === "receipts" ? "active" : ""}`}
              onClick={() => setTab("receipts")}
            >
              <span>🧾 {isSi ? "රිසිට්පත් අනුමත" : "Receipts"}</span>
              {pendingCount > 0 && <span className="pdh-adm-badge">{pendingCount}</span>}
            </button>
            <button
              type="button"
              className={`pdh-adm-nav-btn ${tab === "months" ? "active" : ""}`}
              onClick={() => setTab("months")}
            >
              <span>📅 {isSi ? "මාසික පන්ති" : "Months"}</span>
            </button>
            <button
              type="button"
              className={`pdh-adm-nav-btn ${tab === "content" ? "active" : ""}`}
              onClick={() => setTab("content")}
            >
              <span>🎬 {isSi ? "Video / PDF / Zoom" : "Videos & PDFs"}</span>
            </button>
            <button
              type="button"
              className={`pdh-adm-nav-btn ${tab === "students" ? "active" : ""}`}
              onClick={() => setTab("students")}
            >
              <span>👨‍🎓 {isSi ? "සිසුන් (ශ්‍රේණි අනුව)" : "Students"}</span>
            </button>
            <button
              type="button"
              className={`pdh-adm-nav-btn ${tab === "settings" ? "active" : ""}`}
              onClick={() => setTab("settings")}
            >
              <span>⚙️ {isSi ? "සැකසුම් (Settings)" : "Settings"}</span>
            </button>
          </nav>

          <div className="pdh-adm-side-foot">
            <button type="button" className="pdh-adm-foot-btn" onClick={toggleLang}>
              🌐 {isSi ? "English" : "සිංහල"}
            </button>
            <button type="button" className="pdh-adm-foot-btn" onClick={handleLogout}>
              🚪 {isSi ? "ඉවත් වන්න (Logout)" : "Logout"}
            </button>
          </div>
        </aside>

        {/* White Main Canvas */}
        <main className="pdh-adm-main">
          {/* Grade Switcher Bar for Months, Content & Students */}
          {tab !== "receipts" && tab !== "settings" && (
            <div className="pdh-adm-topbar">
              <div className="pdh-adm-grade-tabs">
                {[5, 4, 3].map((g) => (
                  <button
                    key={g}
                    type="button"
                    className={`pdh-adm-grade-pill ${gradeFilter === g ? "active" : ""}`}
                    onClick={() => setGradeFilter(g)}
                  >
                    {isSi ? `${g} ශ්‍රේණිය` : `Grade ${g}`}
                  </button>
                ))}
              </div>
              {tab === "months" && (
                <button type="button" className="pdh-adm-btn-primary" onClick={openAddMonth}>
                  + {isSi ? "අලුත් මාසයක්" : "Add Month"}
                </button>
              )}
            </div>
          )}

          {/* TAB 1: RECEIPTS APPROVAL */}
          {tab === "receipts" && (
            <section>
              <div className="pdh-adm-topbar">
                <h1 className="pdh-adm-h1">
                  {isSi ? "ගෙවීම් රිසිට්පත් අනුමත කිරීම" : "Receipt Approvals"}
                </h1>
                <div className="pdh-adm-grade-tabs">
                  {[
                    ["pending", isSi ? `පොරොත්තු (${pendingCount})` : `Pending (${pendingCount})`],
                    ["approved", isSi ? "අනුමත කළ" : "Approved"],
                    ["rejected", isSi ? "ප්‍රතික්ෂේප" : "Rejected"],
                    ["all", isSi ? "සියල්ල" : "All"],
                  ].map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      className={`pdh-adm-grade-pill ${payFilter === k ? "active" : ""}`}
                      onClick={() => setPayFilter(k)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredPays.length === 0 ? (
                <div className="pdh-adm-empty">
                  {isSi ? "මෙම කොටසේ රිසිට්පත් නොමැත." : "No receipts in this filter."}
                </div>
              ) : (
                <div className="pdh-adm-list">
                  {filteredPays.map((p) => {
                    const stUser = S.users.find((u) => u.id === p.uid);
                    const folder = S.folders.find((f) => f.id === p.fid);
                    return (
                      <div key={p.id} className="pdh-adm-card-row">
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 800, fontSize: "0.95rem" }}>
                            {stUser?.name || p.uid}{" "}
                            <span className="pdh-adm-tag">
                              {stUser?.grade ? `${stUser.grade} ශ්‍රේ.` : ""}
                            </span>
                          </div>
                          <div style={{ fontSize: "0.82rem", color: "#6e6568", marginTop: "2px" }}>
                            📞 {stUser?.phone || "-"} · 📅 {folder?.month || p.fid} · {p.date}
                          </div>
                        </div>

                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className="pdh-adm-btn-outline"
                            onClick={() => openSlipViewer(p, stUser, folder)}
                          >
                            🖼 {isSi ? "රිසිට්පත බලන්න" : "View Slip"}
                          </button>
                          {p.status !== "approved" && (
                            Number(stUser?.grade || 5) === 3 ? (
                              <button
                                type="button"
                                className="pdh-adm-btn-primary"
                                onClick={() => updatePayStatus(p.id, "approved", "normal")}
                              >
                                ✓ {isSi ? "Approve (1,000)" : "Approve"}
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  className="pdh-adm-btn-primary"
                                  onClick={() => updatePayStatus(p.id, "approved", "normal")}
                                >
                                  ✓ {isSi ? "සාමාන්‍ය (1,000)" : "Normal (1,000)"}
                                </button>
                                <button
                                  type="button"
                                  className="pdh-adm-btn-primary"
                                  style={{ background: "#b45309" }}
                                  onClick={() => updatePayStatus(p.id, "approved", "both")}
                                >
                                  ⭐ {isSi ? "පන්ති 2ම (1,500)" : "Both (1,500)"}
                                </button>
                              </>
                            )
                          )}
                          {p.status !== "rejected" && (
                            <button
                              type="button"
                              className="pdh-adm-btn-danger"
                              onClick={() => updatePayStatus(p.id, "rejected")}
                            >
                              ✕ {isSi ? "Reject" : "Reject"}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* TAB 2: MONTHS MANAGEMENT */}
          {tab === "months" && (
            <section>
              <h1 className="pdh-adm-h1" style={{ marginBottom: "14px" }}>
                {isSi ? `${gradeFilter} ශ්‍රේණිය — මාසික පන්ති` : `Grade ${gradeFilter} — Monthly Classes`}
              </h1>

              {gradeFolders.length === 0 ? (
                <div className="pdh-adm-empty">
                  {isSi ? "තවම මාසික පන්ති එක් කර නැත." : "No monthly classes added yet."}
                </div>
              ) : (
                <div className="pdh-adm-list">
                  {gradeFolders.map((f) => {
                    const isCurr = isRealCurrentMonth(f.month);
                    return (
                    <div key={f.id} className="pdh-adm-card-row">
                      <div>
                        <div style={{ fontWeight: 800, fontSize: "0.98rem", color: "#7a1c24" }}>
                          {f.month}
                          {f.category === "විභව්‍යතාමාන පන්තිය" && (
                            <span
                              className="pdh-adm-tag"
                              style={{ marginLeft: "8px", background: "#fef3c7", color: "#92400e" }}
                            >
                              ⭐ විභව්‍යතාමාන
                            </span>
                          )}
                          {isCurr && (
                            <span className="pdh-adm-tag" style={{ marginLeft: "8px" }}>
                              {isSi ? "වත්මන් මාසය" : "Current"}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: "0.82rem", color: "#6e6568", marginTop: "3px" }}>
                          රු. {f.price || 1000} · {f.category || "පේපර් පන්තිය"}
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <button type="button" className="pdh-adm-btn-outline" onClick={() => openEditMonth(f)}>
                          {isSi ? "වෙනස් කරන්න" : "Edit"}
                        </button>
                        <button type="button" className="pdh-adm-btn-danger" onClick={() => deleteMonth(f.id)}>
                          {isSi ? "මකන්න" : "Delete"}
                        </button>
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* TAB 3: ADD VIDEOS / PDF / ZOOM */}
          {tab === "content" && (
            <section>
              <h1 className="pdh-adm-h1" style={{ marginBottom: "12px" }}>
                {isSi ? `${gradeFilter} ශ්‍රේණිය — Video / PDF / Zoom එක් කිරීම` : `Grade ${gradeFilter} — Add Videos & PDFs`}
              </h1>

              {/* Class Type Toggle for Grade 4 & 5 */}
              {(gradeFilter === 4 || gradeFilter === 5) && (
                <div className="pdh-adm-grade-tabs" style={{ marginBottom: "14px" }}>
                  <button
                    type="button"
                    className={`pdh-adm-grade-pill ${contentClassType === "පේපර් පන්තිය" ? "active" : ""}`}
                    onClick={() => setContentClassType("පේපර් පන්තිය")}
                  >
                    📘 {isSi ? "සාමාන්‍ය පේපර් පන්තිය (1,000)" : "Normal Paper Class"}
                  </button>
                  <button
                    type="button"
                    className={`pdh-adm-grade-pill ${contentClassType === "විභව්‍යතාමාන පන්තිය" ? "active" : ""}`}
                    onClick={() => setContentClassType("විභව්‍යතාමාන පන්තිය")}
                  >
                    ⭐ {isSi ? "විභව්‍යතාමාන පන්තිය (1,500)" : "Vibhavyathamana Class"}
                  </button>
                </div>
              )}

              {/* Month & Week Dropdown Selectors */}
              {gradeFolders.length === 0 ? (
                <div className="pdh-adm-empty" style={{ marginBottom: "16px" }}>
                  {isSi
                    ? "මෙම ශ්‍රේණියට මාසික පන්ති නොමැත. පළමුව 'මාසික පන්ති' වෙතින් මාසයක් එක් කරන්න."
                    : "No months in this grade yet. Add a month first."}
                </div>
              ) : (
                <div className="pdh-adm-grid2" style={{ marginBottom: "16px", maxWidth: "680px" }}>
                  <div className="pdh-adm-field">
                    <label>{isSi ? "අදාළ මාසය තෝරන්න:" : "Select Month:"}</label>
                    <select value={selectedFid} onChange={(e) => setSelectedFid(e.target.value)}>
                      {(contentFolders.length > 0 ? contentFolders : gradeFolders).map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.month} {contentClassType === "විභව්‍යතාමාන පන්තිය" ? "— ⭐ විභව්‍යතාමාන පන්තිය" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="pdh-adm-field">
                    <label>{isSi ? "සතිය / විශේෂ පන්ති තෝරන්න:" : "Select Week / Special Class:"}</label>
                    <select
                      value={ci.week}
                      onChange={(e) => setCi((p) => ({ ...p, week: e.target.value }))}
                    >
                      {WEEK_OPTIONS.map((w) => (
                        <option key={w} value={w}>
                          {w === "විශේෂ පන්ති" ? `⭐ ${w} (Special Class)` : w}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="pdh-adm-form-card">
                <form onSubmit={addContentItem} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  {/* Type Selector Pills */}
                  <div className="pdh-adm-field">
                    <label>{isSi ? "වර්ගය තෝරන්න (Type)" : "Content Type"}</label>
                    <div className="pdh-adm-grade-tabs">
                      {[
                        ["video", isSi ? "🎬 Video" : "🎬 Video"],
                        ["pdf", isSi ? "📄 PDF පේපර් / සටහන්" : "📄 PDF Note / Paper"],
                        ["zoom", isSi ? "📹 Zoom Live" : "📹 Zoom Live"],
                      ].map(([tKey, tLabel]) => (
                        <button
                          key={tKey}
                          type="button"
                          className={`pdh-adm-grade-pill ${ci.type === tKey ? "active" : ""}`}
                          onClick={() => {
                            setCi((p) => ({ ...p, type: tKey, url: "" }));
                            setUploadedFileName("");
                            if (tKey === "zoom") setInputMode("link");
                          }}
                        >
                          {tLabel}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Link vs Upload Toggle (just like before, for Video & PDF) */}
                  {ci.type !== "zoom" && (
                    <div className="pdh-adm-field">
                      <label>{isSi ? "ඇතුළත් කරන ආකාරය" : "Input Method"}</label>
                      <div className="pdh-adm-grade-tabs">
                        <button
                          type="button"
                          className={`pdh-adm-grade-pill ${inputMode === "link" ? "active" : ""}`}
                          onClick={() => {
                            setInputMode("link");
                            setCi((p) => ({ ...p, url: "" }));
                            setUploadedFileName("");
                          }}
                        >
                          🔗 {isSi ? "Link එකක් යොදන්න" : "Paste Link"}
                        </button>
                        <button
                          type="button"
                          className={`pdh-adm-grade-pill ${inputMode === "upload" ? "active" : ""}`}
                          onClick={() => {
                            setInputMode("upload");
                            setCi((p) => ({ ...p, url: "" }));
                            setUploadedFileName("");
                          }}
                        >
                          📁 {isSi ? "File එකක් Upload කරන්න" : "Upload File"}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="pdh-adm-grid2">
                    <div className="pdh-adm-field">
                      <label>{isSi ? "මාතෘකාව (Title)" : "Title"}</label>
                      <input
                        type="text"
                        placeholder={isSi ? "උදා: 31 - 1 කොටස වීඩියෝ සාකච්ඡාව" : "Enter title"}
                        value={ci.title}
                        onChange={(e) => setCi((p) => ({ ...p, title: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="pdh-adm-field">
                      <label>{isSi ? "කාලසටහන / විස්තරය (Schedule)" : "Schedule / Subtitle"}</label>
                      <input
                        type="text"
                        placeholder={isSi ? "උදා: දෙසැ. 03 බ්‍රහස්පතින්දා" : "e.g. 45 min"}
                        value={ci.schedule}
                        onChange={(e) => setCi((p) => ({ ...p, schedule: e.target.value }))}
                      />
                    </div>
                  </div>

                  {inputMode === "link" || ci.type === "zoom" ? (
                    <div className="pdh-adm-field">
                      <label>
                        {ci.type === "pdf"
                          ? isSi
                            ? "PDF Link එක"
                            : "PDF URL"
                          : ci.type === "zoom"
                          ? "Zoom Meeting Link"
                          : "YouTube Video Link"}
                      </label>
                      <input
                        type="text"
                        placeholder={
                          ci.type === "pdf"
                            ? "/papers/paper.pdf or https://..."
                            : ci.type === "zoom"
                            ? "https://zoom.us/j/..."
                            : "https://youtu.be/..."
                        }
                        value={ci.url}
                        onChange={(e) => setCi((p) => ({ ...p, url: e.target.value }))}
                        required
                      />
                    </div>
                  ) : (
                    <div className="pdh-adm-field">
                      <label>
                        {ci.type === "pdf"
                          ? isSi
                            ? "PDF ගොනුව තෝරන්න (3.5MB දක්වා):"
                            : "Select PDF File (up to 3.5MB):"
                          : isSi
                          ? "Video ගොනුව තෝරන්න (3.5MB දක්වා):"
                          : "Select Video File (up to 3.5MB):"}
                      </label>
                      <input
                        key={fileInputKey}
                        type="file"
                        accept={ci.type === "pdf" ? "application/pdf" : "video/*"}
                        onChange={handleContentFileUpload}
                      />
                      {uploadedFileName && (
                        <div style={{ fontSize: "0.82rem", color: "#15803d", fontWeight: 700, marginTop: "4px" }}>
                          ✓ තෝරාගත් ගොනුව: {uploadedFileName}
                        </div>
                      )}
                    </div>
                  )}

                  <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    <button type="submit" className="pdh-adm-btn-primary">
                      + {isSi ? "තෝරාගත් මාසයට එක් කරන්න" : "Add to Selected Month"}
                    </button>
                    {contentMsg && (
                      <span style={{ color: "#15803d", fontWeight: 700, fontSize: "0.88rem" }}>
                        {contentMsg}
                      </span>
                    )}
                  </div>
                </form>
              </div>

              <h2 style={{ fontSize: "1rem", fontWeight: 800, margin: "20px 0 10px", color: "#1e1b1c" }}>
                {isSi ? "තෝරාගත් මාසයේ අන්තර්ගතය" : "Items in Selected Month"}
              </h2>
              {monthItems.length === 0 ? (
                <div className="pdh-adm-empty">
                  {isSi ? "මෙම මාසයට තවම Video හෝ PDF එක් කර නැත." : "No items added yet."}
                </div>
              ) : (
                <div className="pdh-adm-list">
                  {monthItems.map((it) => (
                    <div key={it.id} className="pdh-adm-card-row">
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: "0.92rem" }}>
                          <span className="pdh-adm-tag" style={{ marginRight: "6px" }}>
                            {it.type.toUpperCase()}
                          </span>
                          {it.week && (
                            <span
                              className="pdh-adm-tag"
                              style={{
                                marginRight: "8px",
                                background: it.week.includes("විශේෂ") ? "#fef3c7" : "#f3f4f6",
                                color: it.week.includes("විශේෂ") ? "#92400e" : "#374151",
                              }}
                            >
                              {it.week}
                            </span>
                          )}
                          {it.title}
                        </div>
                        <div style={{ fontSize: "0.78rem", color: "#6e6568", marginTop: "2px", wordBreak: "break-all" }}>
                          {it.url?.startsWith("data:") ? "Uploaded PDF File" : it.url}
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: "8px", flexShrink: 0 }}>
                        {it.type === "zoom" ? (
                          <a
                            href={it.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="pdh-adm-btn-outline"
                            style={{ textDecoration: "none" }}
                          >
                            👁 {isSi ? "බලන්න" : "Open"}
                          </a>
                        ) : (
                          <button
                            type="button"
                            className="pdh-adm-btn-outline"
                            onClick={() => setPreviewItem(it)}
                          >
                            👁 {isSi ? "බලන්න" : "View"}
                          </button>
                        )}
                        <button
                          type="button"
                          className="pdh-adm-btn-danger"
                          onClick={() => deleteItem(it.id)}
                        >
                          {isSi ? "මකන්න" : "Delete"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* TAB 4: STUDENTS BY GRADE */}
          {tab === "students" && (() => {
            const getStudentTier = (u) => {
              const userApproved = (S.pays || []).filter(
                (p) => p.uid === u.id && p.status === "approved"
              );
              const hasBundle = userApproved.some((p) =>
                String(p.date || "").includes("පන්ති 2ම")
              );
              const hasVib = userApproved.some((p) => {
                const fl = (S.folders || []).find((f) => f.id === p.fid);
                return fl?.category === "විභව්‍යතාමාන පන්තිය";
              });
              const hasNormal = userApproved.some((p) => {
                const fl = (S.folders || []).find((f) => f.id === p.fid);
                return fl?.category !== "විභව්‍යතාමාන පන්තිය";
              });
              if (hasBundle || (hasVib && hasNormal) || hasVib) return "both";
              if (hasNormal) return "normal";
              return "none";
            };

            const normalCount = studentsInGrade.filter((u) => getStudentTier(u) === "normal").length;
            const bothCount = studentsInGrade.filter((u) => getStudentTier(u) === "both").length;
            const displayedStudents = studentsInGrade.filter((u) => {
              if (studentClassFilter === "all") return true;
              return getStudentTier(u) === studentClassFilter;
            });

            return (
              <section>
                <div className="pdh-adm-topbar">
                  <h1 className="pdh-adm-h1">
                    {isSi
                      ? `${gradeFilter} ශ්‍රේණියේ සිසුන් (${studentsInGrade.length})`
                      : `Grade ${gradeFilter} Students (${studentsInGrade.length})`}
                  </h1>
                  <input
                    type="text"
                    className="pdh-adm-search"
                    placeholder={isSi ? "නම හෝ අංකය සොයන්න..." : "Search name or phone..."}
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                  />
                </div>

                {/* Class enrollment counts */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(165px, 1fr))",
                    gap: "10px",
                    marginBottom: "14px",
                  }}
                >
                  <div className="pdh-adm-form-card" style={{ padding: "12px 14px" }}>
                    <div style={{ fontSize: "0.78rem", color: "#6e6568", fontWeight: 700 }}>
                      {isSi ? "මුළු සිසුන්" : "Total Students"}
                    </div>
                    <div style={{ fontSize: "1.45rem", fontWeight: 800, color: "#7a1c24" }}>
                      {studentsInGrade.length}
                    </div>
                  </div>
                  <div className="pdh-adm-form-card" style={{ padding: "12px 14px" }}>
                    <div style={{ fontSize: "0.78rem", color: "#6e6568", fontWeight: 700 }}>
                      {isSi ? "සාමාන්‍ය පන්තිය පමණක් (1,000)" : "Normal Class Only"}
                    </div>
                    <div style={{ fontSize: "1.45rem", fontWeight: 800, color: "#15803d" }}>
                      {normalCount}
                    </div>
                  </div>
                  {(gradeFilter === 4 || gradeFilter === 5) && (
                    <div
                      className="pdh-adm-form-card"
                      style={{ padding: "12px 14px", background: "#fffbeb", borderColor: "rgba(245,158,11,0.45)" }}
                    >
                      <div style={{ fontSize: "0.78rem", color: "#92400e", fontWeight: 700 }}>
                        {isSi ? "⭐ පන්ති 2ම (1,500)" : "⭐ Both Classes (1,500)"}
                      </div>
                      <div style={{ fontSize: "1.45rem", fontWeight: 800, color: "#b45309" }}>
                        {bothCount}
                      </div>
                    </div>
                  )}
                </div>

                {(gradeFilter === 4 || gradeFilter === 5) && (
                  <div className="pdh-adm-grade-tabs" style={{ marginBottom: "14px" }}>
                    {[
                      ["all", isSi ? `සියල්ල (${studentsInGrade.length})` : `All (${studentsInGrade.length})`],
                      ["normal", isSi ? `සාමාන්‍ය පමණක් (${normalCount})` : `Normal (${normalCount})`],
                      ["both", isSi ? `⭐ පන්ති 2ම (${bothCount})` : `⭐ Both (${bothCount})`],
                    ].map(([k, lbl]) => (
                      <button
                        key={k}
                        type="button"
                        className={`pdh-adm-grade-pill ${studentClassFilter === k ? "active" : ""}`}
                        onClick={() => setStudentClassFilter(k)}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                )}

                {displayedStudents.length === 0 ? (
                  <div className="pdh-adm-empty">
                    {isSi ? `${gradeFilter} ශ්‍රේණියේ සිසුන් හමු නොවීය.` : `No students found in Grade ${gradeFilter}.`}
                  </div>
                ) : (
                  <div className="pdh-adm-list">
                    {displayedStudents.map((u) => {
                      const tier = getStudentTier(u);
                      const approvedMonths = (S.pays || [])
                        .filter((p) => p.uid === u.id && p.status === "approved")
                        .map((p) => {
                          const fl = S.folders.find((f) => f.id === p.fid);
                          const isBundle = String(p.date || "").includes("පන්ති 2ම");
                          return `${fl?.month || p.fid}${isBundle ? " (පන්ති 2ම)" : ""}`;
                        });
                      return (
                        <div key={u.id} className="pdh-adm-card-row">
                          <div>
                            <div style={{ fontWeight: 800, fontSize: "0.95rem", display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                              <span>{u.name}</span>
                              {tier === "both" && (
                                <span className="pdh-adm-tag" style={{ background: "#fef3c7", color: "#92400e" }}>
                                  ⭐ පන්ති 2ම (1,500)
                                </span>
                              )}
                              {tier === "normal" && (
                                <span className="pdh-adm-tag" style={{ background: "#dcfce7", color: "#166534" }}>
                                  සාමාන්‍ය (1,000)
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: "0.82rem", color: "#6e6568", marginTop: "2px" }}>
                              📞 {u.phone} · {isSi ? `${u.grade || 5} ශ්‍රේණිය` : `Grade ${u.grade || 5}`}
                            </div>
                            <div style={{ fontSize: "0.78rem", color: "#7a1c24", marginTop: "4px", fontWeight: 600 }}>
                              {approvedMonths.length > 0
                                ? `${isSi ? "ගෙවූ මාස:" : "Paid:"} ${approvedMonths.join(", ")}`
                                : isSi
                                ? "තවම ගෙවූ මාස නැත"
                                : "No paid months"}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="pdh-adm-btn-danger"
                            onClick={() => handleDeleteStudent(u)}
                          >
                            {isSi ? "ඉවත් කරන්න" : "Remove"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })()}

          {/* TAB 5: SETTINGS */}
          {tab === "settings" && (
            <section>
              <h1 className="pdh-adm-h1" style={{ marginBottom: "14px" }}>
                {isSi ? "පද්ධති සැකසුම් (Settings)" : "System Settings"}
              </h1>

              <div className="pdh-adm-form-card" style={{ maxWidth: "640px" }}>
                <form onSubmit={saveSettings} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  <div className="pdh-adm-grid2">
                    <div className="pdh-adm-field">
                      <label>{isSi ? "පන්තියේ නම (Class Name)" : "Class Name"}</label>
                      <input
                        type="text"
                        value={settingsForm.name}
                        onChange={(e) => setSettingsForm((p) => ({ ...p, name: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="pdh-adm-field">
                      <label>{isSi ? "WhatsApp / Hotline අංකය" : "WhatsApp / Hotline"}</label>
                      <input
                        type="text"
                        placeholder="0705 771 778"
                        value={settingsForm.hotline}
                        onChange={(e) => setSettingsForm((p) => ({ ...p, hotline: e.target.value }))}
                        required
                      />
                    </div>
                  </div>

                  <div className="pdh-adm-field">
                    <label>{isSi ? "බැංකු ගිණුම් විස්තර (Bank Details)" : "Bank Details"}</label>
                    <textarea
                      rows={4}
                      placeholder={isSi ? "බැංකුව, ගිණුම් අංකය, ශාඛාව, නම..." : "Bank name, account number, branch..."}
                      value={settingsForm.bank}
                      onChange={(e) => setSettingsForm((p) => ({ ...p, bank: e.target.value }))}
                      required
                    />
                  </div>

                  <div className="pdh-adm-grid2">
                    <div className="pdh-adm-field">
                      <label>{isSi ? "Traccar SMS Gateway URL (IP / Tunnel)" : "Traccar SMS Gateway URL(s)"}</label>
                      <input
                        type="text"
                        placeholder="http://192.168.117.143:8082"
                        value={settingsForm.smsGatewayUrl}
                        onChange={(e) => setSettingsForm((p) => ({ ...p, smsGatewayUrl: e.target.value }))}
                      />
                    </div>
                    <div className="pdh-adm-field">
                      <label>{isSi ? "Traccar API Key / Token" : "Traccar API Key"}</label>
                      <input
                        type="text"
                        placeholder="15c520a7-375b-41bf-bc5a-b4511e0c866f"
                        value={settingsForm.smsApiKey}
                        onChange={(e) => setSettingsForm((p) => ({ ...p, smsApiKey: e.target.value }))}
                      />
                    </div>
                  </div>

                  {/* WhatsApp Group Links per Grade & Class */}
                  <div
                    style={{
                      background: "#ffffff",
                      border: "1px solid #eedadf",
                      borderRadius: "14px",
                      padding: "14px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "10px",
                    }}
                  >
                    <div style={{ fontWeight: 800, fontSize: "0.9rem", color: "#7a1c24" }}>
                      💬 {isSi ? "WhatsApp සමූහ සබැඳි (ගෙවීම් අනුමත සිසුන්ට පමණක් පෙනේ)" : "WhatsApp Group Links (Paid Students Only)"}
                    </div>

                    <div className="pdh-adm-field">
                      <label>{isSi ? "3 ශ්‍රේණිය — සාමාන්‍ය පන්තිය WhatsApp Link" : "Grade 3 Normal WhatsApp Link"}</label>
                      <input
                        type="url"
                        placeholder="https://chat.whatsapp.com/..."
                        value={settingsForm.waGroupG3}
                        onChange={(e) => setSettingsForm((p) => ({ ...p, waGroupG3: e.target.value }))}
                      />
                    </div>

                    <div className="pdh-adm-grid2">
                      <div className="pdh-adm-field">
                        <label>{isSi ? "4 ශ්‍රේණිය — සාමාන්‍ය පන්තිය Link" : "Grade 4 Normal WhatsApp Link"}</label>
                        <input
                          type="url"
                          placeholder="https://chat.whatsapp.com/..."
                          value={settingsForm.waGroupG4}
                          onChange={(e) => setSettingsForm((p) => ({ ...p, waGroupG4: e.target.value }))}
                        />
                      </div>
                      <div className="pdh-adm-field">
                        <label>{isSi ? "⭐ 4 ශ්‍රේණිය — විභව්‍යතාමාන Link" : "⭐ Grade 4 Vibhavyathamana Link"}</label>
                        <input
                          type="url"
                          placeholder="https://chat.whatsapp.com/..."
                          value={settingsForm.waGroupG4Vib}
                          onChange={(e) => setSettingsForm((p) => ({ ...p, waGroupG4Vib: e.target.value }))}
                        />
                      </div>
                    </div>

                    <div className="pdh-adm-grid2">
                      <div className="pdh-adm-field">
                        <label>{isSi ? "5 ශ්‍රේණිය — සාමාන්‍ය පන්තිය Link" : "Grade 5 Normal WhatsApp Link"}</label>
                        <input
                          type="url"
                          placeholder="https://chat.whatsapp.com/..."
                          value={settingsForm.waGroupG5}
                          onChange={(e) => setSettingsForm((p) => ({ ...p, waGroupG5: e.target.value }))}
                        />
                      </div>
                      <div className="pdh-adm-field">
                        <label>{isSi ? "⭐ 5 ශ්‍රේණිය — විභව්‍යතාමාන Link" : "⭐ Grade 5 Vibhavyathamana Link"}</label>
                        <input
                          type="url"
                          placeholder="https://chat.whatsapp.com/..."
                          value={settingsForm.waGroupG5Vib}
                          onChange={(e) => setSettingsForm((p) => ({ ...p, waGroupG5Vib: e.target.value }))}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pdh-adm-field">
                    <label>
                      {isSi
                        ? "නව පාලක මුරපදය (වෙනස් කිරීමට අවශ්‍ය නම් පමණක්)"
                        : "New Admin Password (leave blank to keep current)"}
                    </label>
                    <input
                      type="password"
                      placeholder="••••••••"
                      value={settingsForm.newAdminPass}
                      onChange={(e) => setSettingsForm((p) => ({ ...p, newAdminPass: e.target.value }))}
                    />
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    <button type="submit" className="pdh-adm-btn-primary">
                      💾 {isSi ? "සැකසුම් සුරකින්න (Save Settings)" : "Save Settings"}
                    </button>
                    {settingsMsg && (
                      <span style={{ color: "#15803d", fontWeight: 700, fontSize: "0.88rem" }}>
                        {settingsMsg}
                      </span>
                    )}
                  </div>
                </form>
              </div>
            </section>
          )}
        </main>
      </div>

      {/* Add / Edit Month Modal */}
      {showMonthModal && (
        <div className="pdh-adm-backdrop" onClick={() => setShowMonthModal(false)}>
          <div className="pdh-adm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pdh-adm-mhead-row">
              <h3>{editingFolderId ? (isSi ? "මාසය වෙනස් කරන්න" : "Edit Month") : (isSi ? "අලුත් මාසයක් එක් කරන්න" : "Add New Month")}</h3>
              <button type="button" onClick={() => setShowMonthModal(false)}>✕</button>
            </div>
            <form onSubmit={saveMonth} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div className="pdh-adm-grid2">
                <div className="pdh-adm-field">
                  <label>{isSi ? "ශ්‍රේණිය" : "Grade"}</label>
                  <select value={mf.grade} onChange={(e) => setMf((p) => ({ ...p, grade: Number(e.target.value) }))}>
                    <option value={5}>5 ශ්‍රේණිය</option>
                    <option value={4}>4 ශ්‍රේණිය</option>
                    <option value={3}>3 ශ්‍රේණිය</option>
                  </select>
                </div>
                <div className="pdh-adm-field">
                  <label>{isSi ? "මාසික ගාස්තුව (රු.)" : "Fee (Rs.)"}</label>
                  <input
                    type="number"
                    value={mf.price}
                    onChange={(e) => setMf((p) => ({ ...p, price: e.target.value }))}
                    required
                  />
                </div>
              </div>

              {(Number(mf.grade) === 4 || Number(mf.grade) === 5) && (
                <div className="pdh-adm-field">
                  <label>{isSi ? "පන්ති වර්ගය (Class Type)" : "Class Type"}</label>
                  <select
                    value={mf.category}
                    onChange={(e) => {
                      const cat = e.target.value;
                      setMf((p) => ({
                        ...p,
                        category: cat,
                        price:
                          cat === "විභව්‍යතාමාන පන්තිය"
                            ? "1500"
                            : Number(p.grade) === 3
                            ? "800"
                            : "1000",
                      }));
                    }}
                  >
                    <option value="පේපර් පන්තිය">
                      {isSi ? "පේපර් පන්තිය (සාමාන්‍ය · රු. 1,000)" : "Paper Class (Normal · Rs. 1,000)"}
                    </option>
                    <option value="විභව්‍යතාමාන පන්තිය">
                      {isSi ? "⭐ විභව්‍යතාමාන පන්තිය (රු. 1,500)" : "⭐ Vibhavyathamana Class (Rs. 1,500)"}
                    </option>
                  </select>
                </div>
              )}

              <div className="pdh-adm-field">
                <label>{isSi ? "මාසය (උදා: 2026 දෙසැම්බර්)" : "Month Name"}</label>
                <input
                  type="text"
                  value={mf.month}
                  onChange={(e) => setMf((p) => ({ ...p, month: e.target.value }))}
                  required
                />
              </div>

              <div className="pdh-adm-field">
                <label>{isSi ? "විස්තරය / කාලසටහන (Schedule / Note)" : "Schedule / Description"}</label>
                <textarea
                  rows={2}
                  placeholder="උදා: සෙන. සවස 6.30 - 9.00"
                  value={mf.description}
                  onChange={(e) => setMf((p) => ({ ...p, description: e.target.value }))}
                />
              </div>

              <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "0.86rem", fontWeight: 700 }}>
                <input
                  type="checkbox"
                  checked={mf.isCurrentMonth}
                  onChange={(e) => setMf((p) => ({ ...p, isCurrentMonth: e.target.checked }))}
                />
                {isSi ? "වත්මන් මාසය ලෙස සකසන්න" : "Set as Current Month"}
              </label>

              <button type="submit" className="pdh-adm-btn-primary">
                {isSi ? "සුරකින්න (Save)" : "Save Month"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* View Receipt Slip Modal */}
      {viewSlip && (
        <div className="pdh-adm-backdrop" onClick={() => setViewSlip(null)}>
          <div className="pdh-adm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pdh-adm-mhead-row">
              <h3>{viewSlip.studentName || "Receipt"} · {viewSlip.monthName}</h3>
              <button type="button" onClick={() => setViewSlip(null)}>✕</button>
            </div>
            {loadingSlip ? (
              <div style={{ padding: "40px 20px", textAlign: "center", color: "#7a1c24", fontWeight: 700 }}>
                {isSi ? "රිසිට්පත් පින්තූරය පූරණය වෙමින්..." : "Loading receipt image..."}
              </div>
            ) : viewSlip.slip ? (
              <img
                src={viewSlip.slip}
                alt="Payment Slip"
                style={{
                  width: "100%",
                  maxHeight: "65vh",
                  objectFit: "contain",
                  borderRadius: "12px",
                  border: "1px solid #eedadf",
                  marginBottom: "14px",
                }}
              />
            ) : (
              <div style={{ padding: "32px 20px", textAlign: "center", color: "#6e6568", border: "1px dashed #eedadf", borderRadius: "12px", marginBottom: "14px" }}>
                {isSi ? "මෙම රිසිට්පත සඳහා පින්තූරයක් හමු නොවීය." : "No receipt image found for this payment."}
              </div>
            )}
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              {Number(viewSlip.studentGrade || 5) === 3 ? (
                <button
                  type="button"
                  className="pdh-adm-btn-primary"
                  style={{ flex: 1 }}
                  onClick={() => updatePayStatus(viewSlip.id, "approved", "normal")}
                >
                  ✓ {isSi ? "Approve (1,000)" : "Approve"}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="pdh-adm-btn-primary"
                    style={{ flex: 1 }}
                    onClick={() => updatePayStatus(viewSlip.id, "approved", "normal")}
                  >
                    ✓ {isSi ? "සාමාන්‍ය (1,000)" : "Normal (1,000)"}
                  </button>
                  <button
                    type="button"
                    className="pdh-adm-btn-primary"
                    style={{ flex: 1, background: "#b45309" }}
                    onClick={() => updatePayStatus(viewSlip.id, "approved", "both")}
                  >
                    ⭐ {isSi ? "පන්ති 2ම (1,500)" : "Both (1,500)"}
                  </button>
                </>
              )}
              <button
                type="button"
                className="pdh-adm-btn-danger"
                onClick={() => updatePayStatus(viewSlip.id, "rejected")}
              >
                ✕ {isSi ? "Reject" : "Reject"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Preview Uploaded Video / PDF Modal */}
      {previewItem && (
        <div className="pdh-adm-backdrop" onClick={() => setPreviewItem(null)}>
          <div
            className="pdh-adm-modal"
            style={{ maxWidth: "820px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pdh-adm-mhead-row">
              <h3>{previewItem.title}</h3>
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                {previewItem.type === "pdf" && (
                  <a
                    href={previewItem.url}
                    download
                    target="_blank"
                    rel="noopener noreferrer"
                    className="pdh-adm-btn-primary"
                    style={{ textDecoration: "none", padding: "6px 12px" }}
                  >
                    Download PDF
                  </a>
                )}
                <button type="button" onClick={() => setPreviewItem(null)}>✕</button>
              </div>
            </div>
            {previewItem.type === "pdf" ? (
              <iframe
                src={previewItem.url}
                title={previewItem.title}
                style={{
                  width: "100%",
                  height: "70vh",
                  border: "1px solid #eedadf",
                  borderRadius: "12px",
                }}
              />
            ) : (
              <VideoPlayer url={previewItem.url} title={previewItem.title} />
            )}
          </div>
        </div>
      )}

      <style jsx>{`
        .pdh-adm-shell {
          min-height: 100vh;
          background: #ffffff;
          color: #1e1b1c;
          font-family: "Figtree", "Noto Sans Sinhala", sans-serif;
          display: flex;
          flex-direction: column;
        }
        .pdh-adm-shell :global(h1),
        .pdh-adm-shell :global(h2),
        .pdh-adm-shell :global(h3) {
          font-family: "Figtree", "Noto Sans Sinhala", sans-serif;
          color: inherit;
        }
        .pdh-adm-mhead {
          background: #7a1c24;
          color: #ffffff;
          padding: 12px 16px;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .pdh-adm-logout-sm {
          background: rgba(255, 255, 255, 0.16);
          color: #ffffff;
          border: 1px solid rgba(255, 255, 255, 0.25);
          border-radius: 9999px;
          padding: 6px 12px;
          font-size: 0.78rem;
          font-weight: 700;
          cursor: pointer;
        }
        .pdh-adm-body {
          flex: 1;
          display: flex;
          flex-direction: column;
        }
        .pdh-adm-side {
          background: #7a1c24;
          color: #ffffff;
          padding: 10px 12px;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .pdh-adm-brand,
        .pdh-adm-side-foot {
          display: none;
        }
        .pdh-adm-nav {
          display: flex;
          gap: 6px;
          overflow-x: auto;
        }
        .pdh-adm-nav-btn {
          border: none;
          background: rgba(255, 255, 255, 0.12);
          color: #ffffff;
          border-radius: 10px;
          padding: 8px 12px;
          font-size: 0.82rem;
          font-weight: 700;
          cursor: pointer;
          white-space: nowrap;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .pdh-adm-nav-btn.active {
          background: #ffffff;
          color: #7a1c24;
        }
        .pdh-adm-badge {
          background: #f59e0b;
          color: #0f172a;
          font-size: 0.72rem;
          font-weight: 800;
          padding: 2px 7px;
          border-radius: 9999px;
        }
        .pdh-adm-main {
          flex: 1;
          padding: 16px;
          min-width: 0;
        }
        .pdh-adm-topbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px;
          margin-bottom: 16px;
        }
        .pdh-adm-h1 {
          margin: 0;
          font-size: 1.25rem;
          font-weight: 800;
          color: #7a1c24;
        }
        .pdh-adm-grade-tabs {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }
        .pdh-adm-grade-pill {
          background: #fbf2f3;
          color: #6e6568;
          border: 1px solid #eedadf;
          border-radius: 9999px;
          padding: 7px 14px;
          font-size: 0.82rem;
          font-weight: 700;
          cursor: pointer;
        }
        .pdh-adm-grade-pill.active {
          background: #7a1c24;
          color: #ffffff;
          border-color: #7a1c24;
        }
        .pdh-adm-list {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .pdh-adm-card-row {
          background: #ffffff;
          border: 1px solid #eedadf;
          border-radius: 14px;
          padding: 14px 16px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px;
        }
        .pdh-adm-tag {
          background: #fbf2f3;
          color: #7a1c24;
          font-size: 0.72rem;
          font-weight: 700;
          padding: 3px 8px;
          border-radius: 9999px;
        }
        .pdh-adm-btn-primary {
          background: #7a1c24;
          color: #ffffff;
          border: none;
          border-radius: 9999px;
          padding: 8px 16px;
          font-size: 0.82rem;
          font-weight: 700;
          cursor: pointer;
        }
        .pdh-adm-btn-outline {
          background: #fbf2f3;
          color: #7a1c24;
          border: 1px solid #eedadf;
          border-radius: 9999px;
          padding: 8px 14px;
          font-size: 0.82rem;
          font-weight: 700;
          cursor: pointer;
        }
        .pdh-adm-btn-danger {
          background: #fef2f2;
          color: #b91c1c;
          border: 1px solid #fecaca;
          border-radius: 9999px;
          padding: 8px 14px;
          font-size: 0.82rem;
          font-weight: 700;
          cursor: pointer;
        }
        .pdh-adm-form-card {
          background: #fbf2f3;
          border: 1px solid #eedadf;
          border-radius: 16px;
          padding: 16px;
        }
        .pdh-adm-grid2 {
          display: grid;
          grid-template-columns: 1fr;
          gap: 12px;
        }
        .pdh-adm-field {
          display: flex;
          flex-direction: column;
          gap: 5px;
        }
        .pdh-adm-field label {
          font-size: 0.82rem;
          font-weight: 700;
          color: #272224;
        }
        .pdh-adm-field input,
        .pdh-adm-field select,
        .pdh-adm-field textarea,
        .pdh-adm-search {
          padding: 10px 12px;
          border-radius: 10px;
          border: 1.5px solid #e5d2d6;
          background: #ffffff;
          color: #1e1b1c;
          font-size: 0.9rem;
          font-family: inherit;
        }
        .pdh-adm-empty {
          padding: 24px;
          border: 1px dashed #e5d2d6;
          border-radius: 14px;
          text-align: center;
          color: #6e6568;
          font-size: 0.9rem;
        }
        .pdh-adm-backdrop {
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
        .pdh-adm-modal {
          background: #ffffff;
          border-radius: 20px;
          width: 100%;
          max-width: 460px;
          padding: 20px;
          max-height: 90vh;
          overflow-y: auto;
        }
        .pdh-adm-mhead-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 14px;
        }
        .pdh-adm-mhead-row h3 {
          margin: 0;
          font-size: 1.05rem;
          font-weight: 800;
          color: #7a1c24;
        }
        .pdh-adm-mhead-row button {
          background: #fbf2f3;
          color: #7a1c24;
          border: none;
          width: 30px;
          height: 30px;
          border-radius: 9999px;
          font-weight: 800;
          cursor: pointer;
        }

        @media (min-width: 768px) {
          .pdh-adm-mhead {
            display: none;
          }
          .pdh-adm-body {
            flex-direction: row;
          }
          .pdh-adm-side {
            width: 245px;
            flex-shrink: 0;
            min-height: 100vh;
            padding: 22px 14px;
          }
          .pdh-adm-brand {
            display: flex;
            align-items: center;
            gap: 10px;
            margin-bottom: 20px;
            padding: 0 6px;
          }
          .pdh-adm-logo {
            width: 38px;
            height: 38px;
            border-radius: 10px;
            overflow: hidden;
            background: #ffffff;
          }
          .pdh-adm-logo img {
            width: 100%;
            height: 100%;
            object-fit: cover;
          }
          .pdh-adm-nav {
            flex-direction: column;
            overflow-x: visible;
          }
          .pdh-adm-nav-btn {
            background: transparent;
            padding: 11px 12px;
            font-size: 0.88rem;
          }
          .pdh-adm-nav-btn:hover {
            background: rgba(255, 255, 255, 0.1);
          }
          .pdh-adm-side-foot {
            margin-top: auto;
            padding-top: 14px;
            border-top: 1px solid rgba(255, 255, 255, 0.16);
            display: flex;
            flex-direction: column;
            gap: 6px;
          }
          .pdh-adm-foot-btn {
            background: transparent;
            border: none;
            color: rgba(255, 255, 255, 0.9);
            text-align: left;
            padding: 8px 12px;
            font-size: 0.85rem;
            font-weight: 600;
            cursor: pointer;
            border-radius: 8px;
          }
          .pdh-adm-foot-btn:hover {
            background: rgba(255, 255, 255, 0.1);
          }
          .pdh-adm-main {
            padding: 28px 36px 48px;
          }
          .pdh-adm-grid2 {
            grid-template-columns: 1fr 1fr;
          }
        }
      `}</style>
    </div>
  );
}
