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
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !anonKey) {
    return new Response(JSON.stringify({
      error: "Missing SUPABASE_URL or SUPABASE_ANON_KEY"
    }), {
      status: 500,
      headers: {
        "Content-Type": "application/json"
      }
    });
  }
  const supabase = createClient(supabaseUrl, anonKey, {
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
  const { email, password } = body ?? {};
  if (!email || !password) {
    return new Response(JSON.stringify({
      error: "Missing email or password"
    }), {
      status: 400,
      headers: {
        "Content-Type": "application/json"
      }
    });
  }
  // Client-side email/password sign-in, executed from the Edge Function.
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password
  });
  if (error || !data?.session) {
    return new Response(JSON.stringify({
      error: error?.message ?? "Invalid credentials"
    }), {
      status: 401,
      headers: {
        "Content-Type": "application/json"
      }
    });
  }
  const session = data.session;
  return new Response(JSON.stringify({
    ok: true,
    user: data.user,
    session: {
      access_token: session.access_token,
      refresh_token: session.refresh_token,
      expires_at: session.expires_at,
      token_type: session.token_type
    }
  }), {
    status: 200,
    headers: {
      "Content-Type": "application/json"
    }
  });
});
