/* responsive.js - الصفحة الرئيسية: قائمة همبرغر + شريط CTA زجاجي + قفل سكرول + سوايب + تبديل عرض المنتجات */
(function () {
  'use strict';
  var doc = document, body = doc.body;

  /* ---------- Drawer (بدون رابط الإدارة للعملاء) ---------- */
  var nav = doc.querySelector('nav'), links = doc.querySelectorAll('.nav-links a'), actions = doc.querySelector('.nav-actions');
  if (nav && actions) {
    var btn = doc.createElement('button');
    btn.className = 'menu-toggle'; btn.type = 'button'; btn.id = 'menuToggle';
    btn.setAttribute('aria-label', 'فتح القائمة'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'mDrawer');
    btn.innerHTML = '☰'; actions.appendChild(btn);

    var bg = doc.createElement('div'); bg.className = 'm-drawer-bg'; bg.id = 'mDrawerBg';
    var dr = doc.createElement('aside'); dr.className = 'm-drawer'; dr.id = 'mDrawer';
    dr.setAttribute('aria-label', 'القائمة الرئيسية'); dr.setAttribute('aria-hidden', 'true');
    var h = '<div class="m-drawer-head"><span>شركة الأنوار</span><button type="button" class="m-drawer-close" id="mDrawerClose" aria-label="إغلاق القائمة">✕</button></div>';
    [].forEach.call(links, function (a) { h += '<a class="m-link" href="' + a.getAttribute('href') + '">' + a.textContent + '</a>'; });
    h += '<a class="m-link" href="#location">📍 موقعنا</a>';
    h += '<a class="m-link m-cta" href="#order">🚀 اطلب منتج</a>';
    dr.innerHTML = h;
    nav.insertAdjacentElement('afterend', bg); bg.insertAdjacentElement('afterend', dr);

    var open = function (o) {
      dr.classList.toggle('open', o); bg.classList.toggle('open', o);
      dr.setAttribute('aria-hidden', String(!o)); btn.setAttribute('aria-expanded', String(o));
      syncLock();
      if (o) doc.getElementById('mDrawerClose').focus(); else btn.focus({ preventScroll: true });
    };
    btn.addEventListener('click', function () { open(true); });
    bg.addEventListener('click', function () { open(false); });
    dr.addEventListener('click', function (e) {
      if (e.target.closest('#mDrawerClose')) open(false);
      else if (e.target.closest('a')) {
        dr.classList.remove('open'); bg.classList.remove('open');
        dr.setAttribute('aria-hidden', 'true'); btn.setAttribute('aria-expanded', 'false'); syncLock();
      }
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (dr.classList.contains('open')) open(false);
        if (typeof window.closeWaybillModal === 'function') window.closeWaybillModal();
        if (typeof window.closeProductInfoModal === 'function') window.closeProductInfoModal();
        if (typeof window.closeViewer === 'function') window.closeViewer();
      }
    });
    window.matchMedia('(min-width:1024px)').addEventListener('change', function (m) {
      if (m.matches) { dr.classList.remove('open'); bg.classList.remove('open'); dr.setAttribute('aria-hidden', 'true'); syncLock(); }
    });
  }

  /* ---------- شريط الإجراءات الزجاجي السفلي (موبايل بدون أيقونة اتصال) ---------- */
  var bar = doc.createElement('div'); bar.className = 'm-cta-bar';
  bar.setAttribute('role', 'navigation'); bar.setAttribute('aria-label', 'إجراءات سريعة');
  bar.innerHTML = '<a href="#calculator" aria-label="حاسبة الأسعار"><span>🧮</span>الحاسبة</a>' +
    '<a class="main" href="#order"><span>🚀</span>اطلب الآن</a>' +
    '<a class="wa" href="https://wa.me/201121740271" id="mWa" target="_blank" rel="noopener" aria-label="تواصل واتساب"><span>💬</span>واتساب</a>';
  body.appendChild(bar);

  doc.getElementById('mWa').addEventListener('click', function () {
    var src = doc.getElementById('dynSocialWa');
    var u = src && src.getAttribute('href') && src.getAttribute('href') !== '#' ? src.href : 'https://wa.me/201121740271';
    this.href = u;
  });

  /* ---------- منع سكرول الخلفية وقت فتح أي مودال أو درج ---------- */
  var overlays = '.waybill-overlay,.prod-info-modal,.img-viewer,.m-drawer';
  function syncLock() {
    var any = !!doc.querySelector(overlays.split(',').map(function (s) { return s + '.open'; }).join(','));
    body.classList.toggle('no-scroll', any);
  }
  var mo = new MutationObserver(syncLock);
  [].forEach.call(doc.querySelectorAll(overlays), function (el) { mo.observe(el, { attributes: true, attributeFilter: ['class'] }); });
  var drObs = doc.getElementById('mDrawer');
  if (drObs) mo.observe(drObs, { attributes: true, attributeFilter: ['class'] });

  /* ---------- حالة تحميل لزر الإرسال ---------- */
  var subBtn = doc.getElementById('submitBtn');
  if (subBtn) {
    new MutationObserver(function () { subBtn.classList.toggle('is-loading', subBtn.disabled); })
      .observe(subBtn, { attributes: true, attributeFilter: ['disabled'] });
  }

  /* ---------- السحب باللمس (Swipe) على السلايدر ---------- */
  var sx = 0, sy = 0;
  doc.addEventListener('touchstart', function (e) {
    if (!e.touches.length) return;
    sx = e.touches[0].clientX; sy = e.touches[0].clientY;
  }, { passive: true });
  doc.addEventListener('touchend', function (e) {
    if (!e.changedTouches.length) return;
    var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) < 42 || Math.abs(dx) < Math.abs(dy)) return;
    var dir = dx > 0 ? 1 : -1;
    var cs = e.target.closest('.card-slider');
    if (cs && typeof window.slideCardAuto === 'function') { window.slideCardAuto(cs, dir); return; }
    var ps = e.target.closest('.prod-slider-main');
    if (ps && typeof window.slidePim === 'function') { window.slidePim(dir); return; }
    var hs = e.target.closest('.hero');
    if (hs && typeof window.stepHeroSlide === 'function') { window.stepHeroSlide(dir); }
  }, { passive: true });

  /* ---------- الحقل النشط ما يتغطاش بلوحة المفاتيح ---------- */
  doc.addEventListener('focusin', function (e) {
    var t = e.target;
    if (!/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return;
    if (window.innerWidth < 768) {
      setTimeout(function () { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 320);
    }
  });
})();
