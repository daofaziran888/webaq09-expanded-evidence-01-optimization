import { createEntry, listEntries } from '@/api/local-service'
import { allRows, refreshRows } from './local-store'
import { MODULE_BY_KEY, MODULES } from './modules'
import type { EntryRow } from './types'

const KEY = 'geology-desk:field-handoffs'
const DISPATCH_KEY = 'geology-desk:followup-dispatch'

export type HandoffItem = { module: string; rowId: number; label: string }
export type HandlingNote = HandoffItem & { decision: '已核对' | '需补查'; note: string; checkedAt: string }
export type FieldHandoff = {
  id: string
  register: string
  sender: string
  receiver: string
  items: HandoffItem[]
  notes: HandlingNote[]
  openedAt: string
  signedAt?: string
}
export type FollowupDispatch = {
  logId: number
  handoff: string
  team: string
  scope: string
  source: string
  issuedAt: string
}

export function listHandoffs(): FieldHandoff[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(stored) ? stored : []
  } catch {
    return []
  }
}

function store(handoff: FieldHandoff) {
  const rest = listHandoffs().filter(item => item.id !== handoff.id)
  localStorage.setItem(KEY, JSON.stringify([handoff, ...rest]))
}

function itemOf(module: string, row: EntryRow): HandoffItem {
  const name = MODULE_BY_KEY.get(module)?.fields[0]
  return { module, rowId: row.id, label: String(name ? row[name] : row.id) }
}

export function findHandoffItems(register: string) {
  const data = allRows()
  return MODULES.flatMap(({ key }) => (data[key] ?? [])
    .filter(row => row.登记编号 === register)
    .map(row => ({ ...itemOf(key, row), status: row.status })))
}

export function handoffRow(item: HandoffItem) {
  return allRows()[item.module]?.find(row => row.id === item.rowId)
}

export function handoffItemKey(item: HandoffItem) {
  return `${item.module}:${item.rowId}`
}

export function issueHandoff(register: string, sender: string, receiver: string, selection: string[]) {
  if (!register || !sender || !receiver || sender === receiver) throw new Error('请填写登记编号及不同的交班人和接班人。')
  const items = findHandoffItems(register)
    .filter(item => selection.includes(handoffItemKey(item)))
    .map(({ module, rowId, label }) => ({ module, rowId, label }))
  if (!items.length) throw new Error('请选择要交接的登记。')
  const value: FieldHandoff = {
    id: crypto.randomUUID(), register, sender, receiver, items, notes: [], openedAt: new Date().toISOString(),
  }
  store(value)
  return value
}

export function saveHandlingNote(id: string, key: string, decision: HandlingNote['decision'], reason: string) {
  const handoff = listHandoffs().find(item => item.id === id)
  const item = handoff?.items.find(row => handoffItemKey(row) === key)
  if (!handoff || !item || handoff.signedAt) throw new Error('这份交接已签收或条目已不在交接中。')
  if (decision === '需补查' && !reason.trim()) throw new Error('请写明需要补查的原因。')
  const note = { ...item, decision, note: reason.trim(), checkedAt: new Date().toISOString() }
  handoff.notes = [...handoff.notes.filter(row => handoffItemKey(row) !== key), note]
  store(handoff)
  return handoff
}

export function signHandoff(id: string) {
  const handoff = listHandoffs().find(item => item.id === id)
  if (!handoff) throw new Error('这份交接已不可用。')
  if (handoff.items.length !== handoff.notes.length) throw new Error('每条登记都需要填写核对结果。')
  if (!handoff.signedAt) {
    handoff.signedAt = new Date().toISOString()
    store(handoff)
  }
  return handoff
}

export function downloadHandoff(handoff: FieldHandoff) {
  const content = JSON.stringify(handoff, null, 2)
  const link = document.createElement('a')
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json;charset=utf-8' }))
  link.href = url
  link.download = `field-handoff-${handoff.id}.json`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

export function fieldFollowupFor(id: string, key: string) {
  const reference = `交接 ${id} · ${key}`
  return listEntries('field_log', { 附注: reference }).items.find(row => row.附注 === reference)
}

export function dispatchableFollowups() {
  return listEntries('field_log').items.filter(row => row.status === '已确认' && String(row.附注 || '').startsWith('交接 '))
}

export function listFollowupDispatches(): FollowupDispatch[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(DISPATCH_KEY) ?? '[]')
    return Array.isArray(stored) ? stored : []
  } catch {
    return []
  }
}

export async function issueFollowupDispatch(logId: number, teamInput: string, scopeInput: string) {
  const team = teamInput.trim()
  const scope = scopeInput.trim()
  if (!team || !scope) throw new Error('请填写接单组和复查范围。')
  return navigator.locks.request(DISPATCH_KEY, () => {
    refreshRows()
    const log = dispatchableFollowups().find(row => row.id === logId)
    if (!log) throw new Error('只能依据当前已确认的补查日志派单。')
    const handoff = String(log.附注)
    const dispatches = listFollowupDispatches()
    if (dispatches.some(previous => previous.handoff === handoff)) throw new Error('本条补查已有派单。')
    const dispatch = { logId, handoff, team, scope, source: String(log.工作内容), issuedAt: new Date().toISOString() }
    localStorage.setItem(DISPATCH_KEY, JSON.stringify([dispatch, ...dispatches]))
    return dispatch
  })
}

export function recordFieldFollowup(id: string, key: string, date: string, outcomeInput: string) {
  const handoff = listHandoffs().find(item => item.id === id)
  const item = handoff?.notes.find(note => handoffItemKey(note) === key && note.decision === '需补查')
  if (!handoff?.signedAt || !item) return { ok: false, message: '该交接没有已经签收的补查事项。' }
  const outcome = outcomeInput.trim()
  if (!date || !outcome) return { ok: false, message: '请填写复查日期和实际结果。' }
  return navigator.locks.request(KEY, () => {
    refreshRows()
    if (fieldFollowupFor(id, key)) return { ok: false, message: '本条补查已经登记，请核对野外日志。' }
    return createEntry('field_log', {
      日志日期: date,
      工作内容: `${item.label}。原核对说明：${item.note}。复查结果：${outcome}`,
      记录人员: handoff.receiver,
      登记编号: handoff.register,
      负责人: handoff.receiver,
      附注: `交接 ${id} · ${key}`,
    })
  })
}
