import { MarcoEncabezado } from "@/components/marco-comun";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useMyProfile, useMyRoles, ROLE_LABELS } from "@/lib/auth-hooks";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Loader2, KeyRound, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/mi-cuenta")({
  head: () => ({ meta: [
    { title: "Mi cuenta | ADECOMEX Flow" },
    { name: "description", content: "Mi cuenta: consulta y gestión en ADECOMEX Flow." },
    { property: "og:title", content: "Mi cuenta | ADECOMEX Flow" },
    { property: "og:description", content: "Mi cuenta: consulta y gestión en ADECOMEX Flow." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  ssr: false,
  component: MiCuenta,
});

function MiCuenta() {
  const { data: profile } = useMyProfile();
  const { data: roles } = useMyRoles();

  const [current, setCurrent] = useState("");
  const [pwd, setPwd] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwd.length < 8) return toast.error("La nueva contraseña debe tener al menos 8 caracteres");
    if (pwd !== confirm) return toast.error("Las contraseñas no coinciden");
    if (!profile?.email) return toast.error("No se pudo determinar tu correo");

    setLoading(true);
    // Verificar contraseña actual re-autenticando
    const { error: signErr } = await supabase.auth.signInWithPassword({
      email: profile.email,
      password: current,
    });
    if (signErr) {
      setLoading(false);
      return toast.error("La contraseña actual es incorrecta");
    }

    const { error } = await supabase.auth.updateUser({ password: pwd });
    setLoading(false);
    if (error) return toast.error(error.message);

    toast.success("Contraseña actualizada correctamente");
    setCurrent(""); setPwd(""); setConfirm("");
  };

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <MarcoEncabezado>
        <h1 className="font-display text-2xl font-bold">Mi cuenta</h1>
        <p className="text-sm text-muted-foreground">Administra tus datos de acceso al sistema.</p>
      </MarcoEncabezado>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Perfil</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div><span className="text-muted-foreground">Nombre: </span><b>{profile?.nombre ?? "—"}</b></div>
          <div><span className="text-muted-foreground">Correo: </span>{profile?.email ?? "—"}</div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-muted-foreground">Roles:</span>
            {(roles ?? []).map((r) => <Badge key={r} variant="secondary">{ROLE_LABELS[r]}</Badge>)}
            {(!roles || roles.length === 0) && <span className="text-muted-foreground">Sin roles</span>}
          </div>
        </CardContent>
      </Card>

      {profile && <FirmaCorreoCard profile={profile as any} />}


      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2"><KeyRound className="h-4 w-4" /> Cambiar contraseña</CardTitle>
          <CardDescription>Ingresa tu contraseña actual y define una nueva de al menos 8 caracteres.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Contraseña actual</Label>
              <Input type={show ? "text" : "password"} value={current} onChange={(e) => setCurrent(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label>Nueva contraseña</Label>
              <Input type={show ? "text" : "password"} value={pwd} onChange={(e) => setPwd(e.target.value)} required minLength={8} />
            </div>
            <div className="space-y-1.5">
              <Label>Confirmar nueva contraseña</Label>
              <Input type={show ? "text" : "password"} value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} />
            </div>
            <div className="flex items-center justify-between">
              <Button type="button" variant="ghost" size="sm" onClick={() => setShow((s) => !s)}>
                {show ? <><EyeOff className="h-4 w-4 mr-1" /> Ocultar</> : <><Eye className="h-4 w-4 mr-1" /> Mostrar</>}
              </Button>
              <Button type="submit" disabled={loading}>
                {loading && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
                Actualizar contraseña
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function FirmaCorreoCard({ profile }: { profile: { id: string; nombre: string; firma_nombre: string | null; firma_cargo: string | null } }) {
  const [nombre, setNombre] = useState(profile.firma_nombre ?? profile.nombre ?? "");
  const [cargo, setCargo] = useState(profile.firma_cargo ?? "");
  const [saving, setSaving] = useState(false);
  const guardar = async () => {
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ firma_nombre: nombre.trim() || null, firma_cargo: cargo.trim() || null })
      .eq("id", profile.id);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Firma de correo guardada");
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Firma de correo</CardTitle>
        <CardDescription>Se usa al preparar correos desde el sistema (por ejemplo, el correo a la DGA).</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="firma-nombre">Nombre</Label>
            <Input id="firma-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="firma-cargo">Cargo</Label>
            <Input id="firma-cargo" value={cargo} onChange={(e) => setCargo(e.target.value)} placeholder="Ej. Encargado de Operaciones" />
          </div>
        </div>
        <Button onClick={guardar} disabled={saving}>{saving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}Guardar firma</Button>
      </CardContent>
    </Card>
  );
}
