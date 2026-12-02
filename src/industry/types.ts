export interface OilField {id:string;name:string;country:string;lon:number;lat:number;discovery:number|null;start:number|null;early?:number|null;offshore?:boolean;status:string;source:string;url:string;}
export type OilPhase="undated"|"future"|"historic"|"exploited"|"discovered";
