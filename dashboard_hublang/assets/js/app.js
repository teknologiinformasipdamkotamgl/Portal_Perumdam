/**
 * Application & Kiosk Engine
 * Swiper Slider 7 Slides, Interactive Navigation Tabs, Screen Wake Lock, 
 * Real-time Data Sync, Memory Management, and Touch Gestures
 */

let dashboardSwiper = null;

// Redirect ke Portal SSO jika API mengembalikan 401 (belum login / sesi habis)
(function installSsoFetchGuard() {
  const originalFetch = window.fetch.bind(window);
  let redirectingToLogin = false;
  window.fetch = async function (...args) {
    const response = await originalFetch(...args);
    const reqUrl = typeof args[0] === 'string' ? args[0] : (args[0] && args[0].url) || '';
    if (response.status === 401 && reqUrl.includes('api/') && !redirectingToLogin) {
      redirectingToLogin = true;
      window.location.href = `/login?callbackUrl=${encodeURIComponent(window.location.href)}`;
    }
    return response;
  };
})();
let wakeLock = null;
let isAutoplayActive = true;
let progressInterval = null;
let currentProgress = 0;
const TOTAL_SLIDES = 8;
const savedDuration = localStorage.getItem('hublang_slide_duration');
let SLIDE_DURATION_MS = (savedDuration && !isNaN(parseInt(savedDuration, 10))) ? parseInt(savedDuration, 10) : 15000;
const KIOSK_TICK_MS = 100;       // Interval update 100ms
const POLL_INTERVAL_MS = 45000;  // 45 detik refresh data API

// ==========================================
// 1. Screen Wake Lock API (Mencegah TV Redup)
// ==========================================
async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
      console.log('Screen Wake Lock aktif.');
      wakeLock.addEventListener('release', () => {
        console.log('Screen Wake Lock dilepas.');
      });
    }
  } catch (err) {
    console.warn('Wake Lock tidak didukung atau diblokir:', err.message);
  }
}

document.addEventListener('visibilitychange', () => {
  if (wakeLock !== null && document.visibilityState === 'visible') {
    requestWakeLock();
  }
});

// ==========================================
// 2. Real-time Digital Clock & Calendar
// ==========================================
function updateClock() {
  const now = new Date();
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

  const dayName = days[now.getDay()];
  const dayDate = String(now.getDate()).padStart(2, '0');
  const monthName = months[now.getMonth()];
  const year = now.getFullYear();

  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');

  const dateEl = document.getElementById('headerDate');
  const timeEl = document.getElementById('headerTime');

  if (dateEl) dateEl.textContent = `${dayName}, ${dayDate} ${monthName} ${year}`;
  if (timeEl) timeEl.textContent = `${hours}:${minutes}:${seconds} WIB`;
}

// ==========================================
// 3. Master Kiosk Timer Engine & Swiper Setup
// ==========================================
function startMasterKioskTimer() {
  if (progressInterval) clearInterval(progressInterval);
  currentProgress = 0;

  const bar = document.getElementById('kioskProgressBar');
  if (bar) bar.style.width = '0%';

  progressInterval = setInterval(() => {
    if (!isAutoplayActive || !dashboardSwiper) return;

    const stepAmount = (KIOSK_TICK_MS / SLIDE_DURATION_MS) * 100;
    currentProgress += stepAmount;
    if (bar) bar.style.width = `${Math.min(currentProgress, 100)}%`;

    // Ketika durasi slide tercapai, pindah ke slide berikutnya secara deterministik
    if (currentProgress >= 100) {
      currentProgress = 0;
      if (bar) bar.style.width = '0%';

      const nextSlide = (dashboardSwiper.activeIndex + 1) % TOTAL_SLIDES;
      dashboardSwiper.slideTo(nextSlide, 700);
    }
  }, KIOSK_TICK_MS);
}

function resetMasterKioskTimer() {
  currentProgress = 0;
  const bar = document.getElementById('kioskProgressBar');
  if (bar) bar.style.width = '0%';
}

function initSwiper() {
  dashboardSwiper = new Swiper('.kiosk-swiper', {
    loop: false, // Tidak menggunakan clone DOM agar ID & canvas Chart.js unik 100%
    speed: 550,
    effect: 'slide',
    allowTouchMove: true,
    simulateTouch: true,
    grabCursor: true,
    threshold: 18,
    touchAngle: 35,
    shortSwipes: true,
    longSwipesRatio: 0.2,
    resistanceRatio: 0.65,
    noSwiping: true,
    noSwipingClass: 'swiper-no-swiping',
    // Autoplay dikendalikan sepenuhnya oleh Master Kiosk Timer agar tidak macet oleh kursor mouse
    autoplay: false,
    pagination: {
      el: '.swiper-pagination-kiosk',
      clickable: true,
      bulletActiveClass: 'bg-emerald-500 w-8 !rounded-full',
      bulletClass: 'inline-block w-2 h-2 rounded-full bg-slate-600 transition-all duration-300 cursor-pointer mx-1'
    },
    on: {
      init: function () {
        updateSlideIndicator(this);
        updateTabHighlight(this.activeIndex || 0);
        triggerTableAutoScroll(this.activeIndex || 0);
        syncDynamicNoSwiping();
        startMasterKioskTimer();
      },
      slideChange: function () {
        resetMasterKioskTimer();
        updateSlideIndicator(this);
        updateTabHighlight(this.activeIndex || 0);
        triggerTableAutoScroll(this.activeIndex || 0);
        setTimeout(syncDynamicNoSwiping, 100);
      }
    }
  });

  // Hubungkan Tab Nav Buttons & Gestur Swipe / Trackpad
  setupTabNavigation();
  setupGestureNavigation();
}

// Aktifkan swiper-no-swiping secara dinamis HANYA jika tabel benar-benar bisa di-scroll horizontal,
// agar gestur swipe kiri/kanan berfungsi mulus di seluruh area layar.
function syncDynamicNoSwiping() {
  const scrollables = document.querySelectorAll('.kiosk-swiper .overflow-x-auto');
  scrollables.forEach(el => {
    const hasHorizOverflow = el.scrollWidth > el.clientWidth + 4;
    if (hasHorizOverflow) {
      el.classList.add('swiper-no-swiping');
    } else {
      el.classList.remove('swiper-no-swiping');
    }
  });
}

function setupGestureNavigation() {
  const container = document.querySelector('.kiosk-swiper');
  if (!container) return;

  window.addEventListener('resize', () => {
    syncDynamicNoSwiping();
  }, { passive: true });

  // 1. Edge wrap-around + swipe gestur di atas tabel horizontal (saat sudah di ujung scroll)
  let startX = 0;
  let startY = 0;
  let startTime = 0;
  let startScrollable = null;
  let startScrollLeft = 0;
  let startSlideIdx = 0;

  container.addEventListener('touchstart', (e) => {
    if (!e.touches || e.touches.length !== 1) return;
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    startTime = Date.now();
    startSlideIdx = dashboardSwiper ? dashboardSwiper.activeIndex : 0;
    const scroller = e.target.closest('.overflow-x-auto');
    if (scroller && scroller.scrollWidth > scroller.clientWidth + 4) {
      startScrollable = scroller;
      startScrollLeft = scroller.scrollLeft;
    } else {
      startScrollable = null;
    }
  }, { passive: true });

  container.addEventListener('touchend', (e) => {
    if (!dashboardSwiper || !e.changedTouches || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - startX;
    const dy = e.changedTouches[0].clientY - startY;
    const dt = Date.now() - startTime;

    // Harus gestur swipe horizontal yang jelas
    if (dt > 800 || Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.3) return;

    // Jika Swiper sendiri sudah berpindah slide, jangan geser dua kali
    if (dashboardSwiper.activeIndex !== startSlideIdx) return;

    // Jika berada di dalam tabel horizontal yang masih bergerak, biarkan tabel scroll dulu
    if (startScrollable) {
      const movedTable = Math.abs(startScrollable.scrollLeft - startScrollLeft) > 8;
      if (movedTable) return;
      const atLeftEdge = startScrollable.scrollLeft <= 2;
      const atRightEdge = startScrollable.scrollLeft + startScrollable.clientWidth >= startScrollable.scrollWidth - 2;
      if (dx > 0 && !atLeftEdge) return;
      if (dx < 0 && !atRightEdge) return;
    }

    resetMasterKioskTimer();
    if (dx < 0) {
      const nextIdx = (dashboardSwiper.activeIndex + 1) % TOTAL_SLIDES;
      dashboardSwiper.slideTo(nextIdx, 550);
    } else {
      const prevIdx = (dashboardSwiper.activeIndex - 1 + TOTAL_SLIDES) % TOTAL_SLIDES;
      dashboardSwiper.slideTo(prevIdx, 550);
    }
  }, { passive: true });

  // 2. Gestur Swipe 2-Jari Trackpad / Horizontal Mouse Wheel
  let lastWheelNav = 0;
  container.addEventListener('wheel', (e) => {
    if (!dashboardSwiper) return;
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 35) return;

    const scroller = e.target.closest('.overflow-x-auto');
    if (scroller && scroller.scrollWidth > scroller.clientWidth + 4) {
      const atLeftEdge = scroller.scrollLeft <= 2;
      const atRightEdge = scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 2;
      if (e.deltaX < 0 && !atLeftEdge) return;
      if (e.deltaX > 0 && !atRightEdge) return;
    }

    const now = Date.now();
    if (now - lastWheelNav < 650) return;
    lastWheelNav = now;

    resetMasterKioskTimer();
    if (e.deltaX > 0) {
      dashboardSwiper.slideTo((dashboardSwiper.activeIndex + 1) % TOTAL_SLIDES, 550);
    } else {
      dashboardSwiper.slideTo((dashboardSwiper.activeIndex - 1 + TOTAL_SLIDES) % TOTAL_SLIDES, 550);
    }
  }, { passive: true });
}

