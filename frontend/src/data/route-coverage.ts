import { listRows } from './local-store'

const STORAGE_KEY = 'geology-desk:route-photo-coverage'

export type RequiredPhoto = { id: string; subject: string }
export type RouteCoverage = {
  routeId: number
  register: string
  required: RequiredPhoto[]
  completedAt?: string
  evidence?: { requirement: RequiredPhoto; photoId: number; photographedAt: string }[]
}

export function confirmedRoutes() {
  return listRows('traverse').filter(row => row.status === '已确认')
}

function readCoverages(): RouteCoverage[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(stored) ? stored : []
  } catch {
    return []
  }
}

function writeCoverage(coverage: RouteCoverage) {
  const others = readCoverages().filter(item => item.routeId !== coverage.routeId || item.register !== coverage.register)
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...others, coverage]))
  return coverage
}

export function coverageFor(routeId: number): RouteCoverage {
  const route = confirmedRoutes().find(row => row.id === routeId)
  if (!route?.登记编号) throw new Error('请从已确认路线中选择登记。')
  const register = String(route.登记编号)
  return readCoverages().find(item => item.routeId === routeId && item.register === register)
    ?? { routeId, register, required: [] }
}

export function addRequiredPhoto(routeId: number, subject: string) {
  const coverage = coverageFor(routeId)
  if (coverage.completedAt) throw new Error('路线已经验收。')
  const label = subject.trim()
  if (!label) throw new Error('请填写必拍对象。')
  if (coverage.required.some(item => item.subject === label)) throw new Error('该拍摄对象已经登记。')
  coverage.required.push({ id: crypto.randomUUID(), subject: label })
  return writeCoverage(coverage)
}

export function coverageRows(coverage: RouteCoverage) {
  const photos = listRows('photo_doc').filter(row => row.登记编号 === coverage.register && row.status === '已确认')
  return coverage.required.map(requirement => {
    const recorded = coverage.evidence?.find(item => item.requirement.id === requirement.id)
    if (coverage.completedAt) return { requirement, photoId: recorded?.photoId, photographedAt: recorded?.photographedAt }
    const photo = photos.find(row => row.拍摄对象 === requirement.subject)
    return { requirement, photoId: photo?.id, photographedAt: photo && String(photo.拍摄时刻 ?? '') }
  })
}

export function completeCoverage(routeId: number) {
  const coverage = coverageFor(routeId)
  if (coverage.completedAt) return coverage
  const rows = coverageRows(coverage)
  if (!rows.length || rows.some(row => row.photoId === undefined)) throw new Error('必拍对象全部确认后才能验收。')
  const evidence = rows.flatMap(({ requirement, photoId, photographedAt }) =>
    photoId === undefined ? [] : [{ requirement, photoId, photographedAt: photographedAt ?? '' }],
  )
  return writeCoverage({ ...coverage, evidence, completedAt: new Date().toISOString() })
}

export function downloadCoverage(coverage: RouteCoverage) {
  if (!coverage.completedAt) throw new Error('验收完成后才能下载。')
  const url = URL.createObjectURL(new Blob([JSON.stringify(coverage, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `route-coverage-${coverage.routeId}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
