


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE OR REPLACE FUNCTION "public"."trg_sus_cost_change_func"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  IF OLD.costo_mensual <> NEW.costo_mensual THEN
    INSERT INTO historial_suscripciones (id_suscripcion, campo_modificado, valor_anterior, valor_nuevo)
    VALUES (NEW.id_suscripcion, 'costo_mensual',
            OLD.costo_mensual, NEW.costo_mensual);
  END IF;

  IF OLD.estado <> NEW.estado THEN
    INSERT INTO historial_suscripciones (id_suscripcion, campo_modificado, valor_anterior, valor_nuevo)
    VALUES (NEW.id_suscripcion, 'estado',
            OLD.estado, NEW.estado);
  END IF;

  IF OLD.ciclo_facturacion <> NEW.ciclo_facturacion THEN
    INSERT INTO historial_suscripciones (id_suscripcion, campo_modificado, valor_anterior, valor_nuevo)
    VALUES (NEW.id_suscripcion, 'ciclo_facturacion',
            OLD.ciclo_facturacion, NEW.ciclo_facturacion);
  END IF;

  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."trg_sus_cost_change_func"() OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."categorias" (
    "id" bigint NOT NULL,
    "nombre" character varying(50) NOT NULL,
    "icon" character varying(50),
    "color" character varying(7)
);


ALTER TABLE "public"."categorias" OWNER TO "postgres";


ALTER TABLE "public"."categorias" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."categorias_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."etiquetas_suscripcion" (
    "id" bigint NOT NULL,
    "id_suscripcion" bigint NOT NULL,
    "etiqueta" character varying(50) NOT NULL
);


ALTER TABLE "public"."etiquetas_suscripcion" OWNER TO "postgres";


ALTER TABLE "public"."etiquetas_suscripcion" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."etiquetas_suscripcion_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."facturas" (
    "id" bigint NOT NULL,
    "id_suscripcion" bigint NOT NULL,
    "monto_centimos" integer NOT NULL,
    "moneda" character(3) DEFAULT 'EUR'::"bpchar" NOT NULL,
    "estado" character varying(30) DEFAULT 'emitida'::character varying NOT NULL,
    "fecha_emision" timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT "facturas_estado_check" CHECK ((("estado")::"text" = ANY ((ARRAY['borrador'::character varying, 'emitida'::character varying, 'pagada'::character varying, 'anulada'::character varying])::"text"[])))
);


ALTER TABLE "public"."facturas" OWNER TO "postgres";


ALTER TABLE "public"."facturas" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."facturas_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."historial_suscripciones" (
    "id" bigint NOT NULL,
    "id_suscripcion" bigint NOT NULL,
    "campo_modificado" character varying(50) NOT NULL,
    "valor_anterior" "text",
    "valor_nuevo" "text",
    "fecha_cambio" timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE "public"."historial_suscripciones" OWNER TO "postgres";


ALTER TABLE "public"."historial_suscripciones" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."historial_suscripciones_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."metodos_pago" (
    "id" bigint NOT NULL,
    "id_usuario" bigint NOT NULL,
    "tipo" character varying(30) DEFAULT 'tarjeta_credito'::character varying NOT NULL,
    "referencia_token" character varying(255),
    "last4" character(4),
    "mes_expiracion" character(2),
    "anio_expiracion" character(4),
    "predeterminado" boolean DEFAULT false NOT NULL,
    "fecha_creacion" timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "payment_name" "text",
    CONSTRAINT "metodos_pago_tipo_check" CHECK ((("tipo")::"text" = ANY ((ARRAY['tarjeta_credito'::character varying, 'tarjeta_debito'::character varying, 'paypal'::character varying, 'transferencia_bancaria'::character varying, 'otro'::character varying])::"text"[])))
);


ALTER TABLE "public"."metodos_pago" OWNER TO "postgres";


