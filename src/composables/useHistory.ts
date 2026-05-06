import { ref } from 'vue'
import type { HistoryEntry } from '@/types'

const DB_NAME = 'sub2api-playground'
const STORE = 'history'
const DB_VERSION = 1

let dbPromise: Promise<IDBDatabase> | null = null

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true })
        store.createIndex('createdAt', 'createdAt', { unique: false })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbPromise
}

async function tx<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, mode)
    const store = transaction.objectStore(STORE)
    const req = fn(store)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

const entries = ref<HistoryEntry[]>([])

async function refresh() {
  const list = await tx<HistoryEntry[]>(
    'readonly',
    (s) => s.getAll() as IDBRequest<HistoryEntry[]>
  )
  entries.value = list.sort((a, b) => a.createdAt - b.createdAt)
}

export function useHistory() {
  async function add(entry: Omit<HistoryEntry, 'id'>): Promise<number> {
    const key = await tx<IDBValidKey>('readwrite', (s) => s.add(entry as HistoryEntry))
    await refresh()
    return Number(key)
  }

  async function update(id: number, patch: Partial<HistoryEntry>) {
    const list = await tx<HistoryEntry[]>(
      'readonly',
      (s) => s.getAll() as IDBRequest<HistoryEntry[]>
    )
    const target = list.find((e) => e.id === id)
    if (!target) return
    const merged = { ...target, ...patch }
    await tx('readwrite', (s) => s.put(merged))
    await refresh()
  }

  async function clear() {
    await tx('readwrite', (s) => s.clear())
    await refresh()
  }

  async function init() {
    if (entries.value.length === 0) await refresh()
  }

  return { entries, add, update, clear, init }
}
