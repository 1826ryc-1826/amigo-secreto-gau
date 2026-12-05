
"use client";

import { useEffect, useState } from "react";
import {
  Gift,
  TreePine,
  Snowflake,
  LockKeyhole,
  Users,
  Shuffle,
  CheckCircle2,
  Copy,
  LogOut,
  Trash2,
  Pencil,
  KeyRound,
  Plus,
  RefreshCw,
  ArrowLeft,
} from "lucide-react";

type Participante = {
  id: string;
  nombre: string;
};

type Asignacion = {
  participante_id: string;
  amigo_id: string;
};

type Codigo = {
  id: string;
  nombre: string;
  codigoPersonal: string;
};

type Resultado = {
  participante: string;
  amigo: string;
};

export default function Home() {
  const [vista, setVista] = useState("participante");
  const [participantes, setParticipantes] =
    useState<Participante[]>([]);
  const [asignaciones, setAsignaciones] =
    useState<Asignacion[]>([]);
  const [estado, setEstado] = useState("Pendiente");

  const [id, setId] = useState("");
  const [codigo, setCodigo] = useState("");
  const [adminPin, setAdminPin] = useState("");
  const [adminActivo, setAdminActivo] = useState(false);

  const [nombre, setNombre] = useState("");
  const [codigos, setCodigos] = useState<Codigo[]>([]);
  const [resultado, setResultado] =
    useState<Resultado | null>(null);

  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  async function cargarPublico() {
    try {
      const res = await fetch("/api/amigo", {
        cache: "no-store",
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error);
      }

      setParticipantes(data.participantes || []);
      setEstado(data.estado);
    } catch {
      setError("No se pudo cargar la información.");
    }
  }

  useEffect(() => {
    cargarPublico();
  }, []);

  async function solicitar(
    accion: string,
    clave: string,
    datos: Record<string, unknown> = {}
  ) {
    const res = await fetch("/api/amigo", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      cache: "no-store",
      body: JSON.stringify({
        ...datos,
        accion,
        codigo: clave,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(
        data.error || "No se pudo completar la operación."
      );
    }

    return data;
  }

  async function cargarAdmin() {
    const data = await solicitar("admin", adminPin);

    setParticipantes(data.participantes || []);
    setAsignaciones(data.asignaciones || []);
    setEstado(data.configuracion.estado);
  }

  async function ingresarAdmin() {
    setOcupado(true);
    setError("");
    setMensaje("");

    try {
      await cargarAdmin();
      setAdminActivo(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  async function consultar() {
    setOcupado(true);
    setError("");
    setMensaje("");
    setResultado(null);

    try {
      const data = await solicitar(
        "consultar",
        codigo.trim(),
        { id }
      );

      setResultado(data);
      setCodigo("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  async function operarAdmin(
    accion: string,
    datos: Record<string, unknown> = {}
  ) {
    setOcupado(true);
    setError("");
    setMensaje("");

    try {
      const data = await solicitar(
        accion,
        adminPin,
        datos
      );

      if (data.codigoPersonal) {
        setCodigos((prev) => [
          ...prev.filter((c) => c.id !== data.id),
          {
            id: data.id,
            nombre: data.nombre,
            codigoPersonal: data.codigoPersonal,
          },
        ]);
      }

      if (accion === "registrar") {
        setNombre("");
      }

      if (accion === "eliminar") {
        setCodigos((prev) =>
          prev.filter((c) => c.id !== datos.id)
        );
      }

      if (accion === "editar") {
        setCodigos((prev) =>
          prev.map((c) =>
            c.id === datos.id
              ? { ...c, nombre: String(datos.nombre) }
              : c
          )
        );
      }

      setMensaje(
        data.mensaje || "Información actualizada."
      );

      await cargarAdmin();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  function editar(p: Participante) {
    const nuevo = window.prompt(
      "Nombre del participante:",
      p.nombre
    );

    if (nuevo && nuevo.trim()) {
      operarAdmin("editar", {
        id: p.id,
        nombre: nuevo.trim(),
      });
    }
  }

  function eliminar(p: Participante) {
    if (
      window.confirm(
        `¿Eliminar a ${p.nombre} del sorteo?`
      )
    ) {
      operarAdmin("eliminar", { id: p.id });
    }
  }

  function restablecer(p: Participante) {
    if (
      window.confirm(
        `¿Generar un nuevo código para ${p.nombre}? El anterior dejará de funcionar.`
      )
    ) {
      operarAdmin("restablecer", { id: p.id });
    }
  }

  async function copiar(texto: string) {
    try {
      await navigator.clipboard.writeText(texto);
      setMensaje("Copiado correctamente.");
      setError("");
    } catch {
      setError("No se pudo copiar el texto.");
    }
  }

  function salir() {
    if (
      adminActivo &&
      codigos.length > 0 &&
      !window.confirm(
        "Los códigos visibles dejarán de mostrarse. ¿Deseas salir?"
      )
    ) {
      return;
    }

    setAdminActivo(false);
    setAdminPin("");
    setCodigo("");
    setResultado(null);
    setAsignaciones([]);
    setCodigos([]);
    setError("");
    setMensaje("");
    setId("");
    setVista("participante");
    cargarPublico();
  }

  function nombreDe(participanteId: string) {
    return (
      participantes.find(
        (p) => p.id === participanteId
      )?.nombre || "Sin asignar"
    );
  }

  return (
    <main className="pagina">
      <div className="decoracion">
        <Snowflake />
        <Snowflake />
        <Snowflake />
        <Snowflake />
        <Snowflake />
        <Snowflake />
      </div>

      <header className="encabezado">
        <div className="logo-navidad">
          <Gift size={42} />
        </div>

        <h1>Amigo Secreto GAU</h1>

        <div className="subtitulo">
          <TreePine size={18} />
          Navidad 2026
          <TreePine size={18} />
        </div>

        <p>La magia de regalar y compartir</p>
      </header>

      {error && (
        <div className="alerta error" role="alert">
          {error}
        </div>
      )}

      {mensaje && (
        <div className="alerta exito" role="status">
          {mensaje}
        </div>
      )}

      {/* PANTALLA DEL PARTICIPANTE */}

      {vista === "participante" && !resultado && (
        <section className="tarjeta acceso">
          <div className="icono-central">
            <Gift size={32} />
          </div>

          <h2>¡Descubre tu amigo secreto!</h2>

          <p className="descripcion">
            Selecciona tu nombre e ingresa tu código
            personal.
          </p>

          {estado !== "Confirmado" && (
            <div className="aviso">
              El sorteo aún no está disponible.
              Pronto podrás descubrir tu amigo secreto.
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              consultar();
            }}
          >
            <label htmlFor="participante">
              Nombre del participante
            </label>

            <select
              id="participante"
              value={id}
              onChange={(e) => setId(e.target.value)}
              required
              disabled={ocupado}
            >
              <option value="">
                Selecciona tu nombre
              </option>

              {participantes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>

            <label htmlFor="codigo">
              Código personal
            </label>

            <input
              id="codigo"
              type="password"
              value={codigo}
              onChange={(e) =>
                setCodigo(e.target.value.toUpperCase())
              }
              placeholder="Ingresa tu código secreto"
              autoComplete="off"
              maxLength={5}
              required
              disabled={ocupado}
            />

            <button
              className="boton principal"
              disabled={
                ocupado ||
                !id ||
                !codigo ||
                estado !== "Confirmado"
              }
            >
              <Gift size={19} />
              {ocupado
                ? "Consultando..."
                : "Descubrir mi amigo secreto"}
            </button>
          </form>

          <div className="separador" />

          <button
            className="enlace-admin"
            disabled={ocupado}
            onClick={() => {
              setVista("admin");
              setCodigo("");
              setError("");
              setMensaje("");
            }}
          >
            <LockKeyhole size={16} />
            Acceso de administración
          </button>
        </section>
      )}

      {/* RESULTADO INDIVIDUAL */}

      {vista === "participante" && resultado && (
        <section className="tarjeta acceso resultado">
          <div className="regalo-grande">🎁</div>

          <h2>¡Hola, {resultado.participante}!</h2>

          <p>
            La persona a quien debes regalar es:
          </p>

          <div className="nombre-secreto">
            {resultado.amigo}
          </div>

          <p>🤫 Recuerda mantenerlo en secreto.</p>

          <h3 className="felicitacion">
            ¡Felices fiestas!
          </h3>

          <button
            className="boton principal"
            onClick={salir}
          >
            <LogOut size={18} />
            Cerrar sesión
          </button>
        </section>
      )}

      {/* ACCESO DE ADMINISTRACION */}

      {vista === "admin" && !adminActivo && (
        <section className="tarjeta acceso">
          <div className="icono-central">
            <LockKeyhole size={32} />
          </div>

          <h2>Administración</h2>

          <p className="descripcion">
            Acceso exclusivo para la persona autorizada.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              ingresarAdmin();
            }}
          >
            <label htmlFor="adminPin">
              Código de administración
            </label>

            <input
              id="adminPin"
              type="password"
              value={adminPin}
              onChange={(e) =>
                setAdminPin(e.target.value)
              }
              placeholder="Ingresa el código maestro"
              autoComplete="off"
              required
              disabled={ocupado}
            />

            <button
              className="boton principal"
              disabled={ocupado || !adminPin}
            >
              <LockKeyhole size={18} />
              {ocupado ? "Ingresando..." : "Ingresar"}
            </button>
          </form>

          <button
            className="enlace-admin"
            onClick={salir}
            disabled={ocupado}
          >
            <ArrowLeft size={16} />
            Volver al inicio
          </button>
        </section>
      )}

      {/* PANEL DE ADMINISTRACION */}

      {vista === "admin" && adminActivo && (
        <section className="tarjeta panel">
          <div className="panel-superior">
            <div>
              <h2>Panel de administración</h2>
              <p>Gestión del sorteo navideño GAU</p>
            </div>

            <button
              className="boton secundario"
              onClick={salir}
              disabled={ocupado}
            >
              <LogOut size={17} />
              Salir
            </button>
          </div>

          <div className="indicadores">
            <div className="indicador">
              <Users size={24} />
              <span>Participantes</span>
              <strong>
                {participantes.length} / 32
              </strong>
            </div>

            <div className="indicador">
              <Shuffle size={24} />
              <span>Estado del sorteo</span>
              <strong>{estado}</strong>
            </div>

            <div className="indicador">
              <Gift size={24} />
              <span>Asignaciones</span>
              <strong>{asignaciones.length}</strong>
            </div>
          </div>

          {estado === "Pendiente" && (
            <div className="bloque">
              <h3>Registrar participante</h3>

              <form
                className="registro"
                onSubmit={(e) => {
                  e.preventDefault();
                  operarAdmin("registrar", { nombre });
                }}
              >
                <input
                  aria-label="Nombre completo"
                  value={nombre}
                  onChange={(e) =>
                    setNombre(e.target.value)
                  }
                  placeholder="Nombre completo"
                  maxLength={150}
                  required
                  disabled={ocupado}
                />

                <button
                  className="boton principal"
                  disabled={
                    ocupado ||
                    !nombre.trim() ||
                    participantes.length >= 32
                  }
                >
                  <Plus size={18} />
                  Agregar
                </button>
              </form>
            </div>
          )}

          {codigos.length > 0 && (
            <div className="bloque codigos">
              <h3>Códigos personales generados</h3>

              <p>
                Copia y envía cada código únicamente
                a su participante. Los códigos no
                volverán a mostrarse al cerrar o
                actualizar la página.
              </p>

              {codigos.map((c) => (
                <div className="fila-codigo" key={c.id}>
                  <div>
                    <strong>{c.nombre}</strong>
                    <code>{c.codigoPersonal}</code>
                  </div>

                  <button
                    className="boton secundario"
                    onClick={() =>
                      copiar(
                        `🎄 Amigo Secreto GAU 2026\n\n` +
                        `Hola, ${c.nombre}.\n\n` +
                        `Tu código personal es: ${c.codigoPersonal}\n\n` +
                        `Ingresa a: ${window.location.origin}\n\n` +
                        `Selecciona tu nombre e ingresa tu código. ` +
                        `Podrás consultar tu amigo secreto cuando ` +
                        `el sorteo esté confirmado.\n\n` +
                        `¡No compartas tu código! 🎁`
                      )
                    }
                  >
                    <Copy size={16} />
                    Copiar mensaje
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="bloque">
            <div className="titulo-tabla">
              <h3>Lista de participantes</h3>

              <button
                className="boton secundario"
                disabled={ocupado}
                onClick={() => operarAdmin("admin")}
              >
                <RefreshCw size={16} />
                Actualizar
              </button>
            </div>

            <div className="tabla-contenedor">
              <table>
                <thead>
                  <tr>
                    <th>Nro.</th>
                    <th>Participante</th>

                    {estado !== "Pendiente" && (
                      <th>Amigo secreto</th>
                    )}

                    <th>Acciones</th>
                  </tr>
                </thead>

                <tbody>
                  {participantes.map((p, i) => {
                    const asignacion =
                      asignaciones.find(
                        (a) => a.participante_id === p.id
                      );

                    return (
                      <tr key={p.id}>
                        <td>{i + 1}</td>
                        <td>{p.nombre}</td>

                        {estado !== "Pendiente" && (
                          <td className="asignado">
                            {asignacion
                              ? nombreDe(asignacion.amigo_id)
                              : "Sin asignar"}
                          </td>
                        )}

                        <td>
                          <div className="acciones">
                            {estado === "Pendiente" && (
                              <>
                                <button
                                  className="boton-icono"
                                  title="Editar nombre"
                                  aria-label="Editar nombre"
                                  disabled={ocupado}
                                  onClick={() => editar(p)}
                                >
                                  <Pencil size={17} />
                                </button>

                                <button
                                  className="boton-icono peligro"
                                  title="Eliminar participante"
                                  aria-label="Eliminar participante"
                                  disabled={ocupado}
                                  onClick={() => eliminar(p)}
                                >
                                  <Trash2 size={17} />
                                </button>
                              </>
                            )}

                            <button
                              className="boton-icono"
                              title="Restablecer código"
                              aria-label="Restablecer código"
                              disabled={ocupado}
                              onClick={() => restablecer(p)}
                            >
                              <KeyRound size={17} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {participantes.length === 0 && (
                <p className="vacio">
                  Todavía no hay participantes registrados.
                </p>
              )}
            </div>
          </div>

          <div className="bloque">
            <h3>Gestionar sorteo</h3>

            <p>
              Se requieren entre 30 y 32 participantes.
              Nadie se asignará a sí mismo y no habrá
              asignaciones recíprocas.
            </p>

            <div className="acciones-sorteo">
              {estado !== "Confirmado" && (
                <button
                  className="boton principal"
                  disabled={
                    ocupado ||
                    participantes.length < 30 ||
                    participantes.length > 32
                  }
                  onClick={() => {
                    if (
                      window.confirm(
                        "¿Deseas realizar el sorteo? Esto reemplazará cualquier sorteo anterior no confirmado."
                      )
                    ) {
                      operarAdmin("sortear");
                    }
                  }}
                >
                  <Shuffle size={19} />
                  {estado === "Sorteado"
                    ? "Repetir sorteo"
                    : "Realizar sorteo"}
                </button>
              )}

              {estado === "Sorteado" && (
                <button
                  className="boton dorado"
                  disabled={ocupado}
                  onClick={() => {
                    if (
                      window.confirm(
                        "¿Confirmar definitivamente el sorteo? Los participantes podrán consultar sus resultados y no podrás repetirlo."
                      )
                    ) {
                      operarAdmin("confirmar");
                    }
                  }}
                >
                  <CheckCircle2 size={19} />
                  Confirmar sorteo
                </button>
              )}

              {estado === "Confirmado" && (
                <div className="confirmado">
                  <CheckCircle2 size={24} />
                  Sorteo confirmado. Los participantes
                  ya pueden consultar sus resultados.
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      <footer>
        <TreePine size={16} />
        GAU · Navidad 2026
        <TreePine size={16} />
        <p>Tu amigo secreto, nuestro secreto.</p>
      </footer>
    </main>
  );
}