ALTER TABLE "public"."metodos_pago" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."metodos_pago_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."miembros_suscripcion" (
    "id" bigint NOT NULL,
    "id_suscripcion" bigint NOT NULL,
    "id_usuario" bigint NOT NULL,
    "role" character varying(30) DEFAULT 'miembro'::character varying NOT NULL,
    "fecha_union" timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT "miembros_suscripcion_role_check" CHECK ((("role")::"text" = ANY ((ARRAY['propietario'::character varying, 'miembro'::character varying])::"text"[])))
);


ALTER TABLE "public"."miembros_suscripcion" OWNER TO "postgres";


ALTER TABLE "public"."miembros_suscripcion" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."miembros_suscripcion_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."notificaciones" (
    "id_notificacion" bigint NOT NULL,
    "id_suscripcion" bigint NOT NULL,
    "id_usuario" bigint NOT NULL,
    "canal" character varying(30) DEFAULT 'en_aplicacion'::character varying NOT NULL,
    "fecha_notificacion" timestamp(0) without time zone NOT NULL,
    "mensaje" "text",
    "estado" character varying(30) DEFAULT 'pendiente'::character varying NOT NULL,
    CONSTRAINT "notificaciones_canal_check" CHECK ((("canal")::"text" = ANY ((ARRAY['correo'::character varying, 'push'::character varying, 'sms'::character varying, 'en_aplicacion'::character varying])::"text"[]))),
    CONSTRAINT "notificaciones_estado_check" CHECK ((("estado")::"text" = ANY ((ARRAY['pendiente'::character varying, 'enviado'::character varying, 'fallido'::character varying, 'descartado'::character varying])::"text"[])))
);


ALTER TABLE "public"."notificaciones" OWNER TO "postgres";


ALTER TABLE "public"."notificaciones" ALTER COLUMN "id_notificacion" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."notificaciones_id_notificacion_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."pagos" (
    "id_pago" bigint NOT NULL,
    "id_suscripcion" bigint NOT NULL,
    "fecha_pago" "date" NOT NULL,
    "monto" numeric(10,2) NOT NULL,
    "moneda" character(3) DEFAULT 'EUR'::"bpchar" NOT NULL,
    "tipo_cambio" numeric(10,6) DEFAULT 1.000000 NOT NULL,
    "estado" character varying(30) DEFAULT 'completado'::character varying NOT NULL,
    "fecha_creacion" timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT "pagos_estado_check" CHECK ((("estado")::"text" = ANY ((ARRAY['pendiente'::character varying, 'completado'::character varying, 'fallido'::character varying, 'reembolsado'::character varying])::"text"[])))
);


ALTER TABLE "public"."pagos" OWNER TO "postgres";


ALTER TABLE "public"."pagos" ALTER COLUMN "id_pago" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."pagos_id_pago_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."preferencias_notificaciones" (
    "id" bigint NOT NULL,
    "id_usuario" bigint NOT NULL,
    "dias_antes" integer DEFAULT 3 NOT NULL,
    "canal" character varying(30) DEFAULT 'en_aplicacion'::character varying NOT NULL,
    "habilitado" boolean DEFAULT true NOT NULL,
    CONSTRAINT "preferencias_notificaciones_canal_check" CHECK ((("canal")::"text" = ANY ((ARRAY['correo'::character varying, 'push'::character varying, 'sms'::character varying, 'en_aplicacion'::character varying])::"text"[])))
);


ALTER TABLE "public"."preferencias_notificaciones" OWNER TO "postgres";


