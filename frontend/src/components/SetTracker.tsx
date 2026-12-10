import { useEffect, useState } from "react";
import type { SetType, WorkoutExerciseResponse } from "../types/workout";
import { PlateCalculator } from "./PlateCalculator";
import { ExerciseDetail, ExerciseThumb } from "./ExerciseVisuals";

interface SetTrackerProps {
  workoutExercise: WorkoutExerciseResponse;
  onCompleteSet: (
    setNumber: number,
    weight: number | null,
    reps: number | null,
    setType: SetType
  ) => void;
  onUncompleteSet: (
    setNumber: number,
    weight: number | null,
    reps: number | null,
    setType: SetType
  ) => void;
}

export function SetTracker({ workoutExercise, onCompleteSet, onUncompleteSet }: SetTrackerProps) {
  const rows = Array.from({ length: workoutExercise.targetSets }, (_, i) => i + 1);
  const repsHint =
    workoutExercise.targetRepsMin && workoutExercise.targetRepsMax
      ? `${workoutExercise.targetRepsMin}-${workoutExercise.targetRepsMax}`
      : workoutExercise.targetRepsMax
        ? `${workoutExercise.targetRepsMax}`
        : "—";
  const [showInfo, setShowInfo] = useState(false);

  return (
    <div className="bg-white rounded-lg shadow p-4">
      <div className="flex items-center gap-3 mb-2">
        <ExerciseThumb
          name={workoutExercise.exerciseName}
          muscleGroup={workoutExercise.muscleGroup}
          className="w-12 h-12"
          onClick={() => setShowInfo(true)}
        />
        <div className="min-w-0 flex-1">
          <p className="font-medium text-slate-900 leading-tight">{workoutExercise.exerciseName}</p>
          <p className="text-xs text-slate-400">objetivo: {repsHint} reps</p>
        </div>
      </div>
      {showInfo && (
        <ExerciseDetail
          name={workoutExercise.exerciseName}
          muscleGroup={workoutExercise.muscleGroup}
          exerciseId={workoutExercise.exerciseId}
          onClose={() => setShowInfo(false)}
        />
      )}
      {/* Siempre ocupa su línea: si apareciera de golpe tras guardar la primera
          serie, empujaría las filas y el siguiente toque caería en otra serie. */}
      {workoutExercise.notes && (
        <p className="text-xs font-medium text-amber-800 bg-amber-50 rounded px-2 py-1 mb-1">
          🎯 {workoutExercise.notes}
        </p>
      )}
      <p className="text-xs text-slate-400 mb-3 min-h-[1rem]">
        {workoutExercise.bestSetSummary ? `Mejor: ${workoutExercise.bestSetSummary}` : ""}
      </p>

      <div className="grid grid-cols-[2rem_1fr_1fr_2rem_2.5rem] gap-2 items-center text-xs text-slate-400 mb-1 px-1">
        <span>#</span>
        <span>kg</span>
        <span>reps</span>
        <span></span>
        <span></span>
      </div>

      <div className="space-y-2">
        {rows.map((setNumber) => (
          <SetRow
            key={setNumber}
            setNumber={setNumber}
            existing={(workoutExercise.sets ?? []).find((s) => s.setNumber === setNumber)}
            previous={(workoutExercise.previousSets ?? []).find((s) => s.setNumber === setNumber)}
            onComplete={(weight, reps, setType) =>
              onCompleteSet(setNumber, weight, reps, setType)
            }
            onUncomplete={(weight, reps, setType) =>
              onUncompleteSet(setNumber, weight, reps, setType)
            }
          />
        ))}
      </div>
    </div>
  );
}

const TYPE_LABELS: Record<SetType, { label: string; className: string }> = {
  NORMAL: { label: "N", className: "bg-slate-100 text-slate-500" },
  WARMUP: { label: "C", className: "bg-amber-100 text-amber-700" },
  FAILURE: { label: "F", className: "bg-red-100 text-red-700" },
  DROP: { label: "D", className: "bg-purple-100 text-purple-700" },
};
const TYPE_ORDER: SetType[] = ["NORMAL", "WARMUP", "FAILURE", "DROP"];
const TYPE_TITLES: Record<SetType, string> = {
  NORMAL: "Normal",
  WARMUP: "Calentamiento (no cuenta para volumen/PRs)",
  FAILURE: "Al fallo",
  DROP: "Drop set",
};

interface SetRowProps {
  setNumber: number;
  existing?: WorkoutExerciseResponse["sets"][number];
  previous?: WorkoutExerciseResponse["previousSets"][number];
  onComplete: (weight: number | null, reps: number | null, setType: SetType) => void;
  onUncomplete: (weight: number | null, reps: number | null, setType: SetType) => void;
}

