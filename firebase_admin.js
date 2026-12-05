import { initializeApp, deleteApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, sendPasswordResetEmail, onAuthStateChanged, signOut, createUserWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, collection, addDoc, query, orderBy, limit, onSnapshot, updateDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyA_BpK4vK0xEuryDqTcJH12--8lwkrmwok",
  authDomain: "al-anwar-system.firebaseapp.com",
  projectId: "al-anwar-system",
  storageBucket: "al-anwar-system.firebasestorage.app",
  messagingSenderId: "713317990058",
  appId: "1:713317990058:web:b7f2b4ab8866d9e2e05ad3"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const CHUNK_SIZE = 650000;

const authOverlay = document.getElementById('firebase-auth-overlay');
const authFormContainer = document.getElementById('auth-form-container');
const authLoadingSpinner = document.getElementById('auth-loading-spinner');
const emailInput = document.getElementById('auth-email');
const passwordInput = document.getElementById('auth-password');
const loginBtn = document.getElementById('auth-login-btn');
const forgotBtn = document.getElementById('auth-forgot-btn');
const errorDiv = document.getElementById('auth-error');
const logoutBtn = document.getElementById('auth-logout-btn');
const headerEmail = document.getElementById('header-admin-email');
const headerTime = document.getElementById('header-datetime');

function showError(msg) { errorDiv.textContent = msg; errorDiv.style.display = 'block'; }
function hideError() { errorDiv.style.display = 'none'; }

setInterval(() => {
  if (!headerTime) return;
  const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true };
  headerTime.textContent = new Date().toLocaleString('ar-EG', options);
}, 1000);

async function writeChunkedSystemDoc(docName, value) {
  const str = String(value || '');
  if (str.length <= CHUNK_SIZE) {
    await setDoc(doc(db, 'system', docName), { data: str, chunked: false, count: 0, updated_at: Date.now() });
    return;
  }
  const chunks = [];
  for (let i = 0; i < str.length; i += CHUNK_SIZE) chunks.push(str.slice(i, i + CHUNK_SIZE));
  await Promise.all(chunks.map((c, idx) => setDoc(doc(db, 'system', `${docName}_part_${idx}`), { data: c })));
  await setDoc(doc(db, 'system', docName), { data: '', chunked: true, count: chunks.length, updated_at: Date.now() });
}

async function readChunkedSystemDoc(docName) {
  const snap = await getDoc(doc(db, 'system', docName));
  if (!snap.exists()) return null;
  const d = snap.data();
  if (!d) return null;
  if (d.chunked && d.count > 0) {
    const parts = [];
    for (let i = 0; i < d.count; i++) parts.push(getDoc(doc(db, 'system', `${docName}_part_${i}`)));
    const snaps = await Promise.all(parts);
    return snaps.map(s => (s.exists() ? (s.data().data || '') : '')).join('');
  }
  return d.data || null;
}

async function syncPublicOrderTracking(ordersJsonStr) {
  try {
    const list = JSON.parse(ordersJsonStr || '[]');
    if (!Array.isArray(list)) return;
    await Promise.all(list.slice(0, 60).map(o => {
      if (!o || !o.order_number) return Promise.resolve();
      const cleanPhone = String(o.customer_phone || '').replace(/\D/g, '');
      return setDoc(doc(db, 'order_tracking', o.order_number), {
        order_number: o.order_number,
        phone_clean: cleanPhone,
        customer_name: o.customer_name || '',
        governorate: o.governorate || '',
        product_name: o.product_name || '',
        color: o.color || '',
        quantity: o.quantity || 1,
        service_type: o.service_type || '',
        estimated_price: o.estimated_price || 0,
        status: o.status || 'new',
        worker_name: o.worker_name || '',
        created_at_ar: o.created_at_ar || '',
        updated_at: Date.now()
      });
    }));
  } catch (e) {}
}

onAuthStateChanged(auth, async (user) => {
  if (user) {
    authOverlay.style.display = 'none';
    logoutBtn.style.display = 'flex';
    if (headerEmail) headerEmail.textContent = user.email;
    await initAdminSession(user);
  } else {
    if (!window.__anwarLocalMode) authOverlay.style.display = 'flex';
    if (authFormContainer) authFormContainer.style.display = 'block';
    if (authLoadingSpinner) authLoadingSpinner.style.display = 'none';
    logoutBtn.style.display = 'none';
    if (headerEmail) headerEmail.textContent = 'غير متصل';
    emailInput.value = ''; passwordInput.value = '';
  }
});

