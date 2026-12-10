// Hostinger PHP + MySQL Admin Dashboard Connector (admin.html)
const HOSTINGER_API_URL = "api.php";

const ADMIN_RECORD_KEYS = {
  "alanwar_stock_ledger_v1": "stock_ledger",
  "alanwar_workers_v1": "workers",
  "alanwar_expenses_v1": "expenses",
  "alanwar_weekly_audits_v1": "weekly_audits",
  "alanwar_att_cycle_start_v1": "att_cycle"
};

const RAW_SET_ITEM = localStorage.setItem.bind(localStorage);

let isPullingFromCloud = false;
let lastKnownOrderIds = new Set();
let lastKnownOrderJson = new Map();
let ordersPollTimer = null;
let lastOrdersSig = "";
let hostingerConfigured = false;
let hostingerNeedsSetup = false;
window.__isHostingerCloud = true;

function hasActiveLocalSession() {
  if (window.__anwarLocalMode) return true;
  try {
    const raw = localStorage.getItem("alanwar_local_admin_session_v1");
    if (raw) {
      const ses = JSON.parse(raw);
      return !!(ses && ses.email);
    }
  } catch (e) {}
  return false;
}

function showLocalAuthFallback() {
  if (typeof window.initLocalAuthHandlers === "function") window.initLocalAuthHandlers();
  const ov = document.getElementById("cloud-auth-overlay");
  const sp = document.getElementById("auth-loading-spinner");
  const fm = document.getElementById("auth-form-container");
  if (hasActiveLocalSession()) {
    if (sp) sp.style.display = "none";
    if (ov) ov.style.display = "none";
  } else {
    if (sp) sp.style.display = "none";
    if (fm) fm.style.display = "block";
  }
}

async function apiRequest(action, options) {
  try {
    const opts = options || {};
    const qs = new URLSearchParams({ action: String(action || "") });
    if (opts.params && typeof opts.params === "object") {
      Object.entries(opts.params).forEach(([k, v]) => qs.set(k, String(v === undefined || v === null ? "" : v)));
    }
    const fetchOpts = Object.assign({
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" }
    }, opts);
    delete fetchOpts.params;
    const res = await fetch(`${HOSTINGER_API_URL}?${qs.toString()}`, fetchOpts);
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    if (!ct.includes("application/json")) return null;
    const data = await res.json();
    return data && typeof data === "object" ? data : null;
  } catch (e) {
    return null;
  }
}

function escHtml(s) {
  return String(s === undefined || s === null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function renderCloudAdminsTable(rows) {
  const tbody = document.getElementById("adminsTableBody");
  if (!tbody) return;
  const _t = typeof window.tx === "function" ? window.tx : (s => s);
  const _en = (window.currentAdminLang === "en" || localStorage.getItem("adminLang") === "en");
  const list = Array.isArray(rows) ? rows : [];
  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:30px;color:var(--muted);">${escHtml(_t("لا يوجد مشرفون مسجلون على قاعدة البيانات بعد."))}</td></tr>`;
    if (typeof window.scheduleApplyPageLang === "function") window.scheduleApplyPageLang();
    return;
  }
  const defs = Array.isArray(window.ADMIN_PERM_DEFS) ? window.ADMIN_PERM_DEFS : [];
  tbody.innerHTML = list.map(u => {
    const isSup = u.role === "superadmin";
    const isSusp = u.role === "suspended";
    const badge = isSup
      ? `<span class="adm-role-badge is-super">${escHtml(_t("👑 سوبر أدمن"))}</span>`
      : (isSusp ? `<span class="inv-status-pill unpaid">${escHtml(_t("🚫 موقوف"))}</span>` : `<span class="adm-role-badge is-admin">${escHtml(_t("🛡️ أدمن عادي"))}</span>`);
    const p = u.permissions || {};
    const discCap = p.max_discount !== undefined ? p.max_discount : 200;
    const pHtml = isSup
      ? `<span class="perm-mini-tag" style="color:#9E7312;border-color:rgba(212,175,55,.45);">${escHtml(_t("كل الصلاحيات + الجرد + الإعدادات + المشرفين (خصم مفتوح)"))}</span>`
      : `<div class="perm-tags-wrap"><span class="perm-mini-tag">${escHtml(_t(`سقف الخصم: ${discCap} ج.م`))}</span>` +
        defs.filter(d => p[d.key]).map(d => `<span class="perm-mini-tag">${escHtml(_t(d.label))}</span>`).join("") +
        "</div>";
    const dt = u.created_at ? new Date(u.created_at).toLocaleDateString(_en ? "en-GB" : "ar-EG") : "Hostinger";
    return `
      <tr>
        <td><div style="font-weight:900;">${escHtml(u.display_name || "")}</div><div style="font-size:13px;color:var(--silver);">${escHtml(u.email)}</div></td>
        <td>${badge}</td>
        <td>${pHtml}</td>
        <td style="direction:ltr;text-align:start;">${escHtml(dt)}</td>
        <td>
          <div class="order-actions">
            <button type="button" class="btn-action btn-waybill-qr" onclick="openEditAdminModal('${escHtml(u.id)}')">${escHtml(_t("✏️ تعديل الصلاحيات"))}</button>
          </div>
        </td>
      </tr>`;
  }).join("");
  if (typeof window.scheduleApplyPageLang === "function") window.scheduleApplyPageLang();
}

function renderCloudActivityLogs(rows) {
  const tbody = document.getElementById("activityLogsTableBody");
  if (!tbody) return;
  const _t = typeof window.tx === "function" ? window.tx : (s => s);
  const _en = (window.currentAdminLang === "en" || localStorage.getItem("adminLang") === "en");
  const list = Array.isArray(rows) ? rows : [];
  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;padding:30px;color:var(--muted);">${escHtml(_t("لا توجد نشاطات مسجلة حتى الآن."))}</td></tr>`;
    if (typeof window.scheduleApplyPageLang === "function") window.scheduleApplyPageLang();
    return;
  }
  tbody.innerHTML = list.map(d => {
    const dt = d.created_at ? new Date(d.created_at).toLocaleString(_en ? "en-GB" : "ar-EG") : "";
    return `
      <tr>
        <td style="font-size:12.5px;color:var(--silver);white-space:nowrap;">${escHtml(dt)}</td>
        <td><div style="font-weight:800;">${escHtml(d.email)}</div></td>
        <td style="font-weight:900;color:var(--gold);">${escHtml(d.action)}</td>
        <td style="font-size:13px;">${escHtml(d.details || "—")}</td>
      </tr>`;
  }).join("");
  if (typeof window.filterActivityLogsRows === "function") window.filterActivityLogsRows();
  if (typeof window.scheduleApplyPageLang === "function") window.scheduleApplyPageLang();
}

