// Hostinger PHP + MySQL Storefront Client Connector (index.html)
const HOSTINGER_API_URL = "api.php";

async function apiJson(action, options) {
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

window.syncClientOrderToCloud = async function (orderObj) {
  if (!orderObj || !orderObj.order_number) return false;
  const payload = Object.assign({}, orderObj, {
    width_cm: orderObj.width_cm !== undefined && orderObj.width_cm !== null ? String(orderObj.width_cm) : "",
    length_cm: orderObj.length_cm !== undefined && orderObj.length_cm !== null ? String(orderObj.length_cm) : "",
    height_cm: orderObj.height_cm !== undefined && orderObj.height_cm !== null ? String(orderObj.height_cm) : ""
  });
  const res = await apiJson("submit_order", {
    method: "POST",
    body: JSON.stringify({ order: payload })
  });
  return !!(res && res.ok);
};

window.trackCloudOrder = async function (val) {
  const q = String(val || "").trim();
  if (!q) return null;
  const res = await apiJson("track_order", { method: "GET", params: { q } });
  return (res && res.ok && res.order) ? res.order : null;
};

async function initHostingerStorefront() {
  if (window.__disableCloudPull) return;
  const data = await apiJson("public_store", { method: "GET" });
  if (!data || !data.ok || !data.configured) return;

  if (Array.isArray(data.products) && data.products.length) {
    localStorage.setItem("alanwar_products_v2", JSON.stringify(data.products));
    if (typeof window.loadProducts === "function") window.loadProducts(window.__currentIdxCat || null);
  }
  if (data.settings && typeof data.settings === "object" && Object.keys(data.settings).length) {
    localStorage.setItem("alanwar_settings_v2", JSON.stringify(data.settings));
    if (typeof window.applySiteSettings === "function") window.applySiteSettings();
  }
}

initHostingerStorefront();
