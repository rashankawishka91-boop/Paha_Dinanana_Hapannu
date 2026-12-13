// Lightweight Supabase REST API Client for Paha Dinana Hapannu
// Connects directly to Supabase PostgREST without extra bundle dependencies

const DEFAULT_SUPABASE_URL = "https://smmhdbarqogyjxzuvner.supabase.co";
const DEFAULT_SUPABASE_KEY = [
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9",
  "eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNtbWhkYmFycW9neWp4enV2bmVyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTE5NTU0MzQsImV4cCI6MjEwNzUzMTQzNH0",
  "F_XPy7ajgArjl8T3vz7yp26dEpyYDgbEvWJpWLfFiMg"
].join(".");

export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL;
export const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_KEY;

const getHeaders = (extra = {}) => ({
  apikey: SUPABASE_ANON_KEY,
  Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
  "Content-Type": "application/json",
  ...extra
});

/**
 * Load application state from Supabase (merges relational tables & paha_dinana_state)
 */
export async function fetchSupabaseState() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;

  try {
    const [stateRes, uRes, fRes, iRes, pRes, sRes] = await Promise.all([
      fetch(`${SUPABASE_URL}/rest/v1/paha_dinana_state?id=eq.main&select=data,updated_at`, {
        headers: getHeaders(),
        cache: "no-store"
      }),
      fetch(`${SUPABASE_URL}/rest/v1/users?select=*`, { headers: getHeaders(), cache: "no-store" }),
      fetch(`${SUPABASE_URL}/rest/v1/folders?select=*`, { headers: getHeaders(), cache: "no-store" }),
      fetch(`${SUPABASE_URL}/rest/v1/items?select=*`, { headers: getHeaders(), cache: "no-store" }),
      fetch(`${SUPABASE_URL}/rest/v1/pays?select=*`, { headers: getHeaders(), cache: "no-store" }),
      fetch(`${SUPABASE_URL}/rest/v1/settings?id=eq.1&select=*`, { headers: getHeaders(), cache: "no-store" })
    ]);

    let stateBlob = null;
    if (stateRes.ok) {
      const rows = await stateRes.json();
      if (Array.isArray(rows) && rows.length > 0 && rows[0]?.data && Object.keys(rows[0].data).length > 0) {
        stateBlob = rows[0].data;
      }
    }

    const [usersTable, foldersRaw, itemsTable, paysTable, settingsRows] = await Promise.all([
      uRes.ok ? uRes.json() : [],
      fRes.ok ? fRes.json() : [],
      iRes.ok ? iRes.json() : [],
      pRes.ok ? pRes.json() : [],
      sRes.ok ? sRes.json() : []
    ]);

    // Merge users from both stateBlob and usersTable so no user is ever lost
    const userMap = new Map();
    if (Array.isArray(usersTable)) {
      usersTable.forEach(u => {
        if (u && u.id) {
          userMap.set(String(u.id), {
            id: String(u.id),
            name: u.name,
            phone: u.phone,
            pass: u.pass,
            grade: Number(u.grade) || 5,
            admin: Boolean(u.admin)
          });
        }
      });
    }
    if (Array.isArray(stateBlob?.users)) {
      stateBlob.users.forEach(u => {
        if (u && u.id) {
          userMap.set(String(u.id), {
            id: String(u.id),
            name: u.name,
            phone: u.phone,
            pass: u.pass,
            grade: Number(u.grade) || 5,
            admin: Boolean(u.admin)
          });
        }
      });
    }

    const mappedFoldersFromTable = Array.isArray(foldersRaw)
      ? foldersRaw.map(f => ({
          id: f.id,
          grade: Number(f.grade) || 5,
          month: f.month || "2026 නොවැම්බර්",
          isCurrentMonth: Boolean(f.is_current_month),
          name: f.name,
          category: f.category || "මාසික පේපර් පන්තිය",
          price: Number(f.price) || (Number(f.grade) === 3 ? 800 : 1000),
          papersCount: f.papers_count || "දිනකට පේපර් 2ක් + Zoom Live",
          subjects: f.subjects || "පරිසරය, මව්බස, ගණිතය, දෙමළ, ඉංග්‍රීසි",
          zoomUrl: f.zoom_url || "https://zoom.us/j/94771234567",
          zoomSchedule: f.zoom_schedule || "",
          desc: f.description || ""
        }))
      : [];

    const finalUsers = Array.from(userMap.values());
    const finalFolders =
      Array.isArray(stateBlob?.folders) && stateBlob.folders.length > 0
        ? stateBlob.folders
        : mappedFoldersFromTable;
    const finalItems =
      Array.isArray(stateBlob?.items) && stateBlob.items.length > 0
        ? stateBlob.items
        : Array.isArray(itemsTable)
        ? itemsTable
        : [];
    const payMap = new Map();
    if (Array.isArray(stateBlob?.pays)) {
      stateBlob.pays.forEach(p => {
        if (p && p.id) payMap.set(String(p.id), p);
      });
    }
    if (Array.isArray(paysTable)) {
      paysTable.forEach(p => {
        if (p && p.id) {
          const existing = payMap.get(String(p.id));
          payMap.set(String(p.id), existing ? { ...existing, ...p, slip: p.slip || existing.slip || "" } : p);
        }
      });
    }
    const finalPays = Array.from(payMap.values());

    if (finalUsers.length === 0 && finalFolders.length === 0) {
      return null;
    }

    return {
      users: finalUsers,
      folders: finalFolders,
      items: finalItems,
      pays: finalPays,
      attendance: stateBlob?.attendance || undefined,
      gradeDetails: Array.isArray(stateBlob?.gradeDetails) ? stateBlob.gradeDetails : undefined,
      set: stateBlob?.set || (settingsRows?.[0]
        ? {
            name: settingsRows[0].name,
            slogan: settingsRows[0].slogan,
            logo: settingsRows[0].logo,
            hotline: settingsRows[0].hotline,
            bank: settingsRows[0].bank
          }
        : undefined)
    };
  } catch (err) {
    console.warn("Supabase fetch error:", err?.message);
    return null;
  }
}