function updateSlideIndicator(swiper) {
  const currentSlideEl = document.getElementById('currentSlideNum');
  const totalSlidesEl = document.getElementById('totalSlidesNum');
  if (currentSlideEl && totalSlidesEl) {
    const activeIndex = (swiper.activeIndex || 0) + 1;
    currentSlideEl.textContent = String(activeIndex).padStart(2, '0');
    totalSlidesEl.textContent = String(TOTAL_SLIDES).padStart(2, '0');
  }
}

function setupTabNavigation() {
  const tabButtons = document.querySelectorAll('.nav-tab-btn');
  tabButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const targetIdx = parseInt(btn.dataset.slideIndex, 10);
      if (!isNaN(targetIdx) && dashboardSwiper) {
        dashboardSwiper.slideTo(targetIdx, 700);
        resetMasterKioskTimer();
      }
    });
  });
}

// ==========================================
// 3b. Auto-Scroll Engine untuk Tabel Overflow
// ==========================================
let activeAutoScrollTimers = [];
let activeAutoScrollFrames = [];

function stopAllTableAutoScroll() {
  activeAutoScrollTimers.forEach(t => clearTimeout(t));
  activeAutoScrollTimers = [];
  activeAutoScrollFrames.forEach(f => cancelAnimationFrame(f));
  activeAutoScrollFrames = [];
}

function triggerTableAutoScroll(activeSlideIndex) {
  stopAllTableAutoScroll();
  syncDynamicNoSwiping();

  // Ambil slide yang sedang aktif
  const slides = document.querySelectorAll('.swiper-slide');
  const activeSlide = slides[activeSlideIndex];
  if (!activeSlide) return;

  const containers = activeSlide.querySelectorAll('.auto-scroll-container, .overflow-y-auto');
  containers.forEach(container => {
    // Reset scroll posisi ke paling atas
    container.scrollTop = 0;

    const checkTimer = setTimeout(() => {
      const maxScroll = container.scrollHeight - container.clientHeight;
      if (maxScroll <= 8) {
        // Konten tabel muat sempurna tanpa perlu scroll
        return;
      }

      // Baris tabel ada yang terpotong/tidak terlihat (seperti di screenshot user)
      // Jalankan scroll otomatis secara halus:
      // Tahan 2.5s di atas -> Gulir perlahan ke bawah selama 7s -> Tahan 3.5s di bawah -> Gulir kembali ke atas
      const topDelay = 2500;
      const scrollDuration = 7000;
      const bottomPause = 3500;

      let isPaused = false;
      const onEnter = () => { isPaused = true; };
      const onLeave = () => { isPaused = false; };
      container.addEventListener('mouseenter', onEnter, { passive: true });
      container.addEventListener('mouseleave', onLeave, { passive: true });
      container.addEventListener('touchstart', onEnter, { passive: true });
      container.addEventListener('touchend', onLeave, { passive: true });

      const startTimer = setTimeout(() => {
        let startTime = null;
        const startTop = 0;
        const targetTop = maxScroll;

        function animateScroll(now) {
          if (!startTime) startTime = now;
          const elapsed = now - startTime;

          if (!isPaused) {
            const progress = Math.min(elapsed / scrollDuration, 1);
            container.scrollTop = startTop + (targetTop - startTop) * progress;
          }

          if (container.scrollTop < targetTop - 1) {
            const f = requestAnimationFrame(animateScroll);
            activeAutoScrollFrames.push(f);
          } else {
            // Sudah sampai bawah, tahan sebentar lalu scroll balik ke atas
            const bTimer = setTimeout(() => {
              smoothScrollTop(container, 1200);
            }, bottomPause);
            activeAutoScrollTimers.push(bTimer);
          }
        }

        const f = requestAnimationFrame(animateScroll);
        activeAutoScrollFrames.push(f);
      }, topDelay);

      activeAutoScrollTimers.push(startTimer);
    }, 400);

    activeAutoScrollTimers.push(checkTimer);
  });
}

function smoothScrollTop(container, duration) {
  const start = container.scrollTop;
  if (start <= 0) return;
  let startTime = null;

  function step(now) {
    if (!startTime) startTime = now;
    const elapsed = now - startTime;
    const p = Math.min(elapsed / duration, 1);
    const ease = p < 0.5 ? 2 * p * p : -1 + (4 - 2 * p) * p;
    container.scrollTop = start - (start * ease);

    if (p < 1) {
      const f = requestAnimationFrame(step);
      activeAutoScrollFrames.push(f);
    }
  }

  const f = requestAnimationFrame(step);
  activeAutoScrollFrames.push(f);
}

function updateTabHighlight(activeIndex) {
  const tabButtons = document.querySelectorAll('.nav-tab-btn');
  const activeClasses = [
    'bg-emerald-950/90', 'text-emerald-400', 'border-emerald-500',
    'shadow-[0_0_12px_rgba(16,185,129,0.35)]', 'ring-1', 'ring-emerald-500/50', 'font-bold'
  ];
  const inactiveClasses = [
    'bg-slate-900/80', 'text-sky-300', 'border-slate-700/70', 'font-bold'
  ];

  tabButtons.forEach(btn => {
    const idx = parseInt(btn.dataset.slideIndex, 10);
    if (idx === activeIndex) {
      inactiveClasses.forEach(c => btn.classList.remove(c));
      activeClasses.forEach(c => btn.classList.add(c));
    } else {
      activeClasses.forEach(c => btn.classList.remove(c));
      inactiveClasses.forEach(c => btn.classList.add(c));
    }
  });
}


// ==========================================
// 4. Data Sync Engine (Fetch Live All 7 Modules)
// ==========================================

function formatNumber(num) {
  if (num === null || num === undefined || isNaN(num)) return '0';
  return Number(num).toLocaleString('id-ID');
}

function formatRupiah(num) {
  if (num === null || num === undefined || isNaN(num)) return 'Rp 0';
  return 'Rp ' + Number(num).toLocaleString('id-ID');
}

function escapeHtml(str) {
  if (!str) return '-';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function setConnectionStatusBadge(isLive) {
  const badgeDot = document.getElementById('dbStatusDot');
  if (badgeDot) {
    if (isLive) {
      badgeDot.className = 'w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse-live';
      badgeDot.title = 'SIMPADU LIVE';
    } else {
      badgeDot.className = 'w-2.5 h-2.5 rounded-full bg-amber-400';
      badgeDot.title = 'SIMULASI / MOCK';
    }
  }
}

// ------------------------------------------
// Slide 1: Rekapitulasi Realisasi Layanan Hublang
// ------------------------------------------
let activeRekapPeriode = localStorage.getItem('hublang_rekap_periode') || '';
let latestRekapData = null;
let activeLkTableMode = 'rekap'; // 'rekap' | 'detail'

async function fetchRekapitulasiLayanan(periode) {
  try {
    const targetPeriod = (periode !== undefined && periode !== null && periode !== '') ? periode : activeRekapPeriode;
    const url = 'api/get_rekapitulasi_layanan.php?periode=' + encodeURIComponent(targetPeriod) + '&t=' + Date.now();
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    updateRekapitulasiUI(data);
  } catch (err) {
    console.warn('Gagal memuat rekapitulasi layanan:', err.message);
  }
}

function updateRekapitulasiUI(res) {
  if (!res || !res.summary) return;
  const isLive = (res.source === 'live_mysql' && res.db_status && res.db_status.connected);
  setConnectionStatusBadge(isLive);

  // Update Period Dropdown jika ada data periode
  const sel = document.getElementById('rekapPeriodeSelect');
  if (sel && res.available_periods && Array.isArray(res.available_periods)) {
    if (sel.options.length === 0 || sel.dataset.populated !== 'true') {
      sel.innerHTML = '';
      res.available_periods.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p.value;
        opt.textContent = p.label;
        if (p.value === res.periode) opt.selected = true;
        sel.appendChild(opt);
      });
      sel.dataset.populated = 'true';
    } else {
      sel.value = res.periode;
    }
  }

  activeRekapPeriode = res.periode;
  localStorage.setItem('hublang_rekap_periode', res.periode);

  // Update Badge / Mode
  const badgeMode = document.getElementById('rekapBadgeMode');
  if (badgeMode) {
    badgeMode.textContent = res.periode_label || res.periode;
  }
  const labelFooter = document.getElementById('rekapPeriodeLabelFooter');
  if (labelFooter) {
    labelFooter.textContent = res.periode_label || res.periode;
  }

  // Update KPI Cards
  const sm = res.summary;
  const elTotal = document.getElementById('rekapTotalRealisasi');
  const elBalikNama = document.getElementById('rekapBalikNama');
  const elBalikNamaPct = document.getElementById('rekapBalikNamaPct');
  const elPenutupan = document.getElementById('rekapPenutupan');
  const elTstCount = document.getElementById('rekapTstCount');
  const elTttCount = document.getElementById('rekapTttCount');
  const elBukaKembali = document.getElementById('rekapBukaKembali');

  if (elTotal) elTotal.textContent = formatNumber(sm.total_realisasi);
  if (elBalikNama) elBalikNama.textContent = formatNumber(sm.balik_nama);
  if (elBalikNamaPct) {
    const pct = sm.total_realisasi > 0 ? ((sm.balik_nama / sm.total_realisasi) * 100).toFixed(1) : 0;
    elBalikNamaPct.textContent = `${pct}% dari total`;
  }
  if (elPenutupan) elPenutupan.textContent = formatNumber(sm.total_penutupan);
  if (elTstCount) elTstCount.textContent = `${formatNumber(sm.tutup_sementara)} TST`;
  if (elTttCount) elTttCount.textContent = `${formatNumber(sm.tutup_total)} TTL`;
  if (elBukaKembali) elBukaKembali.textContent = formatNumber(sm.buka_kembali);

  latestRekapData = res;

  // Update Badge Summary Laporan Kerusakan di Header Chart 1
  const lkSummary = res.laporan_kerusakan_summary || null;
  const lkSummaryBadge = document.getElementById('rekapLkSummaryBadge');
  if (lkSummaryBadge && lkSummary) {
    lkSummaryBadge.innerHTML = `Total: <span class="text-cyan-400 font-bold">${formatNumber(lkSummary.total_pelayanan)}</span> • Sudah: <span class="text-emerald-400 font-bold">${formatNumber(lkSummary.sudah_dikerjakan)}</span> • Belum: <span class="text-rose-400 font-bold">${formatNumber(lkSummary.belum_dikerjakan)}</span>`;
  }

  // Render Chart Permohonan Laporan Kerusakan
  if (window.HublangCharts) {
    if (res.laporan_kerusakan) {
      window.HublangCharts.renderRekapServicesChart(res.laporan_kerusakan);
    } else if (res.services_breakdown) {
      window.HublangCharts.renderRekapServicesChart(res.services_breakdown);
    }
  }

  // Render Rincian Laporan Kerusakan Table (Mode Rekap / Detail)
  renderRekapKerusakanTable(res);

  if (dashboardSwiper && dashboardSwiper.activeIndex === 0) {
    triggerTableAutoScroll(0);
  }
}

