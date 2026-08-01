let cacheReglas = []
let cacheFocus = null

function normalizarDominio(host) {
  return (host || "").toLowerCase().replace(/^\./, "")
}

function domainMatches(host, regla) {
  const h = normalizarDominio(host)
  const r = normalizarDominio(regla)
  if (!h || !r) return false
  return h === r || h.endsWith(`.${r}`)
}

function coincideKeyword(titulo, cuerpo, keywords) {
  if (!Array.isArray(keywords) || keywords.length === 0) return false
  const texto = `${titulo || ""} ${cuerpo || ""}`.toLowerCase()
  return keywords.some((k) => k && texto.includes(k.toLowerCase()))
}

function isBlockActive(regla, ahora) {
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

function matchDecision(dominio, titulo, cuerpo, reglas, focusState, ahora) {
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

function enviar(entry) {
  chrome.runtime.sendMessage({
    type: "NOTIFICATION_INTERCEPTED",
    title: entry.title,
    body: entry.body,
    domain: entry.domain,
    time: entry.time,
    decision: entry.decision,
  }).catch(() => {})
}

if (!self.__NOTIFICATION_MANAGER_PATCH__) {
  self.__NOTIFICATION_MANAGER_PATCH__ = true

  chrome.storage.session.get(["contentCache"]).then((res) => {
    const cache = res.contentCache
    if (cache) {
      cacheReglas = Array.isArray(cache.rules) ? cache.rules : []
      cacheFocus = cache.focusState || null
    }
  })

  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === "RULES_UPDATED") {
      cacheReglas = Array.isArray(message.rules) ? message.rules : []
      cacheFocus = message.focusState || null
    }
  })

  const NotificationOriginal = window.Notification
  if (NotificationOriginal) {
    const NotificationInterceptada = function (titulo, opciones) {
      const cuerpo = opciones && opciones.body ? opciones.body : ""
      const dominio = location.hostname || ""
      const decision = matchDecision(dominio, titulo, cuerpo, cacheReglas, cacheFocus, new Date())
      if (decision === "show") {
        const notificacion = new NotificationOriginal(titulo, opciones)
        enviar({ title: titulo, body: cuerpo, domain: dominio, time: Date.now(), decision: "show" })
        return notificacion
      }
      enviar({ title: titulo, body: cuerpo, domain: dominio, time: Date.now(), decision: "suppress" })
      return { close() {} }
    }
    NotificationInterceptada.prototype = NotificationOriginal.prototype
    Object.defineProperty(NotificationInterceptada, "permission", {
      configurable: true,
      get: () => NotificationOriginal.permission,
    })
    NotificationInterceptada.requestPermission = function (...args) {
      return NotificationOriginal.requestPermission(...args)
    }
    NotificationInterceptada.maxActions = NotificationOriginal.maxActions
    window.Notification = NotificationInterceptada
  }
}
