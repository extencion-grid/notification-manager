# ARCHITECTURE — Notification Manager

> Categoría: Concentración / Filtros | Complejidad: Media | Versión: 1.0.0

## 1. Visión general

El **service worker** es el dueño del estado: reglas, modo enfoque, alarmas de programación y resumen diario. El **content script** estático (`run_at: document_start`) parchea `window.Notification` y decide mostrar/suprimir de forma **síncrona** usando una copia cacheada de las reglas; el SW solo recibe avisos asíncronos para estadísticas y resumen. Popup y Options son clientes de lectura/control del estado del SW.

## 2. Diagrama de componentes (code graph)

```
┌──────────────────────────┐        ┌──────────────────────────┐
│          POPUP            │        │       OPTIONS PAGE        │
│  estado actual (luna)     │        │  tabla de reglas y        │
│  próximos bloques de hoy  │        │  horarios + estadísticas  │
└───────────▲──────────────┘        └─────────────▲────────────┘
            │ runtime.sendMessage                  │ (misma vía)
            │ GET_STATE / SET_MODE /               │
            │ GET_SUMMARY / PAUSE_ALERTS           │
┌───────────┴──────────────────────────────────────┴────────────┐
│                    SERVICE WORKER (background.js)               │
│                                                                 │
│  ┌───────────────┐  ┌───────────────┐  ┌────────────────────┐  │
│  │ rule-matcher  │  │ schedule-     │  │ summary-engine     │  │
│  │ keywords >    │  │ engine        │  │ resumen diario     │  │
│  │ whitelist >   │  │ chrome.alarms │  │ + notif del día    │  │
│  │ blacklist >   │  │ eval bloques  │  │ + retención 7 días │  │
│  │ focus         │  │ + focus       │  └────────────────────┘  │
│  └───────────────┘  │   timeout     │                           │
│                     └───────────────┘   ┌────────────────────┐  │
│  ┌───────────────────────────────────┐  │ notificationBroker │  │
│  │ stats (contador por dominio/día) │  │ bienvenida + alerts │  │
│  └───────────────────────────────────┘  └────────────────────┘  │
└──────────────────────┬─────────────────────────────────────────┘
                       │ RULES_UPDATED (broadcast, tabs.sendMessage)
                       │ scripting.executeScript (re-inyección)
┌──────────────────────▼─────────────────────────────────────────┐
│               CONTENT SCRIPT (notification-patch.js)            │
│  run_at: document_start · parchea window.Notification ·        │
│  decisión síncrona con cache de reglas → SHOW / SUPPRESS +      │
│  NOTIFICATION_INTERCEPTED al SW (fire-and-forget)              │
└─────────────────────────────────────────────────────────────────┘
```

**Comunicación:**
- Popup/Options ↔ SW: `chrome.runtime.sendMessage` (pedido → respuesta).
- SW → Content: broadcast `RULES_UPDATED` con `tabs.sendMessage`; re-inyección opcional con `scripting`.
- Content → SW: `NOTIFICATION_INTERCEPTED` fire-and-forget (estadísticas y resumen).
- SW interno: `chrome.alarms` (programación + re-evaluación), `chrome.notifications` (avisos).

## 3. Estructura de archivos planeada

```text
notification-manager/
├── manifest.json                # MV3, content_scripts run_at document_start
├── src/
│   ├── background/
│   │   ├── background.js        # listeners + enrutado de mensajes
│   │   ├── rule-matcher.js      # evaluación de reglas (pura, testeable)
│   │   ├── schedule-engine.js   # chrome.alarms + bloques horarios
│   │   ├── summary-engine.js    # resumen diario agregado en storage
│   │   └── stats.js             # contadores por dominio/día
│   ├── content/
│   │   └── notification-patch.js  # parche window.Notification + cache de reglas
│   ├── popup/
│   │   ├── popup.html
│   │   ├── popup.css
│   │   └── popup.js
│   ├── options/
│   │   ├── options.html
│   │   ├── options.css
│   │   └── options.js
│   └── shared/
│       ├── messages.js          # constantes de mensajes
│       ├── storage.js           # acceso tipado a chrome.storage
│       └── domain-utils.js      # matching de dominios y subdominios
├── docs/
│   ├── IDEA.md
│   ├── SPEC.md
│   ├── ARCHITECTURE.md
│   └── TASKS.md
└── icons/
    ├── icon16.png / icon32.png / icon48.png / icon128.png
```

## 4. Flujo de datos

1. **Intercepción:** content parchea `Notification` → al crearse, evalúa reglas (cache síncrona) → si pasa, llama al constructor original; si bloquea, suprime y envía `NOTIFICATION_INTERCEPTED` al SW.
2. **Registro:** SW agrega la bloqueada a `summaryDay` y suma 1 en `stats`.
3. **Modo enfoque:** popup envía `SET_MODE {mode:'focus', minutes}` → SW persiste `focusState` (con `until`), crea alarma de fin, muestra la bienvenida y actualiza el badge.
4. **Programación:** `schedule-engine` crea una alarma periódica; en cada disparo re-evalúa las reglas activas y actualiza `focusState`/badge si corresponde.
5. **Resumen diario:** alarma de fin de día agrega `summaryDay` y lo notifica; al siguiente día se reinicia.
6. **Opciones:** `SAVE_RULES` persiste reglas y re-broadcast `RULES_UPDATED` a los content scripts.

## 5. Esquema de almacenamiento

