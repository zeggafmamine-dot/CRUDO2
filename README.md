# CRUDO — v0.1.0 alpha.4

Nuevo repositorio independiente de [CRUDO original](https://github.com/zeggafmamine-dot/CRUDO/tree/develop/v0.3.0). La interfaz activa incluye menú principal, ocho escenarios y globo terrestre CesiumJS en 3D. La fecha inicial se muestra pausada; la simulación todavía no está conectada al mapa.

## Desarrollo
- Node >=22.12; `npm ci`, `npm run dev`, `npm test`, `npm run build`.
- El menú también funciona como sitio estático en GitHub Pages (main, raíz).
- `menu/scenarios.js` es la copia JavaScript del catálogo TypeScript original para permitir Pages sin compilación. `npm run build` usa Vite con rutas relativas.

## Organización
- `src/scenarios`, `src/history`, `src/industry`, `src/geography`: catálogos, datos y asignación histórica de territorios. El índice geográfico conserva una proyección interna para búsquedas, no un motor de visualización.
- `src/simulation`, `src/economy`, `src/transport`: reloj, ciudades, sede, estado y simulación industrial.
- `src/construction`: reglas de edificios, producción, geología, carreteras y redes de tuberías. `site-geometry.ts` representa un plano provisional de 3072 m con cuadrícula de 4 m para probar las reglas, sin mapas ni relieve.
- `src/saves`, `src/database`, `supabase/drafts`: almacenamiento local y adaptador/esquema de nube heredados, no activados. No ejecutar SQL sin revisión ni compartir claves privadas.
- `tests`: pruebas de lógica conservadas y adaptadas; las pruebas de renderizado, terreno y navegador antiguas no se trasladan.
- `docs/ORIGINAL_DATA_CREDITS.md`: atribuciones heredadas; revisar licencias antes de distribuir.

## Mapa mundial
CesiumJS 1.147, CDN oficial, cargado bajo demanda. Globo elipsoidal WGS84 en SCENE3D, imágenes NASA GIBS Blue Marble (hasta nivel 8) sobre Natural Earth II cuando está disponible para cubrir los polos. No usa token Cesium ion, relieve 3D ni fronteras modernas. Coordenadas seleccionables, zoom, rotación y cambio de inclinación; botón Mundo para encuadrar todo el planeta. Requiere conexión a internet; la resolución de imágenes no basta para construir a escala de metros. Futuras teselas propias y capas de construcción se conectarán al motor sin reintroducir los mapas locales antiguos.
