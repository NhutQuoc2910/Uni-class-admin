import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { resolveSemesterSelection, semesterSearchParams } from '../lib/semesterFilter'
import { listSemesters } from '../services/semesterService'

export function useSemesterFilter() {
  const [params, setParams] = useSearchParams()
  const { state } = useLocation()
  const catalog = useQuery({
    queryKey: ['semesters', {}],
    queryFn: ({ signal }) => listSemesters({}, signal),
  })
  const semesters = useMemo(() => [...(catalog.data ?? [])].sort((left, right) => (
    (right.startDate ?? '').localeCompare(left.startDate ?? '') ||
    left.name.localeCompare(right.name, 'vi')
  )), [catalog.data])
  const selection = resolveSemesterSelection(params, semesters)
  const semesterId = selection.kind === 'selected' ? selection.semesterId : undefined

  useEffect(() => {
    if (semesterId && (
      params.has('semester') || params.get('semesterId') !== semesterId || params.getAll('semesterId').length > 1
    )) {
      setParams(semesterSearchParams(params, semesterId), { replace: true, state })
    }
  }, [semesterId, params, setParams, state])

  return {
    semesterId,
    ready: selection.kind !== 'unresolved',
    pageScope: semesterId ?? selection.kind,
    filterProps: {
      semesters,
      value: selection.kind === 'all' ? '' : semesterId,
      loading: catalog.isPending,
      catalogUnavailable: !catalog.data && catalog.isError,
      onRetryCatalog: () => void catalog.refetch(),
      onChange: (id: string) => setParams(semesterSearchParams(params, id), { replace: true, state }),
    },
  }
}

export function useSemesterPage(scope: string) {
  const [position, setPosition] = useState({ scope, page: 0 })
  // Reset before fetching so a new semester never requests the previous page.
  if (position.scope !== scope) setPosition({ scope, page: 0 })
  const page = position.scope === scope ? position.page : 0
  return [page, (next: number) => setPosition({ scope, page: next })] as const
}
