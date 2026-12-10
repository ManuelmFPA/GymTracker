import { useEffect, useState } from "react";
import { exercisesApi } from "../api/exercises";
import type { ExerciseResponse } from "../types/exercise";
import { MUSCLE_GROUPS } from "../data/muscleGroups";
import { ExerciseDetail, ExerciseThumb } from "../components/ExerciseVisuals";


export default function Exercises() {
  const [exercises, setExercises] = useState<ExerciseResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [muscleGroup, setMuscleGroup] = useState<string | null>(null);
  const [open, setOpen] = useState<ExerciseResponse | null>(null);

  useEffect(() => {
    setIsLoading(true);
    setError(null);
    const params = {
      ...(query ? { q: query } : {}),
      ...(muscleGroup ? { muscleGroup } : {}),
    };
    const timeout = setTimeout(() => {
      exercisesApi
        .search(params)
        .then(setExercises)
        .catch(() => setError("No se pudieron cargar los ejercicios"))
        .finally(() => setIsLoading(false));
    }, 250); // pequeño debounce para no disparar una request por cada tecla

    return () => clearTimeout(timeout);
  }, [query, muscleGroup]);

  return (
    <div className="p-4">
      <h1 className="text-xl font-semibold text-slate-900 mb-4">Ejercicios</h1>

      <input
        type="text"
        placeholder="Buscar ejercicio..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
      />

      <div className="flex gap-2 overflow-x-auto pb-2 mb-3 -mx-4 px-4">
        <FilterChip
          label="Todos"
          active={muscleGroup === null}
          onClick={() => setMuscleGroup(null)}
        />
        {MUSCLE_GROUPS.map((g) => (
          <FilterChip
            key={g}
            label={g}
            active={muscleGroup === g}
            onClick={() => setMuscleGroup(g)}
          />
        ))}
      </div>

      {isLoading && <p className="text-sm text-slate-500">Cargando...</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!isLoading && !error && exercises.length === 0 && (
        <p className="text-sm text-slate-500">No se encontraron ejercicios.</p>
      )}

      <ul className="space-y-2">
        {exercises.map((ex) => (
          <li key={ex.id}>
            <button
              type="button"
              onClick={() => setOpen(ex)}
              className="w-full flex gap-3 items-center bg-white rounded-lg shadow p-3 text-left hover:ring-2 hover:ring-blue-200 transition"
            >
              <ExerciseThumb name={ex.name} primaryMuscle={ex.primaryMuscle} muscleGroup={ex.muscleGroup} className="w-16 h-16" />
              <span className="min-w-0">
                <span className="block font-medium text-slate-900">{ex.name}</span>
                <span className="block text-xs text-slate-400">
                  {ex.muscleGroup}
                  {ex.equipment ? ` · ${ex.equipment}` : ""}
                </span>
                {/* Los ejercicios de V5 traen instrucciones en vez de descripción. */}
                {(ex.description || ex.instructions) && (
                  <span className="block text-sm text-slate-500 mt-0.5 line-clamp-2">{ex.description || ex.instructions}</span>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>

      {open && (
        <ExerciseDetail
          name={open.name}
          primaryMuscle={open.primaryMuscle}
          muscleGroup={open.muscleGroup}
          equipment={open.equipment}
          instructions={open.instructions || open.description}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}

function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition ${
        active ? "bg-blue-600 text-white" : "bg-white text-slate-600 border border-slate-200"
      }`}
    >
      {label}
    </button>
  );
}