/**
 * Save / Sync application state to Supabase (updates relational tables & paha_dinana_state in parallel)
 */
export async function syncSupabaseState(state, { includePays = false } = {}) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !state) return;

  try {
    const tasks = [];

    // Keep paha_dinana_state lightweight (~15KB instead of 5MB+) by storing slips in pays table
    const lightweightState = {
      ...state,
      pays: Array.isArray(state.pays)
        ? state.pays.map(p => ({ ...p, slip: p.slip?.startsWith("data:") ? "" : (p.slip || "") }))
        : []
    };

    // 1. Upsert into paha_dinana_state
    tasks.push(
      fetch(`${SUPABASE_URL}/rest/v1/paha_dinana_state?on_conflict=id`, {
        method: "POST",
        headers: getHeaders({
          Prefer: "resolution=merge-duplicates,return=minimal"
        }),
        body: JSON.stringify({
          id: "main",
          data: lightweightState,
          updated_at: new Date().toISOString()
        })
      }).catch(e => console.warn("paha_dinana_state sync err:", e))
    );

    // 2. Upsert users table directly
    if (Array.isArray(state.users) && state.users.length > 0) {
      const cleanUsers = state.users.map(u => ({
        id: String(u.id),
        name: String(u.name || ""),
        phone: String(u.phone || ""),
        pass: String(u.pass || ""),
        grade: [3, 4, 5].includes(Number(u.grade)) ? Number(u.grade) : 5,
        admin: Boolean(u.admin)
      }));

      tasks.push(
        fetch(`${SUPABASE_URL}/rest/v1/users?on_conflict=id`, {
          method: "POST",
          headers: getHeaders({ Prefer: "resolution=merge-duplicates,return=minimal" }),
          body: JSON.stringify(cleanUsers)
        }).catch(e => console.warn("users sync err:", e))
      );
    }

    // 3. Upsert folders table FIRST (so items foreign key fid always exists)
    if (Array.isArray(state.folders) && state.folders.length > 0) {
      const cleanFolders = state.folders.map(f => ({
        id: String(f.id),
        grade: [3, 4, 5].includes(Number(f.grade)) ? Number(f.grade) : 5,
        month: String(f.month || "2026 නොවැම්බර්"),
        is_current_month: Boolean(f.isCurrentMonth),
        name: String(f.name || ""),
        category: String(f.category || "මාසික පේපර් පන්තිය"),
        price: Number(f.price) || (Number(f.grade) === 3 ? 800 : 1000),
        papers_count: String(f.papersCount || ""),
        subjects: String(f.subjects || ""),
        zoom_url: String(f.zoomUrl || ""),
        zoom_schedule: String(f.zoomSchedule || ""),
        description: String(f.desc || "")
      }));

      await fetch(`${SUPABASE_URL}/rest/v1/folders?on_conflict=id`, {
        method: "POST",
        headers: getHeaders({ Prefer: "resolution=merge-duplicates,return=minimal" }),
        body: JSON.stringify(cleanFolders)
      }).catch(e => console.warn("folders sync err:", e));
    }

    // 4. Upsert items table AFTER folders exist
    if (Array.isArray(state.items) && state.items.length > 0) {
      const cleanItems = state.items.map(i => ({
        id: String(i.id),
        fid: String(i.fid),
        type: ["zoom", "video", "pdf"].includes(i.type) ? i.type : "video",
        week: String(i.week || "1 වන සතිය"),
        subject: String(i.subject || "විෂයයන් 5ම"),
        title: String(i.title || ""),
        url: String(i.url || ""),
        schedule: String(i.schedule || "")
      }));

      tasks.push(
        fetch(`${SUPABASE_URL}/rest/v1/items?on_conflict=id`, {
          method: "POST",
          headers: getHeaders({ Prefer: "resolution=merge-duplicates,return=minimal" }),
          body: JSON.stringify(cleanItems)
        }).catch(e => console.warn("items sync err:", e))
      );
    }

    // 5. Upsert settings table too so bank/hotline stay synced across both tables
    if (state.set) {
      tasks.push(
        fetch(`${SUPABASE_URL}/rest/v1/settings?on_conflict=id`, {
          method: "POST",
          headers: getHeaders({ Prefer: "resolution=merge-duplicates,return=minimal" }),
          body: JSON.stringify({
            id: 1,
            name: String(state.set.name || ""),
            slogan: String(state.set.slogan || ""),
            logo: String(state.set.logo || "/logo.jpg"),
            hotline: String(state.set.hotline || ""),
            bank: String(state.set.bank || "")
          })
        }).catch(e => console.warn("settings sync err:", e))
      );
    }

    // 6. Upsert pays table (only when includePays is true so we don't re-upload 5MB of slips on every edit)
    if (includePays && Array.isArray(state.pays) && state.pays.length > 0) {
      const cleanPays = state.pays.map(p => ({
        id: String(p.id),
        uid: String(p.uid),
        fid: String(p.fid),
        slip: String(p.slip || ""),
        status: ["pending", "approved", "rejected"].includes(p.status) ? p.status : "pending",
        date: String(p.date || "")
      }));

      tasks.push(
        fetch(`${SUPABASE_URL}/rest/v1/pays?on_conflict=id`, {
          method: "POST",
          headers: getHeaders({ Prefer: "resolution=merge-duplicates,return=minimal" }),
          body: JSON.stringify(cleanPays)
        }).catch(e => console.warn("pays sync err:", e))
      );
    }

    await Promise.all(tasks);
  } catch (err) {
    console.warn("Supabase sync skipped:", err?.message);
  }
}