const originalSetItem = localStorage.setItem;
localStorage.setItem = async function (key, value) {
  originalSetItem.apply(this, arguments);
  if (!auth.currentUser) return;
  try {
    if (key === 'alanwar_products_v2') await writeChunkedSystemDoc('products', value);
    else if (key === 'alanwar_settings_v2') await writeChunkedSystemDoc('settings', value);
    else if (key === 'alanwar_orders_v2' || key === 'alanwar_orders') {
      await writeChunkedSystemDoc('orders', value);
      await syncPublicOrderTracking(value);
    }
    else if (key === 'alanwar_workers_v1') await writeChunkedSystemDoc('workers', value);
    else if (key === 'alanwar_finance_entries_v1') await writeChunkedSystemDoc('finance', value);
    else if (key === 'alanwar_expenses_v1') await writeChunkedSystemDoc('expenses', value);
    else if (key === 'anwar_acrylic_stock') await setDoc(doc(db, 'system', 'stock'), { anwar_acrylic_stock: Number(value) });
  } catch (e) { console.error(e); }
};

async function initAdminSession(user) {
  try {
    const prodsRaw = await readChunkedSystemDoc('products');
    if (prodsRaw) originalSetItem.call(localStorage, 'alanwar_products_v2', prodsRaw);

    const settingsRaw = await readChunkedSystemDoc('settings');
    if (settingsRaw) {
      originalSetItem.call(localStorage, 'alanwar_settings_v2', settingsRaw);
      if (window.loadSiteSettings) window.loadSiteSettings();
    }

    const ordersRaw = await readChunkedSystemDoc('orders');
    if (ordersRaw) originalSetItem.call(localStorage, 'alanwar_orders_v2', ordersRaw);

    const workersRaw = await readChunkedSystemDoc('workers');
    if (workersRaw) originalSetItem.call(localStorage, 'alanwar_workers_v1', workersRaw);

    const financeRaw = await readChunkedSystemDoc('finance');
    if (financeRaw) originalSetItem.call(localStorage, 'alanwar_finance_entries_v1', financeRaw);

    const expensesRaw = await readChunkedSystemDoc('expenses');
    if (expensesRaw) originalSetItem.call(localStorage, 'alanwar_expenses_v1', expensesRaw);

    const stockSnap = await getDoc(doc(db, 'system', 'stock'));
    if (stockSnap.exists() && stockSnap.data().anwar_acrylic_stock !== undefined) {
      originalSetItem.call(localStorage, 'anwar_acrylic_stock', String(stockSnap.data().anwar_acrylic_stock));
    }

    if (window.loadDashboardData) window.loadDashboardData();
    if (window.loadInventory) window.loadInventory();
    if (window.renderWorkersGrid) window.renderWorkersGrid();
    if (window.renderFinanceDashboard) window.renderFinanceDashboard();

    const userSnap = await getDoc(doc(db, 'users', user.uid));
    let role = 'admin';
    if (userSnap.exists()) { role = userSnap.data().role; }
    else { await setDoc(doc(db, 'users', user.uid), { email: user.email, role: 'superadmin', created_at: Date.now() }); role = 'superadmin'; }

    applyRBAC(role);
  } catch (e) { console.error(e); }
}

function applyRBAC(role) {
  if (role === 'suspended') { alert('عفواً، تم إيقاف حسابك من قبل الإدارة.'); signOut(auth); return; }

  if (role !== 'superadmin') {
    ['workers', 'finance', 'settings', 'logs', 'admins'].forEach(id => {
      document.querySelectorAll(`.tab-btn[onclick*="switchTab('${id}')"], #tab-btn-${id}, .a-bottom-nav button[data-t="${id}"]`).forEach(el => {
        el.style.display = 'none';
      });
    });
    document.querySelectorAll('.panel-header-actions button[onclick*="finance"], .kpi-card[onclick*="finance"]').forEach(el => {
      if (el.classList.contains('kpi-card')) { el.onclick = null; el.classList.remove('is-clickable'); }
      else el.style.display = 'none';
    });
  } else { loadActivityLogs(); loadAdminsList(); }
}

