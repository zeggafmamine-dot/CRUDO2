import type {ConstructionState} from "../construction/state.ts";
export interface Company {id:string;name:string}
export interface IndustryState extends ConstructionState {companies:Company[]}
