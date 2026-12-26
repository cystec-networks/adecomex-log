import { describe, expect, it } from "vitest";
import { combinarMarcasLeidas, estaLeido, mapaLeidos } from "./reminders-leidos";

describe("Marcas de avisos leídos", () => {
  it("marca todos los avisos visibles y deja el contador sin pendientes", () => {
    const avisos = [
      { id: "expediente:1", severity: "critica" as const },
      { id: "correo:2", severity: "alta" as const },
      { id: "permiso:3", severity: "media" as const },
    ];
    const marcas = combinarMarcasLeidas([], avisos);
    const leidos = mapaLeidos(marcas.map((fila) => fila.reminder_id));
    expect(marcas).toHaveLength(3);
    expect(avisos.filter((aviso) => !estaLeido(leidos, aviso))).toEqual([]);
  });

  it("no duplica marcas ni borra las anteriores al repetir la acción", () => {
    const aviso = { id: "expediente:1", severity: "alta" as const };
    const iniciales = [{ reminder_id: "antiguo#media" }];
    const unaVez = combinarMarcasLeidas(iniciales, [aviso, aviso]);
    const dosVeces = combinarMarcasLeidas(unaVez, [aviso]);
    expect(dosVeces).toEqual([
      { reminder_id: "antiguo#media" },
      { reminder_id: "expediente:1#alta" },
    ]);
  });

  it("conserva una marca anterior cuando el aviso sube de gravedad", () => {
    const marcas = combinarMarcasLeidas(
      [{ reminder_id: "expediente:1#alta" }],
      [{ id: "expediente:1", severity: "critica" }],
    );
    expect(marcas.map((fila) => fila.reminder_id)).toEqual(["expediente:1#alta", "expediente:1#critica"]);
  });
});
