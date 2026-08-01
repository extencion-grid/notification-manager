# SPEC — Notification Manager

> Categoría: Concentración / Filtros | Complejidad: Media | Versión: 1.0.0

## 1. Resumen ejecutivo

Extensión MV3 que centraliza el control de las notificaciones web del navegador: permite silenciar sitios específicos (blacklist/whitelist), programar "horas de enfoque", definir excepciones urgentes por palabra clave, y registrar las notificaciones bloqueadas en un resumen diario. Todo local, sin backend ni cuenta.

## 2. Objetivos y no-objetivos

**Objetivos**
- Reducir interrupciones filtrando notificaciones por dominio, palabra clave y franja horaria.
- Ofrecer un modo "Enfoque" temporal de bloqueo total activable con un clic.
- Conservar la información: resumen diario de notificaciones perdidas y estadísticas por sitio.

**No-objetivos**
- No es un gestor de notificaciones del sistema operativo (solo notificaciones web del navegador).
- No puede listar ni suprimir notificaciones ya creadas por el sistema (limitación de la API).
- No detecta notificaciones push del service worker de forma fiable (`chrome.webRequest` no expone su contenido).

## 3. Requisitos funcionales

### RF-01 — Reglas de filtrado por dominio — Prioridad: Must
Descripción: en Opciones se gestiona una lista de reglas por dominio con modo `block` o `allow`, palabras clave y programación horaria opcional.
Criterios de aceptación:
- [ ] Una regla `allow` (whitelist) tiene prioridad sobre cualquier regla `block` del mismo dominio.
- [ ] La coincidencia cubre subdominios (ej. `slack.com` cubre `x.slack.com`).
- [ ] Los cambios de reglas se aplican sin recargar la extensión (broadcast al content script).

### RF-02 — Intercepción de notificaciones web — Prioridad: Must
Descripción: un content script que corre en `document_start` parchea `window.Notification` para interceptar cada notificación creada por la página, evaluar las reglas y mostrar o suprimir.
Criterios de aceptación:
- [ ] El parche se instala antes de que el código de la página cree notificaciones.
- [ ] Una notificación bloqueada no muestra ninguna UI en el sistema.
- [ ] La notificación bloqueada queda registrada con título, cuerpo, dominio y hora.
- [ ] Se documenta el límite: solo se interceptan notificaciones vía `window.Notification`, no las push de un service worker.

### RF-03 — Modo Enfoque manual — Prioridad: Must
Descripción: botón en el popup que activa el bloqueo total durante X minutos (presets 25/60/120 o personalizado). Mientras esté activo, solo pasan las excepciones urgentes.
Criterios de aceptación:
- [ ] Al activarlo, el badge muestra el icono de luna y el tiempo restante.
- [ ] Se muestra una notificación de "bienvenida al modo enfoque".
- [ ] Se puede cancelar antes de tiempo desde el popup.
- [ ] El temporizador sobrevive al reinicio del service worker.

### RF-04 — Excepciones por palabra clave urgente — Prioridad: Must
Descripción: palabras clave configuradas (ej. "URGENTE") que siempre muestran la notificación aunque haya un bloqueo o el modo enfoque esté activo.
Criterios de aceptación:
- [ ] La coincidencia es case-insensitive y se busca en el título y el cuerpo.
- [ ] Las keywords tienen prioridad máxima sobre whitelist, blacklist y modo enfoque.

### RF-05 — Programación de bloques de silencio — Prioridad: Should
Descripción: reglas con horario `{days[], start, end}` evaluadas por `chrome.alarms`; ej. "silenciar Slack 9:00–12:00 los días laborables".
Criterios de aceptación:
- [ ] El bloqueo se activa/desactiva automáticamente a la hora configurada aunque el worker esté dormido.
- [ ] El motor re-evalúa los horarios en `onInstalled`, `onStartup` y `onAlarm`.
- [ ] Los cambios de horario se aplican sin recargar la extensión.

### RF-06 — Resumen diario de notificaciones perdidas — Prioridad: Should
Descripción: al final del día (o bajo demanda) se muestra un resumen con las notificaciones bloqueadas.
Criterios de aceptación:
- [ ] El resumen agrupa por dominio y muestra hasta 50 entradas del día.
- [ ] Se envía como notificación del sistema con `chrome.notifications` y es accesible desde el popup (`GET_SUMMARY`).
- [ ] El historial se limpia automáticamente pasada la fecha (retención 7 días).

### RF-07 — Estadísticas diarias por sitio — Prioridad: Should
Descripción: contador de notificaciones (mostradas + bloqueadas) por dominio y día.
Criterios de aceptación:
- [ ] El contador se actualiza con cada notificación interceptada.
- [ ] El popup muestra totales del día; Opciones muestra la serie por dominio.

