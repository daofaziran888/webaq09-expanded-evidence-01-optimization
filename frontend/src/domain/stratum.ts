import type { EntryRow } from '@/data/types'

export const MODULE = 'stratum'
export const ENTITY = '地层柱状'
export const NAME = '地层柱状'
export const OPERATION_TERM = "提交确认"
export const FIELDS = ["柱状编号", "顶底深度", "岩性组合", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["柱状编号", "顶底深度", "岩性组合"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"提交确认": "待确认", "撤回记录": "已撤回", "确认地层柱状": "已确认"}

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

/** 检查地层柱状与踏勘路线的跨模块引用完整性 */
export function crossReference(rows: EntryRow[], otherModuleRows: EntryRow[]): { ok: boolean; issues: string[] } {
  const issues: string[] = []
  const otherIds = new Set(otherModuleRows.map(r => String(r['登记编号'] ?? '')))
  for (const row of rows) {
    const refId = String(row['登记编号'] ?? '')
    if (refId && !otherIds.has(refId)) {
      issues.push(`柱状编号 ${row['柱状编号']} 引用的登记编号 ${refId} 在关联模块中不存在`)
    }
  }
  return { ok: issues.length === 0, issues }
}

/** 地层柱状业务规则校验 */
export function validateBusiness(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const issues: string[] = []
  const missing = validate(values)
  if (missing.length) issues.push(...missing.map(f => `缺少必填字段：${f}`))
  // 顶底深度格式校验：应为 "顶深-底深" 或两个数字
  const depth = (values['顶底深度'] ?? '').trim()
  if (depth) {
    const parts = depth.split(/[-–—]/).filter(s => s.trim())
    if (parts.length !== 2) {
      issues.push(`顶底深度 "${depth}" 格式不正确，应为 "顶深-底深"`)
    } else {
      const top = parseFloat(parts[0]), bottom = parseFloat(parts[1])
      if (isNaN(top) || isNaN(bottom) || top >= bottom) {
        issues.push(`顶深必须小于底深，当前顶深=${parts[0]} 底深=${parts[1]}`)
      }
    }
  }
  // 柱状编号格式：必须以 Z- 开头
  const colId = (values['柱状编号'] ?? '').trim()
  if (colId && !/^Z-\d{2,}$/.test(colId)) {
    issues.push(`柱状编号 "${colId}" 格式不正确，应为 Z- 后跟至少两位数字`)
  }
  return issues
}
