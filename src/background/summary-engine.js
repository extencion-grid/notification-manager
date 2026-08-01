import {
  getSummaryDay,
  setSummaryDay,
  sessionGet,
  fechaClave,
} from "../shared/storage.js"

const MAX_ENTRADAS = 50
const ICONO = chrome.runtime.getURL("icons/icon128.png")

export async function registrarBloqueada(entry) {
  const summary = await getSummaryDay()
  if (summary.date !== fechaClave()) {
    summary.date = fechaClave()
    summary.missed = []
  }
  summary.missed.push({
    title: entry.title || "",
    body: entry.body || "",
    domain: entry.domain || "",
    time: entry.time || Date.now(),
  })
  if (summary.missed.length > MAX_ENTRADAS) {
    summary.missed = summary.missed.slice(-MAX_ENTRADAS)
  }
  await setSummaryDay(summary)
}

export async function rotarResumen() {
  const summary = await getSummaryDay()
  const hoy = fechaClave()
  if (summary.date === hoy) return
  if (summary.missed.length > 0) {
    await notificarResumen(summary)
  }
  await setSummaryDay({ date: hoy, missed: [] })
}

async function notificarResumen(summary) {
  const pausado = await sessionGet("alertsPause")
  if (pausado && pausado.until > Date.now()) return
  const porDominio = new Map()
  for (const m of summary.missed) {
    porDominio.set(m.domain, (porDominio.get(m.domain) || 0) + 1)
  }
  const lineas = [...porDominio.entries()]
    .slice(0, 8)
    .map(([dominio, cantidad]) => `${dominio}: ${cantidad}`)
  await chrome.notifications.create("resumen-diario", {
    type: "basic",
    iconUrl: ICONO,
    title: `Resumen del día ${summary.date}`,
    message: lineas.join("\n") || "Sin notificaciones bloqueadas",
    contextMessage: `${summary.missed.length} notificación(es) bloqueada(s)`,
  })
}
