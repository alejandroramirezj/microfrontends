# Reglas de Diseño y Arquitectura de Microfrontends

Sigue siempre estas reglas al crear o modificar cualquier microfrontend en este repositorio:

## 1. Diseño UI (Objeto primero, cero AI slop)
- **El contenido manda**: en microfrontends visuales (libros, cromos, fotos, figuras 3D), el objeto debe ocupar **casi el 100% de la tarjeta `4:5`** sin márgenes muertos ni zonas vacías.
- **Cero títulos/subtítulos innecesarios**: si el objeto ya habla por sí solo (portada de libro, cromo, etc.), **no añadas** pies de foto con títulos, contadores de páginas ni categorías que roben espacio.
- **Sin datos repetidos ni badges decorativos**: nada de pills flotantes arriba con el nombre de la app, nada de iconos `Sparkles`, nada de degradados recargados.
- **Controles mínimos flotantes**: botones compactos (`h-9`, `rounded-full`, `bg-white text-black` o `bg-black/65 backdrop-blur-md border border-white/15`) en la parte inferior.
- **Cero scroll incómodo dentro de la tarjeta `4:5`**: si un microfrontend tiene vista ampliada (receta completa, libro a doble página), usa un **`<dialog>` nativo (`showModal()`) en Top Layer** para que funcione incluso embebido en webs externas.
- **Estética del Hub (`apps/pages-shell`)**: fondo `#000000`, tarjetas `#1a1a1a`, `rounded-[20px]`, borde fino `1px solid rgba(255,255,255,0.10)` en overlay, cero sombras, tipografía `Inter`, rejilla masonry de 4 columnas con `20px` de separación.

## 2. Arquitectura Técnica (Cero iframes)
- **Web Components + Shadow DOM + Dynamic ES Modules**: cada microfrontend vive en `apps/<nombre>/` y compila un `dist/widget.js` servido por su Cloudflare Worker con `Access-Control-Allow-Origin: *` y `X-Content-Type-Options: nosniff`.
- **Tailwind v4 en Shadow DOM**:
  - Sube siempre las reglas `@property` al `<head>` en `widget.tsx` (`hoistPropertyRules`) para que funcione en webs externas sin Tailwind.
  - Para degradados dentro de Shadow DOM, usa `style={{ background: "linear-gradient(...)" }}` en vez de `from-*`/`to-*` si necesitas máxima compatibilidad.
- **Atributos dinámicos**: soporta atributos útiles en `<mfe-widget name="..." ...>` para poder conectarlo con inputs, MCPs y el Playground (`EmbedCodeCard.tsx`).
- **Seguridad**: consultas D1 siempre con prepared statements (`.bind()`), prefijos públicos estrictos en R2, sin `innerHTML` con datos dinámicos.
- **Assets**: reutiliza `https://media.alerami.com/...` (R2 `alerami-media`) cuando ya existan antes de duplicar archivos.
