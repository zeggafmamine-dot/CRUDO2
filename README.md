# CRUDO — v0.1.0 alpha.2

Nuevo repositorio independiente de [CRUDO original](https://github.com/zeggafmamine-dot/CRUDO/tree/develop/v0.3.0). La interfaz activa es exclusivamente el menú principal y la selección/introducción de los ocho escenarios. No se inicia una partida hasta conectar el nuevo mapa.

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

## Siguiente etapa
Nuevo mapa mundial 2D por teselas, inspirado en GOGET, con MapLibre GL JS como candidato. Las fronteras históricas deberán ser capas propias; los yacimientos/ciudades se asignarán por coordenadas. No reutilizar el renderizador Canvas ni el laboratorio 3D del original. No se han importado modelos gráficos, terreno, mapas locales, rutinas de descarga de elevaciones, ni Three.js.
