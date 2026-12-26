import { CampoContrasena } from "@/components/campo-contrasena";
import { createFileRoute, useNavigate, redirect } from "@tanstack/react-router";
import { useState, useMemo, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { supabasePortal } from "@/integrations/supabase/portal-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2 } from "lucide-react";
import { toast } from "@/lib/avisos";
import { AdecomexFlowLogo } from "@/components/adecomex-flow-logo";
import { borrarMotivoCierre, leerMotivoCierre, registrarActividad } from "@/lib/sesion-inactividad";
import { enviarCierresGuardados } from "@/lib/sesion-verificacion";

type PortalVariant = "cliente" | "estudiante" | null;

function detectVariant(next: string | null): PortalVariant {
  if (!next) return null;
  if (next.startsWith("/portal-estudiante")) return "estudiante";
  if (next.startsWith("/portal")) return "cliente";
  return null;
}

function safeNext(next: unknown): string | null {
  if (typeof next !== "string") return null;
  return next.startsWith("/") && !next.startsWith("//") ? next : null;
}

export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { next?: string } =>
    typeof s.next === "string" ? { next: s.next } : {},
  beforeLoad: async ({ search }) => {
    const next = safeNext(search.next);
    const isPortalCliente = next?.startsWith("/portal") && !next.startsWith("/portal-estudiante");
    const authClient = isPortalCliente ? supabasePortal : supabase;
    const { data } = await authClient.auth.getUser();
    if (data.user) {
      throw next ? redirect({ href: next }) : redirect({ to: "/" });
    }
  },
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { next: nextRaw } = Route.useSearch();
  const next = safeNext(nextRaw);
  const variant = useMemo(() => detectVariant(next), [next]);
  // Portal de Cliente usa un cliente con sesión NO persistente (sessionStorage);
  // staff y estudiantes siguen con el cliente principal (localStorage).
  const authClient = variant === "cliente" ? supabasePortal : supabase;
  const goNext = () => {
    if (next) window.location.href = next;
    else navigate({ to: "/" });
  };
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { data: loginData, error } = await authClient.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      const msg = /invalid/i.test(error.message)
        ? "Credenciales inválidas. Verifica tu correo y contraseña."
        : error.message;
      return toast.error(msg);
    }
    registrarActividad();
    borrarMotivoCierre();
    toast.success("Sesión iniciada");

    // Tras autenticar, verifica la identidad REAL del usuario (igual que
    // src/routes/index.tsx) y decide el destino + cliente correcto en base a
    // eso, sin confiar ciegamente en el parámetro `next`. Las consultas se
    // hacen con `authClient` porque es el cliente que tiene la sesión recién
    // creada (los roles/vínculos viven en la misma base de datos).
    const session = loginData.session;
    if (!session) {
      goNext();
      return;
    }
    const userId = session.user.id;

    const { data: roles } = await authClient
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .limit(1);
    const esStaff = !!(roles && roles.length > 0);

    // Determina cliente correcto y destino raíz según la identidad real.
    let correctClient: typeof supabase | typeof supabasePortal;
    let rootDestino: string;
    if (esStaff) {
      // Cierres que no pudieron anotarse en Auditoría cuando ocurrieron (sesión caducada).
      enviarCierresGuardados(userId);
      correctClient = supabase;
      rootDestino = "/dashboard";
    } else {
      const { data: link } = await authClient
        .from("cliente_usuarios")
        .select("cliente_id")
        .eq("user_id", userId)
        .eq("activo", true)
        .limit(1)
        .maybeSingle();
      if (link) {
        correctClient = supabasePortal;
        rootDestino = "/portal";
      } else {
        const { data: estLink } = await (authClient as any)
          .from("estudiante_usuarios")
          .select("estudiante_id")
          .eq("user_id", userId)
          .eq("activo", true)
          .limit(1)
          .maybeSingle();
        if (estLink) {
          correctClient = supabase;
          rootDestino = "/portal-estudiante";
        } else {
          // Sesión huérfana: cierra y vuelve al login.
          await authClient.auth.signOut({ scope: "local" });
          window.location.href = "/auth";
          return;
        }
      }
    }

    // Si el cliente usado coincide con el tipo de usuario, respeta `next`
    // (o "/" como fallback) — flujo normal.
    if (authClient === correctClient) {
      goNext();
      return;
    }

    // Mismatch: transfiere la sesión al cliente correcto y fuerza el destino.
    // scope: "local" para no revocar la sesión en el servidor (la acabamos de
    // transferir al otro cliente).
    await correctClient.auth.setSession({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    });
    await authClient.auth.signOut({ scope: "local" });
    window.location.href = rootDestino;
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail) return;
    setForgotLoading(true);
    const { error } = await authClient.auth.resetPasswordForEmail(forgotEmail, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setForgotLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Si el correo existe, recibirás un enlace para restablecer tu contraseña.");
    setForgotOpen(false);
    setForgotEmail("");
  };


  const portalTitle =
    variant === "cliente"
      ? "Portal de Clientes"
      : variant === "estudiante"
        ? "Portal de Estudiantes"
        : null;

  const heroTitle =
    variant === "cliente"
      ? "Consulta el estado de tus expedientes y gestiones aduanales en tiempo real."
      : variant === "estudiante"
        ? "Accede a tus programas, materiales y progreso académico."
        : "Plataforma inteligente de gestión y logística de cargas.";

  const heroSubtitle =
    variant === "cliente"
      ? "Accede con tu cuenta de cliente para dar seguimiento a tus importaciones."
      : variant === "estudiante"
        ? "Accede con tu cuenta de estudiante para ver tus programas y materiales."
        : "Acceso restringido al personal interno autorizado por ADECOMEX SRL.";

  const cardTitle = portalTitle ?? "Acceso al sistema";
  const cardSubtitle =
    variant === "cliente"
      ? "Ingresa con tu cuenta de cliente"
      : variant === "estudiante"
        ? "Ingresa con tu cuenta de estudiante"
        : "Ingresa con tu cuenta corporativa";

  const forgotHint =
    variant === "cliente"
      ? "Ingresa tu correo de cliente."
      : variant === "estudiante"
        ? "Ingresa tu correo de estudiante."
        : "Ingresa tu correo corporativo.";

  const helpText =
    variant === "cliente"
      ? "¿No tienes acceso? Contacta a tu ejecutivo de cuenta en ADECOMEX SRL."
      : variant === "estudiante"
        ? "¿No tienes acceso? Contacta a la coordinación académica de ADECOMEX SRL."
        : "¿No tienes acceso? Solicítalo al administrador del sistema.";

  // Esta ruta no se renderiza en el servidor (ssr: false). Sin esta espera,
  // el primer render del cliente no coincide con el HTML vacío del servidor y
  // React descarta el árbol (pantalla en blanco momentánea).
  const [hydrated, setHydrated] = useState(false);
  const [motivoCierre, setMotivoCierre] = useState<string | null>(null);
  useEffect(() => { setHydrated(true); setMotivoCierre(variant ? null : leerMotivoCierre()); }, [variant]);
  if (!hydrated) return null;

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between p-12 bg-[var(--primary-deep)] text-primary-foreground">
        <div className="flex justify-center">
          <AdecomexFlowLogo wordmarkOnly className="h-24 w-[26rem] max-w-full" />
        </div>
        <div>
          <h1 className="font-display text-4xl font-bold leading-tight">
            {heroTitle}
          </h1>
          <p className="mt-4 text-primary-foreground/70 max-w-md">
            {heroSubtitle}
          </p>
        </div>
        <div className="text-xs opacity-60">© {new Date().getFullYear()} ADECOMEX SRL</div>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-12">
        <Card className="w-full max-w-md border-border/60">
          <CardHeader>
            <CardTitle className="font-display text-2xl">{cardTitle}</CardTitle>
            <CardDescription>{cardSubtitle}</CardDescription>
          </CardHeader>
          <CardContent>
            {motivoCierre && (
              <p role="status" className="mb-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-[13px] text-amber-900">
                {motivoCierre}
              </p>
            )}
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Correo</Label>
                <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Contraseña</Label>
                  <button
                    type="button"
                    onClick={() => { setForgotEmail(email); setForgotOpen(true); }}
                    className="text-xs text-primary hover:underline"
                  >
                    ¿Olvidaste tu contraseña?
                  </button>
                </div>
                <CampoContrasena id="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Entrar
              </Button>
              <p className="text-xs text-muted-foreground text-center pt-2">
                {helpText}
              </p>
            </form>
          </CardContent>
        </Card>

        <Dialog open={forgotOpen} onOpenChange={setForgotOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Restablecer contraseña</DialogTitle>
              <DialogDescription>
                {forgotHint} Si existe una cuenta, recibirás un enlace para definir una nueva contraseña.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleForgot} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="forgot-email">Correo</Label>
                <Input id="forgot-email" type="email" required value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setForgotOpen(false)}>Cancelar</Button>
                <Button type="submit" disabled={forgotLoading || !forgotEmail}>
                  {forgotLoading && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
                  Enviar enlace
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
