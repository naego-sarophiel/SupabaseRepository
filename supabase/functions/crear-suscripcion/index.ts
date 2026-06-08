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
  // 2) Resolve public.usuarios.id_usuario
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
  // 3) Validate required inputs
  if (!body.nombre_servicio || body.nombre_servicio.trim().length === 0) {
    return jsonResponse({
      error: "Missing nombre_servicio"
    }, 400);
  }
  if (body.costo_mensual === undefined || body.costo_mensual === null || body.costo_mensual === "") {
    return jsonResponse({
      error: "Missing costo_mensual"
    }, 400);
  }
  const costo_mensualNum = typeof body.costo_mensual === "string" ? Number(body.costo_mensual) : body.costo_mensual;
  if (Number.isNaN(costo_mensualNum)) return jsonResponse({
    error: "costo_mensual must be a number"
  }, 400);
  const id_categoria = body.id_categoria ?? null;
  const id_payment_method = body.id_payment_method ?? null;
  // 4) Pre-validate foreign keys (columns are: categorias.id, metodos_pago.id)
  if (id_categoria !== null) {
    const { data: cat, error: catErr } = await adminClient.from("categorias").select("id").eq("id", id_categoria).maybeSingle();
    if (catErr) return jsonResponse({
      error: catErr.message
    }, 400);
    if (!cat) return jsonResponse({
      error: `Invalid id_categoria: ${id_categoria}`
    }, 400);
  }
  if (id_payment_method !== null) {
    const { data: pm, error: pmErr } = await adminClient.from("metodos_pago").select("id").eq("id", id_payment_method).maybeSingle();
    if (pmErr) return jsonResponse({
      error: pmErr.message
    }, 400);
    if (!pm) return jsonResponse({
      error: `Invalid id_payment_method: ${id_payment_method}`
    }, 400);
  }
  const fechaCobroToUse = body.fecha_cobro ? body.fecha_cobro : new Date().toISOString().slice(0, 10);
  // 5) Insert subscription
  const insertPayload = {
    id_usuario,
    nombre_servicio: body.nombre_servicio,
    costo_mensual: costo_mensualNum,
    moneda: body.moneda ?? "EUR",
    ciclo_facturacion: body.ciclo_facturacion ?? "mensual",
    fecha_cobro: fechaCobroToUse,
    proxima_fecha_cobro: body.proxima_fecha_cobro ?? null,
    fecha_fin_prueba: body.fecha_fin_prueba ?? null,
    estado: body.estado ?? "activa",
    url_cancelacion: body.url_cancelacion ?? null,
    id_categoria,
    id_payment_method
  };
  const { data: created, error: createErr } = await adminClient.from("suscripciones").insert(insertPayload).select(`id_suscripcion,
       nombre_servicio,
       costo_mensual,
       moneda,
       ciclo_facturacion,
       fecha_cobro,
       proxima_fecha_cobro,
       fecha_fin_prueba,
       estado,
       url_cancelacion,
       id_categoria,
       id_payment_method`).single();
  if (createErr) return jsonResponse({
    error: createErr.message
  }, 400);
  return jsonResponse({
    ok: true,
    suscripcion: created
  });
});