function renderRekapKerusakanTable(res) {
  if (!res) return;
  const tableHead = document.getElementById('rekapTransactionsTableHead');
  const tableBody = document.getElementById('rekapTransactionsTableBody');
  const tableFoot = document.getElementById('rekapTransactionsTableFoot');
  const countBadge = document.getElementById('rekapTableCountBadge');
  const btnRekap = document.getElementById('btnLkModeRekap');
  const btnDetail = document.getElementById('btnLkModeDetail');

  if (btnRekap && btnDetail) {
    if (activeLkTableMode === 'rekap') {
      btnRekap.className = 'px-2 py-0.5 rounded-md bg-emerald-600 text-white transition-colors cursor-pointer';
      btnDetail.className = 'px-2 py-0.5 rounded-md text-slate-400 hover:text-white transition-colors cursor-pointer';
    } else {
      btnRekap.className = 'px-2 py-0.5 rounded-md text-slate-400 hover:text-white transition-colors cursor-pointer';
      btnDetail.className = 'px-2 py-0.5 rounded-md bg-emerald-600 text-white transition-colors cursor-pointer';
    }
  }

  const lkList = Array.isArray(res.laporan_kerusakan) ? res.laporan_kerusakan : [];
  const lkSummary = res.laporan_kerusakan_summary || {
    total_pelayanan: lkList.reduce((acc, r) => acc + Number(r.total_pelayanan || 0), 0),
    sudah_dikerjakan: lkList.reduce((acc, r) => acc + Number(r.sudah_dikerjakan || 0), 0),
    belum_dikerjakan: lkList.reduce((acc, r) => acc + Number(r.belum_dikerjakan || 0), 0),
    persen_selesai: 0
  };
  if (lkSummary.total_pelayanan > 0 && !lkSummary.persen_selesai) {
    lkSummary.persen_selesai = Number(((lkSummary.sudah_dikerjakan / lkSummary.total_pelayanan) * 100).toFixed(1));
  }

  if (activeLkTableMode === 'rekap') {
    if (countBadge) {
      countBadge.textContent = `${formatNumber(lkSummary.total_pelayanan)} LK`;
    }
    if (tableHead) {
      tableHead.innerHTML = `
        <tr class="border-b border-slate-800 text-[10px] font-bold text-slate-400 uppercase leading-tight">
          <th class="py-2 px-2 text-center w-8">No</th>
          <th class="py-2 px-2">Jenis Kerusakan</th>
          <th class="py-2 px-2 text-right">Total<br>Permintaan</th>
          <th class="py-2 px-2 text-right">Sudah<br>Dikerjakan</th>
          <th class="py-2 px-2 text-right">Belum<br>Dikerjakan</th>
          <th class="py-2 px-2 text-right">Persentase</th>
        </tr>
      `;
    }

    if (!tableBody) return;
    if (lkList.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="6" class="text-center py-8 text-slate-500 font-medium">
            Tidak ada permohonan laporan kerusakan pada periode ini
          </td>
        </tr>`;
      if (tableFoot) tableFoot.innerHTML = '';
      return;
    }

    tableBody.innerHTML = lkList.map((row, idx) => {
      const sudah = Number(row.sudah_dikerjakan || 0);
      const belum = Number(row.belum_dikerjakan || 0);
      const total = Number(row.total_pelayanan || 0);
      const pct = row.persen_selesai !== undefined ? Number(row.persen_selesai) : (total > 0 ? Number(((sudah / total) * 100).toFixed(1)) : 0);
      const pctColor = pct >= 95 ? 'text-emerald-400' : (pct >= 80 ? 'text-amber-400' : 'text-rose-400');
      const belumBadge = belum > 0
        ? `<span class="inline-flex items-center justify-center px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-400 border border-rose-500/30 font-mono font-bold text-[11px]">${formatNumber(belum)}</span>`
        : `<span class="text-slate-500 font-mono">0</span>`;

      return `
        <tr class="hover:bg-slate-800/40 transition-colors border-b border-slate-800/60">
          <td class="py-2 px-2 text-center font-mono text-[11px] text-slate-400">${idx + 1}</td>
          <td class="py-2 px-2 font-bold text-xs text-white">${escapeHtml(row.kerusakan)}</td>
          <td class="py-2 px-2 text-right font-mono font-black text-cyan-400">${formatNumber(total)}</td>
          <td class="py-2 px-2 text-right font-mono font-bold text-emerald-400">${formatNumber(sudah)}</td>
          <td class="py-2 px-2 text-right">${belumBadge}</td>
          <td class="py-2 px-2 text-right font-mono font-bold ${pctColor}">${pct.toFixed(1)}%</td>
        </tr>
      `;
    }).join('');

    if (tableFoot) {
      tableFoot.innerHTML = `
        <tr class="bg-slate-900/95">
          <td colspan="2" class="py-2 px-2 text-left uppercase tracking-wider text-slate-200">Total (${lkList.length} Jenis)</td>
          <td class="py-2 px-2 text-right font-mono text-cyan-300">${formatNumber(lkSummary.total_pelayanan)}</td>
          <td class="py-2 px-2 text-right font-mono text-emerald-400">${formatNumber(lkSummary.sudah_dikerjakan)}</td>
          <td class="py-2 px-2 text-right font-mono text-rose-400">${formatNumber(lkSummary.belum_dikerjakan)}</td>
          <td class="py-2 px-2 text-right font-mono text-emerald-300">${Number(lkSummary.persen_selesai || 0).toFixed(1)}%</td>
        </tr>
      `;
    }
    return;
  }

  // Mode Detail: Daftar Permohonan LK per Pelanggan
  const detailList = Array.isArray(res.laporan_kerusakan_detail) ? res.laporan_kerusakan_detail : (res.transactions || []);
  if (countBadge) {
    countBadge.textContent = `${detailList.length} Tiket`;
  }
  if (tableHead) {
    tableHead.innerHTML = `
      <tr class="border-b border-slate-800 text-[11px] font-bold text-slate-400 uppercase">
        <th class="py-2 px-2">No. Mohon / Tgl</th>
        <th class="py-2 px-2">Kerusakan</th>
        <th class="py-2 px-2">Pelanggan</th>
        <th class="py-2 px-2 text-center">Status</th>
      </tr>
    `;
  }
  if (tableFoot) tableFoot.innerHTML = '';
  if (!tableBody) return;

  if (detailList.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="4" class="text-center py-8 text-slate-500 font-medium">
          Tidak ada detail permohonan laporan kerusakan pada periode ini
        </td>
      </tr>`;
    return;
  }

  tableBody.innerHTML = detailList.map((tx) => {
    const isSudah = Number(tx.SUDAH_DIKERJAKAN) === 1;
    const statusBadge = isSudah
      ? '<span class="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 whitespace-nowrap">Sudah</span>'
      : '<span class="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30 whitespace-nowrap">Belum</span>';

    return `
      <tr class="hover:bg-slate-800/40 transition-colors border-b border-slate-800/60">
        <td class="py-2 px-2 font-mono text-[11px] whitespace-nowrap text-cyan-400 font-semibold">
          ${escapeHtml(tx.NO_PERMOHONAN)}
          <div class="text-[10px] text-slate-400 font-normal">${escapeHtml(tx.TANGGAL)}</div>
        </td>
        <td class="py-2 px-2">
          <span class="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 whitespace-nowrap">
            ${escapeHtml(tx.KERUSAKAN)}
          </span>
        </td>
        <td class="py-2 px-2 font-medium text-slate-200">
          <div class="font-bold text-xs text-white truncate max-w-[155px]" title="${escapeHtml(tx.NAMA_PELANGGAN)}">
            ${escapeHtml(tx.NAMA_PELANGGAN)}
          </div>
          <div class="text-[10px] font-mono text-slate-400">${escapeHtml(tx.NO_PDAM)} • ${escapeHtml(tx.NAMA_KELURAHAN)}</div>
        </td>
        <td class="py-2 px-2 text-center">${statusBadge}</td>
      </tr>
    `;
  }).join('');
}

// Fallback dummy jika masih dipanggil
async function fetchMetrics() { await fetchRekapitulasiLayanan(); }
async function fetchCharts() {}

// ------------------------------------------
// Slide 2: Pelanggan Aktif (Kota & Kabupaten)
// ------------------------------------------
async function fetchPelangganSummary() {
  try {
    const res = await fetch('api/get_pelanggan_kelurahan.php?t=' + Date.now());
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    updateSlide2PelangganUI(data);
  } catch (err) {
    console.warn('Gagal memuat pelanggan summary:', err.message);
  }
}

function updateSlide2PelangganUI(res) {
  if (!res || !res.summary) return;

  const s = res.summary;
  const elCakupan = document.getElementById('slide2Cakupan');
  const elTotalAktif = document.getElementById('slide2TotalAktif');
  const elTotalKota = document.getElementById('slide2TotalKota');
  const elTotalKab = document.getElementById('slide2TotalKab');

  if (elCakupan) elCakupan.textContent = s.cakupan_wilayah || '23 KELURAHAN';
  if (elTotalAktif) elTotalAktif.textContent = formatNumber(s.total_aktif);
  if (elTotalKota) elTotalKota.textContent = formatNumber(s.total_kota);
  if (elTotalKab) elTotalKab.textContent = formatNumber(s.total_kabupaten);

  const elTfootKota = document.getElementById('slide2TfootKota');
  const elTfootKab = document.getElementById('slide2TfootKab');
  if (elTfootKota) elTfootKota.textContent = formatNumber(s.total_kota);
  if (elTfootKab) elTfootKab.textContent = formatNumber(s.total_kabupaten);

  // Render Tabel Kota
  const tbodyKota = document.getElementById('slide2TbodyKota');
  if (tbodyKota && res.kota && Array.isArray(res.kota)) {
    let htmlKota = '';
    res.kota.forEach(item => {
      htmlKota += `
        <tr class="hover:bg-slate-800/40 transition-colors">
          <td class="py-2.5 px-4 text-center font-mono font-bold text-slate-300 border-r border-slate-800">${escapeHtml(item.KODE)}</td>
          <td class="py-2.5 px-4 font-bold text-slate-100 border-r border-slate-800">${escapeHtml(item.NAMA_KELURAHAN)}</td>
          <td class="py-2.5 px-4 text-right font-mono font-black text-white text-sm sm:text-base">${formatNumber(item.JUMLAH)}</td>
        </tr>
      `;
    });
    tbodyKota.innerHTML = htmlKota;
  }

  // Render Tabel Kabupaten
  const tbodyKab = document.getElementById('slide2TbodyKab');
  if (tbodyKab && res.kabupaten && Array.isArray(res.kabupaten)) {
    let htmlKab = '';
    res.kabupaten.forEach(item => {
      htmlKab += `
        <tr class="hover:bg-slate-800/40 transition-colors">
          <td class="py-2.5 px-4 text-center font-mono font-bold text-slate-300 border-r border-slate-800">${escapeHtml(item.KODE)}</td>
          <td class="py-2.5 px-4 font-bold text-slate-100 border-r border-slate-800">${escapeHtml(item.NAMA_KELURAHAN)}</td>
          <td class="py-2.5 px-4 text-right font-mono font-black text-white text-sm sm:text-base">${formatNumber(item.JUMLAH)}</td>
        </tr>
      `;
    });
    tbodyKab.innerHTML = htmlKab;
  }

  if (dashboardSwiper && dashboardSwiper.activeIndex === 1) {
    triggerTableAutoScroll(1);
  }
}

// ------------------------------------------
// Slide 3: Pasang Baru (12 Bulan + 2 Grafik)
// ------------------------------------------
async function fetchPasangBaru() {
  try {
    const res = await fetch('api/get_pasang_baru.php?t=' + Date.now());
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    updateSlide3PasangBaruUI(data);
  } catch (err) {
    console.warn('Gagal memuat pasang baru:', err.message);
  }
}

function updateSlide3PasangBaruUI(res) {
  if (!res) return;

  const yearTitle = document.getElementById('pbYearTitle');
  if (yearTitle) yearTitle.textContent = `TAHUN ${res.tahun || res.year || '2026'}`;

  const kpiTotal = document.getElementById('kpiPBTotalYear');
  if (kpiTotal && res.total_row) {
    kpiTotal.textContent = `Total: ${formatNumber(res.total_row.TOTAL)} PB`;
  }

  // Render Tabel
  const tbody = document.getElementById('tableBodyPB');
  if (tbody && res.rows && Array.isArray(res.rows)) {
    let html = '';
    res.rows.forEach(r => {
      const isTotalRow = (r.KODE === 'TOTAL');
      if (isTotalRow) return;

      html += `
        <tr class="hover:bg-blue-900/30 transition-colors">
          <td class="py-1 px-1.5 text-center font-mono font-bold text-slate-300 border-r border-slate-800">${escapeHtml(r.KODE)}</td>
          <td class="py-1 px-3 font-bold text-slate-100 border-r border-slate-800 whitespace-nowrap">${escapeHtml(r.KELURAHAN)}</td>
          <td class="py-1 px-1.5 text-center font-mono text-slate-300 font-semibold">${formatNumber(r.JAN)}</td>
          <td class="py-1 px-1.5 text-center font-mono text-slate-300 font-semibold">${formatNumber(r.FEB)}</td>
          <td class="py-1 px-1.5 text-center font-mono text-slate-300 font-semibold">${formatNumber(r.MAR)}</td>
          <td class="py-1 px-1.5 text-center font-mono text-slate-300 font-semibold">${formatNumber(r.APR)}</td>
          <td class="py-1 px-1.5 text-center font-mono text-slate-300 font-semibold">${formatNumber(r.MEI)}</td>
          <td class="py-1 px-1.5 text-center font-mono text-slate-300 font-semibold">${formatNumber(r.JUN)}</td>
          <td class="py-1 px-1.5 text-center font-mono text-slate-300 font-semibold">${formatNumber(r.JUL)}</td>
          <td class="py-1 px-1.5 text-center font-mono text-slate-300 font-semibold">${formatNumber(r.AGU)}</td>
          <td class="py-1 px-1.5 text-center font-mono text-slate-300 font-semibold">${formatNumber(r.SEP)}</td>
          <td class="py-1 px-1.5 text-center font-mono text-slate-300 font-semibold">${formatNumber(r.OKT)}</td>
          <td class="py-1 px-1.5 text-center font-mono text-slate-300 font-semibold">${formatNumber(r.NOV)}</td>
          <td class="py-1 px-1.5 text-center font-mono text-slate-300 font-semibold">${formatNumber(r.DES)}</td>
          <td class="py-1 px-2 text-center font-mono font-black text-cyan-300 bg-blue-900/50 text-xs sm:text-sm">${formatNumber(r.TOTAL)}</td>
        </tr>
      `;
    });
    tbody.innerHTML = html;
  }

  // Footer Total
  if (res.total_row) {
    const t = res.total_row;
    const footFields = [
      ['footPBJan', t.JAN], ['footPBFeb', t.FEB], ['footPBMar', t.MAR], ['footPBApr', t.APR],
      ['footPBMei', t.MEI], ['footPBJun', t.JUN], ['footPBJul', t.JUL], ['footPBAgu', t.AGU],
      ['footPBSep', t.SEP], ['footPBOkt', t.OKT], ['footPBNov', t.NOV], ['footPBDes', t.DES],
      ['footPBTotal', t.TOTAL]
    ];
    footFields.forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el) el.textContent = formatNumber(val);
    });
  }

  // Render Charts
  if (window.HublangCharts) {
    const monthlyData = res.monthly_trend || res.monthly_chart;
    const yearlyData = res.yearly_comparison || res.yearly_chart;
    const thn = res.tahun || res.year || '2026';

    if (monthlyData) {
      window.HublangCharts.renderSlidePBMonthly(monthlyData, thn);
    }
    if (yearlyData) {
      window.HublangCharts.renderSlidePBYearly(yearlyData, thn);
    }
  }

  if (dashboardSwiper && dashboardSwiper.activeIndex === 2) {
    triggerTableAutoScroll(2);
  }
}