function loadAdminsList() {
  onSnapshot(collection(db, 'users'), (snapshot) => {
    const tbody = document.getElementById('adminsTableBody');
    if (!tbody) return;
    tbody.innerHTML = '';
    snapshot.forEach(docSnap => {
      const u = docSnap.data(); const uid = docSnap.id; const tr = document.createElement('tr');
      let statusHtml = '', actionHtml = '';
      if (u.role === 'superadmin') { statusHtml = `<span style="color:#C9A84C; font-weight:bold;">مدير عام</span>`; actionHtml = `<span style="color:var(--silver);">صلاحيات كاملة</span>`; }
      else if (u.role === 'suspended') { statusHtml = `<span style="color:#ef4444; font-weight:bold;">محظور</span>`; actionHtml = `<button class="btn-action" onclick="window.toggleAdminRole('${uid}', 'admin')" style="background:#22c55e; color:white; border:none;">تفعيل</button>`; }
      else { statusHtml = `<span style="color:#3b82f6; font-weight:bold;">مشرف عادي</span>`; actionHtml = `<button class="btn-action" onclick="window.toggleAdminRole('${uid}', 'suspended')" style="background:#ef4444; color:white; border:none; margin-inline-end:6px;">حظر</button><button class="btn-action" onclick="window.toggleAdminRole('${uid}', 'superadmin')" style="background:#C9A84C; color:var(--navy); font-weight:bold; border:none;">ترقية لمدير 👑</button>`; }
      const dateStr = u.created_at ? new Date(u.created_at).toLocaleDateString('ar-EG') : 'غير محدد';
      tr.innerHTML = `<td data-label="الإيميل" style="font-weight:bold;">${u.email}</td><td data-label="الصلاحية">${statusHtml}</td><td data-label="تاريخ الإنشاء" style="direction:ltr; text-align:start;">${dateStr}</td><td data-label="إجراءات"><div class="order-actions">${actionHtml}</div></td>`;
      tbody.appendChild(tr);
    });
  });
}

window.toggleAdminRole = async function (uid, newRole) {
  let actionText = newRole === 'suspended' ? 'حظر' : (newRole === 'superadmin' ? 'ترقية' : 'تفعيل');
  if (!confirm(`هل أنت متأكد من ${actionText} هذا المشرف؟`)) return;
  try { await updateDoc(doc(db, 'users', uid), { role: newRole }); logActivity(`${actionText} مشرف`, `المعرف: ${uid}`); }
  catch (e) { alert("حدث خطأ أثناء التعديل."); }
};

const createAdminBtn = document.getElementById('createNewAdminBtn');
if (createAdminBtn) {
  createAdminBtn.addEventListener('click', async () => {
    const email = document.getElementById('newAdminEmail').value.trim();
    const pass = document.getElementById('newAdminPassword').value;
    const msg = document.getElementById('createAdminMsg');

    if (!email || pass.length < 6) { msg.textContent = 'الإيميل مطلوب، وكلمة المرور 6 أحرف على الأقل.'; msg.style.color = '#ef4444'; msg.style.display = 'block'; return; }
    if (!confirm(`تأكيد إنشاء حساب مشرف جديد للإيميل:\n${email}\nكلمة المرور:\n${pass}`)) return;

    createAdminBtn.disabled = true; createAdminBtn.textContent = 'جاري الإنشاء...';
    try {
      const secondaryApp = initializeApp(firebaseConfig, "SecondaryApp" + Date.now());
      const secAuth = getAuth(secondaryApp);
      const userCred = await createUserWithEmailAndPassword(secAuth, email, pass);
      await setDoc(doc(db, 'users', userCred.user.uid), { email: email, role: 'admin', created_at: Date.now() });
      await signOut(secAuth); await deleteApp(secondaryApp);
      logActivity('إنشاء مشرف جديد', `الإيميل: ${email}`);

      document.getElementById('newAdminEmail').value = ''; document.getElementById('newAdminPassword').value = '';
      msg.textContent = 'تم إنشاء الحساب بنجاح!'; msg.style.color = '#22c55e'; msg.style.display = 'block';
      setTimeout(() => msg.style.display = 'none', 4000);
    } catch (e) {
      msg.textContent = 'فشل الإنشاء: قد يكون الإيميل مستخدماً أو غير صالح.'; msg.style.color = '#ef4444'; msg.style.display = 'block';
    } finally { createAdminBtn.disabled = false; createAdminBtn.textContent = 'إضافة'; }
  });
}

