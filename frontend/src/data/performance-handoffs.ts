const storageKey = 'geology-desk:performance-handoffs'

type Report = {
  generatedAt: string
  pageUrl: string
  recordCount: number
  totalLoadMs: number | null
  layoutShift: number
}

type PerformanceHandoff = {
  id: string
  report: Report
  reviewer: string
  note: string
  status: '已复核' | '待补测'
  recordedAt: string
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('性能报告不是有效的 JSON 对象。')
  return value as Record<string, unknown>
}

export function parsePerformanceReport(text: string): Report {
  const report = object(JSON.parse(text))
  const performance = object(report.performance)
  const totals = object(report.totals)
  if (typeof report.generatedAt !== 'string' || !Number.isFinite(Date.parse(report.generatedAt)) ||
      typeof report.pageUrl !== 'string' || report.pageUrl.trim() === '' ||
      typeof totals.count !== 'number' || !Number.isInteger(totals.count) || totals.count < 0 ||
      typeof performance.layoutShift !== 'number' || !Number.isFinite(performance.layoutShift) || performance.layoutShift < 0) {
    throw new Error('报告缺少生成时间、页面地址、登记量或布局偏移。')
  }
  return {
    generatedAt: report.generatedAt,
    pageUrl: report.pageUrl,
    recordCount: totals.count,
    totalLoadMs: typeof performance.totalLoadMs === 'number' && Number.isFinite(performance.totalLoadMs) &&
      performance.totalLoadMs > 0 ? performance.totalLoadMs : null,
    layoutShift: performance.layoutShift,
  }
}

export function performanceHandoffs(): PerformanceHandoff[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

export function recordPerformanceHandoff(report: Report, reviewerInput: string, noteInput: string) {
  const reviewer = reviewerInput.trim()
  const note = noteInput.trim()
  if (!reviewer) throw new Error('请填写复核人。')
  if (report.totalLoadMs === null && !note) throw new Error('请写明总加载未测完的情况。')
  const handoff: PerformanceHandoff = {
    id: crypto.randomUUID(),
    report,
    reviewer,
    note,
    status: report.totalLoadMs === null ? '待补测' : '已复核',
    recordedAt: new Date().toISOString(),
  }
  localStorage.setItem(storageKey, JSON.stringify([handoff, ...performanceHandoffs()]))
  return handoff
}

export function downloadPerformanceHandoff(handoff: PerformanceHandoff) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(handoff, null, 2)], { type: 'application/json' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `performance-handoff-${handoff.id}.json`
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
