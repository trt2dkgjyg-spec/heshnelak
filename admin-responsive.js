/* admin-responsive.js - Drawer للموبايل، طي القائمة بالديسكتوب، شريط تنقل زجاجي، data-label للجداول، قفل السكرول */
(function () {
  'use strict';
  var doc = document, body = doc.body;
  var sb = doc.getElementById('adminSidebar');
  var tgl = doc.getElementById('sidebarToggleBtn');
  var closeBtn = doc.getElementById('admSbClose');
  var mq = window.matchMedia('(max-width:1023px)');

  /* ---------- Drawer / Sidebar ---------- */
  var bg = doc.createElement('div');
  bg.className = 'a-drawer-bg';
  body.appendChild(bg);

  function drawer(o) {
    if (!sb) return;
    sb.classList.toggle('open', o);
    bg.classList.toggle('open', o);
    syncLock();
    if (tgl) {
      tgl.setAttribute('aria-expanded', String(o));
      tgl.setAttribute('aria-label', o ? 'إغلاق القائمة' : 'فتح القائمة');
    }
    if (o && closeBtn) closeBtn.focus();
  }

  if (tgl) {
    tgl.setAttribute('aria-label', 'فتح القائمة');
    tgl.setAttribute('aria-controls', 'adminSidebar');
    tgl.setAttribute('aria-expanded', 'false');
    tgl.addEventListener('click', function () {
      if (mq.matches) drawer(!sb.classList.contains('open'));
      else if (sb) sb.classList.toggle('desktop-collapsed');
    });
  }
  if (closeBtn) closeBtn.addEventListener('click', function () { drawer(false); });
  bg.addEventListener('click', function () { drawer(false); });

  if (sb) {
    sb.addEventListener('click', function (e) {
      if (e.target.closest('.tab-btn') && mq.matches) setTimeout(function () { drawer(false); }, 60);
    });
    mq.addEventListener('change', function (m) { if (!m.matches) drawer(false); });
  }

  doc.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      drawer(false);
      ['closeManualOrderModal', 'closeProductModal', 'closeAdminWaybillModal', 'closeOrderDetailsModal', 'closeQuickStockModal', 'closeStockLedgerModal', 'closePayUpdateModal', 'closeWorkerModal', 'closeWorkerLogModal', 'closeWorkerTxModal', 'closeEditAdminModal', 'closeWeeklyAuditPrintModal'].forEach(function (fn) {
        if (typeof window[fn] === 'function') window[fn]();
      });
    }
  });

  /* ---------- شريط التنقل الزجاجي السفلي (موبايل) ---------- */
  var items = [
    ['orders', '📋', 'الطلبات'],
    ['inventory', '📦', 'المخزن'],
    ['workers', '👷', 'العمال'],
    ['products', '🖼️', 'المنتجات']
  ];
  var nav = doc.createElement('div');
  nav.className = 'a-bottom-nav';
  nav.setAttribute('role', 'navigation');
  nav.setAttribute('aria-label', 'التنقل السريع');
  nav.innerHTML = items.map(function (i) {
    return '<button type="button" data-t="' + i[0] + '"><span>' + i[1] + '</span>' + i[2] + '</button>';
  }).join('') + '<button type="button" data-more="1"><span>☰</span>القائمة</button>';
  body.appendChild(nav);

  nav.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.more) { drawer(true); return; }
    if (typeof window.switchTab === 'function') window.switchTab(b.dataset.t);
    paint(b.dataset.t);
  });

  function paint(id) {
    if (id === 'logs' || id === 'admins') id = 'settings';
    [].forEach.call(nav.querySelectorAll('button[data-t]'), function (b) {
      var on = b.dataset.t === id;
      b.classList.toggle('on', on);
      b.setAttribute('aria-current', on ? 'page' : 'false');
    });
  }
  function current() {
    var p = doc.querySelector('.tab-panel.active');
    return p ? p.id.replace('tab_', '') : 'orders';
  }
  paint(current());
  new MutationObserver(function () { paint(current()); })
    .observe(doc.querySelector('main') || body, { subtree: true, attributes: true, attributeFilter: ['class'] });

  /* ---------- data-label للجداول (تتحول لكروت على الموبايل) ---------- */
  function label(table) {
    var heads = [].map.call(table.querySelectorAll('thead th'), function (th) { return th.textContent.trim(); });
    [].forEach.call(table.querySelectorAll('tbody tr'), function (tr) {
      [].forEach.call(tr.children, function (td, i) {
        if (!td.hasAttribute('colspan') && heads[i] && td.getAttribute('data-label') !== heads[i]) {
          td.setAttribute('data-label', heads[i]);
        }
      });
    });
  }
  [].forEach.call(doc.querySelectorAll('table'), function (t) {
    label(t);
    new MutationObserver(function () { label(t); }).observe(t, { childList: true, subtree: true });
  });

  /* ---------- قفل سكرول الخلفية ---------- */
  function syncLock() {
    body.classList.toggle('no-scroll', !!doc.querySelector('.modal-overlay.open') || (sb && sb.classList.contains('open')));
  }
  var mo = new MutationObserver(syncLock);
  [].forEach.call(doc.querySelectorAll('.modal-overlay'), function (m) {
    mo.observe(m, { attributes: true, attributeFilter: ['class'] });
  });

  /* ---------- الحقل النشط ما يتغطاش بلوحة المفاتيح ---------- */
  doc.addEventListener('focusin', function (e) {
    var t = e.target;
    if (!/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return;
    if (window.innerWidth < 768) setTimeout(function () { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 320);
  });
})();
