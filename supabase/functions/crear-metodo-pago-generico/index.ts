import { createClient } from "npm:@supabase/supabase-js@2";
function jsonResponse(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      "Content-Type": "application/json"
    }
  });
}
Deno.serve(async (req)=>{
  if (req.method !== "POST") return jsonResponse({
    error: "Method not allowed"
  }, 405);
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !serviceRoleKey) return jsonResponse({
    error: "Missing Supabase env vars"
  }, 500);
  const body = await req.json().catch(()=>({}));
  const accessToken = body.access_token;
  if (!accessToken) return jsonResponse({
    error: "Missing access_token"
  }, 400);
  // 1) Validate token -> get auth user id (UUID)
  const userClient = createClient(supabaseUrl, anonKey ?? serviceRoleKey, {
    auth: {
      persistSession: false
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    }
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser(accessToken);
  if (userErr || !userData?.user) return jsonResponse({
    error: userErr?.message ?? "Unauthorized"
  }, 401);
  const authUserId = userData.user.id;
  // 2) Resolve public.usuarios.id_usuario (bigint)
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false
    }
  });
  const { data: userRow, error: userRowErr } = await adminClient.from("usuarios").select("id_usuario").eq("auth_user_id", authUserId).maybeSingle();
  if (userRowErr) return jsonResponse({
    error: userRowErr.message
  }, 400);
  if (!userRow) return jsonResponse({
    error: "User profile not found"
  }, 404);
  const id_usuario = userRow.id_usuario;
  // 3) Validate/normalize inputs
  const tipo = (body.tipo ?? "tarjeta_credito").trim();
  const insertPayload = {
    id_usuario,
    tipo,
    referencia_token: body.referencia_token ?? null,
    last4: body.last4 ?? null,
    mes_expiracion: body.mes_expiracion ?? null,
    anio_expiracion: body.anio_expiracion ?? null,
    predeterminado: body.predeterminado ?? false,
    payment_name: body.payment_name ?? null
  };
  // 4) Insert
  const { data: created, error: createErr } = await adminClient.from("metodos_pago").insert(insertPayload).select("id, id_usuario, tipo, referencia_token, last4, mes_expiracion, anio_expiracion, predeterminado, payment_name").single();
  if (createErr) return jsonResponse({
    error: createErr.message
  }, 400);
  return jsonResponse({
    ok: true,
    metodos_pago: created
  });
});
