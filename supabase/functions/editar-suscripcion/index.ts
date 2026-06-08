// Setup type definitions for built-in Supabase Runtime APIs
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
const estadoEnum = z.enum([
  'activa',
  'pausada',
  'cancelada',
  'prueba'
]);
const payloadSchema = z.object({
  id_suscripcion: z.number().int().positive(),
  id_categoria: z.number().int().positive().nullable(),
  id_payment_method: z.number().int().positive().nullable(),
  nombre_servicio: z.string().min(1),
  costo_mensual: z.coerce.number(),
  moneda: z.string().min(1).max(10),
  ciclo_facturacion: z.enum([
    'semanal',
    'mensual',
    'semestral',
    'anual'
  ]),
  fecha_cobro: z.string().min(1),
  proxima_fecha_cobro: z.string().min(1).nullable(),
  fecha_fin_prueba: z.string().min(1).nullable(),
  estado: estadoEnum,
  url_cancelacion: z.string().min(1).nullable()
});
async function requireUserId(req) {
  const auth = req.headers.get('Authorization');
  if (!auth || !auth.startsWith('Bearer ')) {
    throw new Error('missing bearer token');
  }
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
  if (!sub || typeof sub !== 'string') {
    throw new Error('invalid token subject');
  }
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
  let userId;
  try {
    userId = await requireUserId(req);
  } catch  {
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
  const { id_suscripcion, id_categoria, id_payment_method, nombre_servicio, costo_mensual, moneda, ciclo_facturacion, fecha_cobro, proxima_fecha_cobro, fecha_fin_prueba, estado, url_cancelacion } = parsed.data;
  try {
    // Ensure ownership: only allow updating subscriptions that belong to the caller.
    // public.usuarios.auth_user_id is the auth UUID.
    const result = await sql`with owned as (
      select s.id_suscripcion
      from public.suscripciones s
      join public.usuarios u on u.id_usuario = s.id_usuario
      where s.id_suscripcion = ${id_suscripcion}
        and u.auth_user_id = ${userId}::uuid
    ), updated as (
      update public.suscripciones s
      set
        id_categoria = ${id_categoria},
        id_payment_method = ${id_payment_method},
        nombre_servicio = ${nombre_servicio},
        costo_mensual = ${costo_mensual},
        moneda = ${moneda},
        ciclo_facturacion = ${ciclo_facturacion},
        fecha_cobro = ${fecha_cobro}::date,
        proxima_fecha_cobro = ${proxima_fecha_cobro}::date,
        fecha_fin_prueba = ${fecha_fin_prueba}::date,
        estado = ${estado},
        url_cancelacion = ${url_cancelacion}
      from owned
      where s.id_suscripcion = owned.id_suscripcion
      returning s.id_suscripcion
    )
    select * from updated;`;
    const updatedRow = result[0];
    if (!updatedRow) {
      const res = {
        ok: false,
        error: 'subscription not found'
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
        id_suscripcion: updatedRow.id_suscripcion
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
      error: 'failed to update subscription'
    };
    return new Response(JSON.stringify(res), {
      status: 500,
      headers: {
        'content-type': 'application/json'
      }
    });
  }
});
