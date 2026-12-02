import * as d3 from "d3";
import type {Feature,Geometry} from "geojson";
export const WORLD_WIDTH=1600, WORLD_HEIGHT=800;
export type XY=[number,number];
export type Bounds=[XY,XY];
export type Polygon={outer:XY[];holes:XY[][]};
export type MapFeature=Feature<Geometry,Record<string,unknown>>;
export interface Territory {
  feature: MapFeature; name:string; key:string; color:string; bounds:Bounds;
  center:XY; area:number; polygons:Polygon[];
}
export const projection=d3.geoEquirectangular().scale(WORLD_WIDTH/(2*Math.PI)).translate([WORLD_WIDTH/2,WORLD_HEIGHT/2]).precision(.3);
const path=d3.geoPath(projection);
export const palette=["#cbb587","#c2af8a","#b9b9a2","#aaa990","#d4c09a","#c4a482","#b0b8b1","#c5b7a3"];
export function label(f:MapFeature):string{return String(f.properties?.name??f.properties?.Name??f.properties?.NAME??"Territorio");}
export function fill(f:MapFeature):string {
  if(f.id==="010"||label(f)==="Antarctica")return "#d7dcda";
  let hash=0;for(const ch of String(f.properties?.SUBJECTO||label(f)))hash=(hash*31+ch.charCodeAt(0))>>>0;
  return palette[hash%palette.length];
}
export function tint(f:MapFeature):string|null{
  const c=String(f.properties?.featurecla??f.properties?.FEATURECLA??"").toLowerCase();
  if(/desert/.test(c))return "#d9b36b";
  if(/mountain|range|plateau|highland|upland/.test(c))return "#978574";
  if(/plain|lowland|basin|valley|depression|steppe/.test(c))return "#b8b58c";
  if(/ice|glacier/.test(c))return "#d7dcda";
  return null;
}
export function fixWinding(f:MapFeature):MapFeature{
  const g=f.geometry;
  const orient=(r:number[][][])=>d3.geoArea({type:"Polygon",coordinates:r})>2*Math.PI?r.map(a=>a.slice().reverse()):r;
  if(g.type==="Polygon")return {...f,geometry:{...g,coordinates:orient(g.coordinates)}};
  if(g.type==="MultiPolygon")return {...f,geometry:{...g,coordinates:g.coordinates.map(orient)}};
  return f;
}
export function groupRings(rings:XY[][]):Polygon[]{
  const sorted=rings.filter(r=>r.length>=3&&Math.abs(d3.polygonArea(r))>1e-8)
    .map(r=>({ring:r,area:Math.abs(d3.polygonArea(r)),parent:-1,depth:0})).sort((a,b)=>b.area-a.area);
  const out:Polygon[]=[];const groups=new Map<number,Polygon>();
  for(let i=0;i<sorted.length;i++){
    const cur=sorted[i];
    for(let j=i-1;j>=0;j--)if(d3.polygonContains(sorted[j].ring,cur.ring[0])){cur.parent=j;cur.depth=sorted[j].depth+1;break;}
    if(cur.depth%2===0){const p={outer:cur.ring,holes:[] as XY[][]};out.push(p);groups.set(i,p);}
    else groups.get(cur.parent)?.holes.push(cur.ring);
  }
  return out;
}
export function projectedPolygons(f:MapFeature):Polygon[]{
  const out:Polygon[]=[];let rings:XY[][]=[],ring:XY[]=[];
  d3.geoStream(f,projection.stream({
    point(x,y){if(Number.isFinite(x)&&Number.isFinite(y))ring.push([x,y]);},
    lineStart(){ring=[];},lineEnd(){if(ring.length>1&&ring[0][0]===ring.at(-1)![0]&&ring[0][1]===ring.at(-1)![1])ring.pop();rings.push(ring);},
    polygonStart(){rings=[];},polygonEnd(){out.push(...groupRings(rings));},sphere(){}
  }));
  return out;
}
export function compile(f:MapFeature,color:string,index=0):Territory|null{
  const fixed=fixWinding(f),polygons=projectedPolygons(fixed);
  if(!polygons.length)return null;
  const bounds=path.bounds(fixed),center=path.centroid(fixed);
  if(!bounds.flat().every(Number.isFinite))return null;
  const name=label(fixed);
  return {feature:fixed,name,key:name==="Territorio sin nombre"||name==="Territorio"?"unnamed:"+index:"name:"+name,color,bounds,center,area:path.area(fixed),polygons};
}
export function contains(p:Polygon,point:XY):boolean{return d3.polygonContains(p.outer,point)&&!p.holes.some(h=>d3.polygonContains(h,point));}
export class TerritoryIndex {
  readonly groups=new Map<string,Territory[]>();
  private readonly cells=new Map<string,Territory[]>();
  readonly records:Territory[];
  private readonly cellSize:number;
  constructor(records:Territory[],cellSize=40){
    this.records=records;this.cellSize=cellSize;
    for(const r of records){
      const group=this.groups.get(r.key)??[];group.push(r);this.groups.set(r.key,group);
      const [[x0,y0],[x1,y1]]=r.bounds;
      for(let y=Math.max(0,Math.floor(y0/cellSize));y<=Math.min(Math.floor(WORLD_HEIGHT/cellSize),Math.floor(y1/cellSize));y++){
        for(let x=Math.max(0,Math.floor(x0/cellSize));x<=Math.min(Math.floor(WORLD_WIDTH/cellSize),Math.floor(x1/cellSize));x++){
          const k=x+":"+y,cell=this.cells.get(k)??[];cell.push(r);this.cells.set(k,cell);
        }
      }
    }
  }
  at(point:XY):Territory|null{
    const [x,y]=point;const cell=this.cells.get(Math.floor(x/this.cellSize)+":"+Math.floor(y/this.cellSize))??[];
    for(let i=cell.length-1;i>=0;i--){const a=cell[i],[[x0,y0],[x1,y1]]=a.bounds;if(x>=x0&&x<=x1&&y>=y0&&y<=y1&&a.polygons.some(p=>contains(p,point)))return a;}
    return null;
  }
}
