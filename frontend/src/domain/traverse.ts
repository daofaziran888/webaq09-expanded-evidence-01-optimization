import type { EntryRow } from '@/data/types'

export const MODULE = 'traverse'
export const ENTITY = '踏勘路线'
export const NAME = '踏勘路线'
export const OPERATION_TERM = "提交确认"
export const FIELDS = ["起点坐标", "终点坐标", "路线长度", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["起点坐标", "终点坐标", "路线长度"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"提交确认": "待确认", "撤回记录": "已撤回", "确认踏勘路线": "已确认"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((row) => row.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((status) => [status, rows.filter((row) => row.status === status).length]),
    ),
  }
}

/** 检查踏勘路线与野外照片的跨模块引用完整性 */
export function crossReference(rows: EntryRow[], otherModuleRows: EntryRow[]): { ok: boolean; issues: string[] } {
  const issues: string[] = []
  const otherIds = new Set(otherModuleRows.map(r => String(r['登记编号'] ?? '')))
  for (const row of rows) {
    const refId = String(row['登记编号'] ?? '')
    if (refId && !otherIds.has(refId)) {
      issues.push(`踏勘路线登记编号 ${refId} 在关联模块中不存在`)
    }
  }
  return { ok: issues.length === 0, issues }
}

/** 踏勘路线业务规则校验 */
export function validateBusiness(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const issues: string[] = []
  const missing = validate(values)
  if (missing.length) issues.push(...missing.map(f => `缺少必填字段：${f}`))
  // 坐标格式校验
  const startCoord = (values['起点坐标'] ?? '').trim()
  const endCoord = (values['终点坐标'] ?? '').trim()
  const coordPattern = /^\d{1,3}\.\d{1,6},\s*\d{1,3}\.\d{1,6}$/
  if (startCoord && !coordPattern.test(startCoord)) {
    issues.push(`起点坐标 "${startCoord}" 格式不正确，应为 "经度, 纬度"`)
  }
  if (endCoord && !coordPattern.test(endCoord)) {
    issues.push(`终点坐标 "${endCoord}" 格式不正确，应为 "经度, 纬度"`)
  }
  // 路线长度校验
  const len = parseFloat(values['路线长度'] ?? '0')
  if (values['路线长度'] && (isNaN(len) || len <= 0)) {
    issues.push(`路线长度必须为正数，当前值为 "${values['路线长度']}"`)
  }
  if (len > 100) {
    issues.push(`单条踏勘路线长度不得超过 100 km，当前值为 ${len} km`)
  }
  // 检查起点终点不能相同
  if (startCoord && endCoord && startCoord === endCoord) {
    issues.push('起点坐标与终点坐标不能相同')
  }
  return issues
}
