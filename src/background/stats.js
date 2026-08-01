import { getStats, setStats, fechaClave } from "../shared/storage.js"

export async function track(dominio, decision, time) {
  const stats = await getStats()
  if (!stats.daily) stats.daily = {}
  const fecha = fechaClave()
  if (!stats.daily[fecha]) stats.daily[fecha] = {}
  stats.daily[fecha][dominio] = (stats.daily[fecha][dominio] || 0) + 1
  await setStats(stats)
}

export async function podar(dias = 7) {
  const stats = await getStats()
  const claves = Object.keys(stats.daily || {})
  const limite = new Date(Date.now() - dias * 86400000).toISOString().slice(0, 10)
  for (const clave of claves) {
    if (clave < limite) delete stats.daily[clave]
  }
  await setStats(stats)
}