### RF-08 — Indicador visual de estado — Prioridad: Should
Descripción: badge con icono de luna y colores según modo (normal / enfoque / silenciado por horario); notificación de bienvenida al entrar en enfoque.
Criterios de aceptación:
- [ ] El badge refleja el estado actual en menos de 1s tras un cambio.
- [ ] La notificación de bienvenida se muestra una vez por cada activación del modo enfoque.

### RF-09 — Modo emergencia (solo contactos seleccionados) — Prioridad: Could
Descripción: variante del modo enfoque que solo permite notificaciones cuyo dominio esté en una lista de excepciones.
Criterios de aceptación:
- [ ] Durante el enfoque solo muestran las notificaciones de dominios de la lista de emergencia.
- [ ] Se documenta que la identificación depende del dominio de origen de la notificación.

### RF-10 — Integración con calendario (ICal) — Prioridad: Could
Descripción: importar un archivo `.ics` y activar el modo silencio automáticamente durante reuniones detectadas.
Criterios de aceptación:
- [ ] El parser extrae eventos con `DTSTART`/`DTEND` y maneja recurrencias básicas (`RRULE` semanal).
- [ ] Durante un evento, el modo enfoque se activa solo si el usuario lo habilita.

## 4. Requisitos no funcionales

- **RNF-01 Rendimiento:** la evaluación de reglas en el content script es síncrona y < 1 ms por notificación; el parche no añade latencia perceptible.
- **RNF-02 Privacidad:** los títulos/cuerpos de notificaciones viven solo en `chrome.storage.local`; no se envía nada a ningún servidor.
- **RNF-03 Resiliencia:** el estado de enfoque y el resumen diario sobreviven a reinicios del service worker; las alarmas se re-crean en `onStartup`.
- **RNF-04 Seguridad:** mínimo privilegio; el content script solo lee el título/cuerpo en el momento de la creación y no toca el DOM de la página.
- **RNF-05 Accesibilidad:** popup y opciones navegables con teclado; estados comunicados con texto además de color.

## 5. Casos de uso

- **CU-01:** Dado que estoy en modo Enfoque de 2 horas, cuando llega una notificación de Slack, Gmail o Jira, entonces se suprime y se registra en el resumen diario.
- **CU-02:** Dado que tengo silenciado todo menos la keyword "URGENTE", cuando mi jefe envía un mensaje con asunto "URGENTE", entonces la notificación sí se muestra.
- **CU-03:** Dado que programé "silenciar redes sociales 20:00–22:00", cuando llega una notificación de una red social en esa franja, entonces se bloquea y a las 22:00 se restaura el modo normal.

## 6. UX / UI

- Popup: 3 bloques — estado actual (modo enfoque con countdown, o normal), próximos bloques de silencio activos hoy, y accesos a resumen/estadísticas.
- Badge del toolbar: icono de luna cuando el modo enfoque está activo; color neutro en modo normal.
- Opciones: pestañas "Reglas" (tabla editable: dominio, modo, keywords, horario), "Horario" (vista semanal de bloques), "Estadísticas".
- Notificación de bienvenida al modo enfoque ("Enfoque activo durante 60 min").

## 7. APIs y permisos

| Permiso | Uso |
|---------|-----|
| `notifications` | notificación de bienvenida al enfoque y resumen diario |
| `alarms` | programación de bloques y re-evaluación del estado |
| `storage` | reglas, estado de enfoque, resumen diario, estadísticas |
| `scripting` | re-inyección del parche bajo demanda |
| `host_permissions:<all_urls>` | content script estático que corre en `document_start` en cualquier página |

## 8. Almacenamiento

| Clave | Tipo | Descripción |
|-------|------|-------------|
| `rules` | `Array<{domain, mode:'block'\|'allow', keywords[], schedule:{days[], start, end}}>` | reglas de filtrado |
| `focusState` | `{active, until, reason}` | estado del modo enfoque (restaurable) |
| `summaryDay` | `{date, missed:[{title, body, domain, time}]}` | resumen de bloqueadas del día |
| `stats` | `{daily: {date: {domain: count}}}` | contadores por dominio/día |

## 9. Límites y restricciones

- La API `chrome.notifications` no permite listar ni enumerar las notificaciones existentes del sistema; la única vía fiable de captura es parchear `window.Notification` desde un content script.
- Las notificaciones push generadas por un service worker de terceros (`registration.showNotification`) NO pasan por `window.Notification` y no son interceptables de forma fiable; `chrome.webRequest` tampoco las detecta.
- Si una página reemplaza `window.Notification` después del `document_start`, el parche puede quedar eludido (se ofrece re-inyección periódica opcional).
- El resumen diario retiene 7 días máximo en `storage.local` (limitado por cuota).

## 10. Criterios de aceptación generales

- [ ] Todos los RF `Must` funcionan en Chrome/Edge actualizados.
- [ ] Prueba con Slack/Gmail/redes sociales reales: bloqueo, keywords y enfoque.
- [ ] `npm run lint` sin errores; build limpio.
- [ ] Documentación (SPEC/ARCH/TASKS) actualizada al estado final.
