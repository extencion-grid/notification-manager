export function normalizarDominio(host) {
  return (host || "").toLowerCase().replace(/^\./, "")
}

export function domainMatches(host, regla) {
  const h = normalizarDominio(host)
  const r = normalizarDominio(regla)
  if (!h || !r) return false
  return h === r || h.endsWith(`.${r}`)
}
