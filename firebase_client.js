import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, doc, getDoc, setDoc, collection, addDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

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

async function loadCloudData() {
  try {
    const prodsSnap = await getDoc(doc(db, 'system', 'products'));
    if (prodsSnap.exists() && prodsSnap.data().data) {
      localStorage.setItem('alanwar_products_v2', prodsSnap.data().data);
      if (window.loadProducts) window.loadProducts(null);
    }

    const settingsSnap = await getDoc(doc(db, 'system', 'settings'));
    if (settingsSnap.exists() && settingsSnap.data().data) {
      localStorage.setItem('alanwar_settings_v2', settingsSnap.data().data);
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
  } catch (e) {
    /* تجاهل الخطأ إذا كانت قواعد Firestore تمنع الكتابة دون تسجيل دخول */
  }
  try {
    const ordersSnap = await getDoc(doc(db, 'system', 'orders'));
    let orders = [];
    if (ordersSnap.exists() && ordersSnap.data().data) {
      orders = JSON.parse(ordersSnap.data().data);
    }
    if (!orders.some(o => o.id === orderObj.id)) {
      orders.unshift(orderObj);
      await setDoc(doc(db, 'system', 'orders'), { data: JSON.stringify(orders) });
    }
    if (updatedProducts) {
      await setDoc(doc(db, 'system', 'products'), { data: JSON.stringify(updatedProducts) });
    }
    if (acrylicStock !== undefined && acrylicStock !== null) {
      await setDoc(doc(db, 'system', 'stock'), { anwar_acrylic_stock: Number(acrylicStock) });
    }
  } catch (e) {
    /* التحديث المحلي تم بالفعل */
  }
};

loadCloudData();