function SetRow({ setNumber, existing, previous, onComplete, onUncomplete }: SetRowProps) {
  const isDone = existing?.status === "COMPLETED";
  const [weight, setWeight] = useState<string>(existing?.weight?.toString() ?? "");
  const [reps, setReps] = useState<string>(existing?.repetitions?.toString() ?? "");
  const [setType, setSetType] = useState<SetType>(existing?.setType ?? "NORMAL");
  const [showCalculator, setShowCalculator] = useState(false);

  // Mientras la serie está guardada, los campos muestran lo que tiene el
  // servidor; así, al desmarcarla para corregir, se parte de los datos reales.
  useEffect(() => {
    if (!isDone || !existing) return;
    setWeight(existing.weight?.toString() ?? "");
    setReps(existing.repetitions?.toString() ?? "");
    setSetType(existing.setType ?? "NORMAL");
  }, [isDone, existing?.weight, existing?.repetitions, existing?.setType]);

  function handleCheck() {
    // Campo vacío = "lo mismo que la vez anterior" (el número gris que se ve).
    // Antes se guardaba vacío aunque en pantalla pareciera registrado.
    const w = weight ? Number(weight) : previous?.weight ?? null;
    const r = reps ? Number(reps) : previous?.repetitions ?? null;
    if (!isDone) {
      if (!weight && w != null) setWeight(String(w));
      if (!reps && r != null) setReps(String(r));
    }
    // Tocar el ✓ de una serie ya marcada la desmarca para poder editarla;
    // se vuelve a guardar tocándolo otra vez.
    if (isDone) onUncomplete(w, r, setType);
    else onComplete(w, r, setType);
  }

  const placeholderWeight = previous?.weight != null ? String(previous.weight) : "0";
  const placeholderReps = previous?.repetitions != null ? String(previous.repetitions) : "0";

  const calculatorTarget = weight ? Number(weight) : previous?.weight ?? null;

  function cycleType() {
    const idx = TYPE_ORDER.indexOf(setType);
    setSetType(TYPE_ORDER[(idx + 1) % TYPE_ORDER.length]);
  }

  const displayType: SetType =
    (isDone && existing ? existing.setType : setType) ?? "NORMAL";
  const typeStyle = TYPE_LABELS[displayType] ?? TYPE_LABELS.NORMAL;

  return (
    <div
      className={`grid grid-cols-[2rem_1fr_1fr_2rem_2.5rem] gap-2 items-center rounded-md px-1 py-1 ${
        isDone ? "bg-green-50" : ""
      }`}
    >
      <button
        onClick={cycleType}
        disabled={isDone}
        title={TYPE_TITLES[displayType]}
        className="flex items-center gap-1 text-sm font-medium text-slate-500 disabled:cursor-default"
      >
        {setNumber}
        {displayType !== "NORMAL" && (
          <span className={`text-[10px] font-bold rounded px-1 ${typeStyle.className}`}>
            {typeStyle.label}
          </span>
        )}
      </button>
      <input
        type="number"
        inputMode="decimal"
        placeholder={placeholderWeight}
        value={weight}
        disabled={isDone}
        onChange={(e) => setWeight(e.target.value)}
        className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm disabled:bg-transparent disabled:border-transparent"
      />
      <input
        type="number"
        inputMode="numeric"
        placeholder={placeholderReps}
        value={reps}
        disabled={isDone}
        onChange={(e) => setReps(e.target.value)}
        className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm disabled:bg-transparent disabled:border-transparent"
      />
      <button
        onClick={() => setShowCalculator(true)}
        className="h-8 w-8 flex items-center justify-center text-slate-400 hover:text-blue-600 transition"
        aria-label="Calculadora de discos"
        title="Calculadora de discos"
      >
        🏋️
      </button>
      <button
        onClick={handleCheck}
        className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-bold transition ${
          isDone
            ? "bg-green-500 text-white"
            : "bg-slate-100 text-slate-400 hover:bg-blue-100 hover:text-blue-600"
        }`}
        aria-label={isDone ? "Desmarcar serie para editarla" : "Completar serie"}
        title={
          isDone
            ? `${existing?.isPersonalRecord ? `Récord: ${existing.prType}. ` : ""}Toca para editar`
            : undefined
        }
      >
        {isDone && existing?.isPersonalRecord ? "🏆" : "✓"}
      </button>

      {showCalculator && (
        <PlateCalculator
          initialTarget={calculatorTarget}
          onClose={() => setShowCalculator(false)}
        />
      )}
    </div>
  );
}
