# TASKS — Notification Manager

> Versión: 1.0.0 | Esfuerzo estimado total: M

## Fases de implementación

### Fase 0 — Setup
Scaffold MV3 + content script estático + linter.

### Fase 1 — Core (MVP)
Parche de `window.Notification`, matcher de reglas, modo enfoque manual, popup de estado. Define el valor principal sin programación horaria.

### Fase 2 — Feature set completo
Programación horaria, resumen diario, estadísticas, badge y notificación de bienvenida.

### Fase 3 — Pulido
Edge cases, integración ICal, modo emergencia, accesibilidad y pruebas manuales.

### Fase 4 — Publicación
Empaquetado y textos de tienda (incluida la nota de límites de interceptación).

## Detalle de tareas

### Fase 0 — Setup

**F0-T1 — Scaffold MV3** — Esfuerzo: S
- Descripción: `manifest.json` con `content_scripts` en `run_at: document_start`, estructura `src/`, iconos placeholder.
- Dependencias: —
- Criterios de aceptación: la extensión carga sin errores; el content script se inyecta en cualquier página.

**F0-T2 — Linter + scripts** — Esfuerzo: S
- Descripción: ESLint base y scripts `npm run lint` / `npm run build`.
- Dependencias: F0-T1
- Criterios de aceptación: `npm run lint` pasa sin errores.

### Fase 1 — Core

**F1-T1 — `shared/messages.js` + `shared/storage.js`** — Esfuerzo: S
- Descripción: constantes de mensajes y acceso tipado a `rules`, `focusState`, `summaryDay`, `stats`.
- Dependencias: F0-T1
- Criterios de aceptación: defaults correctos; lectura/escritura verificada.

**F1-T2 — `rule-matcher.js`** — Esfuerzo: M
- Descripción: `matchDecision` y `domainMatches` puros (testeables sin DOM).
- Dependencias: F1-T1
- Criterios de aceptación: test unitario de prioridad keyword > allow > block > focus; coincidencia de subdominios.

**F1-T3 — Content patch `window.Notification`** — Esfuerzo: L
- Descripción: parche en `document_start`, cache de reglas, decisión síncrona y envío de `NOTIFICATION_INTERCEPTED`.
- Dependencias: F1-T1, F1-T2
- Criterios de aceptación: una notificación de la página se suprime o muestra según reglas; la bloqueada llega al SW.

**F1-T4 — Modo enfoque manual** — Esfuerzo: M
- Descripción: `SET_MODE`, persistencia de `focusState`, alarma de fin, notificación de bienvenida y badge.
- Dependencias: F1-T2, F1-T3
- Criterios de aceptación: al activar 25 min, todo se bloquea salvo keywords; el estado sobrevive a reinicios del worker.

**F1-T5 — Popup: estado + enfoque** — Esfuerzo: M
- Descripción: UI del estado actual, botón activar/cancelar enfoque y lista de próximos bloques (vacía en MVP).
- Dependencias: F1-T4
- Criterios de aceptación: el popup refleja modo y countdown; activar/cancelar funciona.

**F1-T6 — Opciones: tabla de reglas CRUD** — Esfuerzo: M
- Descripción: tabla editable (dominio, modo, keywords) y `SAVE_RULES` con broadcast `RULES_UPDATED`.
- Dependencias: F1-T1, F1-T3
- Criterios de aceptación: guardar una regla afecta a la intercepción sin recargar la extensión.

### Fase 2 — Feature set completo

**F2-T1 — Programación horaria (`schedule-engine`)** — Esfuerzo: L
- Descripción: bloques `{days, start, end}` con `chrome.alarms`; re-evaluación en `onInstalled`/`onStartup`/`onAlarm`.
- Dependencias: F1-T2
- Criterios de aceptación: un bloque configurado se activa/desactiva en hora aunque el worker esté dormido.

**F2-T2 — Resumen diario (`summary-engine`)** — Esfuerzo: M
- Descripción: agregación de bloqueadas en `summaryDay`, notificación de resumen al final del día y retención 7 días.
- Dependencias: F1-T3
- Criterios de aceptación: el resumen del día lista las bloqueadas con título/dominio/hora.

**F2-T3 — Estadísticas (`stats`)** — Esfuerzo: M
- Descripción: contadores por dominio/día y bloque en Opciones con serie diaria.
- Dependencias: F1-T3
- Criterios de aceptación: los totales del día en el popup coinciden con las notificaciones interceptadas.

**F2-T4 — Badge y notificación de bienvenida** — Esfuerzo: S
- Descripción: badge de luna en enfoque y notificación al entrar/salir del enfoque.
- Dependencias: F1-T4
- Criterios de aceptación: el badge refleja el estado en < 1s y se limpia al salir del enfoque.

### Fase 3 — Pulido

**F3-T1 — Edge cases** — Esfuerzo: M
- Descripción: sitios que reemplazan `window.Notification` (re-inyección), iframes, extensiones de terceros y cuota de storage llena.
- Dependencias: F2-*
- Criterios de aceptación: ningún caso deja la extensión rota; los límites se muestran al usuario.

**F3-T2 — Integración ICal (opcional)** — Esfuerzo: L
- Descripción: parser `.ics` y activación del enfoque durante reuniones.
- Dependencias: F1-T4
- Criterios de aceptación: un `.ics` de ejemplo activa el enfoque en los horarios de los eventos.

**F3-T3 — Modo emergencia (opcional)** — Esfuerzo: M
- Descripción: lista de dominios permitidos durante el enfoque.
- Dependencias: F1-T2, F1-T4
- Criterios de aceptación: durante el enfoque solo muestran las notificaciones de dominios de la lista.

**F3-T4 — Accesibilidad + pruebas manuales** — Esfuerzo: M
- Descripción: navegación por teclado, `aria-label` y checklist de CU-01/02/03.
- Dependencias: F3-T1
- Criterios de aceptación: popup/options operables con teclado; checklist en verde en Chrome y Edge.

### Fase 4 — Publicación

**F4-T1 — Build y empaquetado** — Esfuerzo: S
- Descripción: build final, revisión de permisos y `.zip`.
- Dependencias: F3-*
- Criterios de aceptación: `.zip` con `manifest.json` en la raíz, sin archivos de desarrollo.

**F4-T2 — Textos de tienda** — Esfuerzo: S
- Descripción: descripción y nota explícita de que solo se filtran notificaciones `window.Notification` (no push del sistema).
- Dependencias: F4-T1
- Criterios de aceptación: texto listo para Chrome Web Store con política de privacidad local.

## Grafo de dependencias (orden recomendado)

```
F0-T1 ─► F0-T2
F0-T1 ─► F1-T1 ─► F1-T2 ─► F1-T3 ─► F1-T4 ─► F1-T5
F1-T1 ─► F1-T6
F1-T2 ─► F2-T1
F1-T3 ─► F2-T2 ─► F2-T3
F1-T4 ─► F2-T4
F2-* ─► F3-T1 ─► F3-T4
F1-T4 ─► F3-T2
F1-T2 ─► F3-T3
F3-* ─► F4-T1 ─► F4-T2
```

**Camino crítico:** F0-T1 → F1-T1 → F1-T2 → F1-T3 → F1-T4 → F1-T5 → F3-T1 → F4-T1.

## Definición de Done

- [ ] Todos los RF `Must` implementados y verificados (CU-01 a CU-03).
- [ ] `npm run lint` sin errores.
- [ ] Prueba manual con Slack/Gmail/redes sociales reales completada.
- [ ] SPEC, ARCHITECTURE y TASKS actualizados al estado final del código.
