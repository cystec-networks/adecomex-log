import { useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Mic, Maximize2, MoreHorizontal, Move, FileText, Minus, X, MessageCircleQuestion, RotateCcw, Square, Volume2, VolumeX } from "lucide-react";
import { toast } from "@/lib/avisos";

import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import {
  ASISTENTE_MAX_CARACTERES,
  ASISTENTE_NOMBRE,
  borrarHistorialSesion,
  guardarHistorialSesion,
  leerHistorialSesion,
  textoVisibleAgente,
} from "@/lib/asistente-virtual";
import { ASISTENTE_CLAVE_MODO_VOZ } from "@/lib/asistente-voz";
import { useLecturaVoz } from "@/hooks/use-lectura-voz";
import avatar from "@/assets/asistente-avatar.png";
import { AGENTE_INICIAL, AGENTE_PREFERENCIA, guardarCoordenadasAgente, normalizarPosicionAgente, superaUmbralArrastre, ubicarAgente, type PosicionAgente } from "@/lib/agente-posicion";
import { guardarPreferenciaCuenta, leerPreferenciaCuenta } from "@/lib/preferencias-cuenta";
import { useMensajesAgente, useEntradaVozAgente } from "@/components/agente-ajustes";
import { useEntradaVoz } from "@/components/agente-entrada-voz";
import { AgenteBurbuja } from "@/components/agente-burbuja";
import { puedeAnimarAgente } from "@/lib/agente-aviso";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { defaultComponents, type Components } from "streamdown";
import { VisorNormativaDialog } from "@/components/normativa/visor-normativa-dialog";
import { parsearEnlaceCita, type CitaNormativa } from "@/lib/normativa-visor";
import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
  type PromptInputMessage,
} from "@/components/ai-elements/prompt-input";
import { Suggestion } from "@/components/ai-elements/suggestion";
import { Shimmer } from "@/components/ai-elements/shimmer";

const SALUDO =
  "¡Hola! Soy el Agente de ADECOMEX. Puedo orientarte sobre procedimientos aduaneros, comercio exterior, documentación de importación y exportación, y sobre cómo usar la plataforma. No consulto datos de Expedientes, clientes ni facturas: para eso usa la pantalla correspondiente del sistema.";

function textoError(error: Error | undefined): string {
  if (!error?.message) return "No se pudo obtener respuesta del Agente. Inténtalo de nuevo.";
  try {
    const datos = JSON.parse(error.message) as { error?: string };
    if (datos?.error) return datos.error;
  } catch {
    /* no es JSON: se muestra tal cual */
  }
  if (/failed to fetch|network/i.test(error.message)) return "Sin conexión con el Agente. Revisa tu conexión a internet.";
  return error.message;
}

function textoMensaje(m: UIMessage) {
  const texto = m.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join("");
  return m.role === "assistant" ? textoVisibleAgente(texto) : texto;
}

