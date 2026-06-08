import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import postgres from 'https://deno.land/x/postgresjs@v3.4.5/mod.js';
import { z } from 'npm:zod';
import { createLocalJWKSet, jwtVerify } from 'npm:jose@5';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
if (!SUPABASE_URL) throw new Error('SUPABASE_URL is required');
const SUPABASE_DB_URL = Deno.env.get('SUPABASE_DB_URL');
if (!SUPABASE_DB_URL) throw new Error('SUPABASE_DB_URL is required');
const SUPABASE_JWKS_RAW = Deno.env.get('SUPABASE_JWKS');
if (!SUPABASE_JWKS_RAW) throw new Error('SUPABASE_JWKS is required');
const JWKS = createLocalJWKSet(JSON.parse(SUPABASE_JWKS_RAW));
const sql = postgres(SUPABASE_DB_URL);
const bodySchema = z.object({
  id: z.number().int().positive()
});
async function requireUserUuid(req) {
  const auth = req.headers.get('Authorization');
  if (!auth || !auth.startsWith('Bearer ')) throw new Error('missing bearer token');
  const token = auth.slice('Bearer '.length);
  const { payload } = await jwtVerify(token, JWKS, {
    algorithms: [
      'ES256',
      'RS256',
      'EdDSA'
    ],
    issuer: `${SUPABASE_URL}/auth/v1`
  });
  const sub = payload.sub;
  if (!sub || typeof sub !== 'string') throw new Error('invalid token subject');
  return sub;
}
Deno.serve(async (req)=>{
  if (req.method !== 'DELETE') {
    const res = {
      ok: false,
      error: 'expected DELETE request'
    };
    return new Response(JSON.stringify(res), {
      status: 405,
      headers: {
        'content-type': 'application/json'
      }
    });
  }
  if (req.headers.get('content-type')?.includes('application/json') !== true) {
    const res = {
      ok: false,
      error: 'expected json body'
    };
    return new Response(JSON.stringify(res), {
      status: 400,
      headers: {
        'content-type': 'application/json'
      }
    });
  }
  const userAuthUuid = await requireUserUuid(req).catch(()=>null);
  if (!userAuthUuid) {
    const res = {
      ok: false,
      error: 'unauthorized'
    };
    return new Response(JSON.stringify(res), {
      status: 401,
      headers: {
        'content-type': 'application/json'
      }
    });
  }
  const json = await req.json().catch(()=>null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    const res = {
      ok: false,
      error: `invalid request body: ${parsed.error.message}`
    };
    return new Response(JSON.stringify(res), {
      status: 400,
      headers: {
        'content-type': 'application/json'
      }
    });
  }
  const { id } = parsed.data;
  try {
    const result = await sql`with owned as (
      select mp.id
      from public.metodos_pago mp
      join public.usuarios u on u.id_usuario = mp.id_usuario
      where mp.id = ${id}
        and u.auth_user_id = ${userAuthUuid}::uuid
    )
    delete from public.metodos_pago mp
    using owned
    where mp.id = owned.id
    returning mp.id;`;
    const deletedRow = result[0];
    if (!deletedRow) {
      const res = {
        ok: false,
        error: 'payment method not found'
      };
      return new Response(JSON.stringify(res), {
        status: 404,
        headers: {
          'content-type': 'application/json'
        }
      });
    }
    const res = {
      ok: true,
      deleted: {
        id: deletedRow.id
      }
    };
    return new Response(JSON.stringify(res), {
      status: 200,
      headers: {
        'content-type': 'application/json'
      }
    });
  } catch (e) {
    console.error(e);
    const res = {
      ok: false,
      error: 'failed to delete payment method'
    };
    return new Response(JSON.stringify(res), {
      status: 500,
      headers: {
        'content-type': 'application/json'
      }
    });
  }
});
