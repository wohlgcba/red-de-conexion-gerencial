---
name: animaciones-red
description: Reglas de movimiento y animación de la Red Gerencial (React + CSS). Usar antes de agregar o cambiar animaciones, transiciones, toasts, esqueletos de carga, contadores animados o efectos hover en cualquier pantalla del proyecto.
---

# Animaciones de la Red Gerencial

El movimiento acompaña una acción o un cambio de estado; nunca decora por sí solo. Es breve, sutil y siempre se desactiva con `prefers-reduced-motion`.

## Qué usar para cada caso

| Caso | Herramienta | Dónde ya se usa |
| --- | --- | --- |
| Listas o grillas que se filtran, ordenan o paginan | `useAutoAnimate` de `@formkit/auto-animate/react`, con `{ duration: 220, easing: 'ease-out' }` | `DirectoryPage`, `NewslettersPage` |
| Números que cambian (KPIs, totales) | `<NumberFlow value={n} locales="es-AR" />` de `@number-flow/react` | Total del Directorio |
| Avisos de resultado de una acción | `toast.success/error/loading` de `sonner`; con "Deshacer" usar `action` | Baja de integrantes, Mis publicaciones, Administración |
| Cambio de sección | Clase `.route-enter` (keyframe `rcg-rise`) sobre la sección activa. La prop `viewTransition` de React Router no tiene efecto con `BrowserRouter`. | `AppShell` |
| Entrada de modales, menús, avisos | Keyframes `rcg-pop`, `rcg-rise`, `rcg-fade`, `rcg-slide-right` en `src/index.css` | `.directory-modal`, panel de filtros |
| Carga | `<PageLoading label="…" />` o clases `.skeleton` (shimmer `rcg-shimmer`) | Suspense de rutas y editor |

No agregar otra librería de animación sin una necesidad que estas no cubran. Motion (`motion/react`) queda reservada para animaciones de salida o gestos complejos.

## Reglas

1. **Duraciones y curvas**: usar los tokens de `:root` en `src/index.css`: `--motion-fast` (150 ms, hover y color), `--motion-base` (220 ms, la mayoría), `--motion-slow` (320 ms, modales y paneles) y `--ease-out`. Nada supera 400 ms.
2. **Movimiento reducido**: toda animación CSS nueva se agrega también al bloque `@media (prefers-reduced-motion: reduce)` del final de `src/index.css`. En JS, usar `prefersReducedMotion()` o `scrollToElement()` de `src/utils/motion.ts`. AutoAnimate y NumberFlow ya respetan la preferencia.
3. **Solo `transform` y `opacity`** para animar; no animar `width`, `height`, `top` ni `box-shadow` en bucle.
4. **Especificidad**: los CSS de componentes se cargan después de `index.css`. Si una regla global de movimiento no se aplica, anteponer el contenedor (por ejemplo `.directory-people-grid .directory-person-card:hover`).
5. **Accesibilidad**: un toast no reemplaza un error de formulario (`role="alert"` junto al campo). Al eliminar un elemento con foco, devolver el foco a un control estable (por ejemplo, el buscador).
6. **Colores**: en estilos nuevos usar los tokens de color de `:root` (`--ink`, `--blue`, `--muted`, `--line`, `--tint`, `--danger`, etc.) en lugar de hexadecimales sueltos.

## Verificación

Después de cambiar animaciones: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, y revisar la pantalla con el sistema en "reducir movimiento" activado.
