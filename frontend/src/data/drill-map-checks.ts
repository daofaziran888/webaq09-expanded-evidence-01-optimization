import { createEntry, listEntries } from '@/api/local-service'
import { refreshRows } from './local-store'

const KEY = 'geology-desk:drill-map-checks'

export type DrillMapCheck = {
  id: string
  drillNumber: string
  register: string
  mapNumber: string
  region: string
  scale: string
  mapVersion: string
}

export function drillMapChecks(): DrillMapCheck[] {
  try {
    const result: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(result) ? result : []
  } catch {
    return []
  }
}

export function confirmedDrills() {
  return listEntries('drill_log').items.filter(row => row.status === '已确认' && row.登记编号 && row.钻孔编号)
}

export function mapsForDrill(drillId: number) {
  const drill = confirmedDrills().find(row => row.id === drillId)
  if (!drill) return []
  return listEntries('map_sheet').items.filter(row => row.status === '已确认' && row.登记编号 === drill.登记编号 && row.图幅编号)
}

export async function openDrillMapCheck(drillId: number, mapId: number) {
  return navigator.locks.request(KEY, () => {
    refreshRows()
    const drill = confirmedDrills().find(row => row.id === drillId)
    const map = mapsForDrill(drillId).find(row => row.id === mapId)
    if (!drill || !map) throw new Error('只能派发采用已确认同号图幅的钻孔核查。')
    const check: DrillMapCheck = {
      id: crypto.randomUUID(), drillNumber: String(drill.钻孔编号), register: String(drill.登记编号),
      mapNumber: String(map.图幅编号), region: String(map.覆盖区域), scale: String(map.比例尺),
      mapVersion: String(map.生效版本 ?? ''),
    }
    localStorage.setItem(KEY, JSON.stringify([check, ...drillMapChecks()]))
    return check
  })
}

export function drillMapCheckLog(checkId: string) {
  const annotation = `钻孔图幅核查 ${checkId}`
  return listEntries('field_log', { 附注: annotation }).items.find(row => row.附注 === annotation)
}

export async function recordDrillMapCheck(checkId: string, date: string, reviewer: string, result: string) {
  return navigator.locks.request(KEY, () => {
    refreshRows()
    const check = drillMapChecks().find(row => row.id === checkId)
    if (!check || !date || !reviewer.trim() || !result.trim()) return { ok: false, message: '请填写核查日期、核查员和结论。' }
    if (drillMapCheckLog(checkId)) return { ok: false, message: '该核查已写入野外日志。' }
    return createEntry('field_log', {
      日志日期: date, 记录人员: reviewer, 负责人: reviewer, 登记编号: check.register,
      工作内容: `钻孔 ${check.drillNumber} 使用 ${check.mapNumber} ${check.scale} ${check.mapVersion} 核对 ${check.region}。${result.trim()}`,
      附注: `钻孔图幅核查 ${check.id}`,
    })
  })
}
