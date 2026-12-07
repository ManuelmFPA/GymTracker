import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { exercisesApi } from "../api/exercises";
import { routinesApi } from "../api/routines";
import { ApiRequestError } from "../types/common";
import type { ExerciseResponse } from "../types/exercise";
import {
  TEMPLATE_PROGRAMS,
  resolveTemplate,
  type RoutineTemplate,
  type TemplateProgram,
} from "../data/routineTemplates";

function repsLabel(min: number | null, max: number | null): string {
  if (min && max) return min === max ? `${min}` : `${min}-${max}`;
  if (min || max) return `${min ?? max}`;
  return "al fallo";
}

// Catálogo de plantillas: elegir un programa y personalizar una rutina o
// agregar todas las del programa de una vez.
export default function Plantillas() {
  const navigate = useNavigate();
  const [catalog, setCatalog] = useState<ExerciseResponse[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(TEMPLATE_PROGRAMS[0].id);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    exercisesApi
      .search()
      .then(setCatalog)
      .catch(() => setError("No se pudieron cargar los ejercicios"));
  }, []);

  function handleCustomize(template: RoutineTemplate) {
    // El editor resuelve los ejercicios por nombre y deja todo editable.
    navigate("/rutinas/nueva", { state: { template } });
  }

  async function handleAddAll(program: TemplateProgram) {
    if (!catalog) return;
    setSavingId(program.id);
    setError(null);
    try {
      const resolved = program.routines.map((r) => resolveTemplate(r, catalog));
      // En orden inverso: "Mis rutinas" muestra primero la más reciente, así
      // quedan en el orden del programa (Push, Pull, Legs...).
      for (const r of [...resolved].reverse()) {
        if (r.request.exercises.length > 0) await routinesApi.create(r.request);
      }
      const missing = [...new Set(resolved.flatMap((r) => r.missing))];
      const names = program.routines.map((r) => r.name).join(", ");
      navigate("/rutinas", {
        state: {
          imported:
            program.routines.length > 1 ? `${names}` : program.routines[0].name,
          missing,
        },
      });
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "No se pudieron guardar las rutinas");
      setSavingId(null);
    }
  }

  return (
    <div className="p-4 pb-24 space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-900">Plantillas</h1>
        <Link to="/rutinas" className="text-sm text-blue-600 hover:underline">
          Mis rutinas
        </Link>
      </div>
      <p className="text-sm text-slate-500">
        Programas listos para usar. Agrégalos tal cual o personaliza cada rutina antes de guardarla.
      </p>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {TEMPLATE_PROGRAMS.map((program) => {
        const open = openId === program.id;
        return (
          <section key={program.id} className="bg-white rounded-lg shadow">
            <button
              type="button"
              onClick={() => setOpenId(open ? null : program.id)}
              aria-expanded={open}
              className="w-full text-left p-4 flex items-start justify-between gap-3"
            >
              <div>
                <p className="font-medium text-slate-900">{program.name}</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {program.level} · {program.daysPerWeek} · {program.routines.length} rutina
                  {program.routines.length !== 1 ? "s" : ""}
                </p>
                <p className="text-sm text-slate-500 mt-1">{program.summary}</p>
              </div>
              <span className="text-slate-400 text-lg leading-none">{open ? "−" : "+"}</span>
            </button>

            {open && (
              <div className="px-4 pb-4 space-y-3">
                {program.routines.map((routine) => (
                  <div key={routine.name} className="border border-slate-100 rounded-lg p-3">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-800">{routine.name}</p>
                        <p className="text-xs text-slate-400">{routine.description}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCustomize(routine)}
                        className="shrink-0 text-xs font-medium text-blue-600 hover:underline"
                      >
                        Personalizar
                      </button>
                    </div>
                    <ul className="space-y-0.5">
                      {routine.exercises.map((e) => (
                        <li key={e.name} className="flex justify-between text-xs text-slate-600">
                          <span>{e.name}</span>
                          <span className="text-slate-400 tabular-nums">
                            {e.sets}×{repsLabel(e.repsMin, e.repsMax)} · {e.rest}s
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() => handleAddAll(program)}
                  disabled={!catalog || savingId !== null}
                  className="w-full bg-blue-600 text-white text-sm font-medium py-2.5 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
                >
                  {savingId === program.id
                    ? "Guardando..."
                    : program.routines.length > 1
                      ? `Agregar las ${program.routines.length} rutinas`
                      : "Agregar a mis rutinas"}
                </button>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
