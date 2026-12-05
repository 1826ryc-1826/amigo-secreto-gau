
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  randomBytes,
  randomInt,
  createHash,
  timingSafeEqual,
} from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// CONEXION CON SUPABASE

function database() {
  return createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );
}

// RESPUESTAS DE LA API

function respuesta(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store, private",
    },
  });
}

// FUNCIONES DE SEGURIDAD

function hash(texto: string) {
  return createHash("sha256")
    .update(texto)
    .digest("hex");
}

function comparar(a: string, b: string) {
  return timingSafeEqual(
    Buffer.from(hash(a)),
    Buffer.from(hash(b))
  );
}

function generarCodigo() {
  const caracteres = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  return Array.from(
    { length: 5 },
    () => caracteres[randomInt(caracteres.length)]
  ).join("");
}

function administradorValido(codigo: string) {
  const clave = process.env.AMIGO_ADMIN_PIN;

  if (!clave || clave.length < 12) return false;

  return comparar(codigo, clave);
}

function idValido(id: unknown): id is string {
  return (
    typeof id === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  );
}

// ORDEN ALEATORIO SEGURO

function mezclar(lista: string[]) {
  const resultado = [...lista];

  for (let i = resultado.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);

    [resultado[i], resultado[j]] = [
      resultado[j],
      resultado[i],
    ];
  }

  return resultado;
}

// CONTROL DE INTENTOS

async function permitirIntento(
  db: ReturnType<typeof database>,
  identificador: string,
  limite: number
) {
  const { data, error } = await db.rpc(
    "amigo_control_intentos",
    {
      p_identificador: hash(identificador),
      p_limite: limite,
    }
  );

  if (error) throw error;

  return data === true;
}

// CONSULTA PUBLICA DE PARTICIPANTES

export async function GET() {
  try {
    const db = database();

    const { data: configuracion, error: errorConfig } =
      await db
        .from("amigo_configuracion")
        .select("estado")
        .eq("id", 1)
        .single();

    if (errorConfig) throw errorConfig;

    const { data: participantes, error } = await db
      .from("amigo_participantes")
      .select("id, nombre")
      .order("nombre");

    if (error) throw error;

    return respuesta({
      estado: configuracion.estado,
      participantes,
    });
  } catch {
    return respuesta(
      { error: "No se pudo cargar la información." },
      500
    );
  }
}

// OPERACIONES DE LA APLICACION