ALTER TABLE "public"."preferencias_notificaciones" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."preferencias_notificaciones_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."suscripciones" (
    "id_suscripcion" bigint NOT NULL,
    "id_usuario" bigint NOT NULL,
    "id_categoria" bigint,
    "id_payment_method" bigint,
    "nombre_servicio" character varying(100) NOT NULL,
    "costo_mensual" numeric(10,2) NOT NULL,
    "moneda" character(3) DEFAULT 'EUR'::"bpchar" NOT NULL,
    "ciclo_facturacion" character varying(30) DEFAULT 'mensual'::character varying NOT NULL,
    "fecha_cobro" "date" NOT NULL,
    "proxima_fecha_cobro" "date",
    "fecha_fin_prueba" "date",
    "estado" character varying(30) DEFAULT 'activa'::character varying NOT NULL,
    "url_cancelacion" character varying(255),
    "fecha_creacion" timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT "suscripciones_ciclo_facturacion_check" CHECK ((("ciclo_facturacion")::"text" = ANY ((ARRAY['semanal'::character varying, 'mensual'::character varying, 'semestral'::character varying, 'anual'::character varying])::"text"[]))),
    CONSTRAINT "suscripciones_estado_check" CHECK ((("estado")::"text" = ANY ((ARRAY['activa'::character varying, 'pausada'::character varying, 'cancelada'::character varying, 'prueba'::character varying])::"text"[])))
);


ALTER TABLE "public"."suscripciones" OWNER TO "postgres";


ALTER TABLE "public"."suscripciones" ALTER COLUMN "id_suscripcion" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."suscripciones_id_suscripcion_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."usuarios" (
    "id_usuario" bigint NOT NULL,
    "nombre" character varying(100) NOT NULL,
    "correo" character varying(100) NOT NULL,
    "configuracion_regional" character varying(10) DEFAULT 'es-ES'::character varying NOT NULL,
    "zona_horaria" character varying(50) DEFAULT 'Europe/Madrid'::character varying NOT NULL,
    "fechacreacion" timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "auth_user_id" "uuid"
);


ALTER TABLE "public"."usuarios" OWNER TO "postgres";


ALTER TABLE "public"."usuarios" ALTER COLUMN "id_usuario" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."usuarios_id_usuario_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



ALTER TABLE ONLY "public"."categorias"
    ADD CONSTRAINT "categorias_nombre_key" UNIQUE ("nombre");



ALTER TABLE ONLY "public"."categorias"
    ADD CONSTRAINT "categorias_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."etiquetas_suscripcion"
    ADD CONSTRAINT "etiquetas_suscripcion_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."facturas"
    ADD CONSTRAINT "facturas_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."historial_suscripciones"
    ADD CONSTRAINT "historial_suscripciones_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."metodos_pago"
    ADD CONSTRAINT "metodos_pago_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."miembros_suscripcion"
    ADD CONSTRAINT "miembros_suscripcion_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."notificaciones"
    ADD CONSTRAINT "notificaciones_pkey" PRIMARY KEY ("id_notificacion");



ALTER TABLE ONLY "public"."pagos"
    ADD CONSTRAINT "pagos_pkey" PRIMARY KEY ("id_pago");



ALTER TABLE ONLY "public"."preferencias_notificaciones"
    ADD CONSTRAINT "preferencias_notificaciones_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."suscripciones"
    ADD CONSTRAINT "suscripciones_pkey" PRIMARY KEY ("id_suscripcion");



ALTER TABLE ONLY "public"."etiquetas_suscripcion"
    ADD CONSTRAINT "uq_etiqueta" UNIQUE ("id_suscripcion", "etiqueta");



ALTER TABLE ONLY "public"."miembros_suscripcion"
    ADD CONSTRAINT "uq_miembro" UNIQUE ("id_suscripcion", "id_usuario");



ALTER TABLE ONLY "public"."preferencias_notificaciones"
    ADD CONSTRAINT "uq_pref" UNIQUE ("id_usuario", "dias_antes", "canal");



ALTER TABLE ONLY "public"."usuarios"
    ADD CONSTRAINT "usuarios_auth_user_id_unique" UNIQUE ("auth_user_id");



ALTER TABLE ONLY "public"."usuarios"
    ADD CONSTRAINT "usuarios_correo_key" UNIQUE ("correo");



ALTER TABLE ONLY "public"."usuarios"
    ADD CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id_usuario");



CREATE INDEX "idx_noti_estado_date" ON "public"."notificaciones" USING "btree" ("estado", "fecha_notificacion");



CREATE INDEX "idx_pagos_sus" ON "public"."pagos" USING "btree" ("id_suscripcion", "fecha_pago");



