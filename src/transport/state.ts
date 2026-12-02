export interface TransportLink {id:string;from:string;to:string;mode:"rail"|"road"|"sea"|"pipeline"}
export interface TransportState {links:TransportLink[]}
