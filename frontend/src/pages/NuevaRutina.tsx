import { type FormEvent, type PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { GripVertical } from "lucide-react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { routinesApi } from "../api/routines";
import { exercisesApi } from "../api/exercises";
import type { ExerciseRequest, ExerciseResponse } from "../types/exercise";
import type { RoutineExerciseRequest } from "../types/routine";
import { ApiRequestError } from "../types/common";
import { resolveTemplate, type RoutineTemplate } from "../data/routineTemplates";
import { MUSCLE_GROUPS } from "../data/muscleGroups";
import { ExerciseDetail, ExerciseThumb } from "../components/ExerciseVisuals";


interface DraftExercise extends RoutineExerciseRequest {
  // Solo para mostrar el nombre en la lista mientras se arma la rutina;
  // no se envía al backend (el backend solo necesita exerciseId).
  exerciseName: string;
}

// Ignora mayúsculas/minúsculas y tildes al comparar (ej. "pajaros" debe encontrar "Pájaros")
function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export default function NuevaRutina() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEditMode = id !== undefined;
  const routineId = isEditMode ? Number(id) : null;
  const location = useLocation();
  // Plantilla elegida en /rutinas/plantillas ("Personalizar"): precarga el editor.
  const template = isEditMode
    ? null
    : ((location.state as { template?: RoutineTemplate } | null)?.template ?? null);
  const [templateMissing, setTemplateMissing] = useState<string[]>([]);
  const [templateApplied, setTemplateApplied] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [draftExercises, setDraftExercises] = useState<DraftExercise[]>([]);

  const [allExercises, setAllExercises] = useState<ExerciseResponse[]>([]);
  const [query, setQuery] = useState("");
  // null = todos los grupos musculares
  const [muscleFilter, setMuscleFilter] = useState<string | null>(null);
  // Ficha del ejercicio abierta desde la lista para agregar.
  const [info, setInfo] = useState<ExerciseResponse | null>(null);
  const [loadingExercises, setLoadingExercises] = useState(true);
  const [loadingRoutine, setLoadingRoutine] = useState(isEditMode);

  const [showNewExerciseForm, setShowNewExerciseForm] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    loadExercises();
  }, []);

  useEffect(() => {
    if (routineId === null) return;
    setLoadingRoutine(true);
    routinesApi
      .getById(routineId)
      .then((routine) => {
        setName(routine.name);
        setDescription(routine.description ?? "");
        setDraftExercises(
          routine.exercises.map((ex) => ({
            exerciseId: ex.exerciseId,
            exerciseName: ex.exerciseName,
            exerciseOrder: ex.exerciseOrder,
            targetSets: ex.targetSets,
            targetRepsMin: ex.targetRepsMin,
            targetRepsMax: ex.targetRepsMax,
            restSeconds: ex.restSeconds,
            notes: ex.notes,
          }))
        );
      })
      .catch(() => setError("No se pudo cargar la rutina"))
      .finally(() => setLoadingRoutine(false));
  }, [routineId]);

  // Cuando ya tenemos el catálogo, traducimos la plantilla (nombres → ids).
  useEffect(() => {
    if (!template || templateApplied || allExercises.length === 0) return;
    const resolved = resolveTemplate(template, allExercises);
    setName(template.name);
    setDescription(template.description);
    setDraftExercises(resolved.exercises);
    setTemplateMissing(resolved.missing);
    setTemplateApplied(true);
  }, [template, templateApplied, allExercises]);

  function loadExercises() {
    setLoadingExercises(true);
    exercisesApi
      .search()
      .then(setAllExercises)
      .catch(() => setError("No se pudieron cargar los ejercicios disponibles"))
      .finally(() => setLoadingExercises(false));
  }

  // Ejercicios que aún no están en la rutina y coinciden con la búsqueda por nombre.
  const searchMatches = useMemo(() => {
    const alreadyAdded = new Set(draftExercises.map((d) => d.exerciseId));
    const q = normalize(query.trim());
    return allExercises.filter(
      (ex) => !alreadyAdded.has(ex.id) && (q === "" || normalize(ex.name).includes(q))
    );
  }, [allExercises, draftExercises, query]);

  const filteredExercises = useMemo(
    () =>
      muscleFilter === null
        ? searchMatches
        : searchMatches.filter((ex) => ex.muscleGroup === muscleFilter),
    [searchMatches, muscleFilter]
  );

  // Botones de filtro: los grupos conocidos en su orden habitual, más cualquier
  // otro que aparezca en ejercicios personalizados. El número es cuántos quedan
  // disponibles para agregar (respetando la búsqueda).
  const muscleChips = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ex of searchMatches) counts.set(ex.muscleGroup, (counts.get(ex.muscleGroup) ?? 0) + 1);
    const extra = [...new Set(allExercises.map((ex) => ex.muscleGroup))]
      .filter((g) => !(MUSCLE_GROUPS as readonly string[]).includes(g))
      .sort();
    return [...MUSCLE_GROUPS, ...extra].map((g) => ({ group: g, count: counts.get(g) ?? 0 }));
  }, [searchMatches, allExercises]);

  function addExercise(ex: ExerciseResponse) {
    setDraftExercises((prev) => [
      ...prev,
      {
        exerciseId: ex.id,
        exerciseName: ex.name,
        exerciseOrder: prev.length,
        targetSets: 3,
        targetRepsMin: 8,
        targetRepsMax: 12,
        restSeconds: 90,
      },
    ]);
  }

  function removeExercise(exerciseId: number) {
    setDraftExercises((prev) =>
      prev
        .filter((d) => d.exerciseId !== exerciseId)
        .map((d, i) => ({ ...d, exerciseOrder: i }))
    );
  }

  function moveExercise(index: number, direction: -1 | 1) {
    setDraftExercises((prev) => {
      const next = [...prev];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next.map((d, i) => ({ ...d, exerciseOrder: i }));
    });
  }

  // Arrastrar para reordenar (dedo o ratón) desde el asa de cada ejercicio.
  const listRef = useRef<HTMLUListElement>(null);
  // La posición vive en un ref (se lee al instante en cada evento) y se copia al estado para dibujar.
  const dragStart = useRef<{ y: number; rects: DOMRect[] } | null>(null);
  const dragRef = useRef<{ from: number; over: number; dy: number } | null>(null);
  const [drag, setDrag] = useState<{ from: number; over: number; dy: number } | null>(null);

  function onDragStart(e: ReactPointerEvent<HTMLElement>, index: number) {
    if (!listRef.current) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId); // sigue recibiendo el movimiento aunque el dedo salga del asa
    } catch {
      // algunos navegadores no lo permiten: igual funciona mientras el dedo esté sobre el asa
    }
    const rects = Array.from(listRef.current.children, (el) => el.getBoundingClientRect());
    dragStart.current = { y: e.clientY, rects };
    dragRef.current = { from: index, over: index, dy: 0 };
    setDrag(dragRef.current);
  }

  function onDragMove(e: ReactPointerEvent<HTMLElement>) {
    const start = dragStart.current;
    const current = dragRef.current;
    if (!current || !start) return;
    const dy = e.clientY - start.y;
    const r = start.rects[current.from];
    const center = r.top + r.height / 2 + dy;
    let over = 0;
    start.rects.forEach((rect, i) => {
      if (i !== current.from && rect.top + rect.height / 2 < center) over++;
    });
    dragRef.current = { from: current.from, over, dy };
    setDrag(dragRef.current);
  }

  function onDragEnd(e: ReactPointerEvent<HTMLElement>) {
    onDragMove(e); // por si el último movimiento no llegó antes de soltar
    const current = dragRef.current;
    if (current && current.from !== current.over) {
      const { from, over } = current;
      setDraftExercises((prev) => {
        const next = [...prev];
        const [moved] = next.splice(from, 1);
        next.splice(over, 0, moved);
        return next.map((d, i) => ({ ...d, exerciseOrder: i }));
      });
    }
    dragStart.current = null;
    dragRef.current = null;
    setDrag(null);
  }

  /** Desplazamiento visual de cada tarjeta mientras se arrastra. */
  function dragStyle(index: number): React.CSSProperties | undefined {
    const start = dragStart.current;
    if (!drag || !start) return undefined;
    if (index === drag.from) {
      return { transform: `translateY(${drag.dy}px)`, zIndex: 10, position: "relative" };
    }
    const gap = 8; // space-y-2
    const shift = start.rects[drag.from].height + gap;
    if (drag.from < drag.over && index > drag.from && index <= drag.over) {
      return { transform: `translateY(${-shift}px)`, transition: "transform 150ms" };
    }
    if (drag.from > drag.over && index >= drag.over && index < drag.from) {
      return { transform: `translateY(${shift}px)`, transition: "transform 150ms" };
    }
    return { transition: "transform 150ms" };
  }

  function updateExercise(exerciseId: number, patch: Partial<DraftExercise>) {
    setDraftExercises((prev) =>
      prev.map((d) => (d.exerciseId === exerciseId ? { ...d, ...patch } : d))
    );
  }

  function handleExerciseCreated(created: ExerciseResponse, addToRoutine: boolean) {
    setAllExercises((prev) => [...prev, created]);
    setShowNewExerciseForm(false);
    if (addToRoutine) addExercise(created);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Ponle un nombre a la rutina");
      return;
    }
    if (draftExercises.length === 0) {
      setError("Agrega al menos un ejercicio");
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        exercises: draftExercises.map(({ exerciseName, ...rest }) => rest),
      };
      if (isEditMode && routineId !== null) {
        await routinesApi.update(routineId, payload);
      } else {
        await routinesApi.create(payload);
      }
      navigate("/rutinas");
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : isEditMode
          ? "No se pudieron guardar los cambios"
          : "No se pudo guardar la rutina"
      );
    } finally {
      setIsSaving(false);
    }
  }

  if (loadingRoutine) {
    return (
      <div className="p-4">
        <p className="text-sm text-slate-500">Cargando rutina...</p>
      </div>
    );
  }

  return (
    <div className="p-4 pb-40">
      <h1 className="text-xl font-semibold text-slate-900 mb-4">
        {isEditMode ? "Editar rutina" : "Nueva rutina"}
      </h1>

      {template && (
        <p className="text-sm text-blue-700 bg-blue-50 rounded-lg p-3 mb-4">
          Plantilla "{template.name}" cargada: cambia lo que quieras y guarda.
          {templateMissing.length > 0 && (
            <span className="block text-amber-700 mt-1">
              No se encontraron en tu lista: {templateMissing.join(", ")}.
            </span>
          )}
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="bg-white rounded-lg shadow p-4 space-y-3">
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-slate-700 mb-1">
              Nombre
            </label>
            <input
              id="name"
              type="text"
              placeholder="Ej. Pecho + Tríceps"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label htmlFor="description" className="block text-sm font-medium text-slate-700 mb-1">
              Descripción (opcional)
            </label>
            <textarea
              id="description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {draftExercises.length > 0 && (
          <div>
            <h2 className="text-sm font-semibold text-slate-700 mb-2">
              Ejercicios en la rutina ({draftExercises.length})
            </h2>
            <ul ref={listRef} className="space-y-2">
              {draftExercises.map((d, index) => (
                <li
                  key={d.exerciseId}
                  style={dragStyle(index)}
                  className={`bg-white rounded-lg p-3 ${drag?.from === index ? "shadow-lg ring-2 ring-blue-400" : "shadow"}`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-1 min-w-0">
                      <button
                        type="button"
                        onPointerDown={(e) => onDragStart(e, index)}
                        onPointerMove={onDragMove}
                        onPointerUp={onDragEnd}
                        onPointerCancel={onDragEnd}
                        className="-ml-1 p-1 text-slate-400 cursor-grab active:cursor-grabbing touch-none"
                        aria-label={`Arrastrar ${d.exerciseName} para reordenar`}
                      >
                        <GripVertical size={18} />
                      </button>
                      <p className="font-medium text-slate-900 text-sm truncate">
                        {index + 1}. {d.exerciseName}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveExercise(index, -1)}
                        disabled={index === 0}
                        className="text-slate-400 hover:text-slate-700 disabled:opacity-30 px-1"
                        aria-label="Subir"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => moveExercise(index, 1)}
                        disabled={index === draftExercises.length - 1}
                        className="text-slate-400 hover:text-slate-700 disabled:opacity-30 px-1"
                        aria-label="Bajar"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => removeExercise(d.exerciseId)}
                        className="text-red-500 hover:text-red-700 text-xs font-medium ml-1"
                      >
                        Quitar
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    <NumberField
                      label="Series"
                      value={d.targetSets}
                      min={1}
                      onChange={(v) => updateExercise(d.exerciseId, { targetSets: v })}
                    />
                    <NumberField
                      label="Reps min"
                      value={d.targetRepsMin ?? 0}
                      min={0}
                      onChange={(v) => updateExercise(d.exerciseId, { targetRepsMin: v })}
                    />
                    <NumberField
                      label="Reps max"
                      value={d.targetRepsMax ?? 0}
                      min={0}
                      onChange={(v) => updateExercise(d.exerciseId, { targetRepsMax: v })}
                    />
                    <NumberField
                      label="Descanso (s)"
                      value={d.restSeconds ?? 90}
                      min={0}
                      step={15}
                      onChange={(v) => updateExercise(d.exerciseId, { restSeconds: v })}
                    />
                  </div>
                  <input
                    value={d.notes ?? ""}
                    onChange={(e) => updateExercise(d.exerciseId, { notes: e.target.value })}
                    maxLength={200}
                    placeholder="Nota (opcional): p. ej. Reserva 1–2 reps · última serie al fallo"
                    aria-label={`Nota para ${d.exerciseName}`}
                    className="mt-2 w-full rounded-md border border-slate-200 px-2 py-1.5 text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-semibold text-slate-700">Agregar ejercicios</h2>
            <button
              type="button"
              onClick={() => setShowNewExerciseForm((s) => !s)}
              className="text-xs font-medium text-blue-600 hover:underline"
            >
              {showNewExerciseForm ? "Cancelar" : "+ Crear ejercicio nuevo"}
            </button>
          </div>

          {showNewExerciseForm && (
            <NewExerciseForm
              onCreated={handleExerciseCreated}
              onCancel={() => setShowNewExerciseForm(false)}
            />
          )}

          <input
            type="text"
            placeholder="Buscar ejercicio..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm mb-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />

          {/* Filtro por grupo muscular: un toque en vez de escribir. Se mantiene
              al agregar, para ir sumando varios ejercicios del mismo grupo. */}
          <div
            role="group"
            aria-label="Filtrar por grupo muscular"
            className="flex gap-1.5 overflow-x-auto pb-2 mb-1 -mx-1 px-1"
          >
            {[{ group: null as string | null, count: searchMatches.length }, ...muscleChips].map(
              ({ group, count }) => {
                const active = muscleFilter === group;
                return (
                  <button
                    key={group ?? "todos"}
                    type="button"
                    aria-pressed={active}
                    onClick={(e) => {
                      setMuscleFilter(active && group !== null ? null : group);
                      // En el celular la fila se desliza: centra el botón tocado.
                      e.currentTarget.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
                    }}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium border transition ${
                      active
                        ? "bg-blue-600 border-blue-600 text-white"
                        : count === 0
                          ? "bg-white border-slate-200 text-slate-300"
                          : "bg-white border-slate-300 text-slate-700 hover:border-blue-400"
                    }`}
                  >
                    {group ?? "Todos"}
                    <span className={`ml-1 ${active ? "text-blue-100" : "text-slate-400"}`}>{count}</span>
                  </button>
                );
              }
            )}
          </div>

          {loadingExercises && <p className="text-sm text-slate-500">Cargando ejercicios...</p>}

          <ul className="space-y-1.5 max-h-72 overflow-y-auto">
            {filteredExercises.map((ex) => (
              <li key={ex.id} className="flex items-center gap-2">
                <ExerciseThumb
                  name={ex.name}
                  primaryMuscle={ex.primaryMuscle}
                  muscleGroup={ex.muscleGroup}
                  className="w-11 h-11"
                  onClick={() => setInfo(ex)}
                />
                <button
                  type="button"
                  onClick={() => addExercise(ex)}
                  className="flex-1 min-w-0 flex items-center justify-between bg-white rounded-lg shadow-sm border border-slate-100 px-3 py-2 text-left hover:border-blue-300 transition"
                >
                  <span>
                    <span className="block text-sm font-medium text-slate-900">{ex.name}</span>
                    <span className="block text-xs text-slate-400">
                      {ex.muscleGroup}
                      {ex.custom ? " · Personalizado" : ""}
                    </span>
                  </span>
                  <span className="text-blue-600 text-lg leading-none">+</span>
                </button>
              </li>
            ))}
            {!loadingExercises && filteredExercises.length === 0 && (
              <p className="text-sm text-slate-500">
                {muscleFilter
                  ? `No quedan ejercicios de ${muscleFilter}${query.trim() ? " con esa búsqueda" : ""}.`
                  : "No hay ejercicios que coincidan."}
                {muscleFilter && (
                  <button
                    type="button"
                    onClick={() => setMuscleFilter(null)}
                    className="ml-1 text-blue-600 hover:underline"
                  >
                    Ver todos
                  </button>
                )}
              </p>
            )}
          </ul>
          {info && (
            <ExerciseDetail
              name={info.name}
              primaryMuscle={info.primaryMuscle}
              muscleGroup={info.muscleGroup}
              equipment={info.equipment}
              instructions={info.instructions || info.description}
              onClose={() => setInfo(null)}
            />
          )}
        </div>

        {error && (
          <p className="text-sm text-red-600" role="alert">
            {error}
          </p>
        )}

        <div className="fixed bottom-16 left-0 right-0 z-40 bg-white border-t border-slate-200 p-4 flex gap-2 shadow-[0_-2px_8px_rgba(0,0,0,0.05)]">
          <button
            type="button"
            onClick={() => navigate("/rutinas")}
            className="flex-1 border border-slate-300 text-slate-700 text-sm font-medium py-2.5 rounded-lg hover:bg-slate-50 transition"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="flex-1 bg-blue-600 text-white text-sm font-medium py-2.5 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
          >
            {isSaving ? "Guardando..." : isEditMode ? "Guardar cambios" : "Guardar rutina"}
          </button>
        </div>
      </form>
    </div>
  );
}

function NewExerciseForm({
  onCreated,
  onCancel,
}: {
  onCreated: (exercise: ExerciseResponse, addToRoutine: boolean) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [muscleGroup, setMuscleGroup] = useState<string>(MUSCLE_GROUPS[0]);
  const [equipment, setEquipment] = useState("");
  const [description, setDescription] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(addToRoutine: boolean) {
    if (!name.trim()) {
      setError("Ponle un nombre al ejercicio");
      return;
    }
    setError(null);
    setIsSaving(true);
    try {
      const payload: ExerciseRequest = {
        name: name.trim(),
        muscleGroup,
        equipment: equipment.trim() || null,
        description: description.trim() || null,
      };
      const created = await exercisesApi.create(payload);
      onCreated(created, addToRoutine);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "No se pudo crear el ejercicio");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="bg-white rounded-lg shadow p-3 mb-3 space-y-2 border border-blue-100">
      <div>
        <label className="block text-[10px] uppercase tracking-wide text-slate-400 mb-0.5">
          Nombre
        </label>
        <input
          type="text"
          placeholder="Ej. Press Arnold"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-[10px] uppercase tracking-wide text-slate-400 mb-0.5">
            Grupo muscular
          </label>
          <select
            value={muscleGroup}
            onChange={(e) => setMuscleGroup(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {MUSCLE_GROUPS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[10px] uppercase tracking-wide text-slate-400 mb-0.5">
            Equipo (opcional)
          </label>
          <input
            type="text"
            placeholder="Ej. Mancuernas"
            value={equipment}
            onChange={(e) => setEquipment(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      <div>
        <label className="block text-[10px] uppercase tracking-wide text-slate-400 mb-0.5">
          Descripción (opcional)
        </label>
        <textarea
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}

      <div className="flex gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 border border-slate-300 text-slate-700 text-xs font-medium py-1.5 rounded-md hover:bg-slate-50 transition"
        >
          Cancelar
        </button>
        <button
          type="button"
          disabled={isSaving}
          onClick={() => handleCreate(false)}
          className="flex-1 border border-blue-300 text-blue-700 text-xs font-medium py-1.5 rounded-md hover:bg-blue-50 disabled:opacity-50 transition"
        >
          Crear
        </button>
        <button
          type="button"
          disabled={isSaving}
          onClick={() => handleCreate(true)}
          className="flex-1 bg-blue-600 text-white text-xs font-medium py-1.5 rounded-md hover:bg-blue-700 disabled:opacity-50 transition"
        >
          Crear y agregar
        </button>
      </div>
    </div>
  );
}

function NumberField({
  label,
  value,
  min,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  // Mantenemos el texto "en borrador" mientras el usuario escribe, separado
  // del valor ya confirmado. Si normalizáramos en cada tecla, borrar el "3"
  // para escribir "12" pasaba por un estado vacío -> Number("") = 0 -> el
  // campo se quedaba en "0" antes de que alcanzaras a escribir el resto.
  // Ahora solo se valida/normaliza al salir del campo (onBlur).
  const [text, setText] = useState(String(value));

  useEffect(() => {
    setText(String(value));
  }, [value]);

  function commit(raw: string) {
    const parsed = Number(raw);
    const finalValue = raw.trim() === "" || Number.isNaN(parsed) ? min : Math.max(min, parsed);
    setText(String(finalValue));
    if (finalValue !== value) onChange(finalValue);
  }

  return (
    <div>
      <label className="block text-[10px] uppercase tracking-wide text-slate-400 mb-0.5">
        {label}
      </label>
      <input
        type="number"
        value={text}
        min={min}
        step={step}
        onChange={(e) => setText(e.target.value)}
        onBlur={(e) => commit(e.target.value)}
        className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
    </div>
  );
}
