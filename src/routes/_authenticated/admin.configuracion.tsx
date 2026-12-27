import { usuarioRuta } from "@/lib/sesion-verificacion";
import { MarcoEncabezado } from "@/components/marco-comun";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/lib/avisos";
import { useEffect, useState } from "react";
import { Save, MailSearch, Building2, Landmark } from "lucide-react";
import { GMAIL_AUTHUSER_KEY, GMAIL_AUTHUSER_DEFAULT } from "@/lib/system-settings";
import { EMPRESA_RNC_KEY } from "@/lib/fiscal-606";
import {
  REEMBOLSO_BANCO_KEY,
  DATOS_BANCARIOS_VACIOS,
  parseDatosBancarios,
  type DatosBancariosReembolso,
} from "@/lib/reembolso-config";
import { OficioConfigCard } from "@/components/oficio-config-card";
import { PlazosRegimenCard } from "@/components/plazos-regimen-card";
import { AsistentePreguntasCard } from "@/components/asistente-preguntas-card";
import { CargaEstrictaCorreoCard } from "@/components/correos/carga-estricta-correo-card";
import { SesionConfigCard } from "@/components/sesion-config-card";
import { SeguroConfigCard } from "@/components/seguro-config-card";

export const Route = createFileRoute("/_authenticated/admin/configuracion")({
  head: () => ({ meta: [
    { title: "Configuración del sistema | ADECOMEX Flow" },
    { name: "description", content: "Configuración del sistema: consulta y gestión en ADECOMEX Flow." },
    { property: "og:title", content: "Configuración del sistema | ADECOMEX Flow" },
    { property: "og:description", content: "Configuración del sistema: consulta y gestión en ADECOMEX Flow." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  ssr: false,
  beforeLoad: async () => {
    const data = await usuarioRuta();
    if (!data.user) throw redirect({ to: "/auth" });
    const { data: r } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", data.user.id)
      .eq("role", "admin")
      .maybeSingle();
    if (!r) throw redirect({ to: "/dashboard" });
  },
  component: AdminConfiguracion,
});

function AdminConfiguracion() {
  const qc = useQueryClient();

  const { data: gmailRow } = useQuery({
    queryKey: ["system_settings", GMAIL_AUTHUSER_KEY],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("system_settings")
        .select("key,value,description,updated_at")
        .eq("key", GMAIL_AUTHUSER_KEY)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const [gmailAuthuser, setGmailAuthuser] = useState<string>(GMAIL_AUTHUSER_DEFAULT);

  useEffect(() => {
    if (gmailRow?.value != null) setGmailAuthuser(gmailRow.value);
  }, [gmailRow?.value]);

  const { data: rncRow } = useQuery({
    queryKey: ["system_settings", EMPRESA_RNC_KEY],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("system_settings")
        .select("key,value,description,updated_at")
        .eq("key", EMPRESA_RNC_KEY)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const [empresaRnc, setEmpresaRnc] = useState<string>("");
  useEffect(() => {
    if (rncRow?.value != null) setEmpresaRnc(rncRow.value);
  }, [rncRow?.value]);

  const { data: bancoRow } = useQuery({
    queryKey: ["system_settings", REEMBOLSO_BANCO_KEY],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("system_settings")
        .select("key,value,description,updated_at")
        .eq("key", REEMBOLSO_BANCO_KEY)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const [banco, setBanco] = useState<DatosBancariosReembolso>({ ...DATOS_BANCARIOS_VACIOS });
  useEffect(() => {
    if (bancoRow?.value != null) setBanco(parseDatosBancarios(bancoRow.value));
  }, [bancoRow?.value]);

  const saveBanco = useMutation({
    mutationFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from("system_settings").upsert(
        {
          key: REEMBOLSO_BANCO_KEY,
          value: JSON.stringify({
            cuenta: banco.cuenta.trim(),
            tipo_cuenta: banco.tipo_cuenta.trim(),
            beneficiario: banco.beneficiario.trim(),
            banco: banco.banco.trim(),
          }),
          description: "Datos bancarios fijos de la empresa usados en la Solicitud de Reembolso de Gastos.",
          updated_by: u.user?.id ?? null,
        },
        { onConflict: "key" },
      );
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Datos bancarios guardados");
      qc.invalidateQueries({ queryKey: ["system_settings", REEMBOLSO_BANCO_KEY] });
    },
    onError: (e: any) => toast.error(e?.message ?? "No se pudo guardar"),
  });

  const saveRnc = useMutation({
    mutationFn: async () => {
      const v = empresaRnc.trim();
      if (v && !/^\d{9}$|^\d{11}$/.test(v)) {
        throw new Error("El RNC debe tener 9 u 11 dígitos numéricos");
      }
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from("system_settings").upsert(
        {
          key: EMPRESA_RNC_KEY,
          value: v,
          description: "RNC de la empresa (usado en encabezado del archivo 606 DGII).",
          updated_by: u.user?.id ?? null,
        },
        { onConflict: "key" },
      );
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("RNC guardado");
      qc.invalidateQueries({ queryKey: ["system_settings", EMPRESA_RNC_KEY] });
    },
    onError: (e: any) => toast.error(e?.message ?? "No se pudo guardar"),
  });

  const save = useMutation({
    mutationFn: async () => {
      const n = Number.parseInt(gmailAuthuser, 10);
      if (!Number.isFinite(n) || n < 0 || n > 9) {
        throw new Error("El índice debe ser un número entero entre 0 y 9");
      }
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase
        .from("system_settings")
        .upsert(
          {
            key: GMAIL_AUTHUSER_KEY,
            value: String(n),
            description:
              "Índice de cuenta de Gmail (u/N) donde está iniciada operaciones@adecomex.com en el navegador de la oficina.",
            updated_by: u.user?.id ?? null,
          },
          { onConflict: "key" },
        );
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Configuración guardada");
      qc.invalidateQueries({ queryKey: ["system_settings"] });
    },
    onError: (e: any) => toast.error(e?.message ?? "No se pudo guardar"),
  });

  const previewUrl = `https://mail.google.com/mail/u/${encodeURIComponent(gmailAuthuser || "0")}/#search/EXP-2025-0042`;

  return (
    <div className="p-6 max-w-3xl space-y-6">
      <MarcoEncabezado>
        <h1 className="text-2xl font-display font-bold">Configuración del sistema</h1>
        <p className="text-sm text-muted-foreground">
          Ajustes generales editables por administradores.
        </p>
      </MarcoEncabezado>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MailSearch className="h-5 w-5 text-primary" />
            Correo (Gmail)
          </CardTitle>
          <CardDescription>
            Configuración usada por los botones "Buscar en Correo" en Expedientes, Solicitudes y Transportes.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2 max-w-xs">
            <Label htmlFor="gmail-authuser">
              Índice de cuenta de Gmail para operaciones@adecomex.com
            </Label>
            <Input
              id="gmail-authuser"
              type="number"
              min={0}
              max={9}
              step={1}
              value={gmailAuthuser}
              onChange={(e) => setGmailAuthuser(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Corresponde al orden en que la cuenta aparece cuando se inicia sesión en Gmail
              en las computadoras de la oficina: <code>0</code> = primera cuenta,{" "}
              <code>1</code> = segunda, <code>2</code> = tercera, etc. Valor por defecto: <code>1</code>.
            </p>
          </div>

          <div className="rounded-md border bg-muted/40 p-3 text-xs">
            <div className="font-medium mb-1">Vista previa del enlace generado</div>
            <code className="block break-all text-[11px]">{previewUrl}</code>
          </div>

          <div>
            <Button onClick={() => save.mutate()} disabled={save.isPending}>
              <Save className="h-4 w-4 mr-1" />
              Guardar cambios
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" />
            Datos fiscales de la empresa
          </CardTitle>
          <CardDescription>
            Se utiliza en el encabezado del archivo 606 (Compras) enviado a la DGII.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2 max-w-xs">
            <Label htmlFor="empresa-rnc">RNC de la empresa</Label>
            <Input
              id="empresa-rnc"
              inputMode="numeric"
              maxLength={11}
              value={empresaRnc}
              onChange={(e) => setEmpresaRnc(e.target.value.replace(/\D/g, ""))}
              placeholder="9 u 11 dígitos"
            />
            <p className="text-xs text-muted-foreground">
              Este RNC aparecerá en la primera línea del archivo 606 y en el nombre del archivo generado.
            </p>
          </div>
          <div>
            <Button onClick={() => saveRnc.mutate()} disabled={saveRnc.isPending}>
              <Save className="h-4 w-4 mr-1" />
              Guardar RNC
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Landmark className="h-5 w-5 text-primary" />
            Datos bancarios para Solicitudes de Reembolso
          </CardTitle>
          <CardDescription>
            Cuenta a la que el cliente debe transferir los gastos operativos adelantados. Se usa en
            todas las Solicitudes de Reembolso de Gastos generadas desde los Expedientes.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="banco-cuenta">Cuenta</Label>
              <Input
                id="banco-cuenta"
                value={banco.cuenta}
                onChange={(e) => setBanco({ ...banco, cuenta: e.target.value })}
                placeholder="N° de cuenta"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="banco-tipo">Tipo de cuenta</Label>
              <Input
                id="banco-tipo"
                value={banco.tipo_cuenta}
                onChange={(e) => setBanco({ ...banco, tipo_cuenta: e.target.value })}
                placeholder="Corriente / Ahorros"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="banco-beneficiario">Beneficiario</Label>
              <Input
                id="banco-beneficiario"
                value={banco.beneficiario}
                onChange={(e) => setBanco({ ...banco, beneficiario: e.target.value })}
                placeholder="Nombre del beneficiario"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="banco-banco">Banco</Label>
              <Input
                id="banco-banco"
                value={banco.banco}
                onChange={(e) => setBanco({ ...banco, banco: e.target.value })}
                placeholder="Nombre del banco"
              />
            </div>
          </div>
          <div>
            <Button onClick={() => saveBanco.mutate()} disabled={saveBanco.isPending}>
              <Save className="h-4 w-4 mr-1" />
              Guardar datos bancarios
            </Button>
          </div>
        </CardContent>
      </Card>
      <SesionConfigCard />
      <SeguroConfigCard />
      <CargaEstrictaCorreoCard />
      <PlazosRegimenCard />
      <OficioConfigCard />
      <AsistentePreguntasCard />
    </div>
  );
}