// ------------------------------------------
// Slide 4: Tutup Total (12 Bulan + 2 Grafik)
// ------------------------------------------
async function fetchTutupTotal() {
  try {
    const res = await fetch('api/get_tutup_total.php?t=' + Date.now());
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    updateSlide4TutupTotalUI(data);
  } catch (err) {
    console.warn('Gagal memuat tutup total:', err.message);
  }
}

function updateSlide4TutupTotalUI(res) {
  if (!res) return;

  const yearTitle = document.getElementById('ttYearTitle');
  if (yearTitle) yearTitle.textContent = `TAHUN ${res.tahun || res.year || '2026'}`;

  const kpiTotal = document.getElementById('kpiTTTotalYear');
  if (kpiTotal && res.total_row) {
    kpiTotal.textContent = `Total: ${formatNumber(res.total_row.TOTAL)} TT`;
  }

  // Render Tabel
  const tbody = document.getElementById('tableBodyTT');
  if (tbody && res.rows && Array.isArray(res.rows)) {
    let html = '';
    res.rows.forEach(r => {
      const isTotalRow = (r.KODE === 'TOTAL');
      if (isTotalRow) return;

      html += `
        <tr class="hover:bg-rose-950/30 transition-colors">
          <td class="py-1 px-1.5 text-center font-mono font-bold text-slate-300 border-r border-slate-800">${escapeHtml(r.KODE)}</td>
          <td class="py-1 px-3 font-bold text-slate-100 border-r border-slate-800 whitespace-nowrap">${escapeHtml(r.KELURAHAN)}</td>
          <td class="py-1 px-1.5 text-center font-mono text-slate-300 font-semibold">${formatNumber(r.JAN)}</td>
          <td class="py-1 px-1.5 text-center font-mono text-slate-300 font-semibold">${formatNumber(r.FEB)}</td>
          <td class="py-1 px-1.5 text-center font-mono text-slate-300 font-semibold">${formatNumber(r.MAR)}</td>
          <td class="py-1 px-1.5 text-center font-mono text-slate-300 font-semibold">${formatNumber(r.APR)}</td>
          <td class="py-1 px-1.5 text-center font-mono text-slate-300 font-semibold">${formatNumber(r.MEI)}</td>
          <td class="py-1 px-1.5 text-center font-mono text-slate-300 font-semibold">${formatNumber(r.JUN)}</td>
          <td class="py-1 px-1.5 text-center font-mono text-slate-300 font-semibold">${formatNumber(r.JUL)}</td>
          <td class="py-1 px-1.5 text-center font-mono text-slate-300 font-semibold">${formatNumber(r.AGU)}</td>
          <td class="py-1 px-1.5 text-center font-mono text-slate-300 font-semibold">${formatNumber(r.SEP)}</td>
          <td class="py-1 px-1.5 text-center font-mono text-slate-300 font-semibold">${formatNumber(r.OKT)}</td>
          <td class="py-1 px-1.5 text-center font-mono text-slate-300 font-semibold">${formatNumber(r.NOV)}</td>
          <td class="py-1 px-1.5 text-center font-mono text-slate-300 font-semibold">${formatNumber(r.DES)}</td>
          <td class="py-1 px-2 text-center font-mono font-black text-rose-300 bg-rose-900/50 text-xs sm:text-sm">${formatNumber(r.TOTAL)}</td>
        </tr>
      `;
    });
    tbody.innerHTML = html;
  }

  // Footer Total
  if (res.total_row) {
    const t = res.total_row;
    const footFields = [
      ['footTTJan', t.JAN], ['footTTFeb', t.FEB], ['footTTMar', t.MAR], ['footTTApr', t.APR],
      ['footTTMei', t.MEI], ['footTTJun', t.JUN], ['footTTJul', t.JUL], ['footTTAgu', t.AGU],
      ['footTTSep', t.SEP], ['footTTOkt', t.OKT], ['footTTNov', t.NOV], ['footTTDes', t.DES],
      ['footTTTotal', t.TOTAL]
    ];
    footFields.forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el) el.textContent = formatNumber(val);
    });
  }

  // Render Charts
  if (window.HublangCharts) {
    const monthlyData = res.monthly_trend || res.monthly_chart;
    const yearlyData = res.yearly_comparison || res.yearly_chart;
    const thn = res.tahun || res.year || '2026';

    if (monthlyData) {
      window.HublangCharts.renderSlideTTMonthly(monthlyData, thn);
    }
    if (yearlyData) {
      window.HublangCharts.renderSlideTTYearly(yearlyData, thn);
    }
  }

  if (dashboardSwiper && dashboardSwiper.activeIndex === 3) {
    triggerTableAutoScroll(3);
  }
}