| Clave | Tipo | Ejemplo |
|-------|------|---------|
| `rules` | `Array<{domain:string, mode:'block'\|'allow', keywords:string[], schedule:{days:number[], start:string, end:string}}>` | `[{domain:'slack.com', mode:'block', keywords:['URGENTE'], schedule:{days:[1,2,3,4,5], start:'09:00', end:'12:00'}}]` |
| `focusState` | `{active:boolean, until:number, reason:string}` | `{active:true, until:1690007200, reason:'manual'}` |
| `summaryDay` | `{date:string, missed:Array<{title, body, domain, time}>}` | `{date:'2026-08-01', missed:[{title:'Mensaje', body:'...', domain:'slack.com', time:'10:03'}]}` |
| `stats` | `{daily:{'YYYY-MM-DD':{domain:number}}}` | `{daily:{'2026-08-01':{'slack.com':12, 'gmail.com':3}}}` |

La cache de reglas del content script vive en `chrome.storage.session` (se recarga en cada inyección y se refresca con `RULES_UPDATED`).

## 6. Permisos (Manifest V3)

| Permiso | Justificación |
|---------|---------------|
| `notifications` | notificación de bienvenida al enfoque y resumen diario |
| `alarms` | bloques horarios y re-evaluación periódica (despierta al worker) |
| `storage` | reglas, estado, resumen y estadísticas |
| `scripting` | re-inyección del parche si la página lo elude |
| `host_permissions:<all_urls>` | content script estático que corre en `document_start` en cualquier sitio |

**Nota de seguridad:** `host_permissions:<all_urls>` es el permiso más invasivo y es necesario para que el parche corra en cualquier sitio (sin él no se puede filtrar la mayoría de notificaciones). El content script no lee ni envía el DOM de la página; solo observa las notificaciones creadas.

## 7. Contrato de mensajes

| Tipo | De → Hacia | Payload | Respuesta |
|------|-----------|---------|-----------|
| `GET_STATE` | popup → SW | — | `{mode, focusState, nextBlocks}` |
| `SET_MODE` | popup → SW | `{mode:'focus'\|'normal', minutes?}` | `{ok, until?}` |
| `GET_RULES` | popup/options → SW | — | `{rules}` |
| `SAVE_RULES` | options → SW | `{rules}` | `{ok}` (broadcast `RULES_UPDATED`) |
| `GET_SUMMARY` | popup → SW | — | `{summaryDay}` |
| `PAUSE_ALERTS` | popup → SW | `{minutes}` | `{ok, until}` |
| `DISMISS` | popup → SW | `{type:'welcome'\|'summary'}` | `{ok}` |
| `RULES_UPDATED` | SW → content | `{rules, focusState}` | (fire-and-forget) |
| `NOTIFICATION_INTERCEPTED` | content → SW | `{title, body, domain, time, decision}` | (fire-and-forget) |

## 8. Algoritmos clave

- **`matchDecision(domain, title, body, rules, focusState)`:** evalúa en orden de prioridad: (1) keyword en título/cuerpo (case-insensitive) → `show`; (2) regla `allow` que coincide → `show`; (3) regla `block` que coincide → `suppress`; (4) `focusState.active` → `suppress`; (5) por defecto `show`.
- **`domainMatches(host, rule)`:** compara el host y sus sufijos (`slack.com` cubre `x.slack.com`). Un dominio explícito como `gmail.com` no cubre `mail.google.com` (se documenta).
- **`isBlockActive(rule, now)`:** día de la semana en `days` (ISO, lunes=1) y `start <= hora < end`.
- **`scheduleEngine`:** alarma periódica cada 1 min; re-evalúa todas las reglas, recalcula `focusState` si corresponde y refresca el badge; se re-crea en `onInstalled`/`onStartup`/`onAlarm`.
- **`summaryEngine`:** agrega cada bloqueada al `summaryDay`; alarma de medianoche notifica y reinicia; retención 7 días.
- **`parseICal(ics)` (opcional):** extrae `VEVENT` con `DTSTART`/`DTEND` y recurrencias básicas (`RRULE` FREQ=WEEKLY) para activar el enfoque durante reuniones.

## 9. Componentes UI y estados

| Componente | Estados |
|-----------|---------|
| Popup — modo | `normal` / `focus HH:MM restante` / `silenciado por horario` |
| Popup — próximos bloques | `sin bloques` / `lista de bloques de hoy` |
| Badge | `""` (normal) / icono luna (enfoque) |
| Options — Reglas | fila nueva / fila editando / fila con error de horario |
| Options — Estadísticas | `sin datos` / `totales del día` / `serie por dominio` |

## 10. Decisiones de diseño y riesgos

- **Decisión síncrona en el content script:** el constructor de `Notification` es síncrono y no se puede esperar una respuesta asíncrona del SW. Por eso el content mantiene una **copia cacheada** de `rules` + `focusState` (recibida en `RULES_UPDATED` y en cada inyección) y decide localmente. **Riesgo de desincronización:** mitigado con re-broadcast en cada `SAVE_RULES`/`SET_MODE`.
- **`run_at: document_start` es obligatorio:** si el parche llega tarde, el código de la página puede haber capturado el constructor original y las notificaciones escapan al filtro.
- **Límite de interceptación:** solo se capturan las notificaciones creadas por `window.Notification` en páginas con content script. Las notificaciones push de un SW de terceros o del sistema no se pueden interceptar ni listar; se documenta explícitamente en la tienda y en la UI.
- **`chrome.webRequest` NO sirve para push:** no expone el contenido de las notificaciones; se descarta esa vía para no crear falsas expectativas.
- **Cuota de `storage.local`:** el resumen se trunca a 50 entradas/día y 7 días de retención para no superar la cuota.
- **Parche eludible:** si una página reemplaza `window.Notification` tras el `document_start`, el filtro deja de aplicarse; se ofrece una re-inyección periódica opcional con `scripting`.
