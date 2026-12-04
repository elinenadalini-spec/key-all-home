import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "get_property_calendar",
  title: "Ver calendário do imóvel",
  description: "Mostra dias bloqueados e diárias de um imóvel visível ao usuário em um intervalo de datas.",
  inputSchema: {
    property_id: z.string().uuid().describe("ID do imóvel (de list_properties)."),
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("Data inicial AAAA-MM-DD."),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("Data final AAAA-MM-DD."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ property_id, from, to }, ctx) => {
    const sb = supabaseForUser(ctx);
    const { data: prop } = await sb.from("properties").select("id, title, seasonal_price, base_price").eq("id", property_id).maybeSingle();
    if (!prop) throw new ToolError("Imóvel não encontrado ou sem autorização.");
    const { data, error } = await sb.from("property_days").select("day, blocked, price, note").eq("property_id", property_id).gte("day", from).lte("day", to).order("day").limit(400);
    if (error) throw new ToolError("Não foi possível ler o calendário.");
    const days = data ?? [];
    const result = { property: { id: prop.id, title: prop.title, default_price: prop.seasonal_price ?? prop.base_price }, days };
    return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
  },
});
