/**
 * Chart.js Lifecycle & Memory Leak Prevention Manager
 * Dashboard Kiosk Hublang
 */

window.chartRegistry = window.chartRegistry || {};

/**
 * Custom DataLabels Plugin untuk Kiosk TV & Mobile
 * Menampilkan angka / nilai pada semua jenis grafik secara otomatis
 */
const kioskDataLabelsPlugin = {
  id: 'kioskDataLabels',
  afterDatasetsDraw(chart, args, pluginOptions) {
    if (pluginOptions && pluginOptions.display === false) return;
    const { ctx } = chart;
    const chartType = chart.config.type;
    const isHorizontal = chart.config.options && chart.config.options.indexAxis === 'y';
    const isStackedX = Boolean(chart.config.options && chart.config.options.scales && chart.config.options.scales.x && chart.config.options.scales.x.stacked);

    ctx.save();
    ctx.font = "bold 13px 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";

    // Khusus Horizontal Stacked Bar: gambar total rapi di ujung kanan batang
    if (chartType === 'bar' && isHorizontal && isStackedX) {
      const labelCount = (chart.data.labels || []).length;
      for (let index = 0; index < labelCount; index++) {
        let total = 0;
        let belumVal = 0;
        let maxX = 0;
        let barY = null;
        chart.data.datasets.forEach((ds, dsIdx) => {
          const meta = chart.getDatasetMeta(dsIdx);
          if (meta.hidden) return;
          const v = Number(ds.data[index] || 0);
          total += v;
          if (dsIdx === 1) belumVal = v;
          const el = meta.data[index];
          if (el) {
            if (el.x > maxX) maxX = el.x;
            barY = el.y;
          }
        });
        if (barY === null || total <= 0) continue;

        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
        ctx.shadowBlur = 3;
        const totalText = total.toLocaleString('id-ID');
        ctx.fillStyle = '#38bdf8';
        ctx.fillText(totalText, maxX + 6, barY);

        if (belumVal > 0) {
          const totalWidth = ctx.measureText(totalText).width;
          ctx.font = "bold 11px 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
          ctx.fillStyle = '#fb7185';
          ctx.fillText(`(${belumVal.toLocaleString('id-ID')} blm)`, maxX + 10 + totalWidth, barY);
          ctx.font = "bold 13px 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        }
        ctx.shadowBlur = 0;
      }
      ctx.restore();
      return;
    }

    chart.data.datasets.forEach((dataset, datasetIndex) => {
      const meta = chart.getDatasetMeta(datasetIndex);
      if (meta.hidden) return;

      meta.data.forEach((element, index) => {
        const val = dataset.data[index];
        if (val === undefined || val === null) return;

        // 1. Doughnut / Pie Chart
        if (chartType === 'doughnut' || chartType === 'pie') {
          if (val <= 0) return;
          const angleDiff = element.endAngle - element.startAngle;
          if (angleDiff < 0.22) return; // Slice terlalu kecil

          const midAngle = (element.startAngle + element.endAngle) / 2;
          const midR = (element.innerRadius + element.outerRadius) / 2;
          const x = element.x + Math.cos(midAngle) * midR;
          const y = element.y + Math.sin(midAngle) * midR;

          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
          ctx.shadowBlur = 4;
          ctx.fillText(Number(val).toLocaleString('id-ID'), x, y);
          ctx.shadowBlur = 0;
          return;
        }

        // 2. Bar Chart Horizontal (indexAxis: 'y')
        if (chartType === 'bar' && isHorizontal) {
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#38bdf8'; // Cyan terang
          ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
          ctx.shadowBlur = 3;
          const formatted = Number(val).toLocaleString('id-ID');
          ctx.fillText(formatted, element.x + 6, element.y);
          ctx.shadowBlur = 0;
          return;
        }

        // 3. Bar Chart Vertikal (indexAxis: 'x')
        if (chartType === 'bar' && !isHorizontal) {
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
          ctx.shadowBlur = 3;
          const formatted = Number(val).toLocaleString('id-ID');
          const posY = Math.min(element.y, element.base) - 4;
          ctx.fillText(formatted, element.x, posY);
          ctx.shadowBlur = 0;
          return;
        }

        // 4. Line Chart
        if (chartType === 'line') {
          ctx.textAlign = 'center';
          ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
          ctx.shadowBlur = 3;

          // Multiple datasets (Line Chart Pengaduan Masuk vs Selesai di Slide 1)
          if (chart.data.datasets.length > 1) {
            if (datasetIndex === 0) {
              ctx.textBaseline = 'bottom';
              ctx.fillStyle = '#93c5fd'; // Biru terang untuk Total Masuk
              ctx.fillText(val, element.x, element.y - 7);
            } else {
              ctx.textBaseline = 'top';
              ctx.fillStyle = '#6ee7b7'; // Hijau terang untuk Selesai
              ctx.fillText(val, element.x, element.y + 7);
            }
          } else {
            // Single dataset line chart
            ctx.textBaseline = 'bottom';
            ctx.fillStyle = dataset.borderColor || '#38bdf8';
            ctx.fillText(val, element.x, element.y - 7);
          }
          ctx.shadowBlur = 0;
          return;
        }
      });
    });

    ctx.restore();
  }
};

// Global defaults untuk Chart.js Tema Gelap Kiosk
if (typeof Chart !== 'undefined') {
  Chart.defaults.color = '#94a3b8'; // Slate-400
  Chart.defaults.font.family = "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  Chart.defaults.plugins.tooltip.backgroundColor = 'rgba(15, 23, 42, 0.95)';
  Chart.defaults.plugins.tooltip.titleColor = '#f8fafc';
  Chart.defaults.plugins.tooltip.bodyColor = '#e2e8f0';
  Chart.defaults.plugins.tooltip.borderColor = 'rgba(255, 255, 255, 0.15)';
  Chart.defaults.plugins.tooltip.borderWidth = 1;
  Chart.defaults.plugins.tooltip.padding = 10;
  Chart.defaults.plugins.tooltip.cornerRadius = 8;

  // Daftarkan plugin angka otomatis secara global
  Chart.register(kioskDataLabelsPlugin);
}

/**
 * Hancurkan instance chart yang ada dengan aman untuk mencegah memory leak
 * @param {string} canvasId 
 */
function destroyChart(canvasId) {
  if (window.chartRegistry[canvasId]) {
    try {
      window.chartRegistry[canvasId].destroy();
    } catch (e) {
      console.warn(`Gagal menghancurkan chart ${canvasId}:`, e);
    }
    delete window.chartRegistry[canvasId];
  }
}

/**
 * Buat atau perbarui Chart secara in-place tanpa alokasi canvas baru
 * @param {string} canvasId 
 * @param {object} config 
 * @returns {Chart|null}
 */
function createOrUpdateChart(canvasId, config) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) {
    console.warn(`Canvas element #${canvasId} tidak ditemukan.`);
    return null;
  }

  // Sinkronisasi warna skala dengan tema aktif (Dark / Light)
  const isDark = document.documentElement.classList.contains('dark');
  const tickColor = isDark ? '#94a3b8' : '#334155';
  const gridColor = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.08)';

  if (config.options && config.options.scales) {
    if (config.options.scales.x) {
      if (config.options.scales.x.ticks) config.options.scales.x.ticks.color = tickColor;
      if (config.options.scales.x.grid && config.options.scales.x.grid.display !== false) {
        config.options.scales.x.grid.color = gridColor;
      }
    }
    if (config.options.scales.y) {
      if (config.options.scales.y.ticks) config.options.scales.y.ticks.color = tickColor;
      if (config.options.scales.y.grid && config.options.scales.y.grid.display !== false) {
        config.options.scales.y.grid.color = gridColor;
      }
    }
  }

  // Jika instance sudah ada di registry
  if (window.chartRegistry[canvasId]) {
    const existingChart = window.chartRegistry[canvasId];
    try {
      existingChart.data = config.data;
      if (config.options) {
        existingChart.options = { ...existingChart.options, ...config.options };
      }
      existingChart.update('none'); // Update instan tanpa animasi berulang agar performan di kiosk
      return existingChart;
    } catch (err) {
      console.warn(`Update in-place gagal untuk #${canvasId}, melakukan recreate:`, err);
      destroyChart(canvasId);
    }
  }

  // Buat instance baru
  try {
    const ctx = canvas.getContext('2d');
    const newChart = new Chart(ctx, config);
    window.chartRegistry[canvasId] = newChart;
    return newChart;
  } catch (err) {
    console.error(`Gagal membuat Chart #${canvasId}:`, err);
    return null;
  }
}

