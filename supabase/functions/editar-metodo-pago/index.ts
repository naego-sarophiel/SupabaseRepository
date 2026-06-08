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
const tipoEnum = z.enum([
  'tarjeta_credito',
  'tarjeta_debito',
  'paypal',
  'transferencia_bancaria',
  'otro'
]);
const payloadSchema = z.object({
  id: z.number().int().positive(),
  id_usuario: z.number().int().positive().optional(),
  tipo: tipoEnum,
  // New field: optional update
  payment_name: z.string().min(1).nullable().optional(),
  // Optional updates (may be omitted)
  referencia_token: z.string().min(1).nullable().optional(),
  last4: z.string().min(0).max(4).nullable().optional(),
  mes_expiracion: z.string().min(0).max(2).nullable().optional(),
  anio_expiracion: z.string().min(0).max(4).nullable().optional(),
  predeterminado: z.boolean()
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
  if (req.method !== 'PUT' && req.method !== 'PATCH') {
    const res = {
      ok: false,
      error: 'expected PUT or PATCH request'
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
  const parsed = payloadSchema.safeParse(json);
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
  const { id, id_usuario, tipo, payment_name, referencia_token, last4, mes_expiracion, anio_expiracion, predeterminado } = parsed.data;
  try {
    const result = await sql`with owned as (
      select mp.id, mp.id_usuario
      from public.metodos_pago mp
      where mp.id = ${id}
        and mp.id_usuario = case
          when ${id_usuario ?? null}::bigint is null then mp.id_usuario
          else ${id_usuario ?? null}::bigint
        end
        and exists (
          select 1
          from public.usuarios u
          where u.id_usuario = mp.id_usuario
            and u.auth_user_id = ${userAuthUuid}::uuid
        )
    )
    update public.metodos_pago mp
    set
      tipo = ${tipo},
      payment_name = coalesce(${payment_name ?? null}::text, mp.payment_name),
      referencia_token = coalesce(${referencia_token ?? null}::text, mp.referencia_token),
      last4 = coalesce(${last4 ?? null}::bpchar, mp.last4),
      mes_expiracion = coalesce(${mes_expiracion ?? null}::bpchar, mp.mes_expiracion),
      anio_expiracion = coalesce(${anio_expiracion ?? null}::bpchar, mp.anio_expiracion),
      predeterminado = ${predeterminado}
    from owned
    where mp.id = owned.id
    returning mp.id;`;
    const updatedRow = result[0];
    if (!updatedRow) {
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
      updated: {
        id: updatedRow.id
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
      error: 'failed to update payment method'
    };
    return new Response(JSON.stringify(res), {
      status: 500,
      headers: {
        'content-type': 'application/json'
      }
    });
  }
});