function loadActivityLogs() {
  onSnapshot(query(collection(db, 'system', 'activity_logs', 'logs'), orderBy('timestamp', 'desc'), limit(150)), (snapshot) => {
    const tbody = document.getElementById('activityLogsTableBody');
    if (!tbody) return;
    tbody.innerHTML = '';
    if (snapshot.empty) { tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:30px;">لا توجد نشاطات مسجلة بعد</td></tr>'; return; }
    snapshot.forEach(docSnap => {
      const d = docSnap.data(); const tr = document.createElement('tr');
      const dateStr = new Date(d.timestamp).toLocaleString('ar-EG', { year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
      tr.innerHTML = `<td data-label="التاريخ والوقت" style="direction:ltr; text-align:start;">${dateStr}</td><td data-label="المشرف" style="font-weight:bold;">${d.email}</td><td data-label="نوع العملية"><span style="background:rgba(201, 168, 76, 0.2); color:#C9A84C; padding:4px 8px; border-radius:4px; font-size:13px; font-weight:bold;">${d.action}</span></td><td data-label="التفاصيل">${d.details}</td>`;
      tbody.appendChild(tr);
    });
  });
}

async function logActivity(action, details) {
  if (!auth.currentUser) return;
  try { await addDoc(collection(db, 'system', 'activity_logs', 'logs'), { email: auth.currentUser.email, action: action, details: details, timestamp: new Date().getTime() }); }
  catch (e) {}
}

setTimeout(() => {
  if (window.saveProduct) {
    const origSaveProduct = window.saveProduct;
    window.saveProduct = function () {
      try {
        const pName = document.getElementById('pmNameAr') ? document.getElementById('pmNameAr').value : 'منتج';
        const isNew = document.getElementById('pmId') && document.getElementById('pmId').value === '';
        logActivity(isNew ? 'إضافة منتج جديد' : 'تعديل منتج موجود', `المنتج: ${pName}`);
      } catch (e) {}
      return origSaveProduct.apply(this, arguments);
    };
  }
  if (window.deleteProduct) {
    const origDel = window.deleteProduct;
    window.deleteProduct = function (idx) {
      try {
        const prod = (window.allProducts && window.allProducts[idx]) ? (window.allProducts[idx].name_ar || 'منتج') : 'منتج';
        logActivity('حذف منتج', `تم حذف: ${prod}`);
      } catch (e) {}
      return origDel.apply(this, arguments);
    };
  }
  if (window.saveSiteSettings) {
    const origSet = window.saveSiteSettings;
    window.saveSiteSettings = function () {
      logActivity('تعديل الإعدادات', 'تم تغيير إعدادات الموقع الأساسية');
      return origSet.apply(this, arguments);
    };
  }
  if (window.submitAdvanceModal) {
    const origAdv = window.submitAdvanceModal;
    window.submitAdvanceModal = function () {
      try { logActivity('صرف سُلفة لعامل', `المبلغ: ${(document.getElementById('amAmount') || {}).value || ''} ج.م`); } catch (e) {}
      return origAdv.apply(this, arguments);
    };
  }
  if (window.submitFinanceEntry) {
    const origFin = window.submitFinanceEntry;
    window.submitFinanceEntry = function () {
      try { logActivity('قيد مالي بقسم', `${(document.getElementById('femTitleInput') || {}).value || ''}`); } catch (e) {}
      return origFin.apply(this, arguments);
    };
  }
}, 1500);

loginBtn.addEventListener('click', async () => {
  hideError(); const email = emailInput.value.trim(); const password = passwordInput.value;
  if (!email || !password) return showError('يرجى إدخال الإيميل وكلمة المرور');
  loginBtn.textContent = 'جاري الدخول...'; loginBtn.disabled = true;
  try { await signInWithEmailAndPassword(auth, email, password); logActivity('تسجيل دخول', 'عملية دخول ناجحة للوحة التحكم'); }
  catch (error) { showError('بيانات الدخول غير صحيحة أو تم حظر الحساب!'); }
  finally { loginBtn.textContent = 'دخول'; loginBtn.disabled = false; }
});

forgotBtn.addEventListener('click', async () => {
  hideError(); const email = emailInput.value.trim();
  if (!email) return showError('يرجى كتابة الإيميل أولاً لنرسل لك رابط الاستعادة');
  try { await sendPasswordResetEmail(auth, email); alert('تم إرسال رابط استعادة كلمة المرور إلى إيميلك!'); }
  catch (err) { showError('حدث خطأ! تأكد أن الإيميل صحيح ومسجل لدينا.'); }
});

logoutBtn.addEventListener('click', () => {
  if (confirm('هل أنت متأكد من تسجيل الخروج؟')) {
    logActivity('تسجيل خروج', 'تم الخروج من النظام');
    setTimeout(() => signOut(auth), 500);
  }
});
