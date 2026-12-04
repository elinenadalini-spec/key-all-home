import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "list_properties",
  title: "Listar imóveis",
  description: "Lista os imóveis que o usuário conectado pode ver (próprios ou autorizados), opcionalmente por segmento.",
  inputSchema: { segment: z.enum(["venda", "anual", "temporada"]).optional().describe("Filtrar por segmento: venda, anual ou temporada.") },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ segment }, ctx) => {
    let q = supabaseForUser(ctx).from("properties")
      .select("id, title, address, neighborhood, city, zip_code, segments, sale_price, annual_price, seasonal_price, bedrooms, suites, bathrooms, garage_spaces, guests, amenities, description")
      .order("title").limit(200);
    if (segment) q = q.contains("segments", [segment]);
    const { data, error } = await q;
    if (error) throw new ToolError("Não foi possível listar os imóveis.");
    const rows = (data ?? []).map((p) => ({ ...p, segments: p.segments ?? [], amenities: p.amenities ?? [] }));
    return { content: [{ type: "text", text: JSON.stringify(rows) }], structuredContent: { properties: rows } };
  },
});
