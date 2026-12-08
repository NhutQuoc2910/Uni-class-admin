import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'

export function useDetailParam(key: string, enabled = true) {
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  function select(id: string | null) {
    if (!id && location.state?.detailOpenedFromList === key) {
      navigate(-1)
      return
    }
    setParams(previous => {
      const next = new URLSearchParams(previous)
      if (id) next.set(key, id)
      else next.delete(key)
      return next
    }, { replace: !id, state: id ? { detailOpenedFromList: key } : null })
  }
  return [enabled ? params.get(key) : null, select] as const
}