window.saveCloudAdminEdit = async function (uid, payload) {
  if (!window.__isCloudSession || !hostingerConfigured) return false;
  const res = await apiRequest("update_admin", {
    method: "POST",
    body: JSON.stringify({
      id: uid,
      display_name: payload.display_name,
      role: payload.role,
      permissions: payload.permissions,
      password: payload.password || ""
    })
  });
  if (res && res.ok && Array.isArray(res.admins)) {
    const map = {};
    res.admins.forEach(r => { map[r.id] = Object.assign({ uid: r.id }, r); });
    window.__cloudAdminsMap = map;
    renderCloudAdminsTable(res.admins);
    return true;
  }
  if (res && res.error && typeof window.showToast === "function") {
    window.showToast(res.error);
  }
  return false;
};

function stripCostsFromProducts(list) {
  return (Array.isArray(list) ? list : []).map(p => {
    const clone = Object.assign({}, p);
    delete clone.cost_price;
    return clone;
  });
}

function cacheOrdersSnapshot(list) {
  const arr = Array.isArray(list) ? list : [];
  lastKnownOrderIds = new Set(arr.map(o => String(o.id)));
  lastKnownOrderJson = new Map();
  arr.forEach(o => {
    try { lastKnownOrderJson.set(String(o.id), JSON.stringify(o)); } catch (e) {}
  });
}

async function syncOrdersDiffToCloud(ordersArr) {
  if (!window.__isCloudSession || !hostingerConfigured) return;
  const list = Array.isArray(ordersArr) ? ordersArr : [];
  const nextIds = new Set(list.map(o => String(o.id)));
  const deletedIds = [];
  lastKnownOrderIds.forEach(id => { if (!nextIds.has(id)) deletedIds.push(id); });

  const changedOrders = [];
  list.forEach(o => {
    const id = String(o.id);
    let snap = "";
    try { snap = JSON.stringify(o); } catch (e) {}
    if (!snap || lastKnownOrderJson.get(id) !== snap) {
      changedOrders.push(o);
    }
  });
  cacheOrdersSnapshot(list);

  if (!changedOrders.length && !deletedIds.length) return;
  const res = await apiRequest("sync_orders", {
    method: "POST",
    body: JSON.stringify({ orders: changedOrders, deleted_ids: deletedIds })
  });
  if (res && res.ok && res.orders_sig) {
    lastOrdersSig = res.orders_sig;
  }
}

