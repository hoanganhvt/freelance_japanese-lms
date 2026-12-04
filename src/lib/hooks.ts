import { useCallback, useEffect, useRef, useState } from 'react'

export interface AsyncState<T> {
  data: T | undefined
  error: Error | undefined
  loading: boolean
  reload: () => Promise<void>
  setData: (updater: T | ((prev: T | undefined) => T)) => void
}

/** Tải dữ liệu bất đồng bộ, tự huỷ khi component unmount. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []): AsyncState<T> {
  const [data, setDataState] = useState<T>()
  const [error, setError] = useState<Error>()
  const [loading, setLoading] = useState(true)
  const alive = useRef(true)
  const request = useRef(0)
  const fnRef = useRef(fn)
  fnRef.current = fn

  const reload = useCallback(async () => {
    const id = ++request.current
    setLoading(true)
    setError(undefined)
    try {
      const v = await fnRef.current()
      if (alive.current && request.current === id) setDataState(v)
    } catch (e) {
      if (alive.current && request.current === id) setError(e as Error)
    } finally {
      if (alive.current && request.current === id) setLoading(false)
    }
  }, [])

  useEffect(() => {
    alive.current = true
    reload()
    return () => { alive.current = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  const setData = useCallback((u: T | ((prev: T | undefined) => T)) => {
    setDataState(prev => (typeof u === 'function' ? (u as (p: T | undefined) => T)(prev) : u))
  }, [])

  return { data, error, loading, reload, setData }
}

export function useDocumentTitle(title?: string) {
  useEffect(() => {
    if (title) document.title = `${title} · Nihongo LMS`
  }, [title])
}

export function useInterval(cb: () => void, ms: number | null) {
  const ref = useRef(cb)
  ref.current = cb
  useEffect(() => {
    if (ms == null) return
    const t = setInterval(() => ref.current(), ms)
    return () => clearInterval(t)
  }, [ms])
}
