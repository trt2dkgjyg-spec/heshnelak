import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, doc, getDoc, setDoc, collection, addDoc, getDocs, query, where } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyA_BpK4vK0xEuryDqTcJH12--8lwkrmwok",
  authDomain: "al-anwar-system.firebaseapp.com",
  projectId: "al-anwar-system",
  storageBucket: "al-anwar-system.firebasestorage.app",
  messagingSenderId: "713317990058",
  appId: "1:713317990058:web:b7f2b4ab8866d9e2e05ad3"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const CHUNK_SIZE = 650000;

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

async function loadCloudData() {
  try {
    const prodsRaw = await readChunkedSystemDoc('products');
    if (prodsRaw) {
      localStorage.setItem('alanwar_products_v2', prodsRaw);
      if (window.loadProducts) window.loadProducts(window.__currentIdxCat || null);
    }

    const settingsRaw = await readChunkedSystemDoc('settings');
    if (settingsRaw) {
      localStorage.setItem('alanwar_settings_v2', settingsRaw);
      if (window.applySiteSettings) window.applySiteSettings();
    }

    const stockSnap = await getDoc(doc(db, 'system', 'stock'));
    if (stockSnap.exists() && stockSnap.data().anwar_acrylic_stock !== undefined) {
      localStorage.setItem('anwar_acrylic_stock', String(stockSnap.data().anwar_acrylic_stock));
    }
  } catch (e) {
    console.warn("Cloud data unavailable, using local data:", e.message || e);
  }
}

window.syncClientOrderToCloud = async function (orderObj, updatedProducts, acrylicStock) {
  try {
    await addDoc(collection(db, 'client_orders'), orderObj);
  } catch (e) {}
  try {
    if (orderObj && orderObj.order_number) {
      const cleanPhone = String(orderObj.customer_phone || '').replace(/\D/g, '');
      await setDoc(doc(db, 'order_tracking', orderObj.order_number), {
        order_number: orderObj.order_number,
        phone_clean: cleanPhone,
        customer_name: orderObj.customer_name || '',
        governorate: orderObj.governorate || '',
        product_name: orderObj.product_name || '',
        color: orderObj.color || '',
        quantity: orderObj.quantity || 1,
        service_type: orderObj.service_type || '',
        estimated_price: orderObj.estimated_price || 0,
        status: orderObj.status || 'new',
        worker_name: orderObj.worker_name || '',
        created_at_ar: orderObj.created_at_ar || '',
        updated_at: Date.now()
      });
    }
  } catch (e) {}
  try {
    const ordersRaw = await readChunkedSystemDoc('orders');
    let orders = ordersRaw ? JSON.parse(ordersRaw) : [];
    if (!orders.some(o => o.id === orderObj.id)) {
      orders.unshift(orderObj);
      await writeChunkedSystemDoc('orders', JSON.stringify(orders));
    }
    if (updatedProducts) {
      await writeChunkedSystemDoc('products', JSON.stringify(updatedProducts));
    }
    if (acrylicStock !== undefined && acrylicStock !== null) {
      await setDoc(doc(db, 'system', 'stock'), { anwar_acrylic_stock: Number(acrylicStock) });
    }
  } catch (e) {}
};

window.trackCloudOrder = async function (rawQuery) {
  const val = String(rawQuery || '').trim();
  if (!val) return null;
  try {
    const byId = await getDoc(doc(db, 'order_tracking', val.toUpperCase()));
    if (byId.exists()) return byId.data();
  } catch (e) {}
  try {
    const cleanQ = val.replace(/\D/g, '');
    if (cleanQ.length >= 6) {
      const snap = await getDocs(query(collection(db, 'order_tracking'), where('phone_clean', '>=', cleanQ), where('phone_clean', '<=', cleanQ + '\uf8ff')));
      if (!snap.empty) return snap.docs[0].data();
    }
  } catch (e) {}
  try {
    const ordersRaw = await readChunkedSystemDoc('orders');
    if (ordersRaw) {
      const orders = JSON.parse(ordersRaw);
      return orders.find(o =>
        (o.order_number && o.order_number.toLowerCase() === val.toLowerCase()) ||
        (o.customer_phone && o.customer_phone.includes(val))
      ) || null;
    }
  } catch (e) {}
  return null;
};

loadCloudData();
