import { createEntry, listEntries } from '@/api/local-service'
import { intakeFor } from '@/data/sample-intake'
import type { EntryRow } from '@/data/types'

const storageKey = 'geology-desk:instrument-runs'

export type InstrumentRun = {
  id: string
  instrument: string
  calibrationNumber: string
  calibrationVersion: string
  operator: string
  openedAt: string
}

export function calibrationRecords(): EntryRow[] {
  return listEntries('equip_calib').items.filter(record => record.status === '已确认' &&
    record.仪器编号 && record.登记编号)
}

export function instrumentRuns(): InstrumentRun[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

export function startInstrumentRun(recordId: number, operatorInput: string): InstrumentRun {
  const calibration = calibrationRecords().find(record => record.id === recordId)
  if (!calibration) throw new Error('请选择已确认的仪器校准记录。')
  const operator = operatorInput.trim()
  if (!operator) throw new Error('请填写仪器操作人。')
  const run: InstrumentRun = {
    id: crypto.randomUUID(),
    instrument: String(calibration.仪器编号),
    calibrationNumber: String(calibration.登记编号),
    calibrationVersion: String(calibration.生效版本 || ''),
    operator,
    openedAt: new Date().toISOString(),
  }
  localStorage.setItem(storageKey, JSON.stringify([run, ...instrumentRuns()]))
  return run
}

export function recordInstrumentAnalysis(runId: string, bagId: number, fields: Record<string, string>) {
  const run = instrumentRuns().find(item => item.id === runId)
  const intake = intakeFor(bagId)
  if (!run) return { ok: false, message: '请选择已有的仪器操作登记。' }
  if (intake?.disposition !== '已收样') return { ok: false, message: '请先完成样品袋的封签验收。' }
  const analysisNumber = fields.分析编号.trim()
  if (listEntries('geochem', { 分析编号: analysisNumber }).items.some(record => record.分析编号 === analysisNumber)) {
    return { ok: false, message: '该分析编号已在地球化学台账登记。' }
  }
  return createEntry('geochem', {
    ...fields,
    登记编号: intake.register,
    负责人: run.operator,
    附注: `样品袋 ${intake.bagNumber}；收样回执 ${intake.id}；仪器 ${run.instrument}；校准 ${run.calibrationNumber} ${run.calibrationVersion}；操作登记 ${run.id}`,
  })
}
