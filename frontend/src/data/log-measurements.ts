import { createEntry, listEntries } from '@/api/local-service'
import { refreshRows } from './local-store'

export function measurementLogs() {
  return listEntries('field_log').items.filter(row => row.status === '已确认' && row.登记编号 && row.工作内容)
}

export async function recordLogMeasurement(logId: number, point: string, bearing: string, direction: string, surveyor: string) {
  const pointNumber = point.trim()
  const recordedBy = surveyor.trim()
  if (!pointNumber || !recordedBy) return { ok: false, message: '请填写标架点位和测量人。' }

  return navigator.locks.request('geology-desk:log-measurements', () => {
    refreshRows()
    const log = measurementLogs().find(row => row.id === logId)
    if (!log) return { ok: false, message: '该野外日志尚未确认或已经撤回。' }

    const repeat = listEntries('strike_dip', { 测点编号: pointNumber }).items.some(row =>
      row.测点编号 === pointNumber && row.登记编号 === log.登记编号 && row.status !== '已撤回',
    )
    if (repeat) return { ok: false, message: '该登记下的点位已经录入，请到产状测量核对。' }

    return createEntry('strike_dip', {
      测点编号: pointNumber,
      走向角度: bearing,
      倾向角度: direction,
      登记编号: String(log.登记编号),
      负责人: recordedBy,
      生效版本: String(log.生效版本 || ''),
      附注: `野外日志 ${log.id} · ${log.日志日期} · ${log.工作内容}`,
    })
  })
}