// ------------------------------------------
// Slide 5: Pembacaan Water Meter Pelanggan
// ------------------------------------------
async function fetchPembacaanMeter() {
  try {
    const res = await fetch('api/get_pembacaan_meter.php?t=' + Date.now());
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    updateSlide5PembacaanMeterUI(data);
  } catch (err) {
    console.warn('Gagal memuat pembacaan meter:', err.message);
  }
}

function updateSlide5PembacaanMeterUI(res) {
  if (!res) return;

  const periodTitle = document.getElementById('meterPeriodTitle');
  if (periodTitle) periodTitle.textContent = `PER KELURAHAN (PERIODE BACAAN ${res.periode_label || 'AGUSTUS 2026'})`;

  const periodBadge = document.getElementById('meterPeriodBadge');
  if (periodBadge) periodBadge.textContent = `Periode: ${res.periode || '202608'}`;

  // KPI Cards
  if (res.total_row) {
    const t = res.total_row;
    const elTot = document.getElementById('meterKpiTotal');
    const elSudah = document.getElementById('meterKpiSudah');
    const elBelum = document.getElementById('meterKpiBelum');
    const elPct = document.getElementById('meterKpiPct');
    const elBar = document.getElementById('meterKpiBar');

    if (elTot) elTot.textContent = formatNumber(t.TOTAL_DATA);
    if (elSudah) elSudah.textContent = formatNumber(t.SUDAH_DIBACA);
    if (elBelum) elBelum.textContent = formatNumber(t.BELUM_DIBACA);
    const pct = parseFloat(t.PERSENTASE || 0).toFixed(2);
    if (elPct) elPct.textContent = `${pct}%`;
    if (elBar) elBar.style.width = `${Math.min(pct, 100)}%`;

    // Footer Table
    const footTot = document.getElementById('meterFootTotal');
    const footSudah = document.getElementById('meterFootSudah');
    const footBelum = document.getElementById('meterFootBelum');
    const footPct = document.getElementById('meterFootPct');

    if (footTot) footTot.textContent = formatNumber(t.TOTAL_DATA);
    if (footSudah) footSudah.textContent = formatNumber(t.SUDAH_DIBACA);
    if (footBelum) footBelum.textContent = formatNumber(t.BELUM_DIBACA);
    if (footPct) footPct.textContent = `${pct}%`;
  }

  // Render Table
  const tbody = document.getElementById('tableBodyMeterSlide');
  if (tbody && res.rows && Array.isArray(res.rows)) {
    let html = '';
    res.rows.forEach(r => {
      const belumClass = r.BELUM_DIBACA > 0 ? 'text-amber-400 font-bold bg-amber-500/10' : 'text-slate-400 font-medium';
      const sudahClass = r.SUDAH_DIBACA === r.TOTAL_DATA && r.TOTAL_DATA > 0 ? 'text-emerald-400 font-bold' : 'text-slate-200 font-semibold';
      const pct = parseFloat(r.PERSENTASE || 0);

      html += `
        <tr class="hover:bg-slate-800/40 transition-colors">
          <td class="py-1.5 px-3 text-center font-mono font-bold text-slate-300 border-r border-slate-800">${escapeHtml(r.KODE)}</td>
          <td class="py-1.5 px-4 font-bold text-slate-100 border-r border-slate-800">${escapeHtml(r.KELURAHAN)}</td>
          <td class="py-1.5 px-4 text-center font-mono font-black text-white border-r border-slate-800 text-xs sm:text-sm">${formatNumber(r.TOTAL_DATA)}</td>
          <td class="py-1.5 px-4 text-center font-mono ${sudahClass} border-r border-slate-800 text-xs sm:text-sm">${formatNumber(r.SUDAH_DIBACA)}</td>
          <td class="py-1.5 px-4 text-center font-mono ${belumClass} border-r border-slate-800 text-xs sm:text-sm">${formatNumber(r.BELUM_DIBACA)}</td>
          <td class="py-1.5 px-4 text-center font-mono font-black text-cyan-300">
            <div class="flex items-center justify-center space-x-2">
              <span class="w-14 text-right text-xs sm:text-sm font-black">${pct.toFixed(2)}%</span>
              <div class="w-20 bg-slate-800 h-2 rounded-full overflow-hidden">
                <div class="bg-gradient-to-r from-blue-500 to-emerald-400 h-full" style="width: ${Math.min(pct, 100)}%"></div>
              </div>
            </div>
          </td>
        </tr>
      `;
    });
    tbody.innerHTML = html;
  }

  if (dashboardSwiper && dashboardSwiper.activeIndex === 4) {
    triggerTableAutoScroll(4);
  }
}

// ------------------------------------------
// Slide 6: Rekening Ditagih Per Golongan
// ------------------------------------------
async function fetchRekeningGolongan() {
  try {
    const res = await fetch('api/get_rekening_golongan.php?t=' + Date.now());
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    updateSlide6RekeningGolonganUI(data);
  } catch (err) {
    console.warn('Gagal memuat rekening golongan:', err.message);
  }
}

function updateSlide6RekeningGolonganUI(res) {
  if (!res) return;

  const periodTitle = document.getElementById('rekGolPeriodTitle');
  if (periodTitle) periodTitle.textContent = `PERIODE BACAAN ${res.periode_label || res.periode || 'AGUSTUS 2026'}`;

  const periodBadge = document.getElementById('rekGolPeriodBadge');
  if (periodBadge) periodBadge.textContent = `Periode: ${res.periode || '202608'}`;

  if (res.total_row) {
    const t = res.total_row;
    const elPlg = document.getElementById('rekGolKpiPlg');
    const elVol = document.getElementById('rekGolKpiVol');
    const elRk = document.getElementById('rekGolKpiRk');
    const elNonAir = document.getElementById('rekGolKpiNonAir');
    const elTot = document.getElementById('rekGolKpiTotal');

    if (elPlg) elPlg.textContent = formatNumber(t.JML_PELANGGAN);
    if (elVol) elVol.textContent = `${formatNumber(t.JML_VOLTAG)} m³`;
    if (elRk) elRk.textContent = formatRupiah(t.RK);
    if (elNonAir) elNonAir.textContent = formatRupiah(t.NON_AIR);
    if (elTot) elTot.textContent = formatRupiah(t.TOTAL_BIAYA);

    // Footers
    const fPlg = document.getElementById('rekGolFootPlg');
    const fVol = document.getElementById('rekGolFootVol');
    const fAir = document.getElementById('rekGolFootAir');
    const fAdmin = document.getElementById('rekGolFootAdmin');
    const fPemel = document.getElementById('rekGolFootPemel');
    const fMaterai = document.getElementById('rekGolFootMaterai');
    const fRk = document.getElementById('rekGolFootRk');
    const fNonAir = document.getElementById('rekGolFootNonAir');
    const fTotal = document.getElementById('rekGolFootTotal');

    if (fPlg) fPlg.textContent = formatNumber(t.JML_PELANGGAN);
    if (fVol) fVol.textContent = formatNumber(t.JML_VOLTAG);
    if (fAir) fAir.textContent = formatNumber(t.AIR);
    if (fAdmin) fAdmin.textContent = formatNumber(t.ADMIN);
    if (fPemel) fPemel.textContent = formatNumber(t.PEMEL);
    if (fMaterai) fMaterai.textContent = formatNumber(t.MATERAI);
    if (fRk) fRk.textContent = formatNumber(t.RK);
    if (fNonAir) fNonAir.textContent = formatNumber(t.NON_AIR);
    if (fTotal) fTotal.textContent = formatNumber(t.TOTAL_BIAYA);
  }

  // Render Table
  const tbody = document.getElementById('tableBodyRekGolSlide');
  if (tbody && res.rows && Array.isArray(res.rows)) {
    let html = '';
    res.rows.forEach(r => {
      html += `
        <tr class="hover:bg-blue-900/30 transition-colors">
          <td class="py-2.5 px-3 text-center font-mono font-bold text-cyan-300 border-r border-slate-800 text-sm sm:text-base">${escapeHtml(r.STGOL_ID)}</td>
          <td class="py-2.5 px-5 font-bold text-slate-100 border-r border-slate-800 whitespace-nowrap text-xs sm:text-sm lg:text-base">${escapeHtml(r.NAMA_GOLONGAN)}</td>
          <td class="py-2.5 px-3 text-center font-mono text-slate-200 border-r border-slate-800 font-semibold">${formatNumber(r.JML_PELANGGAN)}</td>
          <td class="py-2.5 px-4 text-right font-mono text-cyan-300 font-bold border-r border-slate-800">${formatNumber(r.JML_VOLTAG)}</td>
          <td class="py-2.5 px-4 text-right font-mono text-slate-200 border-r border-slate-800 font-semibold">${formatNumber(r.AIR)}</td>
          <td class="py-2.5 px-3 text-right font-mono text-slate-300 border-r border-slate-800 font-medium">${formatNumber(r.ADMIN)}</td>
          <td class="py-2.5 px-3 text-right font-mono text-slate-300 border-r border-slate-800 font-medium">${formatNumber(r.PEMEL)}</td>
          <td class="py-2.5 px-3 text-right font-mono text-slate-300 border-r border-slate-800 font-medium">${formatNumber(r.MATERAI)}</td>
          <td class="py-2.5 px-4 text-right font-mono text-emerald-400 font-black bg-blue-900/60 border-r border-slate-800 text-sm sm:text-base">${formatNumber(r.RK)}</td>
          <td class="py-2.5 px-3 text-right font-mono text-slate-300 border-r border-slate-800 font-medium">${formatNumber(r.NON_AIR)}</td>
          <td class="py-2.5 px-4 text-right font-mono font-black text-amber-300 bg-blue-950 text-sm sm:text-base lg:text-lg">${formatNumber(r.TOTAL_BIAYA)}</td>
        </tr>
      `;
    });
    tbody.innerHTML = html;
  }

  if (dashboardSwiper && dashboardSwiper.activeIndex === 5) {
    triggerTableAutoScroll(5);
  }
}

