import { domainMatches } from "../shared/domain-utils.js"

export function isBlockActive(regla, ahora = new Date()) {
  const horario = regla.schedule
  if (!horario || !Array.isArray(horario.days) || !horario.start || !horario.end) return false
  const dia = ahora.getDay()
  if (!horario.days.includes(dia)) return false
  const [sh, sm] = horario.start.split(":").map(Number)
  const [eh, em] = horario.end.split(":").map(Number)
  const minutos = ahora.getHours() * 60 + ahora.getMinutes()
  const inicio = sh * 60 + sm
  const fin = eh * 60 + em
  if (inicio === fin) return false
  if (inicio < fin) return minutos >= inicio && minutos < fin
  return minutos >= inicio || minutos < fin
}

export function coincideKeyword(titulo, cuerpo, keywords) {
  if (!Array.isArray(keywords) || keywords.length === 0) return false
  const texto = `${titulo || ""} ${cuerpo || ""}`.toLowerCase()
  return keywords.some((k) => k && texto.includes(k.toLowerCase()))
}

export function matchDecision(dominio, titulo, cuerpo, reglas, focusState, ahora = new Date()) {
  for (const regla of reglas) {
    if (regla.keywords && coincideKeyword(titulo, cuerpo, regla.keywords)) return "show"
  }
  for (const regla of reglas) {
    if (regla.mode === "allow" && domainMatches(dominio, regla.domain)) return "show"
  }
  for (const regla of reglas) {
    if (regla.mode === "block" && domainMatches(dominio, regla.domain) && isBlockActive(regla, ahora)) {
      return "suppress"
    }
  }
  if (focusState && focusState.active) return "suppress"
  return "show"
}
