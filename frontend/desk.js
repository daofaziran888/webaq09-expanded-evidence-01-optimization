import { MODULES } from './src/data/modules';
import { SEED_ROWS } from './src/data/seed';
import { storageKey } from './src/data/local-store';
import { renderProfile } from './profile.js';

/**
 * 地质踏勘性能剖析看板 - desk.js
 * 从 localStorage 读取模块数据，展示浏览器端性能指标：
 * - 首次加载时间
 * - 动作后资源大小
 * - 布局偏移（CLS）
 * - 各模块渲染耗时
 * - 跨模块数据流瓶颈
 */

(function () {
  'use strict';

  // ===== 性能基准 =====
  const PAGE_LOAD_TIME = performance.now();

  // ===== 存储键 =====
  const STORAGE_PREFIX = 'cc20063_';
  const SNAPSHOT_KEY = STORAGE_PREFIX + 'perf_snapshots';

  // ===== 工具函数 =====
  function formatMs(ms) {
    return ms == null ? '尚未采集' : ms.toFixed(2) + ' ms';
  }

  function formatKB(bytes) {
    return (bytes / 1024).toFixed(2) + ' KB';
  }

  function readLedger() {
    const start = performance.now();
    const raw = localStorage.getItem(storageKey());
    let rows = SEED_ROWS;
    let valid = true;
    if (raw) {
      try {
        const stored = JSON.parse(raw);
        if (!stored || typeof stored !== 'object' || Array.isArray(stored)) throw new TypeError();
        rows = { ...SEED_ROWS, ...stored };
      } catch {
        valid = false;
      }
    }
    return { rows, valid, readTimeMs: performance.now() - start };
  }

  function measureStorageWrite(key, data) {
    const start = performance.now();
    const raw = JSON.stringify(data);
    try {
      localStorage.setItem(key, raw);
    } catch (e) {
      return { size: new Blob([raw]).size, time: performance.now() - start, error: e.message };
    }
    return { size: new Blob([raw]).size, time: performance.now() - start, error: null };
  }

  // ===== 性能指标采集 =====
  function collectPerformanceMetrics() {
    const metrics = {
      timestamp: new Date().toISOString(),
      firstPaintMs: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null,
      totalLoadMs: PAGE_LOAD_TIME,
      memoryUsed: performance.memory ? performance.memory.usedJSHeapSize : null,
      memoryTotal: performance.memory ? performance.memory.totalJSHeapSize : null,
      layoutShift: 0,
    };

    // 收集 CLS 指标
    if (window.performance && window.performance.getEntriesByType) {
      const entries = performance.getEntriesByType('layout-shift');
      if (entries.length > 0) {
        metrics.layoutShift = entries.reduce((sum, e) => sum + (e.value || 0), 0);
      }
    }

    // 收集导航计时
    const nav = performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
    if (nav) {
      metrics.dnsTime = nav.domainLookupEnd - nav.domainLookupStart;
      metrics.tcpTime = nav.connectEnd - nav.connectStart;
      metrics.responseTime = nav.responseEnd - nav.responseStart;
      metrics.domReady = nav.domContentLoadedEventEnd - nav.domContentLoadedEventStart;
    }

    return metrics;
  }

  function collectModuleMetrics() {
    const ledger = readLedger();
    const modules = MODULES.map(({ key }) => {
      const start = performance.now();
      const valid = Array.isArray(ledger.rows[key]);
      const rows = valid ? ledger.rows[key] : [];
      const sizeBytes = new TextEncoder().encode(JSON.stringify(rows)).byteLength;
      return {
        key,
        count: rows.length,
        readTimeMs: performance.now() - start,
        sizeBytes,
        sizeKB: sizeBytes / 1024,
        valid,
        pending: rows.filter(row => row.pending).length,
        abnormal: rows.filter(row => row.abnormal).length,
      };
    });
    return {
      modules,
      valid: ledger.valid,
      totalSize: modules.reduce((total, module) => total + module.sizeBytes, 0),
      totalReadTime: modules.reduce((total, module) => total + module.readTimeMs, ledger.readTimeMs),
      totalCount: modules.reduce((total, module) => total + module.count, 0),
    };
  }

  function detectBottlenecks(moduleMetrics) {
    const bottlenecks = [];
    if (!moduleMetrics.valid) {
      bottlenecks.push({ module: '工作台', type: '数据损坏', value: '原记录不可读取，已显示示例数据', severity: 'critical' });
    }
    for (const m of moduleMetrics.modules) {
      if (m.sizeKB > 50) {
        bottlenecks.push({ module: m.key, type: '存储过大', value: m.sizeKB.toFixed(2) + ' KB', severity: 'high' });
      }
      if (m.readTimeMs > 10) {
        bottlenecks.push({ module: m.key, type: '读取缓慢', value: formatMs(m.readTimeMs), severity: 'medium' });
      }
      if (!m.valid) {
        bottlenecks.push({ module: m.key, type: '数据损坏', value: 'JSON 解析失败', severity: 'critical' });
      }
    }
    return bottlenecks;
  }

  // ===== 渲染函数 =====
  function renderSummary(perfMetrics, moduleMetrics) {
    const container = document.getElementById('summary-section');
    const pctPending = moduleMetrics.totalCount > 0
      ? ((moduleMetrics.modules.reduce((s, m) => s + m.pending, 0) / moduleMetrics.totalCount) * 100).toFixed(1)
      : 0;

    const totalSize = (moduleMetrics.totalSize / 1024).toFixed(2);
    const isBad = parseFloat(totalSize) > 500 || perfMetrics.firstPaintMs > 2000;

    container.innerHTML = `
      <div class="summary${isBad ? ' bad' : ''}">
        <strong>总览</strong><br>
        首次渲染：${formatMs(perfMetrics.firstPaintMs)} |
        总加载时间：${formatMs(perfMetrics.totalLoadMs)} |
        模块记录总数：${moduleMetrics.totalCount} |
        待处理比例：${pctPending}% |
        存储总量：${totalSize} KB
        ${perfMetrics.memoryUsed ? ` | JS堆内存：${formatKB(perfMetrics.memoryUsed)}` : ''}
        ${isBad ? '<br><strong style="color:#dc2626;">性能告警：存储或加载指标超过阈值</strong>' : ''}
      </div>
    `;
  }

  function renderMetricCards(perfMetrics) {
    const container = document.getElementById('metrics-grid');
    const cards = [
      { label: '首次绘制时间', value: formatMs(perfMetrics.firstPaintMs), unit: '', threshold: 2000, warnThreshold: 1000 },
      { label: '页面总加载', value: formatMs(perfMetrics.totalLoadMs), unit: '', threshold: 5000, warnThreshold: 3000 },
      { label: '累积布局偏移', value: (perfMetrics.layoutShift || 0).toFixed(3), unit: '', threshold: 0.25, warnThreshold: 0.1 },
      { label: 'DNS 解析', value: formatMs(perfMetrics.dnsTime || 0), unit: '', threshold: 500, warnThreshold: 200 },
      { label: 'TCP 连接', value: formatMs(perfMetrics.tcpTime || 0), unit: '', threshold: 500, warnThreshold: 200 },
      { label: '响应时间', value: formatMs(perfMetrics.responseTime || 0), unit: '', threshold: 1000, warnThreshold: 500 },
    ];

    container.innerHTML = cards.map(c => {
      const numericVal = parseFloat(c.value);
      let cls = '';
      if (numericVal > c.threshold) cls = 'bad';
      else if (numericVal > c.warnThreshold) cls = 'warn';
      return `
        <div class="metric-card">
          <h3>${c.label}</h3>
          <div class="value${cls ? ' ' + cls : ''}">${c.value}<span class="unit">${c.unit}</span></div>
        </div>
      `;
    }).join('');
  }

  function renderModuleTable(moduleMetrics) {
    const tbody = document.querySelector('#module-table tbody');
    const maxSize = Math.max(...moduleMetrics.modules.map(m => m.sizeKB), 1);
    const maxTime = Math.max(...moduleMetrics.modules.map(m => m.readTimeMs), 1);

    tbody.innerHTML = moduleMetrics.modules.map(m => {
      const sizePct = ((m.sizeKB / maxSize) * 100).toFixed(1);
      const timePct = ((m.readTimeMs / maxTime) * 100).toFixed(1);
      return `
        <tr>
          <td><strong>${m.key}</strong></td>
          <td>${m.count} ${m.pending > 0 ? `<span style="color:#d97706;">(${m.pending}待办)</span>` : ''}</td>
          <td>${formatMs(m.readTimeMs)} <div class="bar" style="width:${timePct}%"></div></td>
          <td>${m.sizeKB.toFixed(2)} <div class="bar" style="width:${sizePct}%"></div></td>
          <td>${sizePct}%</td>
        </tr>
      `;
    }).join('');
  }

  function renderBottlenecks(bottlenecks) {
    const container = document.getElementById('bottleneck-section');
    if (bottlenecks.length === 0) {
      container.innerHTML = '<p style="color:#4caf50;">未检测到性能瓶颈。</p>';
      return;
    }
    container.innerHTML = `
      <table>
        <thead><tr><th>模块</th><th>问题类型</th><th>当前值</th><th>严重程度</th></tr></thead>
        <tbody>
          ${bottlenecks.map(b => `
            <tr>
              <td><strong>${b.module}</strong></td>
              <td>${b.type}</td>
              <td>${b.value}</td>
              <td style="color:${b.severity === 'critical' ? '#dc2626' : b.severity === 'high' ? '#d97706' : '#2563eb'};">${b.severity}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  function renderSnapshots() {
    const container = document.getElementById('snapshot-list');
    const raw = localStorage.getItem(SNAPSHOT_KEY);
    const snapshots = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(snapshots)) {
      container.innerHTML = '<p>暂无历史快照。</p>';
      return;
    }
    if (snapshots.length === 0) {
      container.innerHTML = '<p>暂无历史快照，点击"记录当前快照"保存一份。</p>';
      return;
    }
    container.innerHTML = `
      <table>
        <thead><tr><th>时间</th><th>首次绘制</th><th>总记录数</th><th>存储总量</th><th>布局偏移</th><th>堆内存</th></tr></thead>
        <tbody>
          ${snapshots.map((s, i) => `
            <tr>
              <td>${s.timestamp}</td>
              <td>${formatMs(s.firstPaintMs || 0)}</td>
              <td>${s.totalCount || 0}</td>
              <td>${s.totalSize ? formatKB(s.totalSize) : '-'}</td>
              <td>${(s.layoutShift || 0).toFixed(3)}</td>
              <td>${s.memoryUsed ? formatKB(s.memoryUsed) : '-'}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  // ===== 主要刷新流程 =====
  function refreshAll() {
    const perfMetrics = collectPerformanceMetrics();
    const moduleMetrics = collectModuleMetrics();
    const bottlenecks = detectBottlenecks(moduleMetrics);

    renderSummary(perfMetrics, moduleMetrics);
    renderMetricCards(perfMetrics);
    renderModuleTable(moduleMetrics);
    renderBottlenecks(bottlenecks);
    renderSnapshots();
  }

  // ===== 快照管理 =====
  function recordSnapshot() {
    const raw = localStorage.getItem(SNAPSHOT_KEY);
    const snapshots = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(snapshots)) {
      localStorage.setItem(SNAPSHOT_KEY, '[]');
    }
    const perfMetrics = collectPerformanceMetrics();
    const moduleMetrics = collectModuleMetrics();
    const snapshot = {
      timestamp: perfMetrics.timestamp,
      firstPaintMs: perfMetrics.firstPaintMs,
      totalLoadMs: perfMetrics.totalLoadMs,
      layoutShift: perfMetrics.layoutShift,
      memoryUsed: perfMetrics.memoryUsed,
      totalCount: moduleMetrics.totalCount,
      totalSize: moduleMetrics.totalSize,
      totalReadTime: moduleMetrics.totalReadTime,
    };
    const current = raw ? JSON.parse(raw) : [];
    current.push(snapshot);
    const result = measureStorageWrite(SNAPSHOT_KEY, current);
    if (result.error) {
      alert('快照保存失败：' + result.error);
    } else {
      renderSnapshots();
    }
  }

  function clearSnapshots() {
    localStorage.removeItem(SNAPSHOT_KEY);
    renderSnapshots();
  }

  // ===== 导出功能 =====
  function exportReport() {
    const perfMetrics = collectPerformanceMetrics();
    const moduleMetrics = collectModuleMetrics();
    const bottlenecks = detectBottlenecks(moduleMetrics);

    const report = {
      generatedAt: new Date().toISOString(),
      pageUrl: window.location.href,
      userAgent: navigator.userAgent,
      performance: perfMetrics,
      modules: moduleMetrics.modules,
      totals: {
        count: moduleMetrics.totalCount,
        sizeBytes: moduleMetrics.totalSize,
        readTimeMs: moduleMetrics.totalReadTime,
      },
      bottlenecks,
    };

    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cc20063_perf_report_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // ===== 初始化 =====
  function init() {
    refreshAll();

    document.getElementById('refresh-btn').addEventListener('click', refreshAll);
    document.getElementById('record-btn').addEventListener('click', recordSnapshot);
    document.getElementById('export-btn').addEventListener('click', exportReport);
    document.getElementById('clear-btn').addEventListener('click', clearSnapshots);
    document.getElementById('route-lookup-btn').addEventListener('click', () => {
      const register = document.getElementById('route-register').value.trim();
      renderProfile(document.getElementById('route-profile'), readLedger().rows, register);
    });

    // 定期自动刷新（可选）
    let autoRefreshId = null;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (autoRefreshId) { clearInterval(autoRefreshId); autoRefreshId = null; }
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();