// ------------------------------------------
// Slide 7: Rekening Ditagih Per Kelurahan
// ------------------------------------------
async function fetchRekeningKelurahan() {
  try {
    const res = await fetch('api/get_rekening_kelurahan.php?t=' + Date.now());
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    updateSlide7RekeningKelurahanUI(data);
  } catch (err) {
    console.warn('Gagal memuat rekening kelurahan:', err.message);
  }
}

function updateSlide7RekeningKelurahanUI(res) {
  if (!res) return;

  const periodTitle = document.getElementById('rekKelPeriodTitle');
  if (periodTitle) periodTitle.textContent = `PERIODE BACAAN ${res.periode_label || res.periode || 'AGUSTUS 2026'}`;

  const periodBadge = document.getElementById('rekKelPeriodBadge');
  if (periodBadge) periodBadge.textContent = `Periode: ${res.periode || '202608'}`;

  if (res.total_row) {
    const t = res.total_row;
    const elPlg = document.getElementById('rekKelKpiPlg');
    const elVol = document.getElementById('rekKelKpiVol');
    const elRk = document.getElementById('rekKelKpiRk');
    const elNonAir = document.getElementById('rekKelKpiNonAir');
    const elTot = document.getElementById('rekKelKpiTotal');

    if (elPlg) elPlg.textContent = formatNumber(t.JML_PELANGGAN);
    if (elVol) elVol.textContent = `${formatNumber(t.JML_VOLTAG)} m³`;
    if (elRk) elRk.textContent = formatRupiah(t.RK);
    if (elNonAir) elNonAir.textContent = formatRupiah(t.NON_AIR);
    if (elTot) elTot.textContent = formatRupiah(t.TOTAL_BIAYA);

    // Footers
    const fPlg = document.getElementById('rekKelFootPlg');
    const fVol = document.getElementById('rekKelFootVol');
    const fAir = document.getElementById('rekKelFootAir');
    const fAdmin = document.getElementById('rekKelFootAdmin');
    const fPemel = document.getElementById('rekKelFootPemel');
    const fMaterai = document.getElementById('rekKelFootMaterai');
    const fRk = document.getElementById('rekKelFootRk');
    const fNonAir = document.getElementById('rekKelFootNonAir');
    const fTotal = document.getElementById('rekKelFootTotal');

    if (fPlg) fPlg.textContent = formatNumber(t.JML_PELANGGAN);
    if (fVol) fVol.textContent = formatNumber(t.JML_VOLTAG);
    if (fAir) fAir.textContent = formatNumber(t.AIR);
    if (fAdmin) fAdmin.textContent = formatNumber(t.ADMIN);
    if (fPemel) fPemel.textContent = formatNumber(t.PEMEL);
    if (fMaterai) fMaterai.textContent = formatNumber(t.MATERAI);
    if (fRk) fRk.textContent = formatNumber(t.RK);
    if (fNonAir) fNonAir.textContent = formatNumber(t.NON_AIR);
    if (fTotal) fTotal.textContent = formatNumber(t.TOTAL_BIAYA);
  }

  // Render Table
  const tbody = document.getElementById('tableBodyRekKelSlide');
  if (tbody && res.rows && Array.isArray(res.rows)) {
    let html = '';
    res.rows.forEach(r => {
      html += `
        <tr class="hover:bg-emerald-950/30 transition-colors">
          <td class="py-1.5 px-3 text-center font-mono font-bold text-cyan-300 border-r border-slate-800 text-xs sm:text-sm">${escapeHtml(r.KELURAHAN_ID)}</td>
          <td class="py-1.5 px-4 font-bold text-slate-100 border-r border-slate-800 whitespace-nowrap text-xs sm:text-sm">${escapeHtml(r.NAMA_KELURAHAN)}</td>
          <td class="py-1.5 px-2.5 text-center font-mono text-slate-200 border-r border-slate-800 font-semibold">${formatNumber(r.JML_PELANGGAN)}</td>
          <td class="py-1.5 px-3 text-right font-mono text-cyan-300 font-bold border-r border-slate-800">${formatNumber(r.JML_VOLTAG)}</td>
          <td class="py-1.5 px-3 text-right font-mono text-slate-200 border-r border-slate-800 font-semibold">${formatNumber(r.AIR)}</td>
          <td class="py-1.5 px-2.5 text-right font-mono text-slate-300 border-r border-slate-800 font-medium">${formatNumber(r.ADMIN)}</td>
          <td class="py-1.5 px-2.5 text-right font-mono text-slate-300 border-r border-slate-800 font-medium">${formatNumber(r.PEMEL)}</td>
          <td class="py-1.5 px-2.5 text-right font-mono text-slate-300 border-r border-slate-800 font-medium">${formatNumber(r.MATERAI)}</td>
          <td class="py-1.5 px-3 text-right font-mono text-emerald-400 font-black bg-emerald-950/80 border-r border-slate-800 text-xs sm:text-sm">${formatNumber(r.RK)}</td>
          <td class="py-1.5 px-2.5 text-right font-mono text-slate-300 border-r border-slate-800 font-medium">${formatNumber(r.NON_AIR)}</td>
          <td class="py-1.5 px-3 text-right font-mono font-black text-amber-300 bg-emerald-900 text-xs sm:text-sm lg:text-base">${formatNumber(r.TOTAL_BIAYA)}</td>
        </tr>
      `;
    });
    tbody.innerHTML = html;
  }

  if (dashboardSwiper && dashboardSwiper.activeIndex === 6) {
    triggerTableAutoScroll(6);
  }
}

// ------------------------------------------
// Module 8: DRD per Bulan vs Anggaran
// ------------------------------------------
let currentDrdSlideData = null;

async function fetchDrdAnggaranDashboard(tahun = null) {
  try {
    const sel = document.getElementById('selectDrdSlideTahun');
    const thn = tahun || (sel ? parseInt(sel.value, 10) : 2025) || 2025;
    
    const resp = await fetch(`api/get_drd_anggaran.php?tahun=${thn}`);
    const data = await resp.json();

    if (data && data.success) {
      currentDrdSlideData = data;
      renderDrdSlideUI(data);
    }
  } catch (err) {
    console.error('Error fetching DRD Anggaran:', err);
  }
}

