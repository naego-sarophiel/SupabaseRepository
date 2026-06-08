// Setup type definitions for built-in Supabase Runtime APIs
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import postgres from 'https://deno.land/x/postgresjs@v3.4.5/mod.js';
import { z } from 'npm:zod';
const sql = postgres(Deno.env.get('SUPABASE_DB_URL'));
const payloadSchema = z.object({
  id_suscripcion: z.number().int().positive()
});
Deno.serve(async (req)=>{
  if (req.method !== 'POST') {
    const res = {
      ok: false,
      error: 'expected POST request'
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
  const { id_suscripcion } = parsed.data;
  try {
    // Using a CTE to return what we deleted
    const result = await sql`with deleted as (
      delete from public.suscripciones
      where id_suscripcion = ${id_suscripcion}
      returning id_suscripcion
    )
    select * from deleted;`;
    const deletedRow = result[0];
    if (!deletedRow) {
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
      deleted: {
        id_suscripcion: deletedRow.id_suscripcion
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
      error: 'failed to delete subscription'
    };
    return new Response(JSON.stringify(res), {
      status: 500,
      headers: {
        'content-type': 'application/json'
      }
    });
  }
});
