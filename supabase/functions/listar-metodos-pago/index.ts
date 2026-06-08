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
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !anonKey) return jsonResponse({
    error: "Missing Supabase env vars"
  }, 500);
  const body = await req.json().catch(()=>({}));
  const accessToken = body.access_token;
  if (!accessToken) return jsonResponse({
    error: "Missing access_token"
  }, 400);
  // Use anon key but with user Authorization context so RLS can apply.
  const supabase = createClient(supabaseUrl, anonKey, {
    auth: {
      persistSession: false
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    }
  });
  // 1) Get the authenticated user (auth.users.id)
  const { data: userData, error: userErr } = await supabase.auth.getUser(accessToken);
  if (userErr || !userData?.user) {
    return jsonResponse({
      error: userErr?.message ?? "Unauthorized"
    }, 401);
  }
  const authUserId = userData.user.id;
  // 2) Resolve app user row id
  const { data: userRow, error: userRowErr } = await supabase.from("usuarios").select("id_usuario").eq("auth_user_id", authUserId).maybeSingle();
  if (userRowErr) return jsonResponse({
    error: userRowErr.message
  }, 400);
  if (!userRow) return jsonResponse({
    error: "User profile not found"
  }, 404);
  const id_usuario = userRow.id_usuario;
  // 3) Fetch payment methods for that app user
  const { data: metodos, error: metodoErr } = await supabase.from("metodos_pago").select("id, id_usuario, tipo, referencia_token, last4, mes_expiracion, anio_expiracion, predeterminado, payment_name").eq("id_usuario", id_usuario).order("predeterminado", {
    ascending: false
  }).order("id", {
    ascending: true
  });
  if (metodoErr) return jsonResponse({
    error: metodoErr.message
  }, 400);
  return jsonResponse({
    ok: true,
    metodos_pago: metodos ?? []
  });
});
