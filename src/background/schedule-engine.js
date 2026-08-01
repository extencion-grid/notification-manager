import { MESSAGE } from "../shared/messages.js"
import { getRules, getFocusState, setFocusState, sessionSet } from "../shared/storage.js"

const ALARMA_PERIODICA = "reevaluacion"

export async function initAlarmas() {
  await chrome.alarms.create(ALARMA_PERIODICA, { periodInMinutes: 1 })
  await reevaluar()
}

export async function reevaluar() {
  const focusState = await getFocusState()
  if (focusState.active && Date.now() >= focusState.until) {
    focusState.active = false
    focusState.until = 0
    focusState.reason = ""
    await setFocusState(focusState)
    await difundir(focusState)
  }
  await updateBadge(focusState)
  return focusState
}

export async function updateBadge(focusState) {
  if (focusState.active) {
    const restante = Math.max(1, Math.ceil((focusState.until - Date.now()) / 60000))
    await chrome.action.setBadgeText({ text: `${restante}m` })
    await chrome.action.setBadgeBackgroundColor({ color: "#5a3ec8" })
  } else {
    await chrome.action.setBadgeText({ text: "" })
  }
}

export async function difundir(focusState) {
  const rules = await getRules()
  const payload = { type: MESSAGE.RULES_UPDATED, rules, focusState }
  await sessionSet("contentCache", { rules, focusState })
  const tabs = await chrome.tabs.query({})
  for (const tab of tabs) {
    if (typeof tab.id !== "number") continue
    chrome.tabs.sendMessage(tab.id, payload).catch(() => {})
  }
}
