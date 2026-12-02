import type { Feature, Geometry } from "geojson";
import type {OilField,OilPhase} from "./types.ts";
/* CRUDO Oil layer. Historical starter locations: approximate region centroids.
   GEM Global Oil and Gas Extraction Tracker, CC BY 4.0, public interim maps.
   No historical operating status inferred from contemporary status. */
const SEEDS: [string,string,number,number,number|null,number|null,string][]=[["Titusville / Oil Creek","Estados Unidos",-79.66,41.61,1859,1859,"https://guides.loc.gov/oil-and-gas-industry/history"],["Oil Springs","Canadá",-82.12,42.78,1858,1858,"https://www.academia.edu/76385829/The_Heritage_of_the_Oil_Industry_TICCIH_Thematic_Study"],["Bibi-Heybat","Azerbaiyán",49.83,40.31,1846,1846,"https://pubs.geoscienceworld.org/gsl/books/edited-volume/2134/chapter/116571767/The-history-of-the-European-oil-and-gas-industry"],["Bóbrka","Polonia",21.72,49.62,1853,1853,"https://pubs.geoscienceworld.org/gsl/books/edited-volume/2134/chapter/116571767/The-history-of-the-European-oil-and-gas-industry"],["Ploiești","Rumanía",26.02,44.94,1857,1857,"https://pubs.geoscienceworld.org/gsl/books/edited-volume/2134/chapter/116571767/The-history-of-the-European-oil-and-gas-industry"],["Wietze","Alemania",9.84,52.65,1859,null,"https://brewminate.com/the-history-of-the-european-oil-and-gas-industry-1600s-2000s/"],["Ozzano Taro","Italia",10.18,44.71,1860,null,"https://brewminate.com/the-history-of-the-european-oil-and-gas-industry-1600s-2000s/"],["Yenangyaung","Myanmar",94.87,20.47,null,null,"https://www.burmalibrary.org/mm/footnote-to-burmese-economic-history-the-rise-and-decline-of-the-arakan-oil-fields"],["Zorritos","Perú",-80.68,-3.68,1863,null,"https://museo.petroperu.com.pe/en/our-history/"],["Petrolia / Mattole","Estados Unidos",-124.29,40.33,1865,1865,"https://petroleumhistory.org/oil-industry-history/volume-12/"],["Bradford","Estados Unidos",-78.65,41.96,1871,null,"https://aoghs.org/petroleum-pioneers/first-california-oil-well/"],["Pico Canyon","Estados Unidos",-118.64,34.36,1876,1876,"https://aoghs.org/petroleum-pioneers/first-california-oil-well/"],["Telaga Tunggal","Indonesia",98.27,4,1885,1892,"https://www.aapg.org/news-and-media/explorer/oil-exploration-ring-fire/"],["Negritos / La Brea","Perú",-81.29,-4.65,1872,1889,"https://www.onemine.org/documents/oil-resources-of-peru"],["Spindletop","Estados Unidos",-94.07,30.02,1901,1901,"https://www.tshaonline.org/handbook/entries/spindletop-oilfield"],["Comodoro Rivadavia","Argentina",-67.48,-45.86,1907,null,"https://museo.petroperu.com.pe/en/our-history/"],["Masjed Soleyman","Irán",49.3,31.94,1908,null,"https://guides.loc.gov/oil-and-gas-industry/history"],["Mene Grande / Zumaque","Venezuela",-70.92,9.82,1914,1917,"https://www.encyclopedie-energie.org/es/contratos-de-exploracion-y-produccion-de-petroleo-antiguas-concesiones-petroleras-en-venezuela-y-en-el-medio-oriente/"],["Kirkuk","Irak",44.36,35.52,1927,1934,"https://www.encyclopedie-energie.org/es/contratos-de-exploracion-y-produccion-de-petroleo-antiguas-concesiones-petroleras-en-venezuela-y-en-el-medio-oriente/"],["East Texas","Estados Unidos",-94.91,32.36,1930,1930,"https://www.tshaonline.org/handbook/entries/east-texas-oilfield"],["Dammam","Arabia Saudí",50.12,26.31,1938,1938,"https://whc.unesco.org/en/tentativelists/6639/"],["Burgan","Kuwait",47.98,29.06,1938,1946,"https://www.encyclopedie-energie.org/es/contratos-de-exploracion-y-produccion-de-petroleo-antiguas-concesiones-petroleras-en-venezuela-y-en-el-medio-oriente/"],["Ghawar","Arabia Saudí",49.45,25.25,1948,1951,"https://www.aramco.com/en/news-media/elements-magazine/2025/aramcos-historic-no-1-wells"],["Safaniya","Arabia Saudí",48.84,28.16,1951,1957,"https://www.aramco.com/en/news-media/elements-magazine/2026/safaniyah-aramcos-first-step-offshore"],["Hassi Messaoud","Argelia",6.07,31.67,1956,null,"https://www.academia.edu/76385829/The_Heritage_of_the_Oil_Industry_TICCIH_Thematic_Study"],["Daqing","China",125.02,46.59,1959,1960,"https://www.visualcapitalist.com/map-worlds-biggest-oil-discoveries-since-1868/"],["Samotlor","Rusia",76.67,61.17,1965,1969,"https://www.visualcapitalist.com/map-worlds-biggest-oil-discoveries-since-1868/"],["Prudhoe Bay","Estados Unidos",-148.45,70.3,1968,1977,"https://www.academia.edu/9421558/DB_Oil_and_Gas_for_beginners_2008"],["Ekofisk","Noruega",3.21,56.55,1969,1971,"https://www.academia.edu/76385829/The_Heritage_of_the_Oil_Industry_TICCIH_Thematic_Study"],["Cantarell","México",-92.05,19.4,1976,1979,"https://www.itf-oecd.org/sites/default/files/docs/08rt139.pdf"],["Tupi / Lula","Brasil",-43.91,-25.5,2006,2009,"https://ped.cpedm.com/EN/abstract/article/1000-0747/4237"]];
const BASE="https://raw.githubusercontent.com/GlobalEnergyMonitor/goit-ggit-interim-maps/main/trackers/ggit-goget/";
const FILES=["goget_map_latest.geojson","goget_areas_latest.geojson"];
function year(v: unknown): number | null {const n=Number(v);return Number.isInteger(n)&&n>=1700&&n<=2100?n:null;}
function valid(lon: number,lat: number): boolean {return Number.isFinite(lon)&&Number.isFinite(lat)&&Math.abs(lon)<=180&&Math.abs(lat)<=90;}
function center(g: Geometry | null): number[] | null {
 if(!g)return null;
 if(g.type==="Point")return g.coordinates;
 if(g.type!=="Polygon"&&g.type!=="MultiPolygon")return null;
 // D3 spherical centroid requires clockwise outer rings. Reorient if necessary.
 const polygons=g.type==="Polygon"?[g.coordinates]:g.coordinates;
 let best: number[] | null=null,area=0;
 for(const rings of polygons){
  const ring=rings[0];if(!ring?.length)continue;
  // Approximate centroid from unwrapped outer ring; no extra polygon geometry retained.
  let x=0,y=0,a=0,last=ring[0][0],prev=[last,ring[0][1]];
  for(let i=1;i<ring.length;i++){
   let lon=ring[i][0];while(lon-last>180)lon-=360;while(lon-last< -180)lon+=360;
   const p=[lon,ring[i][1]],cross=prev[0]*p[1]-p[0]*prev[1];a+=cross;x+=(prev[0]+p[0])*cross;y+=(prev[1]+p[1])*cross;last=lon;prev=p;
  }
  if(Math.abs(a)>area){area=Math.abs(a);best=[((x/(3*a)+180)%360+360)%360-180,y/(3*a)];}
 }
 return best;
}
export function parse(features: Feature<Geometry,Record<string,unknown>>[]): OilField[] {
 const out: OilField[]=[];
 for(const f of features){
  const p=f.properties||{},fuel=String(p.FuelType||"").toLowerCase();
  if(!/oil|crude|petroleum|condensate/.test(fuel))continue;
  const xy=center(f.geometry);if(!xy||!valid(xy[0],xy[1]))continue;
  const name=String(p.PipelineName||"").trim();if(!name)continue;
  const discovery=year(p.DiscoveryYear),start=year(p.StartYear1),status=String(p.Status||"").toLowerCase();
  const id=String(p.ProjectID||"").trim()||name+"@"+xy.map(x=>x.toFixed(3)).join(",");
  out.push({id:"gem:"+id,name,country:String(p.CountriesOrAreas||""),lon:xy[0],lat:xy[1],discovery,start,status,source:"GEM GOGET",url:typeof p.Wiki==="string"&&/^https:\/\//.test(p.Wiki)?p.Wiki:"https://globalenergymonitor.org/projects/global-oil-gas-extraction-tracker/"});
 }
 return out;
}
export const local: OilField[]=SEEDS.map((a,i)=>({id:"hist:"+i,name:a[0],country:a[1],lon:a[2],lat:a[3],discovery:a[4],start:a[5],status:"",url:a[6],source:"Referencia histórica",early:a[0]==="Yenangyaung"?1866:null}));
export function merge(gem: OilField[]): OilField[] {
 const byId=new Map(gem.map(a=>[a.id,a]));
 const normalize=(s: string)=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\b(oil|field|oilfield|unit)\b/g,"").replace(/[^a-z0-9]/g,"");
 for(const seed of local){
  const match=gem.find(a=>normalize(a.name)===normalize(seed.name)&&Math.hypot(a.lon-seed.lon,a.lat-seed.lat)<1);
  if(match){byId.set(match.id,{...match,start:match.start??seed.start,discovery:match.discovery??seed.discovery,early:seed.early});}
  else byId.set(seed.id,seed);
 }
 return [...byId.values()];
}
export async function load(progress?: (rows:OilField[],ok:number,total:number)=>void): Promise<OilField[]> {
 const results=await Promise.allSettled(FILES.map(async file=>{
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),30000);
  try{const r=await fetch(BASE+file,{signal:ctrl.signal,credentials:"omit"});if(!r.ok)throw Error("HTTP "+r.status);const d=await r.json();if(!Array.isArray(d.features))throw Error("GeoJSON inválido");const rows=parse(d.features);if(!rows.length)throw Error("Sin campos petrolíferos");return rows;}
  finally{clearTimeout(timer);}
 }));
 const ok=results.filter(r=>r.status==="fulfilled");
 const rows=merge(ok.flatMap(r=>r.value));
 if(progress)progress(rows,ok.length,FILES.length);
 return rows;
}
export function phase(a: OilField,y: number,all=false): OilPhase | null {
 const known=a.discovery??a.start??a.early;
 if(all&&known==null)return "undated";
 if(known==null)return null;
 if(y<known&&!(a.start!=null&&a.start<=y))return all?"future":null;
 if(a.start!=null&&a.start<=y)return "exploited";
 if(a.early!=null&&a.early<=y)return "historic";
 return "discovered";
}