export function AsistenteVirtual() {
  const [abierto, setAbierto] = useState(false);
  const [usuarioId, setUsuarioId] = useState<string | null>(null);
  const [sesionAviso, setSesionAviso] = useState("");
  const [saludando, setSaludando] = useState(false);
  const mensajesAgente = useMensajesAgente(usuarioId);
  const saludar = () => {
    if (puedeAnimarAgente(mensajesAgente.isSuccess && mensajesAgente.data,
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      document.visibilityState === "visible" && document.hasFocus())) setSaludando(true);
  };
  useEffect(() => {
    const movimiento = window.matchMedia("(prefers-reduced-motion: reduce)");
    const detenerSaludo = () => {
      if (!puedeAnimarAgente(mensajesAgente.isSuccess && mensajesAgente.data,
        movimiento.matches, document.visibilityState === "visible" && document.hasFocus())) setSaludando(false);
    };
    detenerSaludo();
    document.addEventListener("visibilitychange", detenerSaludo);
    window.addEventListener("blur", detenerSaludo);
    movimiento.addEventListener("change", detenerSaludo);
    return () => {
      document.removeEventListener("visibilitychange", detenerSaludo);
      window.removeEventListener("blur", detenerSaludo);
      movimiento.removeEventListener("change", detenerSaludo);
    };
  }, [mensajesAgente.isSuccess, mensajesAgente.data]);
  const [ventana, setVentana] = useState({ ancho: 1280, alto: 1800 });
  const [eleccion, setEleccion] = useState<PosicionAgente | null>(null);
  const [desplazamiento, setDesplazamiento] = useState<{ x: number; y: number } | null>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const arrastre = useRef<{ x: number; y: number; inicioX: number; inicioY: number; movido: boolean } | null>(null);
  const evitarClic = useRef(false);
  const lanzador = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let vivo = true;
    void supabase.auth.getSession().then(({ data }) => { if (vivo) { setUsuarioId(data.session?.user.id ?? null); setSesionAviso(data.session ? data.session.user.last_sign_in_at ?? data.session.user.created_at ?? "actual" : ""); } });
    const { data } = supabase.auth.onAuthStateChange((_evento, session) => {
      setUsuarioId(session?.user.id ?? null);
      setSesionAviso(session ? session.user.last_sign_in_at ?? session.user.created_at ?? "actual" : "");
    });
    const medir = () => setVentana({ ancho: window.innerWidth, alto: window.innerHeight });
    medir(); window.addEventListener("resize", medir);
    return () => { vivo = false; data.subscription.unsubscribe(); window.removeEventListener("resize", medir); };
  }, []);
  useEffect(() => { setEleccion(null); setDesplazamiento(null); }, [usuarioId]);
  const preferencia = useQuery({
    queryKey: [AGENTE_PREFERENCIA, usuarioId], enabled: !!usuarioId,
    queryFn: async () => normalizarPosicionAgente(await leerPreferenciaCuenta(supabase, usuarioId!, AGENTE_PREFERENCIA)),
  });
  const guardarPosicion = useMutation({
    scope: { id: `${AGENTE_PREFERENCIA}:${usuarioId}` },
    mutationFn: (p: PosicionAgente) => guardarPreferenciaCuenta(supabase, usuarioId!, AGENTE_PREFERENCIA, p),
    onError: () => toast.error("No se pudo guardar la posición del Agente en tu cuenta. Vuelve a moverlo para reintentar."),
  });
  const pref = eleccion ?? preferencia.data ?? AGENTE_INICIAL;
  const ancho = abierto ? Math.min(400, ventana.ancho - 32) : pref.pequeno ? 80 : 96;
  const alto = abierto ? Math.min(700, ventana.alto - 32) : pref.pequeno ? 48 : 64;
  const posicion = desplazamiento ?? ubicarAgente(pref, ancho, alto, ventana);
  const guardar = (p: PosicionAgente) => { setEleccion(p); if (usuarioId) guardarPosicion.mutate(p); };
  const mover = (x: number, y: number) => guardar({ ...pref, ...guardarCoordenadasAgente(x, y, ancho, alto, ventana) });
  const manejarArrastre = {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      evitarClic.current = false;
      setArrastrando(false);
      arrastre.current = { x: posicion.x, y: posicion.y, inicioX: e.clientX, inicioY: e.clientY, movido: false };
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      const a = arrastre.current; if (!a) return;
      const dx = e.clientX - a.inicioX, dy = e.clientY - a.inicioY;
      if (!a.movido && superaUmbralArrastre(dx, dy)) { a.movido = true; setArrastrando(true); }
      if (a.movido) setDesplazamiento(ubicarAgente({ ...pref, ...guardarCoordenadasAgente(a.x + dx, a.y + dy, ancho, alto, ventana) }, ancho, alto, ventana));
    },
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => {
      const a = arrastre.current; arrastre.current = null;
      if (a?.movido) { evitarClic.current = e.currentTarget === lanzador.current; mover(a.x + e.clientX - a.inicioX, a.y + e.clientY - a.inicioY); }
      setArrastrando(false);
      setDesplazamiento(null);
    },
    onPointerCancel: () => { arrastre.current = null; setArrastrando(false); setDesplazamiento(null); },
  };
  const moverTeclado = (e: React.KeyboardEvent<HTMLElement>) => {
    const paso = e.shiftKey ? 40 : 10;
    const cambio = { ArrowLeft: [-paso, 0], ArrowRight: [paso, 0], ArrowUp: [0, -paso], ArrowDown: [0, paso] }[e.key];
    if (cambio) { e.preventDefault(); mover(posicion.x + (cambio[0] ?? 0), posicion.y + (cambio[1] ?? 0)); }
  };
  const indicacionArrastre = <span className="agente-indicacion-arrastre" title="Arrastra para mover" aria-hidden="true"><Move className="h-3.5 w-3.5" /></span>;
  const opciones = <DropdownMenu><DropdownMenuTrigger asChild><Button type="button" variant="ghost" size="icon-xs" aria-label="Opciones del Agente" title="Opciones del Agente"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end">{abierto ? <DropdownMenuItem onSelect={() => { minimizar(); }}>Minimizar</DropdownMenuItem> : <DropdownMenuItem onSelect={() => { expandir(); }}><Maximize2 className="h-4 w-4" />Expandir</DropdownMenuItem>}<DropdownMenuItem onSelect={() => { setDesplazamiento(null); guardar({ ...pref, x: null, y: null }); }}>Restablecer posición</DropdownMenuItem></DropdownMenuContent></DropdownMenu>;
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [borrador, setBorrador] = useState("");
  const entradaVoz = useEntradaVozAgente(usuarioId);
  const dictado = useEntradaVoz(abierto && entradaVoz.isSuccess && entradaVoz.data === true, borrador, setBorrador);
  const [mensajesIniciales] = useState<UIMessage[]>(() => leerHistorialSesion());

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/asistente",
        headers: async (): Promise<Record<string, string>> => {
          const { data } = await supabase.auth.getSession();
          const token = data.session?.access_token;
          return token ? { Authorization: `Bearer ${token}` } : {};
        },
      }),
    [],
  );

  const { messages, sendMessage, status, stop, setMessages, error, clearError } = useChat({
    id: "asistente-adecomex",
    messages: mensajesIniciales,
    transport,
    onError: (e) => toast.error(textoError(e)),
  });

  const ocupado = status === "submitted" || status === "streaming";

  // Citas de la Base normativa: abren el visor integrado en la página citada.
  const [cita, setCita] = useState<CitaNormativa | null>(null);
  const componentesRespuesta = useMemo<Components>(() => {
    const EnlaceDefecto = defaultComponents.a as unknown as React.ComponentType<Record<string, unknown>>;
    return {
      a: (props) => {
        const datos = parsearEnlaceCita(
          props.href,
          typeof window !== "undefined" ? window.location.origin : undefined,
        );
        if (!datos) return <EnlaceDefecto {...(props as Record<string, unknown>)} />;
        return (
          <button
            type="button"
            onClick={() => setCita(datos)}
            className="inline-flex items-baseline gap-0.5 text-left font-medium text-primary underline underline-offset-2"
            title={datos.pagina ? `Abrir el documento en la página ${datos.pagina}` : "Abrir el documento"}
          >
            <FileText className="h-3 w-3 shrink-0 self-center" aria-hidden />
            {props.children}
          </button>
        );
      },
    };
  }, []);

  // Lectura en voz alta (síntesis nativa del navegador, en español).
  const { soportado: vozSoportada, hablandoId, leer, detener } = useLecturaVoz({
    onFallo: (mensaje) => toast.error(mensaje),
  });
  const [modoVoz, setModoVoz] = useState(false);
  useEffect(() => {
    try {
      setModoVoz(window.localStorage.getItem(ASISTENTE_CLAVE_MODO_VOZ) === "1");
    } catch {
      /* sin acceso a localStorage */
    }
  }, []);
  const alternarModoVoz = () => {
    const activo = !modoVoz;
    setModoVoz(activo);
    // Confirmación audible dentro del clic: habilita el audio en navegadores que
    // exigen un gesto del usuario y comprueba al momento que la voz funciona.
    if (activo) leer("modo-voz", "Modo voz activado.");
    else detener();
    try {
      window.localStorage.setItem(ASISTENTE_CLAVE_MODO_VOZ, activo ? "1" : "0");
    } catch {
      /* sin acceso a localStorage */
    }
  };

  // Modo voz: leer cada respuesta nueva en cuanto termina de llegar.
  const estadoAnterior = useRef(status);
  useEffect(() => {
    const antes = estadoAnterior.current;
    estadoAnterior.current = status;
    if (!(antes === "streaming" || antes === "submitted") || status !== "ready") return;
    if (!modoVoz || !abierto || !vozSoportada) return;
    const final = messages[messages.length - 1];
    if (final?.role !== "assistant") return;
    const texto = textoMensaje(final);
    if (texto) leer(final.id, texto);
  }, [status, messages, modoVoz, abierto, vozSoportada, leer]);

  // Historial solo durante la sesión de esta pestaña.
  useEffect(() => {
    if (!ocupado) guardarHistorialSesion(messages);
  }, [messages, ocupado]);

  useEffect(() => {
    if (abierto && !ocupado) textareaRef.current?.focus();
  }, [abierto, ocupado]);

  const { data: preguntas = [] } = useQuery({
    queryKey: ["asistente_preguntas_frecuentes", "activas"],
    enabled: abierto,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("asistente_preguntas_frecuentes")
        .select("id, pregunta, respuesta")
        .eq("activo", true)
        .order("orden", { ascending: true })
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const preguntar = (texto: string) => {
    const limpio = texto.trim().slice(0, ASISTENTE_MAX_CARACTERES);
    if (!limpio || ocupado) return;
    dictado.cancelar();
    detener();
    clearError();
    void sendMessage({ text: limpio });
  };

  // Pregunta frecuente con respuesta fija del administrador: se muestra al instante, sin IA.
  const preguntarFrecuente = (p: { pregunta: string; respuesta: string | null }) => {
    const fija = p.respuesta?.trim();
    if (!fija) return preguntar(p.pregunta);
    if (ocupado) return;
    dictado.cancelar();
    detener();
    clearError();
    const marca = Date.now().toString(36);
    const respuesta = { id: `faq-a-${marca}`, role: "assistant" as const, parts: [{ type: "text" as const, text: fija }] };
    setMessages([...messages, { id: `faq-u-${marca}`, role: "user", parts: [{ type: "text", text: p.pregunta }] }, respuesta]);
    if (modoVoz && vozSoportada) leer(respuesta.id, fija);
  };

  const onSubmit = (m: PromptInputMessage) => { dictado.cancelar(); preguntar(m.text ?? ""); setBorrador(""); };

  const nuevaConversacion = () => {
    dictado.cancelar(); setBorrador("");
    if (ocupado) void stop();
    detener();
    setMessages([]);
    clearError();
    borrarHistorialSesion();
  };

  const cerrar = () => {
    nuevaConversacion();
    setAbierto(false);
    lanzador.current?.focus();
  };

  const minimizar = () => {
    dictado.cancelar();
    detener();
    setAbierto(false);
    guardar({ ...pref, pequeno: true });
    lanzador.current?.focus();
  };

  const expandir = () => {
    setAbierto(true);
    if (pref.pequeno) guardar({ ...pref, pequeno: false });
  };

  const tecladoLanzador = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Enter" && !abierto) {
      e.preventDefault();
      expandir();
      return;
    }
    moverTeclado(e);
  };

  const botonLectura = (id: string, texto: string) => {
    if (!vozSoportada) return null;
    const leyendo = hablandoId === id;
    return (
      <Button
        type="button"
        size="icon-xs"
        variant="ghost"
        className="-mt-1 self-start text-muted-foreground hover:text-foreground"
        onClick={() => (leyendo ? detener() : leer(id, texto))}
        title={leyendo ? "Detener lectura" : "Escuchar respuesta"}
        aria-label={leyendo ? "Detener lectura" : "Escuchar respuesta"}
        aria-pressed={leyendo}
      >
        {leyendo ? <Square className="h-3.5 w-3.5 fill-current" /> : <Volume2 className="h-3.5 w-3.5" />}
      </Button>
    );
  };

  const ultimo = messages[messages.length - 1];
  const esperando = ocupado && (!ultimo || ultimo.role === "user" || !textoMensaje(ultimo));

  return (
    <>
      <div data-testid="agente-flotante" className="agente-flotante fixed z-40" style={{ left: posicion.x, top: posicion.y, width: ancho, height: alto }}>
      {usuarioId && sesionAviso && <AgenteBurbuja key={`${usuarioId}:${sesionAviso}`} usuarioId={usuarioId} sesion={sesionAviso} activo={!abierto && mensajesAgente.isSuccess && mensajesAgente.data} pantalla={ventana} icono={{ x: posicion.x + ancho - (pref.pequeno ? 48 : 64), y: posicion.y + alto - (pref.pequeno ? 48 : 64), width: pref.pequeno ? 48 : 64, height: pref.pequeno ? 48 : 64 }} onSaludo={saludar} />}
      {abierto && (
        <section
          role="dialog"
          aria-label={ASISTENTE_NOMBRE}
          style={{ height: alto - 80 }}
          onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); minimizar(); } }}
          className="absolute bottom-20 right-0 flex w-full flex-col overflow-hidden rounded-xl border bg-card text-card-foreground shadow-2xl"
        >
          <header className="flex items-center gap-1.5 bg-primary px-3 py-2.5 text-primary-foreground">
            <div className="agente-controles agente-controles-header">{indicacionArrastre}{opciones}</div>
            <img src={avatar} alt="" width={36} height={36} className="h-9 w-9 rounded-full bg-card object-contain p-0.5" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold leading-tight">{ASISTENTE_NOMBRE}</p>
              <p className="truncate text-[11px] opacity-80">Orientación general · uso interno</p>
            </div>
            {vozSoportada && (
              <Button
                size="icon-sm"
                variant="ghost"
                className={cn(
                  "text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground",
                  modoVoz && "bg-primary-foreground/20",
                )}
                onClick={alternarModoVoz}
                aria-pressed={modoVoz}
                title={modoVoz ? "Modo voz activado: lee cada respuesta nueva" : "Activar modo voz"}
                aria-label="Modo voz"
              >
                {modoVoz ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </Button>
            )}
            {messages.length > 0 && (
              <Button
                size="icon-sm"
                variant="ghost"
                className="text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground"
                onClick={nuevaConversacion}
                title="Nueva conversación"
                aria-label="Nueva conversación"
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
            )}
            <Button
              size="icon-sm"
              variant="ghost"
              className="text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground"
              onClick={minimizar}
              title="Minimizar"
              aria-label="Minimizar Agente"
            >
              <Minus className="h-4 w-4" />
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              className="text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground"
              onClick={cerrar}
              title="Cerrar y borrar la conversación"
              aria-label="Cerrar Agente"
            >
              <X className="h-4 w-4" />
            </Button>
          </header>

          <Conversation className="min-h-0 flex-1">
            <ConversationContent className="gap-4 p-3">
              <Message from="assistant">
                <MessageContent className="text-[13px] leading-relaxed">{SALUDO}</MessageContent>
                {botonLectura("saludo", SALUDO)}
              </Message>

              {preguntas.length > 0 && (
                <div className="space-y-2">
                  <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    <MessageCircleQuestion className="h-3.5 w-3.5" /> Preguntas frecuentes
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {preguntas.map((p) => (
                      <Suggestion
                        key={p.id}
                        suggestion={textoVisibleAgente(p.pregunta)}
                        onClick={() => preguntarFrecuente(p)}
                        disabled={ocupado}
                        className="h-auto whitespace-normal py-1.5 text-left text-[12px] leading-snug"
                      />
                    ))}
                  </div>
                </div>
              )}

              {messages.map((m) => {
                const texto = textoMensaje(m);
                if (!texto) return null;
                return (
                  <Message from={m.role} key={m.id}>
                    <MessageContent
                      className={cn(
                        "text-[13px] leading-relaxed",
                        "group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground group-[.is-user]:py-2",
                      )}
                    >
                      {m.role === "assistant" ? (
                        <MessageResponse isAnimating={ocupado && m.id === ultimo?.id} components={componentesRespuesta}>
                          {texto}
                        </MessageResponse>
                      ) : (
                        <p className="whitespace-pre-wrap">{texto}</p>
                      )}
                    </MessageContent>
                    {m.role === "assistant" && !(ocupado && m.id === ultimo?.id) && botonLectura(m.id, texto)}
                  </Message>
                );
              })}

              {esperando && (
                <Message from="assistant">
                  <MessageContent className="text-[13px]">
                    <Shimmer>Pensando…</Shimmer>
                  </MessageContent>
                </Message>
              )}

              {status === "error" && (
                <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-[12px] text-destructive">
                  {textoError(error)}
                </p>
              )}
            </ConversationContent>
            <ConversationScrollButton />
          </Conversation>

          <div className="border-t p-2">
            <PromptInput onSubmit={onSubmit}>
              <PromptInputTextarea
                ref={textareaRef}
                value={borrador}
                aria-label="Pregunta al Agente"
                onChange={(e) => { dictado.cancelar(); setBorrador(e.currentTarget.value); }}
                placeholder="Escribe tu pregunta…"
                maxLength={ASISTENTE_MAX_CARACTERES}
                className="min-h-10 text-[13px]"
              />
              <PromptInputFooter className="justify-between">
                <span role="status" className="min-w-0 px-1 text-[11px] text-muted-foreground">
                  {dictado.escuchando ? "Escuchando…" : modoVoz && vozSoportada ? "Modo voz activo · No consulta datos del sistema" : "No consulta datos del sistema"}
                </span>
                <div className="flex shrink-0 items-center gap-1">
                {entradaVoz.data === true && dictado.soportada && <Button type="button" variant="ghost" size="icon-sm" disabled={ocupado} aria-label={dictado.escuchando ? "Detener entrada por voz" : "Dictar pregunta"} aria-pressed={dictado.escuchando} onClick={() => { detener(); dictado.alternar(); }}>
                  {dictado.escuchando ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </Button>}
                <PromptInputSubmit status={status} onStop={() => void stop()} />
                </div>
              </PromptInputFooter>
            </PromptInput>
            {entradaVoz.data === true && (!dictado.soportada || dictado.aviso) && <p role="status" className="mt-1 text-[11px] text-muted-foreground">{dictado.aviso || "Este navegador no admite entrada por voz. Puedes seguir escribiendo."}</p>}
          </div>
        </section>
      )}

      {!abierto && <div className="agente-controles agente-controles-flotante">{indicacionArrastre}{opciones}</div>}
      <button
        ref={lanzador}
        {...manejarArrastre}
        onKeyDown={tecladoLanzador}
        style={{ width: pref.pequeno && !abierto ? 48 : 64, height: pref.pequeno && !abierto ? 48 : 64 }}
        type="button"
        draggable={false}
        onClick={() => {
          if (evitarClic.current) { evitarClic.current = false; return; }
          if (abierto) minimizar(); else expandir();
        }}
        aria-label={abierto ? "Minimizar Agente" : `Abrir ${ASISTENTE_NOMBRE}`}
        aria-expanded={abierto}
        aria-keyshortcuts="Enter"
        title="Arrastra para mover"
        onPointerEnter={(e) => { if (e.pointerType === "mouse") saludar(); }}
        onAnimationEnd={(e) => { if (e.animationName === "agente-saludo") setSaludando(false); }}
        className={cn("agente-icono absolute bottom-0 right-0 touch-none flex select-none items-center justify-center rounded-full border-2 bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2", mensajesAgente.isSuccess && mensajesAgente.data && "agente-entrada", saludando && mensajesAgente.data && "agente-saludo", arrastrando ? "cursor-grabbing" : "cursor-grab")}
      >
        <img src={avatar} alt="" width={56} height={56} draggable={false} className={cn("object-contain", pref.pequeno && !abierto ? "h-10 w-10" : "h-14 w-14")} />
        {!abierto && messages.length > 0 && (
          <span className="absolute right-0 top-0 h-3.5 w-3.5 rounded-full border-2 border-card bg-brand-red" />
        )}
      </button>

      </div>

      <VisorNormativaDialog
        abierto={!!cita}
        onCerrar={() => setCita(null)}
        documentoId={cita?.documentoId ?? null}
        pagina={cita?.pagina ?? null}
      />
    </>
  );
}
