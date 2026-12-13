import { useCallback, useEffect, useState } from 'react'
import { api } from '../lib/api'

// Loads a GET endpoint and tells the component if it is loading, failed or done.
// Pass null as the path to skip the request.
export const useFetch = (path) => {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(Boolean(path))

  const load = useCallback(async () => {
    if (!path) return
    setLoading(true)
    setError('')
    try {
      setData(await api.get(path))
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [path])

  useEffect(() => { load() }, [load])

  return { data, error, loading, reload: load, setData }
}
