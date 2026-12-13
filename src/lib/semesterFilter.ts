interface SemesterOption {
  id: string
  name: string
}

type SemesterSelection =
  | { kind: 'all' }
  | { kind: 'selected'; semesterId: string }
  | { kind: 'unresolved' }

function normalizeSemesterName(name: string) {
  return name.replace(/[() \t\n\v\f\r]+/g, ' ').replace(/^ | $/g, '').toLowerCase()
}

export function resolveSemesterSelection(
  params: URLSearchParams,
  semesters: readonly SemesterOption[],
): SemesterSelection {
  const id = params.get('semesterId')
  const name = params.get('semester')
  if (id === null && name === null) return { kind: 'all' }

  const normalizedName = name ? normalizeSemesterName(name) || 'học kỳ cũ chưa có tên' : ''
  const semester = id !== null
    ? semesters.find(option => option.id === id.toLowerCase())
    : semesters.find(option => normalizedName && normalizeSemesterName(option.name) === normalizedName)
  return semester ? { kind: 'selected', semesterId: semester.id } : { kind: 'unresolved' }
}

export function semesterSearchParams(params: string | URLSearchParams, id?: string) {
  const next = new URLSearchParams(params)
  next.delete('semester')
  if (id) next.set('semesterId', id)
  else next.delete('semesterId')
  return next
}
