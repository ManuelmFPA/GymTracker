import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { exercisesApi } from "../api/exercises";
import { exerciseImageUrl, exerciseVisual } from "../utils/exerciseMedia";
import { MuscleMap } from "./MuscleMap";

interface ExerciseInfo {
  name: string;
  primaryMuscle?: string | null;
  muscleGroup?: string | null;
}

/** Las dos fotos del ejercicio, alternándose para mostrar el movimiento. */
function AnimatedPhoto({ folder, name, className }: { folder: string; name: string; className?: string }) {
  return (
    <div className={`relative overflow-hidden bg-slate-100 ${className ?? ""}`}>
      <img
        src={exerciseImageUrl(folder, 0)}
        alt={name}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 w-full h-full object-cover"
      />
      <img
        src={exerciseImageUrl(folder, 1)}
        alt=""
        aria-hidden
        loading="lazy"
        decoding="async"
        className="exercise-frame-2 absolute inset-0 w-full h-full object-cover"
      />
    </div>
  );
}

/**
 * Miniatura de un ejercicio: su foto animada o, si no tiene, el mapa de músculos.
 * Con onClick se vuelve un botón (abre la ficha del ejercicio).
 */
export function ExerciseThumb({
  name,
  primaryMuscle,
  muscleGroup,
  className = "w-14 h-14",
  onClick,
}: ExerciseInfo & { className?: string; onClick?: () => void }) {
  const visual = exerciseVisual(name, primaryMuscle, muscleGroup);
  const content = visual.img ? (
    <AnimatedPhoto folder={visual.img} name={name} className="w-full h-full" />
  ) : (
    <div className="w-full h-full bg-slate-50 flex items-center justify-center p-1">
      <MuscleMap primary={visual.primary} secondary={visual.secondary} className="w-full h-full" />
    </div>
  );
  const box = `shrink-0 rounded-lg overflow-hidden border border-slate-200 ${className}`;
  if (!onClick) return <div className={box}>{content}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${box} hover:ring-2 hover:ring-blue-300 transition`}
      aria-label={`Ver cómo se hace ${name}`}
    >
      {content}
    </button>
  );
}

/** Ficha del ejercicio: foto grande animada, músculos que trabaja y cómo hacerlo. */
export function ExerciseDetail({
  name,
  primaryMuscle,
  muscleGroup,
  equipment,
  instructions,
  exerciseId,
  onClose,
}: ExerciseInfo & {
  equipment?: string | null;
  instructions?: string | null;
  /** Si no llegan las instrucciones, se piden al servidor con este id. */
  exerciseId?: number;
  onClose: () => void;
}) {
  const [extra, setExtra] = useState<{ instructions: string | null; equipment: string | null; primaryMuscle: string | null } | null>(null);

  useEffect(() => {
    if (instructions || exerciseId == null) return;
    let alive = true;
    exercisesApi
      .getById(exerciseId)
      .then((ex) => {
        if (alive) {
          setExtra({ instructions: ex.instructions ?? ex.description, equipment: ex.equipment, primaryMuscle: ex.primaryMuscle });
        }
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [exerciseId, instructions]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const muscle = primaryMuscle ?? extra?.primaryMuscle ?? null;
  const visual = exerciseVisual(name, muscle, muscleGroup);
  const howTo = instructions ?? extra?.instructions ?? null;
  const gear = equipment ?? extra?.equipment ?? null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={name}
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl max-h-[90vh] overflow-y-auto shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 p-4 pb-2">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-slate-900">{name}</h2>
            <p className="text-xs text-slate-500">
              {[muscleGroup, gear].filter(Boolean).join(" · ")}
            </p>
          </div>
          <button onClick={onClose} className="p-1 -mr-1 text-slate-400 hover:text-slate-700" aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>

        {visual.img && (
          <AnimatedPhoto folder={visual.img} name={name} className="mx-4 rounded-xl aspect-[3/2] [&>img]:object-contain" />
        )}

        <div className="p-4 space-y-4">
          {(visual.primary.size > 0 || visual.secondary.size > 0) && (
            <div className="flex items-center gap-4">
              <MuscleMap primary={visual.primary} secondary={visual.secondary} className="w-32 shrink-0" />
              <div className="text-sm space-y-1.5">
                <p className="font-medium text-slate-800">Músculos que trabaja</p>
                {visual.label && <p className="text-slate-600">{visual.label}</p>}
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <span className="inline-block w-3 h-3 rounded-sm bg-red-500" /> Principal
                  {visual.secondary.size > 0 && (
                    <>
                      <span className="inline-block w-3 h-3 rounded-sm bg-red-300 ml-2" /> También
                    </>
                  )}
                </p>
              </div>
            </div>
          )}

          {howTo && (
            <div>
              <p className="text-sm font-medium text-slate-800 mb-1">Cómo hacerlo</p>
              <p className="text-sm text-slate-600 leading-relaxed">{howTo}</p>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
