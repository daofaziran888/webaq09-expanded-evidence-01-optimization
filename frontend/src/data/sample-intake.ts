import { listRows } from './local-store'

const STORAGE_KEY = 'geology-desk:lab-intake'

export type Intake = {
  id: string
  bagId: number
  bagNumber: string
  register: string
  receiver: string
  disposition: '已收样' | '待补验'
  note: string
  recordedAt: string
}

export function intakeBags() {
  return listRows('sample_bag').filter(row => row.status === '已确认' && row.袋号编号 && row.登记编号)
}

function readIntakes(): Intake[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

export function intakeFor(bagId: number) {
  const bag = intakeBags().find(row => row.id === bagId)
  return readIntakes().find(receipt => receipt.bagId === bagId &&
    receipt.bagNumber === bag?.袋号编号 && receipt.register === bag?.登记编号)
}

export function recordIntake(bagId: number, receiverInput: string, intact: boolean, noteInput: string) {
  const bag = intakeBags().find(row => row.id === bagId)
  if (!bag) throw new Error('请从样品袋台账选择一条已确认且有登记号的记录。')
  const receiver = receiverInput.trim()
  const note = noteInput.trim()
  if (!receiver) throw new Error('请填写收样人。')
  if (!intact && !note) throw new Error('待补验的样品需要记录封签问题。')
  const previous = intakeFor(bagId)
  if (previous?.disposition === '已收样') return previous
  const receipt: Intake = {
    id: crypto.randomUUID(), bagId, bagNumber: String(bag.袋号编号), register: String(bag.登记编号), receiver,
    disposition: intact ? '已收样' : '待补验', note, recordedAt: new Date().toISOString(),
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify([receipt, ...readIntakes()]))
  return receipt
}

export function downloadIntake(receipt: Intake) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(receipt, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `sample-intake-${receipt.id}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
