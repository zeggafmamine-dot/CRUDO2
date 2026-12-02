import {CrudoTerrainImagery} from './terrain-imagery.js';
// Cesium is loaded only when entering the world. No ion token or paid terrain.
const BASE='https://cesium.com/downloads/cesiumjs/releases/1.147/Build/Cesium/';
const el=id=>document.getElementById(id);
let enginePromise=null, viewer=null, clickHandler=null, generation=0, layerRevision=0, marker=null;
let zoomFrame=0, zoomCredit=0, zoomLast=0;
const controls=['worldPlus','worldMinus','worldReset','worldImagery'];
function setControls(enabled){for(const id of controls)el(id).disabled=!enabled;}
function status(value){el('worldStatus').textContent=value;}
function loadEngine(){
 if(globalThis.Cesium)return Promise.resolve(globalThis.Cesium);
 if(enginePromise)return enginePromise;
 globalThis.CESIUM_BASE_URL=BASE;
 if(!document.getElementById('cesiumStyles')){
  const link=document.createElement('link');link.id='cesiumStyles';link.rel='stylesheet';link.href=BASE+'Widgets/widgets.css';document.head.append(link);
 }
 enginePromise=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src=BASE+'Cesium.js';script.async=true;
  const timer=setTimeout(()=>{script.remove();reject(new Error('Tiempo de conexión agotado'));},30000);
  script.onload=()=>{clearTimeout(timer);globalThis.Cesium?resolve(globalThis.Cesium):reject(new Error('Cesium no disponible'));};
  script.onerror=()=>{clearTimeout(timer);script.remove();reject(new Error('No se pudo descargar CesiumJS'));};
  document.head.append(script);
 }).catch(error=>{enginePromise=null;throw error;});
 return enginePromise;
}
// Fit the entire globe, including on narrow screens.
function reset(C){
 stopZoom();
 if(!viewer)return;
 const camera=viewer.camera, f=camera.frustum;
 const vertical=f.fovy||Math.PI/3, aspect=viewer.scene.canvas.clientWidth/Math.max(1,viewer.scene.canvas.clientHeight);
 const horizontal=2*Math.atan(Math.tan(vertical/2)*aspect);
 const half=Math.min(vertical,horizontal)/2;
 const radius=viewer.scene.globe.ellipsoid.maximumRadius;
 const altitude=Math.max(15000000,radius/Math.sin(Math.max(.10,half)*.88)-radius);
 camera.setView({destination:C.Cartesian3.fromDegrees(10,20,altitude),orientation:{heading:0,pitch:-Math.PI/2,roll:0}});
 viewer.scene.requestRender();
}
async function imagery(C,kind,id){
 const revision=++layerRevision, current=viewer;
 if(!current)return;
 status('Cargando mapa base…');
 let provider;
 if(kind==='crudo'){
  provider=new CrudoTerrainImagery(C);
 }else if(kind==='photo'){
  provider=new C.UrlTemplateImageryProvider({url:'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_NextGeneration/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg',tilingScheme:new C.WebMercatorTilingScheme(),maximumLevel:8,credit:'NASA Earth Observatory · Blue Marble Next Generation / NASA GIBS'});
 }else{
  provider=await C.TileMapServiceImageryProvider.fromUrl(C.buildModuleUrl('Assets/Textures/NaturalEarthII'),{credit:'Natural Earth II · CesiumJS'});
 }
 if(id!==generation||revision!==layerRevision||current!==viewer)return;
 let polarBase=null;
 if(kind==='photo'||kind==='crudo'){
  try{polarBase=await C.TileMapServiceImageryProvider.fromUrl(C.buildModuleUrl('Assets/Textures/NaturalEarthII'),{credit:'Natural Earth II · CesiumJS'});}catch(_error){/* NASA imagery can still be displayed. */}
 }
 if(id!==generation||revision!==layerRevision||current!==viewer)return;
 current.imageryLayers.removeAll();
 if(polarBase)current.imageryLayers.addImageryProvider(polarBase);
 current.imageryLayers.addImageryProvider(provider);
 let errors=0, lastError='';
 const failed=new Set();
 const normalStatus=kind==='crudo'?'CRUDO · terreno dibujado y relieve sombreado':kind==='photo'?'Globo terrestre · NASA Blue Marble':'Globo terrestre · Natural Earth II';
 if(kind==='crudo')provider.onTileReady=(recovered,x,y,z)=>{
  if(id!==generation||revision!==layerRevision||current!==viewer)return;
  failed.delete(z+'/'+x+'/'+y);
  if(failed.size===0){status(normalStatus);el('worldStatus').title='';el('worldRetry').hidden=true;}
 };
 provider.errorEvent.addEventListener(error=>{
  if(id!==generation||revision!==layerRevision||current!==viewer)return;
  lastError=error.error?.message||error.message||'Error de conexión';
  console.warn('CRUDO: error cartográfico',error.x,error.y,error.level,lastError);
  if(kind==='crudo'&&error.timesRetried<1){error.retry=true;return;}
  if(kind==='crudo')failed.add(error.level+'/'+error.x+'/'+error.y);
  if(++errors===3&&kind==='photo'){
   el('worldImagery').value='natural';
   imagery(C,'natural',id).catch(e=>{status('No se pudo cargar el mapa: '+e.message);el('worldRetry').hidden=false;});
  }else if((kind==='crudo'&&failed.size>=3)||(kind!=='crudo'&&errors===3)){status(kind==='crudo'?'Detalle no disponible · se conserva el mapa base':'Error en las teselas. Revisa la conexión.');el('worldStatus').title=lastError;el('worldRetry').hidden=false;}
 });
 status(normalStatus);el('worldStatus').title='';
 current.scene.requestRender();
}
function stopZoom(){if(zoomFrame)cancelAnimationFrame(zoomFrame);zoomFrame=0;zoomCredit=0;zoomLast=0;}
function zoom(inward){
 if(!viewer)return;
 zoomCredit=Math.max(-.24,Math.min(.24,zoomCredit+(inward ? .10 : -.10)));
 if(zoomFrame)return;
 zoomLast=performance.now();
 function step(now){
  zoomFrame=0;if(!viewer){stopZoom();return;}
  const dt=Math.min(32,Math.max(1,now-zoomLast));zoomLast=now;
  const fraction=Math.sign(zoomCredit)*Math.min(Math.abs(zoomCredit),dt*.0007);
  const camera=viewer.camera,ctrl=viewer.scene.screenSpaceCameraController;
  const h=Math.max(0,camera.positionCartographic.height);
  const room=fraction>0?h-ctrl.minimumZoomDistance:ctrl.maximumZoomDistance-h;
  const amount=Math.max(0,Math.min(room,h*Math.abs(fraction)));
  if(amount>0){if(fraction>0)camera.zoomIn(amount);else camera.zoomOut(amount);}
  zoomCredit-=fraction;viewer.scene.requestRender();
  if(Math.abs(zoomCredit)>.0001&&amount>0)zoomFrame=requestAnimationFrame(step);
  else stopZoom();
 }
 zoomFrame=requestAnimationFrame(step);
}
export function closeWorld(){
 stopZoom();++generation;++layerRevision;setControls(false);marker=null;
 if(clickHandler){clickHandler.destroy();clickHandler=null;}
 if(viewer){viewer.destroy();viewer=null;}
 el('cesiumHost').replaceChildren();
 el('worldRetry').hidden=true;el('worldPosition').textContent='Arrastra para girar el globo · rueda para zoom · clic para seleccionar coordenadas.';
}
export async function openWorld(){
 closeWorld();const id=generation;
 status('Cargando CesiumJS…');el('worldRetry').hidden=true;
 try{
  const C=await loadEngine();if(id!==generation)return;
  viewer=new C.Viewer('cesiumHost',{sceneMode:C.SceneMode.SCENE3D,scene3DOnly:true,baseLayer:false,baseLayerPicker:false,geocoder:false,homeButton:false,sceneModePicker:false,navigationHelpButton:false,animation:false,timeline:false,fullscreenButton:false,infoBox:false,selectionIndicator:false,shouldAnimate:false,requestRenderMode:true,maximumRenderTimeChange:Infinity,terrainProvider:new C.EllipsoidTerrainProvider()});
  viewer.scene.globe.baseColor=C.Color.fromCssColorString('#34454e');
  viewer.scene.screenSpaceCameraController.minimumZoomDistance=20;
  viewer.scene.screenSpaceCameraController.maximumZoomDistance=80000000;
  viewer.scene.screenSpaceCameraController.enableTilt=true;
  viewer.scene.screenSpaceCameraController.enableRotate=true;
  viewer.scene.screenSpaceCameraController.inertiaSpin=.75;
  viewer.scene.screenSpaceCameraController.inertiaZoom=.18;
  viewer.scene.screenSpaceCameraController.zoomFactor=2;
  viewer.scene.screenSpaceCameraController.maximumMovementRatio=.04;
  viewer.scene.globe.enableLighting=false;
  if(viewer.scene.skyAtmosphere)viewer.scene.skyAtmosphere.show=true;
  if(viewer.scene.sun)viewer.scene.sun.show=false;
  if(viewer.scene.moon)viewer.scene.moon.show=false;
  viewer.scene.globe.tileCacheSize=320;
  viewer.scene.globe.loadingDescendantLimit=8;
  viewer.scene.globe.preloadAncestors=true;
  viewer.scene.globe.preloadSiblings=false;
  viewer.scene.globe.maximumScreenSpaceError=2;
  viewer.scene.canvas.addEventListener('wheel',stopZoom,{passive:true});
  viewer.useBrowserRecommendedResolution=true;
  viewer.scene.backgroundColor=C.Color.fromCssColorString('#101215');
  viewer.scene.renderError.addEventListener((_scene,error)=>{if(id===generation){status('Error de renderizado: '+error.message);el('worldRetry').hidden=false;}});
  reset(C);
  clickHandler=new C.ScreenSpaceEventHandler(viewer.scene.canvas);
  clickHandler.setInputAction(({position})=>{
   const ray=viewer.camera.getPickRay(position);
   const cartesian=ray?viewer.scene.globe.pick(ray,viewer.scene):undefined;
   if(!cartesian)return;
   const point=C.Cartographic.fromCartesian(cartesian),lon=C.Math.toDegrees(point.longitude),lat=C.Math.toDegrees(point.latitude);
   el('worldPosition').textContent='Latitud '+lat.toFixed(5)+'° · Longitud '+lon.toFixed(5)+'°';
   if(marker)viewer.entities.remove(marker);
   marker=viewer.entities.add({position:C.Cartesian3.fromDegrees(lon,lat),point:{pixelSize:9,color:C.Color.fromCssColorString('#eac16d'),outlineColor:C.Color.BLACK,outlineWidth:2}});
   viewer.scene.requestRender();
  },C.ScreenSpaceEventType.LEFT_CLICK);
  el('worldImagery').value='crudo';
  await imagery(C,'crudo',id);
  if(id===generation)setControls(true);
 }catch(error){if(id===generation){status('No se ha podido abrir el mapa: '+error.message);el('worldRetry').hidden=false;}}
}
el('worldPlus').addEventListener('click',()=>zoom(true));
el('worldMinus').addEventListener('click',()=>zoom(false));
el('worldReset').addEventListener('click',()=>{if(viewer)reset(globalThis.Cesium);});
el('worldImagery').addEventListener('change',()=>{if(viewer)imagery(globalThis.Cesium,el('worldImagery').value,generation).catch(e=>{status('Error de teselas: '+e.message);el('worldRetry').hidden=false;});});