function patchStorageSync() {
  if (localStorage.__anwarHostingerPatched) return;
  localStorage.__anwarHostingerPatched = true;
  localStorage.setItem = function (key, value) {
    RAW_SET_ITEM(key, value);
    if (isPullingFromCloud || !window.__isCloudSession || !hostingerConfigured) return;
    try {
      if (key === "alanwar_products_v2") {
        const prods = JSON.parse(value || "[]");
        apiRequest("save_store", {
          method: "POST",
          body: JSON.stringify({ key: "products", value: window.__realRole === "superadmin" ? prods : stripCostsFromProducts(prods) })
        });
      } else if (key === "alanwar_settings_v2") {
        const stg = JSON.parse(value || "{}");
        apiRequest("save_store", {
          method: "POST",
          body: JSON.stringify({ key: "settings", value: stg })
        });
      } else if (key === "alanwar_orders_v2") {
        const ords = JSON.parse(value || "[]");
        syncOrdersDiffToCloud(ords);
      } else if (ADMIN_RECORD_KEYS[key]) {
        const recKey = ADMIN_RECORD_KEYS[key];
        const parsed = recKey === "att_cycle" ? String(value) : JSON.parse(value || "[]");
        apiRequest("save_record", {
          method: "POST",
          body: JSON.stringify({ key: recKey, value: parsed })
        });
      }
    } catch (e) {}
  };
}
patchStorageSync();

async function pullCloudStateForAdmin(isSuper) {
  const data = await apiRequest("admin_pull", { method: "GET" });
  if (!data || !data.ok) return;

  isPullingFromCloud = true;
  try {
    const store = data.store || {};
    const recMap = data.records || {};

    if (Array.isArray(store.products) && store.products.length) {
      RAW_SET_ITEM("alanwar_products_v2", JSON.stringify(store.products));
    } else if (isSuper) {
      const curProds = JSON.parse(localStorage.getItem("alanwar_products_v2") || "[]");
      if (curProds.length) {
        await apiRequest("save_store", { method: "POST", body: JSON.stringify({ key: "products", value: curProds }) });
      }
    }

    if (store.settings && typeof store.settings === "object" && Object.keys(store.settings).length) {
      RAW_SET_ITEM("alanwar_settings_v2", JSON.stringify(store.settings));
    } else if (isSuper) {
      const curStg = localStorage.getItem("alanwar_settings_v2");
      if (curStg) {
        await apiRequest("save_store", { method: "POST", body: JSON.stringify({ key: "settings", value: JSON.parse(curStg) }) });
      }
    }

    for (const [lsKey, recKey] of Object.entries(ADMIN_RECORD_KEYS)) {
      if (recMap[recKey] !== undefined && recMap[recKey] !== null) {
        const strVal = recKey === "att_cycle" ? String(recMap[recKey]) : JSON.stringify(recMap[recKey]);
        RAW_SET_ITEM(lsKey, strVal);
      } else if (isSuper) {
        const cur = localStorage.getItem(lsKey);
        if (cur !== null) {
          const val = recKey === "att_cycle" ? cur : JSON.parse(cur);
          await apiRequest("save_record", { method: "POST", body: JSON.stringify({ key: recKey, value: val }) });
        }
      }
    }

    if (Array.isArray(data.orders)) {
      RAW_SET_ITEM("alanwar_orders_v2", JSON.stringify(data.orders));
      cacheOrdersSnapshot(data.orders);
      lastOrdersSig = String(data.orders_sig || "");
    }

    if (isSuper && Array.isArray(data.admins)) {
      const map = {};
      data.admins.forEach(r => { map[r.id] = Object.assign({ uid: r.id }, r); });
      window.__cloudAdminsMap = map;
      renderCloudAdminsTable(data.admins);
    }

    if (isSuper && Array.isArray(data.logs)) {
      renderCloudActivityLogs(data.logs);
    }
  } finally {
    isPullingFromCloud = false;
  }
}

function stopOrdersPolling() {
  if (ordersPollTimer) {
    clearInterval(ordersPollTimer);
    ordersPollTimer = null;
  }
}

function startOrdersPolling() {
  stopOrdersPolling();
  ordersPollTimer = setInterval(async () => {
    if (document.hidden || !window.__isCloudSession || !hostingerConfigured) return;
    const res = await apiRequest("poll_orders", { method: "GET", params: { sig: lastOrdersSig } });
    if (res && res.ok && res.changed && Array.isArray(res.orders)) {
      isPullingFromCloud = true;
      RAW_SET_ITEM("alanwar_orders_v2", JSON.stringify(res.orders));
      cacheOrdersSnapshot(res.orders);
      lastOrdersSig = String(res.sig || "");
      isPullingFromCloud = false;
      if (typeof window.loadDashboardData === "function") window.loadDashboardData();
    }
  }, 6000);
}

