# Notification Manager

> **Categoría:** Concentración / Filtros  
> **Complejidad:** Media  
> **Inspiración:** StayFocusd, LeechBlock, Minimal

---

## Problema

Las notificaciones del navegador (slack, gmail, calendario, etc.) interrumpen constantemente el trabajo. Desactivarlas todas no es viable porque hay notificaciones importantes. No hay control granular por sitio y horario.

## Solución

Extensión central de control de notificaciones: silencia sitios específicos, programa "horas de enfoque", permite excepciones urgentes y muestra un resumen de notificaciones perdidas.

## Usuarios objetivo

- Trabajadores remotos con múltiples herramientas de comunicación
- Desarrolladores en flow state
- Estudiantes que necesitan concentración
- Cualquiera que use "Do Not Disturb"

## Funcionalidades clave

- **Whitelist/blacklist** de notificaciones por dominio
- **Programación**: "Silenciar Slack de 9-12 todos los días"
- **Modo "Enfoque"**: bloquea todas las notificaciones por X minutos
- **Resumen diario**: lista de notificaciones perdidas durante el silencio
- **Excepciones**: palabras clave en el título que siempre pasan (ej: "URGENTE")
- **Modo "emergencia"**: permite notificaciones solo de contactos seleccionados (vía API)
- **Estadísticas**: cuántas notificaciones recibes por día/sitio
- **Integración con calendario**: detecta reuniones y activa modo silencio automáticamente

## Stack técnico

- `chrome.notifications` API (crear, listar, eliminar notificaciones)
- `chrome.alarms` para programación
- `chrome.storage.sync` para reglas y configuración
- `chrome.webRequest` opcional para detectar ciertos tipos de notificaciones push
- `content_script` para modificar `Notification` API en páginas específicas

## UX

- Popup: estado actual (Enfoque / Normal) + próximos bloques de silencio
- Badge muestra si el modo enfoque está activo (icono de luna)
- Página de opciones con tabla de reglas y horarios
- Notificación de "bienvenida al modo enfoque"

## Monetización

- **Gratis**: blacklist + modo enfoque manual
- **Pro ($3/mes)**: programación avanzada, resumen diario, integración con calendario, estadísticas

## Casos de uso

1. **Dev**: modo enfoque 2h → sin notificaciones de Slack, email, Jira
2. **Manager**: silencia todo excepto "URGENTE" en el título del jefe
3. **Estudiante**: bloquea notificaciones de redes sociales en horario de estudio
