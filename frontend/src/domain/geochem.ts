import type { EntryRow } from '@/data/types'

export const MODULE = 'geochem'
export const ENTITY = '地球化学'
export const NAME = '地球化学'
export const OPERATION_TERM = "提交确认"
export const FIELDS = ["分析编号", "元素含量", "检测方法", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["分析编号", "元素含量", "检测方法"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"提交确认": "待确认", "撤回记录": "已撤回", "确认地球化学": "已确认"}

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

/** 检查地球化学分析与样品袋号的跨模块引用完整性 */
export function crossReference(rows: EntryRow[], otherModuleRows: EntryRow[]): { ok: boolean; issues: string[] } {
  const issues: string[] = []
  const otherIds = new Set(otherModuleRows.map(r => String(r['登记编号'] ?? '')))
  for (const row of rows) {
    const refId = String(row['登记编号'] ?? '')
    if (refId && !otherIds.has(refId)) {
      issues.push(`分析编号 ${row['分析编号']} 引用的登记编号 ${refId} 在关联模块中不存在`)
    }
  }
  return { ok: issues.length === 0, issues }
}

/** 地球化学业务规则校验 */
export function validateBusiness(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const issues: string[] = []
  const missing = validate(values)
  if (missing.length) issues.push(...missing.map(f => `缺少必填字段：${f}`))
  // 分析编号格式：必须以 G- 开头
  const analysisId = (values['分析编号'] ?? '').trim()
  if (analysisId && !/^G-\d{3,}$/.test(analysisId)) {
    issues.push(`分析编号 "${analysisId}" 格式不正确，应为 G- 后跟至少三位数字`)
  }
  // 检测方法必须为已知方法
  const knownMethods = ['XRF', 'ICP-MS', 'ICP-OES', 'AAS', '湿化学法', '电子探针', 'LA-ICP-MS']
  const method = (values['检测方法'] ?? '').trim()
  if (method && !knownMethods.includes(method)) {
    issues.push(`检测方法 "${method}" 不在已知方法列表中：${knownMethods.join('、')}`)
  }
  // 元素含量格式校验：key=value 或 key:value 格式
  const content = (values['元素含量'] ?? '').trim()
  if (content && !/[A-Z][a-z]?\s*[=:]\s*\d+/.test(content)) {
    issues.push(`元素含量 "${content}" 格式不正确，应为 "元素=数值"`)
  }
  return issues
}
