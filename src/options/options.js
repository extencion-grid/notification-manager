import { MESSAGE } from "../shared/messages.js"

const listaReglas = document.getElementById("lista-reglas")
const btnAgregar = document.getElementById("btn-agregar")
const btnGuardar = document.getElementById("btn-guardar")
const statsEl = document.getElementById("stats")

const DIAS = [
  "Do",
  "Lu",
  "Ma",
  "Mi",
  "Ju",
  "Vi",
  "Sá",
]

let rules = []

function send(message) {
  return chrome.runtime.sendMessage(message)
}

function crearCelda(tag, tipo, valor, etiquetas) {
  const el = document.createElement(tag)
  el.type = tipo
  if (tipo === "checkbox") {
    el.checked = Boolean(valor)
  } else {
    el.value = valor || ""
  }
  if (etiquetas) {
    el.textContent = etiquetas
  }
  return el
}

function renderReglas() {
  listaReglas.innerHTML = ""

  const encabezado = document.createElement("div")
  encabezado.className = "fila-regla encabezado"
  for (const texto of ["Dominio", "Modo", "Inicio", "Fin", "Días", ""]) {
    const span = document.createElement("span")
    span.textContent = texto
    encabezado.appendChild(span)
  }
  listaReglas.appendChild(encabezado)

  for (let i = 0; i < rules.length; i += 1) {
    listaReglas.appendChild(renderRegla(i))
  }
}

function renderRegla(i) {
  const regla = rules[i]
  const fila = document.createElement("div")
  fila.className = "fila-regla"

  const inputDominio = crearCelda("input", "text", regla.domain, null)
  inputDominio.placeholder = "ej. slack.com"
  fila.appendChild(inputDominio)

  const selectModo = document.createElement("select")
  for (const [valor, etiqueta] of [
    ["block", "Bloquear"],
    ["allow", "Permitir"],
  ]) {
    const op = document.createElement("option")
    op.value = valor
    op.textContent = etiqueta
    selectModo.appendChild(op)
  }
  selectModo.value = regla.mode
  fila.appendChild(selectModo)

  const inputInicio = crearCelda("input", "time", regla.schedule ? regla.schedule.start : "09:00", null)
  fila.appendChild(inputInicio)

  const inputFin = crearCelda("input", "time", regla.schedule ? regla.schedule.end : "18:00", null)
  fila.appendChild(inputFin)

  const contenedorDias = document.createElement("div")
  const diasActivos = regla.schedule && Array.isArray(regla.schedule.days) ? regla.schedule.days : [1, 2, 3, 4, 5]
  const checkboxes = []
  for (let d = 0; d < 7; d += 1) {
    const label = document.createElement("label")
    label.title = DIAS[d]
    const cb = crearCelda("input", "checkbox", diasActivos.includes(d), null)
    checkboxes.push(cb)
    label.appendChild(cb)
    label.appendChild(document.createTextNode(DIAS[d]))
    contenedorDias.appendChild(label)
  }
  fila.appendChild(contenedorDias)

  const btnEliminar = document.createElement("button")
  btnEliminar.className = "btn eliminar"
  btnEliminar.textContent = "Eliminar"
  btnEliminar.addEventListener("click", () => {
    rules.splice(i, 1)
    renderReglas()
  })
  fila.appendChild(btnEliminar)

  const guardarFila = () => {
    regla.domain = inputDominio.value.trim()
    regla.mode = selectModo.value
    regla.schedule = {
      start: inputInicio.value || "09:00",
      end: inputFin.value || "18:00",
      days: checkboxes.map((cb, idx) => (cb.checked ? idx : -1)).filter((v) => v >= 0),
    }
  }
  fila.addEventListener("input", guardarFila)

  return fila
}

btnAgregar.addEventListener("click", () => {
  rules.push({
    domain: "",
    mode: "block",
    schedule: { start: "09:00", end: "18:00", days: [1, 2, 3, 4, 5] },
  })
  renderReglas()
})

btnGuardar.addEventListener("click", async () => {
  const guardadas = await send({ type: MESSAGE.SAVE_RULES, rules })
  btnGuardar.textContent = guardadas.ok ? "Guardado" : "Error"
  setTimeout(() => {
    btnGuardar.textContent = "Guardar reglas"
  }, 1500)
})

async function pintarStats() {
  const res = await send({ type: MESSAGE.GET_STATS })
  statsEl.innerHTML = ""
  if (!res.ok || !res.stats || !res.stats.daily) return
  const totales = new Map()
  for (const dominioMap of Object.values(res.stats.daily)) {
    for (const [dominio, cantidad] of Object.entries(dominioMap)) {
      totales.set(dominio, (totales.get(dominio) || 0) + cantidad)
    }
  }
  const filas = [...totales.entries()].sort((a, b) => b[1] - a[1])
  if (filas.length === 0) {
    statsEl.textContent = "Sin datos todavía"
    return
  }
  for (const [dominio, cantidad] of filas) {
    const fila = document.createElement("div")
    fila.className = "fila-stat"
    const spanDominio = document.createElement("span")
    spanDominio.className = "dominio"
    spanDominio.textContent = dominio
    const spanCantidad = document.createElement("span")
    spanCantidad.className = "cantidad"
    spanCantidad.textContent = `${cantidad} notificacion(es)`
    fila.appendChild(spanDominio)
    fila.appendChild(spanCantidad)
    statsEl.appendChild(fila)
  }
}

async function init() {
  const res = await send({ type: MESSAGE.GET_RULES })
  if (res.ok) {
    rules = res.rules
  }
  renderReglas()
  pintarStats()
}

init()
