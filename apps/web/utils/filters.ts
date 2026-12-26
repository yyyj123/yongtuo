type Query = Record<string, unknown>
const attribute = /^attr\.[a-zA-Z0-9_-]+$/

function filterEntries(query: Query) {
  return Object.entries(query).flatMap(([key, raw]) => {
    if (!attribute.test(key) && !['category', 'keyword', 'page', 'sort'].includes(key)) return []
    const values = (Array.isArray(raw) ? raw : [raw])
      .filter(value => value != null && String(value).trim()).map(String)
    return values.length ? [{key, values}] : []
  })
}

export function filterQuery(query: Query) {
  const params = new URLSearchParams()
  for (const {key, values} of filterEntries(query)) {
    for (const value of values) params.append(key, value)
  }
  params.set('pageSize', '24')
  return params.toString()
}
export function filterRouteQuery(query: Query) {
  const next: Record<string, string | string[]> = {}
  for (const {key, values} of filterEntries(query)) {
    if (key !== 'page') next[key] = attribute.test(key) && values.length > 1 ? values : values[0]!
  }
  return next
}
export function updateFilter(query: Record<string, any>, key: string, value: any) {
  const next = { ...query }
  delete next.page
  if (value == null || value === '' || (Array.isArray(value) && !value.length)) delete next[key]
  else next[key] = value
  return next
}
export function filterChips(query: Query) {
  return filterEntries(query).filter(({key}) => attribute.test(key))
    .flatMap(({key, values}) => values.map(value => ({key, value})))
}
