import type { EntryRow } from '@/data/types'

export const MODULE = 'fossil'
export const ENTITY = '化石采集'
export const NAME = '化石采集'
export const OPERATION_TERM = "提交确认"
export const FIELDS = ["化石编号", "产出层位", "采集方法", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["化石编号", "产出层位", "采集方法"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"提交确认": "待确认", "撤回记录": "已撤回", "确认化石采集": "已确认"}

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

/** 检查化石采集与地层柱状的跨模块引用完整性 */
export function crossReference(rows: EntryRow[], otherModuleRows: EntryRow[]): { ok: boolean; issues: string[] } {
  const issues: string[] = []
  const otherIds = new Set(otherModuleRows.map(r => String(r['登记编号'] ?? '')))
  for (const row of rows) {
    const refId = String(row['登记编号'] ?? '')
    if (refId && !otherIds.has(refId)) {
      issues.push(`化石编号 ${row['化石编号']} 引用的登记编号 ${refId} 在关联模块中不存在`)
    }
  }
  return { ok: issues.length === 0, issues }
}

/** 化石采集业务规则校验 */
export function validateBusiness(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const issues: string[] = []
  const missing = validate(values)
  if (missing.length) issues.push(...missing.map(f => `缺少必填字段：${f}`))
  // 化石编号格式：必须以 F- 开头
  const fossilId = (values['化石编号'] ?? '').trim()
  if (fossilId && !/^F-\d{3,}$/.test(fossilId)) {
    issues.push(`化石编号 "${fossilId}" 格式不正确，应为 F- 后跟至少三位数字`)
  }
  // 采集方法必须为已知方法
  const knownMethods = ['手工采集', '机械剥离', '筛洗法', '酸解法', '包埋法', '印模法']
  const method = (values['采集方法'] ?? '').trim()
  if (method && !knownMethods.includes(method)) {
    issues.push(`采集方法 "${method}" 不在已知方法列表中：${knownMethods.join('、')}`)
  }
  // 产出层位不能为空字符串且长度不少于2
  const layer = (values['产出层位'] ?? '').trim()
  if (layer && layer.length < 2) {
    issues.push('产出层位名称太短，至少需要 2 个字符')
  }
  return issues
}