/**
 * Render Chart Tren Harian (Pengaduan Masuk vs Selesai)
 * @param {object} trendData 
 */
function renderTrendDailyChart(trendData) {
  if (!trendData || !trendData.labels) return;

  const canvas = document.getElementById('chartTrendDaily');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  // Buat gradient halus
  let gradientTotal = 'rgba(59, 130, 246, 0.2)';
  let gradientSelesai = 'rgba(16, 185, 129, 0.2)';
  try {
    const g1 = ctx.createLinearGradient(0, 0, 0, 300);
    g1.addColorStop(0, 'rgba(59, 130, 246, 0.35)');
    g1.addColorStop(1, 'rgba(59, 130, 246, 0.0)');
    gradientTotal = g1;

    const g2 = ctx.createLinearGradient(0, 0, 0, 300);
    g2.addColorStop(0, 'rgba(16, 185, 129, 0.35)');
    g2.addColorStop(1, 'rgba(16, 185, 129, 0.0)');
    gradientSelesai = g2;
  } catch (e) {}

  const config = {
    type: 'line',
    data: {
      labels: trendData.labels,
      datasets: [
        {
          label: 'Total Masuk',
          data: trendData.total,
          borderColor: '#3b82f6',
          backgroundColor: gradientTotal,
          borderWidth: 2.5,
          tension: 0.35,
          fill: true,
          pointBackgroundColor: '#3b82f6',
          pointBorderColor: '#ffffff',
          pointBorderWidth: 1.5,
          pointRadius: 3.5,
          pointHoverRadius: 6
        },
        {
          label: 'Selesai (E)',
          data: trendData.selesai,
          borderColor: '#10b981',
          backgroundColor: gradientSelesai,
          borderWidth: 2.5,
          tension: 0.35,
          fill: true,
          pointBackgroundColor: '#10b981',
          pointBorderColor: '#ffffff',
          pointBorderWidth: 1.5,
          pointRadius: 3.5,
          pointHoverRadius: 6
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: 'index',
        intersect: false
      },
      plugins: {
        legend: {
          display: true,
          position: 'top',
          align: 'end',
          labels: {
            usePointStyle: true,
            boxWidth: 8,
            boxHeight: 8,
            padding: 14,
            font: { size: 12, weight: '500' }
          }
        }
      },
      scales: {
        x: {
          grid: {
            color: 'rgba(255, 255, 255, 0.05)',
            drawBorder: false
          },
          ticks: {
            font: { size: 11 },
            maxRotation: 0
          }
        },
        y: {
          beginAtZero: true,
          grace: '10%',
          grid: {
            color: 'rgba(255, 255, 255, 0.05)',
            drawBorder: false
          },
          ticks: {
            font: { size: 11 },
            precision: 0
          }
        }
      }
    }
  };

  createOrUpdateChart('chartTrendDaily', config);
}

/**
 * Render Chart Tren Pasang Baru Bulanan
 * @param {object} pbData 
 */
function renderMonthlyPBChart(pbData) {
  if (!pbData || !pbData.labels) return;

  const config = {
    type: 'bar',
    data: {
      labels: pbData.labels,
      datasets: [
        {
          label: 'Pendaftaran PB',
          data: pbData.values,
          backgroundColor: 'rgba(6, 182, 212, 0.75)',
          hoverBackgroundColor: 'rgba(6, 182, 212, 1)',
          borderColor: '#06b6d4',
          borderWidth: 1,
          borderRadius: 6,
          borderSkipped: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false
        }
      },
      scales: {
        x: {
          grid: {
            display: false
          },
          ticks: {
            font: { size: 11 }
          }
        },
        y: {
          beginAtZero: true,
          grace: '12%',
          grid: {
            color: 'rgba(255, 255, 255, 0.05)',
            drawBorder: false
          },
          ticks: {
            font: { size: 11 },
            precision: 0
          }
        }
      }
    }
  };

  createOrUpdateChart('chartMonthlyPB', config);
}

/**
 * Render Doughnut Chart Komposisi Kategori Kerusakan / Layanan
 * @param {object} catData 
 */
function renderCategoryChart(catData) {
  if (!catData || !catData.labels) return;

  const colors = [
    '#3b82f6', // Biru
    '#06b6d4', // Cyan
    '#10b981', // Hijau
    '#f59e0b', // Amber
    '#8b5cf6', // Violet
    '#ec4899'  // Pink
  ];

  const config = {
    type: 'doughnut',
    data: {
      labels: catData.labels,
      datasets: [
        {
          data: catData.values,
          backgroundColor: colors,
          borderColor: '#0f172a',
          borderWidth: 2,
          hoverOffset: 6
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '70%',
      plugins: {
        legend: {
          position: 'right',
          labels: {
            usePointStyle: true,
            boxWidth: 8,
            boxHeight: 8,
            padding: 12,
            font: { size: 11, weight: '500' }
          }
        }
      }
    }
  };

  createOrUpdateChart('chartCategory', config);
}

/**
 * Render Horizontal Bar Chart Proporsi Jenis Realisasi Layanan Hublang (Slide 1)
 * @param {Array} servicesList 
 */
/**
 * Render Horizontal Stacked Bar Chart Permohonan Laporan Kerusakan (Slide 1)
 * @param {Array} kerusakanList [{ kerusakan, sudah_dikerjakan, belum_dikerjakan, total_pelayanan }]
 */
function renderRekapServicesChart(kerusakanList) {
  if (!kerusakanList || !Array.isArray(kerusakanList)) return;

  // Urutkan & ambil top 15 jenis kerusakan (tampilan full height lebih lega)
  const sorted = [...kerusakanList]
    .sort((a, b) => Number(b.total_pelayanan ?? b.jumlah ?? 0) - Number(a.total_pelayanan ?? a.jumlah ?? 0))
    .slice(0, 15);

  const labels = sorted.map(item => item.kerusakan || item.nama || '-');
  const sudahValues = sorted.map(item => Number(item.sudah_dikerjakan ?? item.jumlah ?? 0));
  const belumValues = sorted.map(item => Number(item.belum_dikerjakan ?? 0));

  const isDark = document.documentElement.classList.contains('dark');
  const textColor = isDark ? '#e2e8f0' : '#1e293b';
  const gridColor = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(15, 23, 42, 0.08)';

  const config = {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [
        {
          label: 'Sudah Dikerjakan',
          data: sudahValues,
          backgroundColor: 'rgba(16, 185, 129, 0.88)',
          borderColor: '#10b981',
          borderWidth: 1,
          borderRadius: 4,
          borderSkipped: false
        },
        {
          label: 'Belum Dikerjakan',
          data: belumValues,
          backgroundColor: 'rgba(244, 63, 94, 0.90)',
          borderColor: '#f43f5e',
          borderWidth: 1,
          borderRadius: 4,
          borderSkipped: false
        }
      ]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: true,
          position: 'top',
          align: 'end',
          labels: {
            color: textColor,
            boxWidth: 10,
            boxHeight: 10,
            padding: 10,
            font: { size: 10, weight: 'bold' }
          }
        },
        tooltip: {
          mode: 'index',
          intersect: false,
          callbacks: {
            afterBody: function(items) {
              if (!items || !items.length) return '';
              const idx = items[0].dataIndex;
              const tot = (sudahValues[idx] || 0) + (belumValues[idx] || 0);
              const pct = tot > 0 ? ((sudahValues[idx] / tot) * 100).toFixed(1) : '0.0';
              return `Total Pelayanan: ${tot.toLocaleString('id-ID')} (${pct}% selesai)`;
            }
          }
        }
      },
      scales: {
        x: {
          stacked: true,
          beginAtZero: true,
          grace: '24%',
          grid: {
            color: gridColor,
            drawBorder: false
          },
          ticks: {
            font: { size: 11, weight: 'bold' },
            precision: 0
          }
        },
        y: {
          stacked: true,
          grid: { display: false },
          ticks: {
            font: { size: 12, weight: '700' },
            color: textColor
          }
        }
      }
    }
  };

  createOrUpdateChart('chartRekapServices', config);
}

