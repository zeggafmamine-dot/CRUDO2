# CRUDO — v0.1.0 alpha.9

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
CesiumJS 1.147 en SCENE3D. La capa por defecto CRUDO pinta teselas a demanda de 256 px con datos de elevación Mapzen/Tilezen (Terrarium, AWS Open Data) y una paleta propia de tierra, roca, vegetación, arena, nieve y océanos. El sombreado se calcula de pendientes del DEM; las zonas climáticas y texturas son aproximaciones artísticas, no coberturas verificadas. No se dibujan fronteras. Natural Earth II cubre los polos y sirve de fondo si faltan teselas. NASA es opcional, nunca la capa inicial. Máximo z13 para controlar memoria y solicitudes; no hay geometría de relieve ni detalle real a escala de edificios. Los datos se descargan al navegar; no requiere token ion. Créditos: https://registry.opendata.aws/terrain-tiles/ y https://github.com/tilezen/joerd/blob/master/docs/attribution.md ; Natural Earth: https://www.naturalearthdata.com/about/terms-of-use/ .

### Corrección de agua (alpha.6)
Máscara independiente Natural Earth 1:10m de tierra y lagos, versión 5.1.2 (dominio público), rasterizada por tesela. El DEM solo aporta relieve y profundidad: en zoom >10 se conserva la batimetría del padre z10 (caché de 96); si falta, el agua sigue siendo azul. La máscara es generalizada y no representa todos los ríos ni pequeñas islas a escala de construcción. Si no carga, las teselas fallan de forma explícita y se mantiene la capa Natural Earth de respaldo; no se vuelve a inferir agua por altitud. Fuentes: https://www.naturalearthdata.com/downloads/10m-physical-vectors/ .

### Rendimiento (alpha.7)
Zoom nativo moderado (factor 2, movimiento máximo por fotograma 0.04, inercia 0.18); botones animados con requestAnimationFrame y acumulación limitada. Pintura de teselas, máscara de agua y batimetría en Web Worker con OffscreenCanvas; máximo cuatro trabajos por proveedor, uno en el modo de compatibilidad. Se priorizan teselas padre, se evita precargar hermanos y se amplía la caché del globo. No se modifica la resolución de pantalla durante el zoom. Se mantiene la máscara de agua, el nivel máximo 13 y la calidad de las teselas.

### Caché de texturas (alpha.8)
Antes de descargar o dibujar una tesela, se busca el PNG final en una caché RAM LRU de 500 entradas y en IndexedDB, con límite de 2 GiB de archivos comprimidos (sujeto a cuota del navegador). La codificación PNG sin pérdida se realiza en el trabajador cuando es compatible; las teselas recuperadas solo se decodifican. Las escrituras persistentes son asíncronas. La clave incluye versión del renderizado, zoom y coordenadas; los trabajos duplicados se aplazan. La caché permanece entre partidas y reinicios salvo borrado o expulsión por el navegador. Si falla el almacenamiento, el juego sigue funcionando. No se guardan las teselas que usan una profundidad provisional por fallo de red. No cambia la resolución ni la velocidad de zoom.

### Recuperación de teselas (alpha.9)
Si falla la tesela exacta, se reintenta y se busca un padre disponible hasta tres niveles por encima; no se persiste el detalle provisional. Se intenta el modo compatible si el worker falla. El acceso a IndexedDB tiene un límite de espera de 1,5 s. Se conserva la máscara de agua, la caché y el zoom. Los errores reales se registran con coordenadas y causa en consola; el aviso de respaldo se muestra tras agotarse los reintentos. Las teselas padre recortadas pueden mostrar menor detalle temporalmente.
