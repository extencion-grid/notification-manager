import { MESSAGE } from "../shared/messages.js"

const estadoEl = document.getElementById("estado")
const listaResumen = document.getElementById("lista-resumen")

const botones = {
  enfoque25: document.getElementById("btn-enfoque-25"),
  enfoque60: document.getElementById("btn-enfoque-60"),
  enfoque120: document.getElementById("btn-enfoque-120"),
  cancelar: document.getElementById("btn-cancelar"),
  pausar: document.getElementById("btn-pausar-avisos"),
  opciones: document.getElementById("btn-opciones"),
}

function send(message) {
  return chrome.runtime.sendMessage(message)
}

function estadoTexto(estado) {
  const ahora = Date.now()
  if (estado.mode === "focus") {
    const restante = Math.max(1, Math.ceil((estado.focusState.until - ahora) / 60000))
    return `Modo Enfoque activo — ${restante} min restantes`
  }
  if (estado.mode === "silenced") {
    return "Modo Silencioso — hay bloques programados activos"
  }
  return "Modo Normal — las notificaciones se muestran según tus reglas"
}

async function pintar() {
  const estado = await send({ type: MESSAGE.GET_STATE })
  if (estado.ok) {
    estadoEl.textContent = estadoTexto(estado)
  }

  const resumen = await send({ type: MESSAGE.GET_SUMMARY })
  listaResumen.innerHTML = ""
  if (!resumen.ok) return
  const entradas = resumen.summaryDay.missed || []
  if (entradas.length === 0) {
    listaResumen.appendChild(crearVacio("No hay notificaciones bloqueadas hoy"))
    return
  }
  for (const item of entradas.slice(-8)) {
    const el = document.createElement("div")
    el.className = "item-resumen"
    const hora = new Date(item.time).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })
    const spanHora = document.createElement("span")
    spanHora.className = "hora"
    spanHora.textContent = hora
    el.appendChild(spanHora)
    const texto = document.createElement("span")
    texto.textContent = `${item.title || "Notificación"} — `
    const dominio = document.createElement("span")
    dominio.className = "dominio"
    dominio.textContent = item.domain
    texto.appendChild(dominio)
    el.appendChild(texto)
    listaResumen.appendChild(el)
  }
}

function crearVacio(mensaje) {
  const el = document.createElement("div")
  el.className = "vacio"
  el.textContent = mensaje
  return el
}

botones.enfoque25.addEventListener("click", () => iniciarEnfoque(25))
botones.enfoque60.addEventListener("click", () => iniciarEnfoque(60))
botones.enfoque120.addEventListener("click", () => iniciarEnfoque(120))
botones.cancelar.addEventListener("click", async () => {
  await send({ type: MESSAGE.SET_MODE, mode: "normal" })
  pintar()
})
botones.pausar.addEventListener("click", async () => {
  await send({ type: MESSAGE.PAUSE_ALERTS, minutes: 60 })
  window.close()
})
botones.opciones.addEventListener("click", (event) => {
  event.preventDefault()
  chrome.runtime.openOptionsPage()
})

async function iniciarEnfoque(minutos) {
  await send({ type: MESSAGE.SET_MODE, mode: "focus", minutes: minutos })
  window.close()
}

pintar()