export async function POST(req: NextRequest) {
  try {
    const db = database();
    const body = await req.json();

    const accion = String(body.accion || "");
    const codigo = String(body.codigo || "");
    const id = body.id;
    const nombre = String(body.nombre || "").trim();

    if (codigo.length > 256) {
      return respuesta(
        { error: "Código incorrecto." },
        400
      );
    }

    const ip =
      req.headers
        .get("x-vercel-forwarded-for")
        ?.split(",")[0]
        .trim() || "desconocido";

    // CONSULTA INDIVIDUAL DEL PARTICIPANTE

    if (accion === "consultar") {
      if (!idValido(id)) {
        return respuesta(
          { error: "Selecciona un participante." },
          400
        );
      }

      const permitidoIP = await permitirIntento(
        db,
        `consulta-ip:${ip}`,
        150
      );

      const permitidoUsuario = await permitirIntento(
        db,
        `consulta-usuario:${id}`,
        10
      );

      if (!permitidoIP || !permitidoUsuario) {
        return respuesta(
          {
            error:
              "Demasiados intentos. Intenta nuevamente en 15 minutos.",
          },
          429
        );
      }

      const { data: participante, error } = await db
        .from("amigo_participantes")
        .select("id, nombre, codigo_hash")
        .eq("id", id)
        .maybeSingle();

      if (error) throw error;

      if (
        !participante ||
        !comparar(
          hash(codigo.trim().toUpperCase()),
          participante.codigo_hash
        )
      ) {
        return respuesta(
          { error: "Código personal incorrecto." },
          401
        );
      }

      const { data: config, error: errorConfig } =
        await db
          .from("amigo_configuracion")
          .select("estado")
          .eq("id", 1)
          .single();

      if (errorConfig) throw errorConfig;

      if (config.estado !== "Confirmado") {
        return respuesta(
          {
            error:
              "El sorteo todavía no fue confirmado.",
          },
          409
        );
      }

      const { data: asignacion, error: errorAsignacion } =
        await db
          .from("amigo_asignaciones")
          .select("amigo_id")
          .eq("participante_id", id)
          .single();

      if (errorAsignacion) throw errorAsignacion;

      const { data: amigo, error: errorAmigo } =
        await db
          .from("amigo_participantes")
          .select("nombre")
          .eq("id", asignacion.amigo_id)
          .single();

      if (errorAmigo) throw errorAmigo;

      return respuesta({
        participante: participante.nombre,
        amigo: amigo.nombre,
      });
    }

    // AUTENTICACION DE ADMINISTRACION

    if (!administradorValido(codigo)) {
      const permitidoIP = await permitirIntento(
        db,
        `admin-ip:${ip}`,
        10
      );

      const permitidoGlobal = await permitirIntento(
        db,
        "admin-global",
        100
      );

      if (!permitidoIP || !permitidoGlobal) {
        return respuesta(
          {
            error:
              "Demasiados intentos. Intenta nuevamente en 15 minutos.",
          },
          429
        );
      }

      return respuesta(
        { error: "Código de administración incorrecto." },
        401
      );
    }

    // PANEL DE ADMINISTRACION

    if (accion === "admin") {
      const { data: participantes, error: e1 } =
        await db
          .from("amigo_participantes")
          .select("id, nombre")
          .order("nombre");

      const { data: asignaciones, error: e2 } =
        await db
          .from("amigo_asignaciones")
          .select("participante_id, amigo_id");

      const { data: configuracion, error: e3 } =
        await db
          .from("amigo_configuracion")
          .select("*")
          .eq("id", 1)
          .single();

      if (e1 || e2 || e3) {
        throw e1 || e2 || e3;
      }

      return respuesta({
        participantes,
        asignaciones,
        configuracion,
      });
    }

    // REGISTRAR PARTICIPANTE

    if (accion === "registrar") {
      if (!nombre || nombre.length > 150) {
        return respuesta(
          { error: "Ingresa un nombre válido." },
          400
        );
      }

      const codigoPersonal = generarCodigo();

      const { data, error } = await db.rpc(
        "amigo_registrar",
        {
          p_nombre: nombre,
          p_codigo_hash: hash(codigoPersonal),
        }
      );

      if (error) {
        return respuesta(
          {
            error:
              "No se pudo registrar. Verifica el nombre, el límite de participantes y el estado del sorteo.",
          },
          400
        );
      }

      return respuesta({
        mensaje: "Participante registrado.",
        id: data,
        nombre,
        codigoPersonal,
      });
    }

    // EDITAR PARTICIPANTE

    if (accion === "editar") {
      if (
        !idValido(id) ||
        !nombre ||
        nombre.length > 150
      ) {
        return respuesta(
          { error: "Datos incorrectos." },
          400
        );
      }

      const { error } = await db.rpc(
        "amigo_editar",
        {
          p_id: id,
          p_nombre: nombre,
        }
      );

      if (error) {
        return respuesta(
          { error: "No se pudo editar el participante." },
          400
        );
      }

      return respuesta({
        mensaje: "Participante actualizado.",
      });
    }

    // ELIMINAR PARTICIPANTE

    if (accion === "eliminar") {
      if (!idValido(id)) {
        return respuesta(
          { error: "Participante incorrecto." },
          400
        );
      }

      const { error } = await db.rpc(
        "amigo_eliminar",
        { p_id: id }
      );

      if (error) {
        return respuesta(
          {
            error:
              "No se pudo eliminar el participante.",
          },
          400
        );
      }

      return respuesta({
        mensaje: "Participante eliminado.",
      });
    }

    // RESTABLECER CODIGO PERSONAL

    if (accion === "restablecer") {
      if (!idValido(id)) {
        return respuesta(
          { error: "Participante incorrecto." },
          400
        );
      }

      const codigoPersonal = generarCodigo();

      const { data, error } = await db
        .from("amigo_participantes")
        .update({
          codigo_hash: hash(codigoPersonal),
        })
        .eq("id", id)
        .select("id, nombre")
        .single();

      if (error) throw error;

      return respuesta({
        mensaje: "Nuevo código generado.",
        id: data.id,
        nombre: data.nombre,
        codigoPersonal,
      });
    }

    // EJECUTAR SORTEO

    if (accion === "sortear") {
      const { data: participantes, error } =
        await db
          .from("amigo_participantes")
          .select("id");

      if (error) throw error;

      if (
        participantes.length < 30 ||
        participantes.length > 32
      ) {
        return respuesta(
          {
            error:
              "Se requieren entre 30 y 32 participantes.",
          },
          400
        );
      }

      const orden = mezclar(
        participantes.map((p) => p.id)
      );

      const { data, error: errorSorteo } =
        await db.rpc("amigo_sortear", {
          p_orden: orden,
        });

      if (errorSorteo) {
        return respuesta(
          {
            error:
              "No se pudo realizar el sorteo. Verifica su estado.",
          },
          400
        );
      }

      return respuesta({
        mensaje: "Sorteo realizado correctamente.",
        total: data,
      });
    }

    // CONFIRMAR SORTEO DEFINITIVO

    if (accion === "confirmar") {
      const { error } = await db.rpc(
        "amigo_confirmar"
      );

      if (error) {
        return respuesta(
          {
            error:
              "No existe un sorteo pendiente de confirmación.",
          },
          400
        );
      }

      return respuesta({
        mensaje: "Sorteo confirmado definitivamente.",
      });
    }

    return respuesta(
      { error: "Operación no válida." },
      400
    );
  } catch {
    return respuesta(
      {
        error:
          "Ocurrió un error al procesar la solicitud.",
      },
      500
    );
  }
}
