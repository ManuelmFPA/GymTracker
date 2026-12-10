import { useState } from "react";
import { Flame, Minus, Pencil, Plus } from "lucide-react";
import type { ActivityResponse } from "../types/progress";

const DAY_LETTERS = ["L", "M", "M", "J", "V", "S", "D"];

function isoDate(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Anillo con los entrenos de la semana frente a la meta, la racha y los días entrenados. */
export function WeeklyGoalCard({
  activity,
  onChangeGoal,
}: {
  activity: ActivityResponse;
  onChangeGoal: (goal: number) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(activity.weeklyGoal);
  const [saving, setSaving] = useState(false);

  const { weeklyGoal: goal, workoutsThisWeek: done, streakWeeks, bestStreakWeeks } = activity;
  const progress = Math.min(1, done / goal);
  const met = done >= goal;
  const r = 34;
  const circumference = 2 * Math.PI * r;

  // Días de esta semana (lunes a domingo) con entreno.
  const [y, mo, d] = activity.weekStart.split("-").map(Number);
  const monday = new Date(y, mo - 1, d);
  const trained = new Set(activity.days.filter((x) => x.workouts > 0).map((x) => x.date));
  const todayIso = isoDate(new Date());
  const week = DAY_LETTERS.map((letter, i) => {
    const day = new Date(monday);
    day.setDate(monday.getDate() + i);
    const iso = isoDate(day);
    return { letter, iso, trained: trained.has(iso), today: iso === todayIso };
  });

  async function save() {
    setSaving(true);
    try {
      await onChangeGoal(draft);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="bg-white rounded-xl shadow p-4">
      <div className="flex items-center gap-4">
        <div className="relative w-20 h-20 shrink-0">
          <svg viewBox="0 0 80 80" className="w-20 h-20 -rotate-90">
            <circle cx="40" cy="40" r={r} fill="none" stroke="#e2e8f0" strokeWidth="8" />
            <circle
              cx="40"
              cy="40"
              r={r}
              fill="none"
              stroke={met ? "#16a34a" : "#2563eb"}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - progress)}
              className="transition-[stroke-dashoffset] duration-700 ease-out"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-lg font-bold text-slate-900 leading-none">
              {done}/{goal}
            </span>
            <span className="text-[10px] text-slate-500">semana</span>
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <p className="font-medium text-slate-900">
            {met
              ? "¡Meta de la semana cumplida! 🎉"
              : goal - done === 1
                ? "Te falta 1 entreno"
                : `Te faltan ${goal - done} entrenos`}
          </p>
          <p className="text-sm text-slate-600 flex items-center gap-1 mt-0.5">
            <Flame size={16} className={streakWeeks > 0 ? "text-orange-500" : "text-slate-300"} />
            {streakWeeks > 0
              ? `${streakWeeks} semana${streakWeeks === 1 ? "" : "s"} seguida${streakWeeks === 1 ? "" : "s"}`
              : "Sin racha todavía"}
            {bestStreakWeeks > streakWeeks && (
              <span className="text-xs text-slate-400"> · récord {bestStreakWeeks}</span>
            )}
          </p>
          <div className="flex gap-1 mt-2">
            {week.map((day) => (
              <span
                key={day.iso}
                title={day.iso}
                className={`w-6 h-6 rounded-full text-[10px] font-semibold flex items-center justify-center ${
                  day.trained ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-400"
                } ${day.today ? "ring-2 ring-blue-300" : ""}`}
              >
                {day.letter}
              </span>
            ))}
          </div>
        </div>

        {!editing && (
          <button
            onClick={() => {
              setDraft(goal);
              setEditing(true);
            }}
            className="self-start p-1 text-slate-400 hover:text-slate-700"
            aria-label="Cambiar meta semanal"
          >
            <Pencil size={16} />
          </button>
        )}
      </div>

      {editing && (
        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-3">
          <span className="text-sm text-slate-700 flex-1">Entrenos por semana</span>
          <button
            onClick={() => setDraft((g) => Math.max(1, g - 1))}
            className="p-1.5 rounded-lg border border-slate-200"
            aria-label="Menos"
          >
            <Minus size={16} />
          </button>
          <span className="w-6 text-center font-semibold">{draft}</span>
          <button
            onClick={() => setDraft((g) => Math.min(7, g + 1))}
            className="p-1.5 rounded-lg border border-slate-200"
            aria-label="Más"
          >
            <Plus size={16} />
          </button>
          <button
            onClick={() => void save()}
            disabled={saving}
            className="bg-blue-600 text-white text-sm font-medium px-3 py-1.5 rounded-lg disabled:opacity-50"
          >
            {saving ? "..." : "Guardar"}
          </button>
        </div>
      )}
    </div>
  );
}
