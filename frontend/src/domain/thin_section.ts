import type { EntryRow } from '@/data/types'

export const MODULE = 'thin_section'
export const ENTITY = '薄片编号'
export const NAME = '薄片编号'
export const OPERATION_TERM = "提交确认"
export const FIELDS = ["薄片编号", "所属样品", "制片日期", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["薄片编号", "所属样品", "制片日期"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"提交确认": "待确认", "撤回记录": "已撤回", "确认薄片编号": "已确认"}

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

/** 检查薄片编号与样品袋号的跨模块引用完整性 */
export function crossReference(rows: EntryRow[], otherModuleRows: EntryRow[]): { ok: boolean; issues: string[] } {
  const issues: string[] = []
  const otherBagNums = new Set(otherModuleRows.map(r => String(r['袋号编号'] ?? '')))
  for (const row of rows) {
    const sampleBag = String(row['所属样品'] ?? '')
    if (sampleBag && !otherBagNums.has(sampleBag)) {
      issues.push(`薄片 ${row['薄片编号']} 引用的样品袋号 ${sampleBag} 在样品袋模块中不存在`)
    }
  }
  return { ok: issues.length === 0, issues }
}

/** 薄片编号业务规则校验 */
export function validateBusiness(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const issues: string[] = []
  const missing = validate(values)
  if (missing.length) issues.push(...missing.map(f => `缺少必填字段：${f}`))
  // 薄片编号格式：必须以 T- 开头
  const sectionId = (values['薄片编号'] ?? '').trim()
  if (sectionId && !/^T-\d{3,}$/.test(sectionId)) {
    issues.push(`薄片编号 "${sectionId}" 格式不正确，应为 T- 后跟至少三位数字`)
  }
  // 制片日期格式校验
  const dateStr = (values['制片日期'] ?? '').trim()
  if (dateStr && !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    issues.push(`制片日期 "${dateStr}" 格式不正确，应为 YYYY-MM-DD`)
  }
  // 所属样品不能与薄片编号相同
  const sample = (values['所属样品'] ?? '').trim()
  if (sectionId && sample && sectionId === sample) {
    issues.push('薄片编号不能与所属样品编号相同')
  }
  return issues
}