CREATE INDEX "idx_sus_next_billing" ON "public"."suscripciones" USING "btree" ("proxima_fecha_cobro", "estado");



CREATE INDEX "idx_sus_usuario" ON "public"."suscripciones" USING "btree" ("id_usuario", "estado");



CREATE OR REPLACE TRIGGER "trg_sus_cost_change" AFTER UPDATE ON "public"."suscripciones" FOR EACH ROW EXECUTE FUNCTION "public"."trg_sus_cost_change_func"();



ALTER TABLE ONLY "public"."etiquetas_suscripcion"
    ADD CONSTRAINT "fk_etiqueta_sus" FOREIGN KEY ("id_suscripcion") REFERENCES "public"."suscripciones"("id_suscripcion") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."historial_suscripciones"
    ADD CONSTRAINT "fk_hist_sus" FOREIGN KEY ("id_suscripcion") REFERENCES "public"."suscripciones"("id_suscripcion") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."facturas"
    ADD CONSTRAINT "fk_inv_sus" FOREIGN KEY ("id_suscripcion") REFERENCES "public"."suscripciones"("id_suscripcion") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."miembros_suscripcion"
    ADD CONSTRAINT "fk_mem_sus" FOREIGN KEY ("id_suscripcion") REFERENCES "public"."suscripciones"("id_suscripcion") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."miembros_suscripcion"
    ADD CONSTRAINT "fk_mem_usuario" FOREIGN KEY ("id_usuario") REFERENCES "public"."usuarios"("id_usuario") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notificaciones"
    ADD CONSTRAINT "fk_noti_sus" FOREIGN KEY ("id_suscripcion") REFERENCES "public"."suscripciones"("id_suscripcion") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notificaciones"
    ADD CONSTRAINT "fk_noti_usuario" FOREIGN KEY ("id_usuario") REFERENCES "public"."usuarios"("id_usuario") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."preferencias_notificaciones"
    ADD CONSTRAINT "fk_notpref_usuario" FOREIGN KEY ("id_usuario") REFERENCES "public"."usuarios"("id_usuario") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."pagos"
    ADD CONSTRAINT "fk_pagos_sus" FOREIGN KEY ("id_suscripcion") REFERENCES "public"."suscripciones"("id_suscripcion") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."metodos_pago"
    ADD CONSTRAINT "fk_pm_usuario" FOREIGN KEY ("id_usuario") REFERENCES "public"."usuarios"("id_usuario") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."suscripciones"
    ADD CONSTRAINT "fk_sus_categoria" FOREIGN KEY ("id_categoria") REFERENCES "public"."categorias"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."suscripciones"
    ADD CONSTRAINT "fk_sus_pm" FOREIGN KEY ("id_payment_method") REFERENCES "public"."metodos_pago"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."suscripciones"
    ADD CONSTRAINT "fk_sus_usuario" FOREIGN KEY ("id_usuario") REFERENCES "public"."usuarios"("id_usuario") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."usuarios"
    ADD CONSTRAINT "usuarios_auth_user_id_fkey" FOREIGN KEY ("auth_user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE "public"."categorias" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."etiquetas_suscripcion" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."facturas" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."historial_suscripciones" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."metodos_pago" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "metodos_pago_select_own" ON "public"."metodos_pago" FOR SELECT TO "authenticated" USING (("id_usuario" IN ( SELECT "u"."id_usuario"
   FROM "public"."usuarios" "u"
  WHERE ("u"."auth_user_id" = "auth"."uid"()))));



ALTER TABLE "public"."miembros_suscripcion" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."notificaciones" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."pagos" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."preferencias_notificaciones" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."suscripciones" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."usuarios" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "usuarios_select_own" ON "public"."usuarios" FOR SELECT TO "authenticated" USING (("auth_user_id" = "auth"."uid"()));





ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";






















































































































































GRANT ALL ON FUNCTION "public"."trg_sus_cost_change_func"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_sus_cost_change_func"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_sus_cost_change_func"() TO "service_role";


















