import type { EntryRow } from '@/data/types'

export const MODULE = 'sample_bag'
export const ENTITY = '样品袋号'
export const NAME = '样品袋号'
export const OPERATION_TERM = "提交确认"
export const FIELDS = ["袋号编号", "取样位置", "样品类型", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["袋号编号", "取样位置", "样品类型"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"提交确认": "待确认", "撤回记录": "已撤回", "确认样品袋号": "已确认"}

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

/** 检查样品袋号与露头记录的跨模块引用完整性 */
export function crossReference(rows: EntryRow[], otherModuleRows: EntryRow[]): { ok: boolean; issues: string[] } {
  const issues: string[] = []
  const otherIds = new Set(otherModuleRows.map(r => String(r['登记编号'] ?? '')))
  for (const row of rows) {
    const refId = String(row['登记编号'] ?? '')
    if (refId && !otherIds.has(refId)) {
      issues.push(`袋号 ${row['袋号编号']} 引用的登记编号 ${refId} 在关联模块中不存在`)
    }
  }
  return { ok: issues.length === 0, issues }
}

/** 样品袋号业务规则校验 */
export function validateBusiness(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const issues: string[] = []
  const missing = validate(values)
  if (missing.length) issues.push(...missing.map(f => `缺少必填字段：${f}`))
  // 袋号编号格式：必须以 B- 开头
  const bagId = (values['袋号编号'] ?? '').trim()
  if (bagId && !/^B-\d{3,}$/.test(bagId)) {
    issues.push(`袋号编号 "${bagId}" 格式不正确，应为 B- 后跟至少三位数字`)
  }
  // 样品类型必须为已知分类
  const knownTypes = ['岩矿标本', '古生物样品', '土壤样品', '水样', '同位素样品', '微体化石样', '孢粉样']
  const sampleType = (values['样品类型'] ?? '').trim()
  if (sampleType && !knownTypes.includes(sampleType)) {
    issues.push(`样品类型 "${sampleType}" 不在已知分类中：${knownTypes.join('、')}`)
  }
  // 取样位置不能为空且不少于 4 个字符
  const location = (values['取样位置'] ?? '').trim()
  if (location && location.length < 4) {
    issues.push('取样位置描述过于简略，至少需要 4 个字符')
  }
  return issues
}