/**
 * Render Line Chart Tren Dinamika Permohonan Laporan Kerusakan (Slide 1)
 * @param {object} trendData { labels: [], total: [], sudah_dikerjakan: [], belum_dikerjakan: [] }
 */
function renderRekapTrendChart(trendData) {
  if (!trendData || !trendData.labels) return;

  const canvas = document.getElementById('chartRekapTrend');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  let gradientTotal = 'rgba(6, 182, 212, 0.18)';
  try {
    const g = ctx.createLinearGradient(0, 0, 0, 220);
    g.addColorStop(0, 'rgba(6, 182, 212, 0.35)');
    g.addColorStop(1, 'rgba(6, 182, 212, 0.0)');
    gradientTotal = g;
  } catch (e) {}

  const totalSeries = Array.isArray(trendData.total) ? trendData.total : (trendData.data || []);
  const sudahSeries = Array.isArray(trendData.sudah_dikerjakan) ? trendData.sudah_dikerjakan : null;
  const belumSeries = Array.isArray(trendData.belum_dikerjakan) ? trendData.belum_dikerjakan : [];

  const isDark = document.documentElement.classList.contains('dark');
  const textColor = isDark ? '#cbd5e1' : '#334155';
  const gridColor = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(15, 23, 42, 0.08)';

  const datasets = [
    {
      label: 'Total Permohonan LK',
      data: totalSeries,
      borderColor: '#06b6d4',
      backgroundColor: gradientTotal,
      borderWidth: 2.5,
      tension: 0.35,
      fill: true,
      pointBackgroundColor: '#06b6d4',
      pointBorderColor: '#ffffff',
      pointBorderWidth: 1.5,
      pointRadius: 3.5,
      pointHoverRadius: 6
    }
  ];

  if (sudahSeries) {
    datasets.push({
      label: 'Sudah Dikerjakan',
      data: sudahSeries,
      borderColor: '#10b981',
      backgroundColor: 'transparent',
      borderWidth: 2,
      borderDash: [5, 3],
      tension: 0.35,
      fill: false,
      pointBackgroundColor: '#10b981',
      pointBorderColor: '#ffffff',
      pointBorderWidth: 1.5,
      pointRadius: 3,
      pointHoverRadius: 5
    });
  }

  const config = {
    type: 'line',
    data: {
      labels: trendData.labels,
      datasets: datasets
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: 'index',
        intersect: false
      },
      plugins: {
        legend: {
          display: true,
          position: 'top',
          align: 'end',
          labels: {
            color: textColor,
            boxWidth: 10,
            boxHeight: 10,
            padding: 10,
            font: { size: 10, weight: 'bold' }
          }
        },
        tooltip: {
          callbacks: {
            afterBody: function(items) {
              if (!items || !items.length || !belumSeries.length) return '';
              const idx = items[0].dataIndex;
              const blm = Number(belumSeries[idx] || 0);
              return `Belum Dikerjakan: ${blm.toLocaleString('id-ID')}`;
            }
          }
        }
      },
      scales: {
        x: {
          grid: {
            color: gridColor,
            drawBorder: false
          },
          ticks: {
            font: { size: 10, weight: 'bold' },
            maxRotation: 0
          }
        },
        y: {
          beginAtZero: true,
          grace: '18%',
          grid: {
            color: gridColor,
            drawBorder: false
          },
          ticks: {
            font: { size: 11 },
            precision: 0
          }
        }
      }
    }
  };

  createOrUpdateChart('chartRekapTrend', config);
}

