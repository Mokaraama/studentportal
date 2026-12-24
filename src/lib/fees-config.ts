import fs from "fs"
import path from "path"
import { DegreeType } from "@prisma/client"

type FeeEntry = {
  id: string
  degreeType: DegreeType
  faculty?: string | null
  semester: number
  amountCents: number
}

type FeeStore = { fees: FeeEntry[] }

const dataPath = path.join(process.cwd(), "src", "data", "semester-fees.json")

function readStore(): FeeStore {
  try {
    const raw = fs.readFileSync(dataPath, "utf-8")
    return JSON.parse(raw) as FeeStore
  } catch {
    return { fees: [] }
  }
}

function writeStore(store: FeeStore) {
  fs.writeFileSync(dataPath, JSON.stringify(store, null, 2), "utf-8")
}

export function resolveSemesterFee(degreeType: DegreeType, faculty: string, semester: number): number {
  const store = readStore()
  const byFaculty = store.fees.find(f => f.degreeType === degreeType && f.semester === semester && f.faculty === faculty)
  if (byFaculty) return byFaculty.amountCents / 100
  const byDegree = store.fees.find(f => f.degreeType === degreeType && f.semester === semester && !f.faculty)
  if (byDegree) return byDegree.amountCents / 100
  return 500 // fallback default in USD
}

export function listFees(): FeeEntry[] {
  return readStore().fees
}

export function upsertFee(entry: Omit<FeeEntry, "id"> & { id?: string }): FeeEntry {
  const store = readStore()
  const id = entry.id ?? `FEE-${Date.now()}-${Math.random().toString(36).slice(2,8)}`
  const normalized: FeeEntry = { id, degreeType: entry.degreeType, faculty: entry.faculty ?? null, semester: entry.semester, amountCents: entry.amountCents }
  const i = store.fees.findIndex(f => f.id === id || (f.degreeType === normalized.degreeType && f.semester === normalized.semester && f.faculty === normalized.faculty))
  if (i >= 0) store.fees[i] = normalized
  else store.fees.push(normalized)
  writeStore(store)
  return normalized
}

export function removeFee(id: string): boolean {
  const store = readStore()
  const before = store.fees.length
  store.fees = store.fees.filter(f => f.id !== id)
  writeStore(store)
  return store.fees.length < before
}