export async function fetchSupabasePaySlip(payId) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !payId) return "";
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/pays?id=eq.${encodeURIComponent(String(payId))}&select=slip`,
      { headers: getHeaders(), cache: "no-store" }
    );
    if (!res.ok) return "";
    const rows = await res.json();
    return rows?.[0]?.slip || "";
  } catch {
    return "";
  }
}

export async function updateSupabasePayStatus(payId, status, updatedDate = null) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !payId) return;
  const cleanStatus = ["pending", "approved", "rejected"].includes(status) ? status : "pending";
  const patchPayload = updatedDate !== null ? { status: cleanStatus, date: String(updatedDate) } : { status: cleanStatus };
  try {
    // 1. Fast direct PATCH on pays table
    await fetch(`${SUPABASE_URL}/rest/v1/pays?id=eq.${encodeURIComponent(String(payId))}`, {
      method: "PATCH",
      headers: getHeaders({ Prefer: "return=minimal" }),
      body: JSON.stringify(patchPayload)
    });

    // 2. Also update paha_dinana_state JSON blob so both stay in sync
    const res = await fetch(`${SUPABASE_URL}/rest/v1/paha_dinana_state?id=eq.main&select=data`, {
      headers: getHeaders(),
      cache: "no-store"
    });
    if (res.ok) {
      const rows = await res.json();
      const blob = rows?.[0]?.data;
      if (blob && Array.isArray(blob.pays)) {
        const nextBlob = {
          ...blob,
          pays: blob.pays.map(p =>
            String(p.id) === String(payId)
              ? { ...p, ...patchPayload }
              : p
          )
        };
        await fetch(`${SUPABASE_URL}/rest/v1/paha_dinana_state?id=eq.main`, {
          method: "PATCH",
          headers: getHeaders({ Prefer: "return=minimal" }),
          body: JSON.stringify({ data: nextBlob, updated_at: new Date().toISOString() })
        });
      }
    }
  } catch (err) {
    console.warn("Supabase pay status update error:", err?.message);
  }
}

/**
 * Permanently delete a folder (month) and its items from Supabase
 */
export async function deleteSupabaseFolder(fid) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !fid) return;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/items?fid=eq.${encodeURIComponent(String(fid))}`, {
      method: "DELETE",
      headers: getHeaders({ Prefer: "return=minimal" })
    });
    await fetch(`${SUPABASE_URL}/rest/v1/pays?fid=eq.${encodeURIComponent(String(fid))}`, {
      method: "DELETE",
      headers: getHeaders({ Prefer: "return=minimal" })
    });
    await fetch(`${SUPABASE_URL}/rest/v1/folders?id=eq.${encodeURIComponent(String(fid))}`, {
      method: "DELETE",
      headers: getHeaders({ Prefer: "return=minimal" })
    });
  } catch (err) {
    console.warn("Supabase delete folder error:", err?.message);
  }
}

/**
 * Permanently delete a lesson item from Supabase
 */
export async function deleteSupabaseItem(itemId) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !itemId) return;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/items?id=eq.${encodeURIComponent(String(itemId))}`, {
      method: "DELETE",
      headers: getHeaders({ Prefer: "return=minimal" })
    });
  } catch (err) {
    console.warn("Supabase delete item error:", err?.message);
  }
}

/**
 * Permanently delete a registered student from Supabase users & pays tables
 */
export async function deleteSupabaseUser(userId) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !userId) return;
  try {
    await Promise.all([
      fetch(`${SUPABASE_URL}/rest/v1/pays?uid=eq.${encodeURIComponent(String(userId))}`, {
        method: "DELETE",
        headers: getHeaders({ Prefer: "return=minimal" })
      }),
      fetch(`${SUPABASE_URL}/rest/v1/users?id=eq.${encodeURIComponent(String(userId))}`, {
        method: "DELETE",
        headers: getHeaders({ Prefer: "return=minimal" })
      })
    ]);
  } catch (err) {
    console.warn("Supabase delete user error:", err?.message);
  }
}