GRANT ALL ON TABLE "public"."categorias" TO "anon";
GRANT ALL ON TABLE "public"."categorias" TO "authenticated";
GRANT ALL ON TABLE "public"."categorias" TO "service_role";



GRANT ALL ON SEQUENCE "public"."categorias_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."categorias_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."categorias_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."etiquetas_suscripcion" TO "anon";
GRANT ALL ON TABLE "public"."etiquetas_suscripcion" TO "authenticated";
GRANT ALL ON TABLE "public"."etiquetas_suscripcion" TO "service_role";



GRANT ALL ON SEQUENCE "public"."etiquetas_suscripcion_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."etiquetas_suscripcion_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."etiquetas_suscripcion_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."facturas" TO "anon";
GRANT ALL ON TABLE "public"."facturas" TO "authenticated";
GRANT ALL ON TABLE "public"."facturas" TO "service_role";



GRANT ALL ON SEQUENCE "public"."facturas_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."facturas_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."facturas_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."historial_suscripciones" TO "anon";
GRANT ALL ON TABLE "public"."historial_suscripciones" TO "authenticated";
GRANT ALL ON TABLE "public"."historial_suscripciones" TO "service_role";



GRANT ALL ON SEQUENCE "public"."historial_suscripciones_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."historial_suscripciones_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."historial_suscripciones_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."metodos_pago" TO "anon";
GRANT ALL ON TABLE "public"."metodos_pago" TO "authenticated";
GRANT ALL ON TABLE "public"."metodos_pago" TO "service_role";



GRANT ALL ON SEQUENCE "public"."metodos_pago_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."metodos_pago_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."metodos_pago_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."miembros_suscripcion" TO "anon";
GRANT ALL ON TABLE "public"."miembros_suscripcion" TO "authenticated";
GRANT ALL ON TABLE "public"."miembros_suscripcion" TO "service_role";



GRANT ALL ON SEQUENCE "public"."miembros_suscripcion_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."miembros_suscripcion_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."miembros_suscripcion_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."notificaciones" TO "anon";
GRANT ALL ON TABLE "public"."notificaciones" TO "authenticated";
GRANT ALL ON TABLE "public"."notificaciones" TO "service_role";



GRANT ALL ON SEQUENCE "public"."notificaciones_id_notificacion_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."notificaciones_id_notificacion_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."notificaciones_id_notificacion_seq" TO "service_role";



GRANT ALL ON TABLE "public"."pagos" TO "anon";
GRANT ALL ON TABLE "public"."pagos" TO "authenticated";
GRANT ALL ON TABLE "public"."pagos" TO "service_role";



GRANT ALL ON SEQUENCE "public"."pagos_id_pago_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."pagos_id_pago_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."pagos_id_pago_seq" TO "service_role";



GRANT ALL ON TABLE "public"."preferencias_notificaciones" TO "anon";
GRANT ALL ON TABLE "public"."preferencias_notificaciones" TO "authenticated";
GRANT ALL ON TABLE "public"."preferencias_notificaciones" TO "service_role";



GRANT ALL ON SEQUENCE "public"."preferencias_notificaciones_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."preferencias_notificaciones_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."preferencias_notificaciones_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."suscripciones" TO "anon";
GRANT ALL ON TABLE "public"."suscripciones" TO "authenticated";
GRANT ALL ON TABLE "public"."suscripciones" TO "service_role";



GRANT ALL ON SEQUENCE "public"."suscripciones_id_suscripcion_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."suscripciones_id_suscripcion_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."suscripciones_id_suscripcion_seq" TO "service_role";



GRANT ALL ON TABLE "public"."usuarios" TO "anon";
GRANT ALL ON TABLE "public"."usuarios" TO "authenticated";
GRANT ALL ON TABLE "public"."usuarios" TO "service_role";



GRANT ALL ON SEQUENCE "public"."usuarios_id_usuario_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."usuarios_id_usuario_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."usuarios_id_usuario_seq" TO "service_role";









ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";































