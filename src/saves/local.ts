import { parseSnapshot, type GameSnapshot } from "../simulation/state.ts";
import type {SaveRepository} from "./repository.ts";
export class LocalSaves implements SaveRepository {
  constructor(private readonly storage: Storage) {}
  async save(id: string, snapshot: GameSnapshot) { this.storage.setItem("crudo2:v1:" + id, JSON.stringify(snapshot)); }
  async load(id: string) { const raw = this.storage.getItem("crudo2:v1:" + id); return raw === null ? null : parseSnapshot(raw); }
}
