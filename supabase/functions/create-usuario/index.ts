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
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({
      error: "Missing Supabase environment variables"
    }), {
      status: 500,
      headers: {
        "Content-Type": "application/json"
      }
    });
  }
  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false
    }
  });
  let body;
  try {
    body = await req.json();
  } catch  {
    return new Response(JSON.stringify({
      error: "Invalid JSON"
    }), {
      status: 400,
      headers: {
        "Content-Type": "application/json"
      }
    });
  }
  const { nombre, correo, password, configuracion_regional, zona_horaria } = body;
  if (!nombre || !correo || !password) {
    return new Response(JSON.stringify({
      error: "Missing required fields"
    }), {
      status: 400,
      headers: {
        "Content-Type": "application/json"
      }
    });
  }
  try {
    // Auto-confirm: no email verification required.
    const { data: created, error: authError } = await supabase.auth.admin.createUser({
      email: correo,
      password,
      emailConfirm: true,
      user_metadata: {
        nombre,
        configuracion_regional,
        zona_horaria
      }
    });
    if (authError || !created?.user) {
      return new Response(JSON.stringify({
        error: authError?.message ?? "Failed to create auth user"
      }), {
        status: 400,
        headers: {
          "Content-Type": "application/json"
        }
      });
    }
    const authUserId = created.user.id;
    const { data: inserted, error: insertError } = await supabase.from("usuarios").insert({
      nombre,
      correo,
      configuracion_regional,
      zona_horaria,
      auth_user_id: authUserId
    }).select().single();
    if (insertError) {
      await supabase.auth.admin.deleteUser(authUserId).catch(()=>{});
      return new Response(JSON.stringify({
        error: insertError.message
      }), {
        status: 400,
        headers: {
          "Content-Type": "application/json"
        }
      });
    }
    return new Response(JSON.stringify({
      ok: true,
      usuario: inserted
    }), {
      status: 201,
      headers: {
        "Content-Type": "application/json"
      }
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return new Response(JSON.stringify({
      error: message
    }), {
      status: 500,
      headers: {
        "Content-Type": "application/json"
      }
    });
  }
});
