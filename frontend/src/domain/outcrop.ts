import type { EntryRow } from '@/data/types'

export const MODULE = 'outcrop'
export const ENTITY = '露头记录'
export const NAME = '露头记录'
export const OPERATION_TERM = "提交确认"
export const FIELDS = ["露头编号", "岩性描述", "地层时代", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["露头编号", "岩性描述", "地层时代"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"提交确认": "待确认", "撤回记录": "已撤回", "确认露头记录": "已确认"}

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

/** 检查露头记录与踏勘路线的跨模块引用完整性 */
export function crossReference(rows: EntryRow[], otherModuleRows: EntryRow[]): { ok: boolean; issues: string[] } {
  const issues: string[] = []
  const otherIds = new Set(otherModuleRows.map(r => String(r['登记编号'] ?? '')))
  for (const row of rows) {
    const refId = String(row['登记编号'] ?? '')
    if (refId && !otherIds.has(refId)) {
      issues.push(`露头编号 ${row['露头编号']} 引用的登记编号 ${refId} 在关联模块中不存在`)
    }
  }
  return { ok: issues.length === 0, issues }
}

/** 露头记录业务规则校验 */
export function validateBusiness(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const issues: string[] = []
  const missing = validate(values)
  if (missing.length) issues.push(...missing.map(f => `缺少必填字段：${f}`))
  // 地层时代必须为已知的地质年代单元
  const knownEras = ['太古宙', '元古宙', '古生代', '中生代', '新生代', '寒武纪', '奥陶纪', '志留纪', '泥盆纪', '石炭纪', '二叠纪', '三叠纪', '侏罗纪', '白垩纪', '古近纪', '新近纪', '第四纪']
  const era = (values['地层时代'] ?? '').trim()
  if (era && !knownEras.some(e => era.includes(e))) {
    issues.push(`地层时代 "${era}" 不在已知地质年代范围内`)
  }
  // 岩性描述长度不得少于 4 个字符
  const desc = (values['岩性描述'] ?? '').trim()
  if (desc && desc.length < 4) {
    issues.push('岩性描述过于简略，至少需要 4 个字符')
  }
  // 检查同一登记编号的重复露头
  const regId = (values['登记编号'] ?? '').trim()
  if (regId && allRows[MODULE]) {
    const duplicates = allRows[MODULE].filter(r => String(r['登记编号'] ?? '') === regId)
    if (duplicates.length >= 1) {
      issues.push(`登记编号 ${regId} 已存在露头记录，不能重复创建`)
    }
  }
  return issues
}
