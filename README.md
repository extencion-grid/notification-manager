# Notification Manager

Extensión de Chrome (Manifest V3) — *Centraliza el control de las notificaciones web: reglas por dominio, keywords urgentes, programación horaria y modo enfoque.*

- **Versión:** 1.0.0
- **Permisos:** `notifications`, `alarms`, `storage`, `scripting`
- **Host permissions:** `<all_urls>`

## Características

- **Reglas de filtrado por dominio**: decide qué sitios pueden notificarte.
- **Intercepción de notificaciones web**: bloquea o deja pasar según reglas.
- **Modo Enfoque manual**: silencio total hasta que lo desactives.
- **Excepciones por palabra clave urgente**: las notificaciones con keywords importantes siempre pasan.
- **Programación de bloques de silencio**: horarios sin notificaciones.
- **Resumen diario de notificaciones perdidas**.
- **Estadísticas diarias por sitio**: qué sitios te notifican más.
- **Indicador visual de estado** en el icono.
- **Modo emergencia** (solo contactos seleccionados).
- **Integración con calendario (iCal)** (opcional).

## Instalación

1. Abre `chrome://extensions`
2. Activa el "Modo de desarrollador"
3. Pulsa "Cargar descomprimida" y selecciona esta carpeta

## Stack

Manifest V3, JavaScript ES2022 (módulos), sin frameworks.

## Documentación

[Idea](IDEA.md) · [Especificación](SPEC.md) · [Arquitectura](ARCHITECTURE.md) · [Tareas](TASKS.md)
