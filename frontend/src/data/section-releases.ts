import { listEntries } from '@/api/local-service'
import { refreshRows } from './local-store'

const STORAGE_KEY = 'geology-desk:section-releases'

type SectionReference = {
  id: number
  name: string
  scale: string
  drawnAt: string
  version: string
  note: string
}

type StratumReference = {
  id: number
  number: string
  depth: string
  lithology: string
  version: string
}

export type SectionRelease = {
  id: string
  register: string
  section: SectionReference
  stratum: StratumReference
  submittedAt: string
  replacedAt?: string
  approval?: { reviewer: string; reviewedAt: string }
}

export function sectionsForReview(register: string) {
  return listEntries('sketch_map', { 登记编号: register }).items
    .filter(row => row.登记编号 === register && row.status === '已确认')
}

export function strataForReview(register: string) {
  return listEntries('stratum', { 登记编号: register }).items
    .filter(row => row.登记编号 === register && row.status === '已确认')
}

export function sectionReleases() {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    return (Array.isArray(stored) ? stored : []) as SectionRelease[]
  } catch {
    return []
  }
}

export async function submitSectionRelease(register: string, sectionId: number, stratumId: number) {
  return navigator.locks.request(STORAGE_KEY, () => {
    refreshRows()
    const section = sectionsForReview(register).find(row => row.id === sectionId)
    const stratum = strataForReview(register).find(row => row.id === stratumId)
    if (!section || !stratum) throw new Error('请选择该登记下已确认的手绘剖面和地层柱状。')
    const now = new Date().toISOString()
    const release = {
      id: crypto.randomUUID(), register, submittedAt: now,
      section: { id: section.id, name: String(section.剖面名称), scale: String(section.比例尺),
        drawnAt: String(section.绘制时刻), version: String(section.生效版本), note: String(section.附注 || '') },
      stratum: { id: stratum.id, number: String(stratum.柱状编号), depth: String(stratum.顶底深度),
        lithology: String(stratum.岩性组合), version: String(stratum.生效版本) },
    }
    const previous = sectionReleases().map(row => row.register === register && !row.replacedAt && !row.approval
      ? { ...row, replacedAt: now }
      : row)
    localStorage.setItem(STORAGE_KEY, JSON.stringify([release, ...previous]))
    return release
  })
}

export async function approveSectionRelease(id: string, reviewerInput: string) {
  const reviewer = reviewerInput.trim()
  if (!reviewer) throw new Error('请填写核准人。')
  return navigator.locks.request(STORAGE_KEY, () => {
    const releases = sectionReleases()
    const release = releases.find(row => row.id === id)
    if (!release) throw new Error('送审记录已不可用。')
    if (release.approval) return release
    const approved = { ...release, approval: { reviewer, reviewedAt: new Date().toISOString() } }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(releases.map(row => row.id === id ? approved : row)))
    return approved
  })
}