async function handleCloudSessionActive(user) {
  if (!user) return;
  window.__isCloudSession = true;
  const ov = document.getElementById("cloud-auth-overlay");
  if (ov) ov.style.display = "none";
  const lb = document.getElementById("auth-logout-btn");
  if (lb) lb.style.display = "";
  const em = document.getElementById("header-admin-email");
  if (em) em.textContent = user.display_name || user.email || "المشرف";

  const role = user.role || "admin";
  const permissions = user.permissions || null;

  await pullCloudStateForAdmin(role === "superadmin");

  if (typeof window.applyAdminRoleState === "function") {
    window.applyAdminRoleState({ role, permissions, isCloud: true });
  }
  if (typeof window.loadDashboardData === "function") window.loadDashboardData();
  if (typeof window.loadSiteSettings === "function") window.loadSiteSettings();
  if (typeof window.renderWorkersGrid === "function") window.renderWorkersGrid();

  if (!window.__cloudLogPatched && typeof window.logAdminActivity === "function") {
    window.__cloudLogPatched = true;
    const origLog = window.logAdminActivity;
    window.logAdminActivity = function (actionType, details) {
      origLog.apply(this, arguments);
      if (window.__isCloudSession && hostingerConfigured) {
        apiRequest("log_activity", {
          method: "POST",
          body: JSON.stringify({
            action: String(actionType || "إجراء إداري"),
            details: String(details || "—")
          })
        }).then(res => {
          if (res && res.ok && Array.isArray(res.logs) && window.__realRole === "superadmin") {
            renderCloudActivityLogs(res.logs);
          }
        });
      }
    };
  }

  startOrdersPolling();
}

function updateAuthCardForSetupMode(isSetup) {
  hostingerNeedsSetup = !!isSetup;
  const _t = typeof window.tx === "function" ? window.tx : (s => s);
  const card = document.getElementById("auth-form-container");
  if (!card) return;
  const h2 = card.querySelector("h2");
  const p = card.querySelector("p");
  const btn = document.getElementById("auth-login-btn");
  const fBtn = document.getElementById("auth-forgot-btn");
  if (isSetup) {
    if (h2) h2.textContent = _t("👑 تهيئة السوبر أدمن (أول تشغيل)");
    if (p) p.textContent = _t("قاعدة بيانات Hostinger جاهزة — أنشئ حساب السوبر أدمن الأول الآن");
    if (btn) btn.textContent = _t("👑 إنشاء حساب السوبر أدمن والدخول");
    if (fBtn) fBtn.style.display = "none";
  } else {
    if (h2) h2.textContent = _t("تسجيل الدخول للإدارة");
    if (p) p.textContent = _t("يرجى إدخال بياناتك للوصول للوحة التحكم");
    if (btn) btn.textContent = _t("دخول");
    if (fBtn) fBtn.style.display = "";
  }
  if (typeof window.scheduleApplyPageLang === "function") window.scheduleApplyPageLang();
}

