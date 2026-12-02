import type {GameSnapshot} from "../simulation/state.ts";
export interface SaveRepository {save(id:string,snapshot:GameSnapshot):Promise<void>;load(id:string):Promise<GameSnapshot|null>}
