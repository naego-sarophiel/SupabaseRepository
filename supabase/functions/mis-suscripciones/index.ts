import { createClient } from "npm:@supabase/supabase-js@2";
Deno.serve(async (req)=>{
  if (req.method !== "POST") {
    return new Response(JSON.stringify({
      error: "Method not allowed"
    }), {
      status: 405,
      headers: {
        "Content-Type": "application/json"
      }
    });
  }
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({
      error: "Missing Supabase env vars"
    }), {
      status: 500,
      headers: {
        "Content-Type": "application/json"
      }
    });
  }
  const body = await req.json().catch(()=>({}));
  const accessToken = body.access_token;
  if (!accessToken) {
    return new Response(JSON.stringify({
      error: "Missing access_token"
    }), {
      status: 400,
      headers: {
        "Content-Type": "application/json"
      }
    });
  }
  // Validate token and get auth user id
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
  if (userErr || !userData?.user) {
    return new Response(JSON.stringify({
      error: userErr?.message ?? "Unauthorized"
    }), {
      status: 401,
      headers: {
        "Content-Type": "application/json"
      }
    });
  }
  const authUserId = userData.user.id;
  // Use service_role to bypass RLS for internal lookup
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false
    }
  });
  const { data: userRow, error: userRowErr } = await adminClient.from("usuarios").select("id_usuario,nombre,correo,auth_user_id").eq("auth_user_id", authUserId).maybeSingle();
  if (userRowErr) {
    return new Response(JSON.stringify({
      error: userRowErr.message
    }), {
      status: 400,
      headers: {
        "Content-Type": "application/json"
      }
    });
  }
  if (!userRow) {
    return new Response(JSON.stringify({
      error: "User profile not found for this auth_user_id",
      auth_user_id: authUserId
    }), {
      status: 404,
      headers: {
        "Content-Type": "application/json"
      }
    });
  }
  // Fix relationship join: suscripciones.id_categoria -> categorias.id
  const { data: subs, error: subsErr } = await adminClient.from("suscripciones").select(`id_suscripcion,
       nombre_servicio,
       costo_mensual,
       moneda,
       ciclo_facturacion,
       fecha_cobro,
       proxima_fecha_cobro,
       fecha_fin_prueba,
       estado,
       url_cancelacion,
       id_payment_method,
       categorias:categorias(id, nombre, icon, color)`).eq("id_usuario", userRow.id_usuario).order("fecha_cobro", {
    ascending: false
  });
  if (subsErr) {
    return new Response(JSON.stringify({
      error: subsErr.message
    }), {
      status: 400,
      headers: {
        "Content-Type": "application/json"
      }
    });
  }
  return new Response(JSON.stringify({
    ok: true,
    usuario: {
      id_usuario: userRow.id_usuario,
      nombre: userRow.nombre,
      correo: userRow.correo
    },
    suscripciones: subs ?? []
  }), {
    status: 200,
    headers: {
      "Content-Type": "application/json"
    }
  });
});
