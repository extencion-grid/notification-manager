export function fechaClave() {
  const ahora = new Date()
  const mes = String(ahora.getMonth() + 1).padStart(2, "0")
  const dia = String(ahora.getDate()).padStart(2, "0")
  return `${ahora.getFullYear()}-${mes}-${dia}`
}

const DEFAULTS = {
  rules: [],
  focusState: { active: false, until: 0, reason: "" },
  summaryDay: { date: fechaClave(), missed: [] },
  stats: { daily: {} },
}

export async function get(key) {
  const res = await chrome.storage.local.get(key)
  return res[key] ?? DEFAULTS[key]
}

export async function set(key, value) {
  await chrome.storage.local.set({ [key]: value })
}

export async function getRules() {
  return get("rules")
}

export async function setRules(rules) {
  await set("rules", rules)
}

export async function getFocusState() {
  return get("focusState")
}

export async function setFocusState(focusState) {
  await set("focusState", focusState)
}

export async function getSummaryDay() {
  return get("summaryDay")
}

export async function setSummaryDay(summaryDay) {
  await set("summaryDay", summaryDay)
}

export async function getStats() {
  return get("stats")
}

export async function setStats(stats) {
  await set("stats", stats)
}

export async function sessionGet(key) {
  const res = await chrome.storage.session.get(key)
  return res[key]
}

export async function sessionSet(key, value) {
  await chrome.storage.session.set({ [key]: value })
}
