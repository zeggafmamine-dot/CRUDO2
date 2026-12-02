import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { parseSnapshot, type GameSnapshot } from "../simulation/state.ts";
import type { SaveRepository } from "../saves/repository.ts";
export function connectCrudo(url: string | undefined, key: string | undefined): SupabaseClient | null {
  if (!url || !key) return null;
  if (!key.startsWith("sb_publishable_")) throw new Error("Solo se admite una clave publishable");
  return createClient(url, key);
}
export class CloudSaves implements SaveRepository {
  constructor(private readonly client: SupabaseClient) {}
  async save(id: string, snapshot: GameSnapshot) {
    const { data: { user }, error: authError } = await this.client.auth.getUser();
    if (authError || !user) throw new Error("Inicia sesión antes de guardar en la nube");
    const { error } = await this.client.from("crudo_saves").upsert({ id, owner_id: user.id, schema_version: snapshot.schemaVersion, snapshot, updated_at: new Date().toISOString() }, { onConflict: "owner_id,id" });
    if (error) throw error;
  }
  async load(id: string) {
    const { data: { user }, error: authError } = await this.client.auth.getUser();
    if (authError || !user) throw new Error("Inicia sesión antes de cargar");
    const { data, error } = await this.client.from("crudo_saves").select("snapshot").eq("owner_id", user.id).eq("id", id).maybeSingle();
    if (error) throw error;
    return data ? parseSnapshot(JSON.stringify(data.snapshot)) : null;
  }
}

export function configuredCloudSaves():CloudSaves|null{
  const client=connectCrudo(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);
  return client?new CloudSaves(client):null;
}