function renderDrdSlideUI(data) {
  // Update Title & Year Options
  const titleEl = document.getElementById('drdSlidePeriodTitle');
  if (titleEl) {
    titleEl.textContent = `PERIODE TAHUN ${data.tahun} (REALISASI S/D ${data.latest_real_month_name.toUpperCase()})`;
  }

  const sel = document.getElementById('selectDrdSlideTahun');
  if (sel && data.available_years) {
    sel.innerHTML = data.available_years.map(y => 
      `<option value="${y}" class="bg-slate-900 text-white" ${y === data.tahun ? 'selected' : ''}>${y}</option>`
    ).join('');
  }

  // Update 4 KPI Cards
  const sum = data.summary;
  const kpiReal = document.getElementById('drdSlideKpiReal');
  if (kpiReal) kpiReal.textContent = formatRupiah(sum.ytd_realisasi_rp);

  const kpiRealSub = document.getElementById('drdSlideKpiRealSub');
  if (kpiRealSub) kpiRealSub.textContent = `Realisasi s/d ${data.latest_real_month_name}`;

  const kpiAngg = document.getElementById('drdSlideKpiAngg');
  if (kpiAngg) kpiAngg.textContent = formatRupiah(sum.ytd_anggaran_rp);

  const kpiAnggSub = document.getElementById('drdSlideKpiAnggSub');
  if (kpiAnggSub) kpiAnggSub.textContent = `Target s/d ${data.latest_real_month_name}`;

  const kpiPersen = document.getElementById('drdSlideKpiPersen');
  if (kpiPersen) kpiPersen.textContent = sum.ytd_capaian_persen + '%';

  const kpiBadge = document.getElementById('drdSlideKpiBadge');
  if (kpiBadge) {
    if (sum.ytd_capaian_persen >= 100) {
      kpiBadge.textContent = 'SURPLUS';
      kpiBadge.className = 'px-1.5 py-0.2 rounded text-[10px] font-black uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/40';
    } else {
      kpiBadge.textContent = 'DEFISIT';
      kpiBadge.className = 'px-1.5 py-0.2 rounded text-[10px] font-black uppercase bg-rose-500/20 text-rose-400 border border-rose-500/40';
    }
  }

  const kpiSelisih = document.getElementById('drdSlideKpiSelisih');
  if (kpiSelisih) {
    const selText = (sum.ytd_selisih_rp >= 0 ? '+' : '') + formatRupiah(sum.ytd_selisih_rp);
    kpiSelisih.textContent = `Selisih: ${selText}`;
  }

  const kpiTahunan = document.getElementById('drdSlideKpiTahunan');
  if (kpiTahunan) kpiTahunan.textContent = sum.progres_tahunan_persen + '%';

  const kpiTargetTahun = document.getElementById('drdSlideKpiTargetTahun');
  if (kpiTargetTahun) kpiTargetTahun.textContent = `dari ${formatRupiah(sum.total_anggaran_tahun)}`;

  const progBar = document.getElementById('drdSlideProgressBar');
  if (progBar) progBar.style.width = Math.min(sum.progres_tahunan_persen, 100) + '%';

  // Render 2 Charts
  if (window.HublangCharts) {
    if (typeof window.HublangCharts.renderDrdComparisonChart === 'function') {
      window.HublangCharts.renderDrdComparisonChart('chartDrdComparisonSlide', data.chart);
    }
    if (typeof window.HublangCharts.renderDrdPercentageChart === 'function') {
      window.HublangCharts.renderDrdPercentageChart('chartDrdPercentageSlide', data.chart);
    }
  }

  // Render Slide Table
  const tbody = document.getElementById('tableBodyDrdSlide');
  const tfoot = document.getElementById('tableFootDrdSlide');
  if (tbody && data.rows) {
    let rowsHtml = '';
    let totReal = 0;
    let totAngg = 0;

    data.rows.forEach(r => {
      if (r.has_realisasi) {
        totReal += r.realisasi_drd;
      }
      totAngg += r.anggaran_rp;

      const selVal = r.has_realisasi ? r.selisih_rp : 0;
      const selClass = selVal >= 0 ? 'text-emerald-400' : 'text-rose-400';
      const selText = r.has_realisasi ? ((selVal >= 0 ? '+' : '') + formatNumber(Math.round(selVal))) : '-';

      const pBulan = r.has_realisasi ? (r.capaian_persen + '%') : '-';
      const pBulanClass = r.has_realisasi ? (r.capaian_persen >= 100 ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold') : 'text-slate-500';

      let stBadge = '';
      if (!r.has_realisasi) {
        stBadge = '<span class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-800 text-slate-400">BELUM</span>';
      } else if (r.capaian_persen >= 100) {
        stBadge = '<span class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">OK</span>';
      } else {
        stBadge = '<span class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30">DEFISIT</span>';
      }

      rowsHtml += `
        <tr class="hover:bg-blue-600/10 transition-colors border-b border-slate-800/60">
          <td class="py-1 px-1.5 text-center font-mono text-slate-400">${r.bulan}</td>
          <td class="py-1 px-2 font-bold text-white whitespace-nowrap">${r.nama_bulan}</td>
          <td class="py-1 px-2.5 text-right font-mono font-bold text-cyan-300">${r.has_realisasi ? formatNumber(Math.round(r.realisasi_drd)) : '-'}</td>
          <td class="py-1 px-2.5 text-right font-mono font-bold text-indigo-300">${formatNumber(Math.round(r.anggaran_rp))}</td>
          <td class="py-1 px-2 text-right font-mono font-semibold ${selClass}">${selText}</td>
          <td class="py-1 px-1.5 text-center font-mono ${pBulanClass}">${pBulan}</td>
          <td class="py-1 px-2 text-center">${stBadge}</td>
        </tr>
      `;
    });
    tbody.innerHTML = rowsHtml;

    if (tfoot) {
      const yReal = sum.ytd_realisasi_rp;
      const yAngg = sum.ytd_anggaran_rp;
      const ySel = yReal - yAngg;
      const yPers = sum.ytd_capaian_persen;

      tfoot.innerHTML = `
        <tr class="font-bold">
          <td colspan="2" class="py-1.5 px-2 text-left uppercase text-white font-extrabold text-[10px]">TOTAL S/D BULAN INI</td>
          <td class="py-1.5 px-2.5 text-right font-mono text-cyan-400 font-black">${formatNumber(Math.round(yReal))}</td>
          <td class="py-1.5 px-2.5 text-right font-mono text-indigo-400 font-black">${formatNumber(Math.round(yAngg))}</td>
          <td class="py-1.5 px-2 text-right font-mono ${ySel >= 0 ? 'text-emerald-400' : 'text-rose-400'}">
            ${(ySel >= 0 ? '+' : '') + formatNumber(Math.round(ySel))}
          </td>
          <td class="py-1.5 px-1.5 text-center font-mono text-cyan-300 font-black">${yPers}%</td>
          <td class="py-1.5 px-2 text-center text-slate-400 text-[10px]">1 Thn: ${formatNumber(Math.round(totAngg))}</td>
        </tr>
      `;
    }
  }

  if (dashboardSwiper && dashboardSwiper.activeIndex === 7) {
    triggerTableAutoScroll(7);
  }
}

// ==========================================
// Global CRUD Anggaran Modal Handlers
// ==========================================
const BULAN_NAMES_ID = ['', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

function openCrudModalGlobal() {
  const modal = document.getElementById('modalCrudAnggaranGlobal');
  const container = document.getElementById('modalContainerGlobal');
  const inputThn = document.getElementById('inputModalTahunGlobal');
  if (!modal) return;

  const activeYear = (currentDrdSlideData && currentDrdSlideData.tahun) ? currentDrdSlideData.tahun : 2025;
  if (inputThn) inputThn.value = activeYear;

  populateModalTableGlobal(activeYear);

  modal.classList.remove('hidden');
  setTimeout(() => {
    modal.classList.remove('opacity-0');
    if (container) container.classList.remove('scale-95');
  }, 10);
}

function closeCrudModalGlobal() {
  const modal = document.getElementById('modalCrudAnggaranGlobal');
  const container = document.getElementById('modalContainerGlobal');
  if (!modal) return;

  modal.classList.add('opacity-0');
  if (container) container.classList.add('scale-95');
  setTimeout(() => {
    modal.classList.add('hidden');
  }, 300);
}

function populateModalTableGlobal(tahun) {
  const tbody = document.getElementById('modalCrudTableBodyGlobal');
  if (!tbody) return;

  const rows = (currentDrdSlideData && currentDrdSlideData.rows) ? currentDrdSlideData.rows : [];

  let html = '';
  for (let m = 1; m <= 12; m++) {
    const found = rows.find(r => r.bulan === m);
    const rpVal = found ? found.anggaran_rp : 3500000000;
    const ketVal = found ? (found.keterangan || '') : `Anggaran RKAP ${tahun}`;

    html += `
      <tr class="hover:bg-slate-800/40">
        <td class="p-2 text-center font-mono text-slate-400">${m}</td>
        <td class="p-2 font-bold text-white whitespace-nowrap">${BULAN_NAMES_ID[m]}</td>
        <td class="p-2">
          <input type="text" data-bulan="${m}" class="modal-input-rp-global w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-right font-mono font-bold text-cyan-300 focus:outline-none focus:border-blue-500" value="${rpVal}">
        </td>
        <td class="p-2">
          <input type="text" data-bulan="${m}" class="modal-input-ket-global w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-300 focus:outline-none focus:border-blue-500" value="${ketVal}">
        </td>
      </tr>
    `;
  }
  tbody.innerHTML = html;

  document.querySelectorAll('.modal-input-rp-global').forEach(inp => {
    inp.addEventListener('input', updateModalTotalPreviewGlobal);
  });
  updateModalTotalPreviewGlobal();
}

function updateModalTotalPreviewGlobal() {
  let sum = 0;
  document.querySelectorAll('.modal-input-rp-global').forEach(inp => {
    const v = parseFloat(inp.value.replace(/[^0-9]/g, '')) || 0;
    sum += v;
  });
  const el = document.getElementById('modalTotalTahunanPreviewGlobal');
  if (el) el.textContent = formatRupiah(sum);
}

function setupGlobalModalEventListeners() {
  const btnClose = document.getElementById('btnCloseCrudModalGlobal');
  const btnBatal = document.getElementById('btnBatalCrudGlobal');
  const btnSimpan = document.getElementById('btnSimpanCrudAnggaranGlobal');
  const btnReset = document.getElementById('btnResetYearAnggaranGlobal');
  const btnBagiRata = document.getElementById('btnTerapkanBagiRataGlobal');

  if (btnClose) btnClose.addEventListener('click', closeCrudModalGlobal);
  if (btnBatal) btnBatal.addEventListener('click', closeCrudModalGlobal);

  if (btnBagiRata) {
    btnBagiRata.addEventListener('click', () => {
      const raw = document.getElementById('inputTotalRataGlobal').value;
      const total = parseFloat(raw.replace(/[^0-9]/g, '')) || 0;
      if (total <= 0) {
        alert('Masukkan nominal total anggaran tahunan yang valid.');
        return;
      }
      const perBln = Math.round(total / 12);
      document.querySelectorAll('.modal-input-rp-global').forEach(inp => {
        inp.value = perBln;
      });
      updateModalTotalPreviewGlobal();
    });
  }

  if (btnSimpan) {
    btnSimpan.addEventListener('click', async () => {
      const inputThn = document.getElementById('inputModalTahunGlobal');
      const thn = inputThn ? parseInt(inputThn.value, 10) : 2025;

      const items = [];
      for (let m = 1; m <= 12; m++) {
        const rpInp = document.querySelector(`.modal-input-rp-global[data-bulan="${m}"]`);
        const ketInp = document.querySelector(`.modal-input-ket-global[data-bulan="${m}"]`);

        const rp = rpInp ? parseFloat(rpInp.value.replace(/[^0-9]/g, '')) || 0 : 0;
        const ket = ketInp ? ketInp.value.trim() : '';

        items.push({ bulan: m, anggaran_rp: rp, keterangan: ket });
      }

      try {
        const resp = await fetch('api/save_anggaran.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'save_batch', tahun: thn, items: items })
        });
        const res = await resp.json();
        if (res.success) {
          alert(res.message);
          closeCrudModalGlobal();
          fetchDrdAnggaranDashboard(thn);
        } else {
          alert(res.message || 'Gagal menyimpan');
        }
      } catch (err) {
        alert('Terjadi kesalahan jaringan.');
      }
    });
  }

  if (btnReset) {
    btnReset.addEventListener('click', async () => {
      const inputThn = document.getElementById('inputModalTahunGlobal');
      const thn = inputThn ? parseInt(inputThn.value, 10) : 2025;
      if (!confirm(`Reset data anggaran tahun ${thn}?`)) return;

      try {
        const resp = await fetch('api/save_anggaran.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'reset_year', tahun: thn })
        });
        const res = await resp.json();
        if (res.success) {
          alert(res.message);
          closeCrudModalGlobal();
          fetchDrdAnggaranDashboard(thn);
        }
      } catch (e) {
        alert('Gagal mereset data.');
      }
    });
  }

  const selSlideThn = document.getElementById('selectDrdSlideTahun');
  if (selSlideThn) {
    selSlideThn.addEventListener('change', (e) => {
      const v = parseInt(e.target.value, 10);
      if (v) fetchDrdAnggaranDashboard(v);
    });
  }
}