/**
 * Render Bar Chart Distribusi Pelanggan per Kelurahan untuk Slide 3 Kiosk
 * @param {Array} kelurahanList 
 */
function renderPelangganSlideChart(kelurahanList) {
  if (!kelurahanList || !Array.isArray(kelurahanList)) return;

  const top10 = [...kelurahanList].sort((a, b) => b.JUMLAH - a.JUMLAH).slice(0, 10);
  const labels = top10.map(i => i.NAMA_KELURAHAN);
  const values = top10.map(i => i.JUMLAH);

  const config = {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [
        {
          label: 'Jumlah Pelanggan',
          data: values,
          backgroundColor: 'rgba(6, 182, 212, 0.75)',
          hoverBackgroundColor: 'rgba(59, 130, 246, 0.95)',
          borderColor: '#06b6d4',
          borderWidth: 1,
          borderRadius: 6
        }
      ]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${Number(ctx.raw).toLocaleString('id-ID')} Sambungan`
          }
        }
      },
      scales: {
        x: {
          grace: '15%',
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#94a3b8', font: { size: 12, weight: '600' } }
        },
        y: {
          grid: { display: false },
          ticks: { color: '#e2e8f0', font: { size: 12, weight: '600' } }
        }
      }
    }
  };

  createOrUpdateChart('chartSlidePelanggan', config);
}

/**
 * Render Grafik Tren Bulanan Pasang Baru untuk Slide Kiosk
 */
function renderSlidePBMonthly(trend, tahun) {
  if (!trend || !trend.labels) return;
  const config = {
    type: 'line',
    data: {
      labels: trend.labels,
      datasets: [{
        label: `Pasang Baru ${tahun}`,
        data: trend.values,
        borderColor: '#38bdf8',
        backgroundColor: 'rgba(56, 189, 248, 0.15)',
        borderWidth: 2.5,
        fill: true,
        tension: 0.35,
        pointBackgroundColor: '#0284c7',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 1.5,
        pointRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: {
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#cbd5e1', font: { size: 12, weight: '700' } }
        },
        y: {
          beginAtZero: true,
          grace: '14%',
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#94a3b8', font: { size: 12 }, precision: 0 }
        }
      }
    }
  };
  createOrUpdateChart('chartSlidePBMonthly', config);
}

/**
 * Render Grafik Tahunan Pasang Baru untuk Slide Kiosk
 */
function renderSlidePBYearly(yearly, selectedYear) {
  if (!yearly || !yearly.labels) return;
  const bgColors = yearly.labels.map(y => y == selectedYear ? '#06b6d4' : 'rgba(59, 130, 246, 0.65)');
  const config = {
    type: 'bar',
    data: {
      labels: yearly.labels,
      datasets: [{
        label: 'Total Pertahun',
        data: yearly.values,
        backgroundColor: bgColors,
        borderColor: '#38bdf8',
        borderWidth: 1,
        borderRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: '#cbd5e1', font: { size: 12, weight: '700' } }
        },
        y: {
          beginAtZero: true,
          grace: '14%',
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#94a3b8', font: { size: 12 }, precision: 0 }
        }
      }
    }
  };
  createOrUpdateChart('chartSlidePBYearly', config);
}

/**
 * Render Grafik Tren Bulanan Tutup Total untuk Slide Kiosk
 */
function renderSlideTTMonthly(trend, tahun) {
  if (!trend || !trend.labels) return;
  const config = {
    type: 'line',
    data: {
      labels: trend.labels,
      datasets: [{
        label: `Tutup Total ${tahun}`,
        data: trend.values,
        borderColor: '#fb7185',
        backgroundColor: 'rgba(244, 63, 94, 0.15)',
        borderWidth: 2.5,
        fill: true,
        tension: 0.35,
        pointBackgroundColor: '#e11d48',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 1.5,
        pointRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: {
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#cbd5e1', font: { size: 12, weight: '700' } }
        },
        y: {
          beginAtZero: true,
          grace: '14%',
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#94a3b8', font: { size: 12 }, precision: 0 }
        }
      }
    }
  };
  createOrUpdateChart('chartSlideTTMonthly', config);
}

/**
 * Render Grafik Tahunan Tutup Total untuk Slide Kiosk
 */
function renderSlideTTYearly(yearly, selectedYear) {
  if (!yearly || !yearly.labels) return;
  const bgColors = yearly.labels.map(y => y == selectedYear ? '#f43f5e' : 'rgba(59, 130, 246, 0.65)');
  const config = {
    type: 'bar',
    data: {
      labels: yearly.labels,
      datasets: [{
        label: 'Total Pertahun',
        data: yearly.values,
        backgroundColor: bgColors,
        borderColor: '#fb7185',
        borderWidth: 1,
        borderRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: '#cbd5e1', font: { size: 12, weight: '700' } }
        },
        y: {
          beginAtZero: true,
          grace: '14%',
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#94a3b8', font: { size: 12 }, precision: 0 }
        }
      }
    }
  };
  createOrUpdateChart('chartSlideTTYearly', config);
}

// Fungsi update tema warna grafik (Dark / Light)
function updateTheme(isDark) {
  const tickColor = isDark ? '#94a3b8' : '#334155';
  const gridColor = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.08)';

  Object.values(window.chartRegistry).forEach(chart => {
    if (!chart || !chart.options) return;
    if (chart.options.scales) {
      if (chart.options.scales.x) {
        if (chart.options.scales.x.ticks) chart.options.scales.x.ticks.color = tickColor;
        if (chart.options.scales.x.grid && chart.options.scales.x.grid.display !== false) {
          chart.options.scales.x.grid.color = gridColor;
        }
      }
      if (chart.options.scales.y) {
        if (chart.options.scales.y.ticks) chart.options.scales.y.ticks.color = tickColor;
        if (chart.options.scales.y.grid && chart.options.scales.y.grid.display !== false) {
          chart.options.scales.y.grid.color = gridColor;
        }
      }
    }
    chart.update('none');
  });
}

// Render Bar Chart Komparasi DRD vs Anggaran Slide 8
function renderDrdComparisonChart(canvasId, chartData) {
  if (!chartData) return;
  const config = {
    type: 'bar',
    data: {
      labels: chartData.labels || ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
      datasets: [
        {
          label: 'Realisasi DRD',
          data: chartData.realisasi || [],
          backgroundColor: 'rgba(56, 189, 248, 0.85)',
          borderColor: '#38bdf8',
          borderWidth: 1,
          borderRadius: 4,
          barPercentage: 0.7,
          categoryPercentage: 0.8
        },
        {
          label: 'Target Anggaran',
          data: chartData.anggaran || [],
          backgroundColor: 'rgba(99, 102, 241, 0.45)',
          borderColor: '#6366f1',
          borderWidth: 1,
          borderRadius: 4,
          barPercentage: 0.7,
          categoryPercentage: 0.8
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        kioskDataLabels: { display: false },
        legend: {
          display: true,
          position: 'top',
          labels: { color: '#94a3b8', boxWidth: 10, font: { size: 10, weight: 'bold' } }
        },
        tooltip: {
          callbacks: {
            label: function(ctx) {
              const v = ctx.raw;
              if (v === null || v === undefined) return `${ctx.dataset.label}: -`;
              return `${ctx.dataset.label}: Rp ${Number(v).toLocaleString('id-ID')}`;
            }
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: '#94a3b8', font: { size: 10 } }
        },
        y: {
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: {
            color: '#94a3b8',
            font: { size: 9 },
            callback: (v) => 'Rp ' + (v / 1e9).toFixed(1) + 'M'
          }
        }
      }
    }
  };
  createOrUpdateChart(canvasId, config);
}

// Render Line Chart Tren Persentase Ketercapaian Slide 8 (Bulanan vs Target 100%)
function renderDrdPercentageChart(canvasId, chartData) {
  if (!chartData) return;
  const config = {
    type: 'line',
    data: {
      labels: chartData.labels || ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
      datasets: [
        {
          label: 'Capaian (%)',
          data: chartData.persentase_bulanan || [],
          borderColor: '#06b6d4',
          backgroundColor: 'rgba(6, 182, 212, 0.1)',
          borderWidth: 2.5,
          tension: 0.3,
          fill: false,
          pointBackgroundColor: '#06b6d4',
          pointRadius: 4
        },
        {
          label: 'Target 100%',
          data: [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100],
          borderColor: '#ef4444',
          borderWidth: 1.5,
          borderDash: [4, 4],
          pointRadius: 0,
          fill: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        kioskDataLabels: { display: false },
        legend: {
          display: true,
          position: 'top',
          labels: { color: '#94a3b8', boxWidth: 10, font: { size: 10, weight: 'bold' } }
        },
        tooltip: {
          callbacks: {
            label: function(ctx) {
              const v = ctx.raw;
              return `${ctx.dataset.label}: ${v !== null && v !== undefined ? v + '%' : '-'}`;
            }
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: '#94a3b8', font: { size: 10 } }
        },
        y: {
          min: 80,
          max: 120,
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: {
            color: '#94a3b8',
            font: { size: 9 },
            callback: (v) => v + '%'
          }
        }
      }
    }
  };
  createOrUpdateChart(canvasId, config);
}

// Ekspor ke window global
window.HublangCharts = {
  renderTrendDailyChart,
  renderMonthlyPBChart,
  renderCategoryChart,
  renderRekapServicesChart,
  renderRekapTrendChart,
  renderPelangganSlideChart,
  renderSlidePBMonthly,
  renderSlidePBYearly,
  renderSlideTTMonthly,
  renderSlideTTYearly,
  renderDrdComparisonChart,
  renderDrdPercentageChart,
  updateTheme,
  destroyChart
};