async function initHostingerAdmin() {
  const status = await apiRequest("auth_status", { method: "GET" });
  if (!status || !status.ok || !status.configured) {
    hostingerConfigured = false;
    showLocalAuthFallback();
    return;
  }

  hostingerConfigured = true;

  const loginBtn = document.getElementById("auth-login-btn");
  const forgotBtn = document.getElementById("auth-forgot-btn");
  const logoutBtn = document.getElementById("auth-logout-btn");
  const errBox = document.getElementById("auth-error");

  if (loginBtn && !loginBtn.dataset.hostingerWired) {
    loginBtn.dataset.hostingerWired = "1";
    loginBtn.addEventListener("click", async () => {
      if (window.__anwarLocalMode) return;
      const email = ((document.getElementById("auth-email") || {}).value || "").trim().toLowerCase();
      const pass = (document.getElementById("auth-password") || {}).value || "";
      if (!email || !email.includes("@") || pass.length < 6) {
        const _t = typeof window.tx === "function" ? window.tx : (s => s);
        if (errBox) {
          errBox.textContent = _t("⚠️ يرجى إدخال بريد إلكتروني صحيح وكلمة مرور 6 أحرف على الأقل.");
          errBox.style.display = "block";
        }
        return;
      }
      if (errBox) { errBox.style.display = "none"; errBox.textContent = ""; }

      const endpoint = hostingerNeedsSetup ? "setup_superadmin" : "login";
      const res = await apiRequest(endpoint, {
        method: "POST",
        body: JSON.stringify({ email, password: pass })
      });
      if (res && res.ok && res.user) {
        hostingerNeedsSetup = false;
        updateAuthCardForSetupMode(false);
        await handleCloudSessionActive(res.user);
      } else if (errBox) {
        const _t = typeof window.tx === "function" ? window.tx : (s => s);
        errBox.textContent = (res && res.error) ? _t(res.error) : _t("❌ تعذر تسجيل الدخول.");
        errBox.style.display = "block";
      }
    });
  }

  if (forgotBtn && !forgotBtn.dataset.hostingerForgotWired) {
    forgotBtn.dataset.hostingerForgotWired = "1";
    forgotBtn.addEventListener("click", () => {
      if (!errBox || window.__anwarLocalMode) return;
      const _t = typeof window.tx === "function" ? window.tx : (s => s);
      errBox.textContent = _t("ℹ️ يمكن للسوبر أدمن تعيين كلمة مرور جديدة لأي مشرف من تبويب «المشرفين والصلاحيات» ← تعديل الصلاحيات.");
      errBox.style.display = "block";
    });
  }

  if (logoutBtn && !logoutBtn.dataset.hostingerLogoutWired) {
    logoutBtn.dataset.hostingerLogoutWired = "1";
    logoutBtn.addEventListener("click", async () => {
      if (!window.__isCloudSession) return;
      stopOrdersPolling();
      await apiRequest("logout", { method: "POST" });
      window.__isCloudSession = false;
      const ov = document.getElementById("cloud-auth-overlay");
      const sp = document.getElementById("auth-loading-spinner");
      const fm = document.getElementById("auth-form-container");
      if (sp) sp.style.display = "none";
      if (fm) fm.style.display = "block";
      if (ov) ov.style.display = "flex";
      logoutBtn.style.display = "none";
    });
  }

  const cBtn = document.getElementById("createNewAdminBtn");
  if (cBtn && !cBtn.dataset.hostingerCreateWired) {
    cBtn.dataset.hostingerCreateWired = "1";
    cBtn.addEventListener("click", async () => {
      if (!window.__isCloudSession || !hostingerConfigured) return;
      const em = document.getElementById("newAdminEmail").value.trim();
      const pw = document.getElementById("newAdminPassword").value;
      const nm = ((document.getElementById("newAdminName") || {}).value || "").trim();
      const rl = (document.getElementById("newAdminRole") || {}).value || "admin";
      const msg = document.getElementById("createAdminMsg");
      if (!em || !em.includes("@") || pw.length < 6) {
        const _t = typeof window.tx === "function" ? window.tx : (s => s);
        if (msg) {
          msg.textContent = _t("⚠️ اكتب بريداً صحيحاً وكلمة مرور 6 أحرف على الأقل.");
          msg.style.color = "#ef4444";
          msg.style.display = "block";
        }
        return;
      }
      const perms = rl === "admin" && typeof window.collectNewAdminPerms === "function" ? window.collectNewAdminPerms() : null;
      const res = await apiRequest("create_admin", {
        method: "POST",
        body: JSON.stringify({
          email: em,
          password: pw,
          display_name: nm || em.split("@")[0],
          role: rl,
          permissions: perms
        })
      });
      if (res && res.ok && Array.isArray(res.admins)) {
        const map = {};
        res.admins.forEach(r => { map[r.id] = Object.assign({ uid: r.id }, r); });
        window.__cloudAdminsMap = map;
        renderCloudAdminsTable(res.admins);
        if (document.getElementById("newAdminName")) document.getElementById("newAdminName").value = "";
        document.getElementById("newAdminEmail").value = "";
        document.getElementById("newAdminPassword").value = "";
        const _t = typeof window.tx === "function" ? window.tx : (s => s);
        if (msg) {
          msg.textContent = _t(`✅ تم إنشاء حساب (${em}) على استضافة Hostinger بنجاح!`);
          msg.style.color = "#22c55e";
          msg.style.display = "block";
          setTimeout(() => { msg.style.display = "none"; }, 4000);
        }
      } else if (msg) {
        const _t = typeof window.tx === "function" ? window.tx : (s => s);
        msg.textContent = (res && res.error) ? _t(res.error) : _t("❌ تعذر إنشاء الحساب.");
        msg.style.color = "#ef4444";
        msg.style.display = "block";
      }
    });
  }

  if (status.authenticated && status.user) {
    await handleCloudSessionActive(status.user);
  } else {
    updateAuthCardForSetupMode(!!status.needs_setup);
    showLocalAuthFallback();
  }
  window.__hostingerAuthReady = true;
}

initHostingerAdmin();
