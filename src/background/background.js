import { MESSAGE } from "../shared/messages.js"
import {
  getRules,
  setRules,
  getFocusState,
  setFocusState,
  getSummaryDay,
  sessionGet,
  sessionSet,
  fechaClave,
} from "../shared/storage.js"
import { isBlockActive } from "./rule-matcher.js"
import { initAlarmas, reevaluar, updateBadge, difundir } from "./schedule-engine.js"
import { registrarBloqueada, rotarResumen } from "./summary-engine.js"
import { track, podar } from "./stats.js"

const ICONO = chrome.runtime.getURL("icons/icon128.png")

async function handleMessage(message, sendResponse) {
  try {
    switch (message.type) {
      case MESSAGE.GET_STATE: {
        const [focusState, rules] = await Promise.all([getFocusState(), getRules()])
        const ahora = new Date()
        const mode = focusState.active
          ? "focus"
          : reglasActivasHoy(rules, ahora)
            ? "silenced"
            : "normal"
        sendResponse({ ok: true, mode, focusState, nextBlocks: bloquesDeHoy(rules, ahora) })
        break
      }
      case MESSAGE.SET_MODE: {
        sendResponse(await setMode(message.mode, message.minutes))
        break
      }
      case MESSAGE.GET_RULES: {
        const rules = await getRules()
        sendResponse({ ok: true, rules })
        break
      }
      case MESSAGE.SAVE_RULES: {
        const reglas = (message.rules || []).filter(validarRegla)
        await setRules(reglas)
        await reevaluar()
        const focusState = await getFocusState()
        await difundir(focusState)
        sendResponse({ ok: true })
        break
      }
      case MESSAGE.GET_SUMMARY: {
        const summaryDay = await getSummaryDay()
        sendResponse({ ok: true, summaryDay })
        break
      }
      case MESSAGE.GET_STATS: {
        const { getStats } = await import("./stats.js")
        const stats = await getStats()
        sendResponse({ ok: true, stats })
        break
      }
      case MESSAGE.PAUSE_ALERTS: {
        const until = Date.now() + Math.max(1, message.minutes || 60) * 60000
        await sessionSet("alertsPause", { until })
        sendResponse({ ok: true, until })
        break
      }
      case MESSAGE.DISMISS: {
        const dismissed = (await sessionGet("dismissed")) || { welcome: false, summaryDate: "" }
        if (message.dismissType === "welcome") dismissed.welcome = true
        if (message.dismissType === "summary") dismissed.summaryDate = fechaClave()
        await sessionSet("dismissed", dismissed)
        sendResponse({ ok: true })
        break
      }
      default:
        sendResponse({ ok: false, error: `mensaje desconocido: ${message.type}` })
    }
  } catch (err) {
    sendResponse({ ok: false, error: err.message })
  }
  return true
}

function validarRegla(regla) {
  if (!regla || typeof regla.domain !== "string" || !regla.domain.trim()) return false
  if (regla.mode !== "block" && regla.mode !== "allow") return false
  if (regla.schedule) {
    const { days, start, end } = regla.schedule
    if (!Array.isArray(days) || typeof start !== "string" || typeof end !== "string") return false
    if (!/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end)) return false
  }
  return true
}

function reglasActivasHoy(rules, ahora) {
  return rules.some((r) => r.mode === "block" && isBlockActive(r, ahora))
}

function bloquesDeHoy(rules, ahora) {
  return rules
    .filter((r) => r.mode === "block" && isBlockActive(r, ahora))
    .map((r) => ({ domain: r.domain, start: r.schedule.start, end: r.schedule.end }))
}

async function setMode(mode, minutes) {
  const focusState = await getFocusState()
  if (mode === "focus") {
    const mins = Math.max(1, minutes || 25)
    focusState.active = true
    focusState.until = Date.now() + mins * 60000
    focusState.reason = "manual"
    await setFocusState(focusState)
    await chrome.alarms.create("fin-enfoque", { when: focusState.until })
    await difundir(focusState)
    await updateBadge(focusState)
    await mostrarBienvenida(mins)
    return { ok: true, until: focusState.until }
  }
  focusState.active = false
  focusState.until = 0
  focusState.reason = ""
  await setFocusState(focusState)
  await chrome.alarms.clear("fin-enfoque")
  await difundir(focusState)
  await updateBadge(focusState)
  return { ok: true }
}

async function mostrarBienvenida(mins) {
  const pausado = await sessionGet("alertsPause")
  if (pausado && pausado.until > Date.now()) return
  await chrome.notifications.create("bienvenida-enfoque", {
    type: "basic",
    iconUrl: ICONO,
    title: "Modo Enfoque",
    message: `Enfoque activo durante ${mins} minutos`,
  })
}

function manejarInterceptada(message) {
  if (message.decision === "suppress") {
    registrarBloqueada(message)
  }
  track(message.domain, message.decision, message.time)
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === MESSAGE.NOTIFICATION_INTERCEPTED) {
    manejarInterceptada(message)
    return false
  }
  handleMessage(message, sendResponse)
  return true
})

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "reevaluacion" || alarm.name === "fin-enfoque") {
    await reevaluar()
    await rotarResumen()
    await podar()
  }
})

chrome.runtime.onInstalled.addListener(async () => {
  await chrome.storage.session.setAccessLevel({
    accessLevel: "TRUSTED_AND_UNTRUSTED_CONTEXTS",
  })
  await initAlarmas()
  const focusState = await getFocusState()
  await difundir(focusState)
})

chrome.runtime.onStartup.addListener(async () => {
  await initAlarmas()
  const focusState = await getFocusState()
  await difundir(focusState)
})