// ------------------------------------------
// Refresh All Modules
// ------------------------------------------
function fetchAllDashboardData() {
  fetchRekapitulasiLayanan();
  fetchPelangganSummary();
  fetchPasangBaru();
  fetchTutupTotal();
  fetchPembacaanMeter();
  fetchRekeningGolongan();
  fetchRekeningKelurahan();
  fetchDrdAnggaranDashboard();
}

function setupRekapEventListeners() {
  const sel = document.getElementById('rekapPeriodeSelect');
  if (sel) {
    sel.addEventListener('change', (e) => {
      const val = e.target.value;
      if (val) {
        fetchRekapitulasiLayanan(val);
      }
    });
  }

  const btnRekap = document.getElementById('btnLkModeRekap');
  const btnDetail = document.getElementById('btnLkModeDetail');
  if (btnRekap) {
    btnRekap.addEventListener('click', () => {
      activeLkTableMode = 'rekap';
      if (latestRekapData) renderRekapKerusakanTable(latestRekapData);
    });
  }
  if (btnDetail) {
    btnDetail.addEventListener('click', () => {
      activeLkTableMode = 'detail';
      if (latestRekapData) renderRekapKerusakanTable(latestRekapData);
    });
  }
}

// ==========================================
// 5. Floating Kiosk Controls & Shortcuts
// ==========================================
function setAutoplayState(active) {
  const iconPlay = document.getElementById('iconPlay');
  const iconPause = document.getElementById('iconPause');
  isAutoplayActive = active;
  if (active) {
    if (iconPlay) iconPlay.classList.add('hidden');
    if (iconPause) iconPause.classList.remove('hidden');
    resetMasterKioskTimer();
  } else {
    if (iconPlay) iconPlay.classList.remove('hidden');
    if (iconPause) iconPause.classList.add('hidden');
  }
}

function setupKioskControls() {
  const btnPlayPause = document.getElementById('btnToggleAutoplay');

  if (btnPlayPause) {
    btnPlayPause.addEventListener('click', () => {
      if (!dashboardSwiper) return;
      setAutoplayState(!isAutoplayActive);
    });
  }

  // Auto-pause saat layar HP/tablet disentuh agar pengguna nyaman membaca & scroll
  const swiperContainer = document.querySelector('.kiosk-swiper');
  if (swiperContainer) {
    swiperContainer.addEventListener('touchstart', () => {
      if (window.innerWidth < 1024 && isAutoplayActive) {
        setAutoplayState(false);
      }
    }, { passive: true });
  }

  const btnFullscreen = document.getElementById('btnToggleFullscreen');
  if (btnFullscreen) {
    btnFullscreen.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(err => {
          console.warn('Fullscreen ditolak:', err.message);
        });
      } else {
        if (document.exitFullscreen) {
          document.exitFullscreen();
        }
      }
    });
  }

  const btnPrev = document.getElementById('btnPrevSlide');
  const btnNext = document.getElementById('btnNextSlide');
  if (btnPrev) {
    btnPrev.addEventListener('click', () => {
      if (!dashboardSwiper) return;
      resetMasterKioskTimer();
      const prevIdx = (dashboardSwiper.activeIndex - 1 + TOTAL_SLIDES) % TOTAL_SLIDES;
      dashboardSwiper.slideTo(prevIdx, 700);
    });
  }

  if (btnNext) {
    btnNext.addEventListener('click', () => {
      if (!dashboardSwiper) return;
      resetMasterKioskTimer();
      const nextIdx = (dashboardSwiper.activeIndex + 1) % TOTAL_SLIDES;
      dashboardSwiper.slideTo(nextIdx, 700);
    });
  }

  // Keyboard Shortcuts untuk Kiosk Remote / Keyboard
  document.addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;

    if (e.code === 'Space') {
      e.preventDefault();
      if (btnPlayPause) btnPlayPause.click();
    } else if (e.code === 'ArrowRight') {
      if (dashboardSwiper) {
        resetMasterKioskTimer();
        const nextIdx = (dashboardSwiper.activeIndex + 1) % TOTAL_SLIDES;
        dashboardSwiper.slideTo(nextIdx, 700);
      }
    } else if (e.code === 'ArrowLeft') {
      if (dashboardSwiper) {
        resetMasterKioskTimer();
        const prevIdx = (dashboardSwiper.activeIndex - 1 + TOTAL_SLIDES) % TOTAL_SLIDES;
        dashboardSwiper.slideTo(prevIdx, 700);
      }
    } else if (e.key === 'f' || e.key === 'F') {
      if (btnFullscreen) btnFullscreen.click();
    } else if (e.key === 'r' || e.key === 'R') {
      fetchAllDashboardData();
    }
  });
}

// ==========================================
// 6. Duration Menu & Theme Toggle Handlers
// ==========================================
function setupDurationMenu() {
  const btnDurationMenu = document.getElementById('btnDurationMenu');
  const durationDropdown = document.getElementById('durationDropdown');
  const currentDurationLabel = document.getElementById('currentDurationLabel');
  const durationOpts = document.querySelectorAll('.duration-opt');

  function updateDurationUI(durMs) {
    if (currentDurationLabel) {
      currentDurationLabel.textContent = `${durMs / 1000}s`;
    }
    durationOpts.forEach(opt => {
      const d = parseInt(opt.dataset.duration, 10);
      const checkEl = opt.querySelector('.check-dur');
      if (checkEl) {
        if (d === durMs) {
          checkEl.classList.remove('hidden');
          opt.classList.add('bg-slate-800/80', 'text-cyan-400');
        } else {
          checkEl.classList.add('hidden');
          opt.classList.remove('bg-slate-800/80', 'text-cyan-400');
        }
      }
    });
  }

  // Tampilkan durasi saat ini di tombol & centang dropdown
  updateDurationUI(SLIDE_DURATION_MS);

  // Toggle Dropdown
  if (btnDurationMenu && durationDropdown) {
    btnDurationMenu.addEventListener('click', (e) => {
      e.stopPropagation();
      durationDropdown.classList.toggle('hidden');
    });

    document.addEventListener('click', (e) => {
      if (!btnDurationMenu.contains(e.target) && !durationDropdown.contains(e.target)) {
        durationDropdown.classList.add('hidden');
      }
    });
  }

  // Pilih Durasi
  durationOpts.forEach(opt => {
    opt.addEventListener('click', () => {
      const newDur = parseInt(opt.dataset.duration, 10);
      if (!isNaN(newDur) && newDur > 0) {
        SLIDE_DURATION_MS = newDur;
        localStorage.setItem('hublang_slide_duration', newDur);
        updateDurationUI(newDur);
        if (durationDropdown) durationDropdown.classList.add('hidden');
        resetMasterKioskTimer();
      }
    });
  });
}

function applyTheme(theme) {
  const isDark = (theme === 'dark');
  const themeIconDark = document.getElementById('themeIconDark');
  const themeIconLight = document.getElementById('themeIconLight');

  if (isDark) {
    document.documentElement.classList.remove('light');
    document.documentElement.classList.add('dark');
    if (themeIconDark) themeIconDark.classList.add('hidden');
    if (themeIconLight) themeIconLight.classList.remove('hidden');
  } else {
    document.documentElement.classList.remove('dark');
    document.documentElement.classList.add('light');
    if (themeIconDark) themeIconDark.classList.remove('hidden');
    if (themeIconLight) themeIconLight.classList.add('hidden');
  }

  // Update seluruh grafik agar kontrasnya sesuai tema
  if (window.HublangCharts && typeof window.HublangCharts.updateTheme === 'function') {
    window.HublangCharts.updateTheme(isDark);
  }
}

function setupThemeToggle() {
  const btnThemeToggle = document.getElementById('btnThemeToggle');
  const savedTheme = localStorage.getItem('perumdam-theme') || localStorage.getItem('hublang_theme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);
  applyTheme(savedTheme);

  if (btnThemeToggle) {
    btnThemeToggle.addEventListener('click', () => {
      const isCurrentlyDark = document.documentElement.classList.contains('dark');
      const newTheme = isCurrentlyDark ? 'light' : 'dark';
      localStorage.setItem('perumdam-theme', newTheme);
      document.documentElement.setAttribute('data-theme', newTheme);
      applyTheme(newTheme);
    });
  }

  window.addEventListener('storage', (e) => {
    if (e.key === 'perumdam-theme' && (e.newValue === 'light' || e.newValue === 'dark')) {
      document.documentElement.setAttribute('data-theme', e.newValue);
      applyTheme(e.newValue);
    }
  });
}

// ==========================================
// 7. Application Initializer
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
  // Inisialisasi Jam
  updateClock();
  setInterval(updateClock, 1000);

  // Inisialisasi Tema (Dark / Light) & Menu Durasi
  setupThemeToggle();
  setupDurationMenu();
  setupRekapEventListeners();

  // Inisialisasi Slider Kiosk & Tab Navigation
  initSwiper();

  // Inisialisasi Kontrol Floating Kiosk & Modal CRUD
  setupKioskControls();
  setupGlobalModalEventListeners();

  // Request Wake Lock untuk TV Kiosk
  requestWakeLock();

  // Load Data Perdana Seluruh 7 Modul
  fetchAllDashboardData();

  // Polling Realtime Otomatis
  setInterval(() => {
    fetchAllDashboardData();
  }, POLL_INTERVAL_MS);
});
