import { useEffect, useMemo, useRef, useState } from "react";
import type { ActivityDay } from "../types/progress";

const WEEKS = 53;
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const COLORS = ["#f1f5f9", "#bfdbfe", "#60a5fa", "#2563eb", "#1e3a8a"];

function isoDate(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Cuadrícula del último año (como la de GitHub): cada cuadro es un día, más oscuro = más volumen. */
export function ActivityCalendar({ days }: { days: ActivityDay[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { columns, monthLabels, byDate, total, maxVolume } = useMemo(() => {
    const byDate = new Map(days.map((d) => [d.date, d]));
    const today = new Date();
    // Empieza en el lunes de hace 52 semanas.
    const start = new Date(today);
    start.setDate(today.getDate() - ((today.getDay() + 6) % 7) - (WEEKS - 1) * 7);
    const columns: { iso: string; future: boolean }[][] = [];
    const monthLabels: { col: number; label: string }[] = [];
    for (let w = 0; w < WEEKS; w++) {
      const col: { iso: string; future: boolean }[] = [];
      for (let d = 0; d < 7; d++) {
        const day = new Date(start);
        day.setDate(start.getDate() + w * 7 + d);
        col.push({ iso: isoDate(day), future: day > today });
        if (day.getDate() === 1) monthLabels.push({ col: w, label: MONTHS[day.getMonth()] });
      }
      columns.push(col);
    }
    const total = days.reduce((n, d) => n + d.workouts, 0);
    const maxVolume = Math.max(1, ...days.map((d) => d.volume));
    return { columns, monthLabels, byDate, total, maxVolume };
  }, [days]);

  // Muestra primero lo más reciente (a la derecha).
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [columns]);

  function level(iso: string): number {
    const d = byDate.get(iso);
    if (!d || d.workouts === 0) return 0;
    const ratio = d.volume / maxVolume;
    return ratio > 0.75 ? 4 : ratio > 0.5 ? 3 : ratio > 0.25 ? 2 : 1;
  }

  const sel = selected ? byDate.get(selected) : null;
  const selLabel = selected
    ? (() => {
        const [y, m, d] = selected.split("-").map(Number);
        return `${d} ${MONTHS[m - 1]} ${y}`;
      })()
    : null;

  const cell = 12;
  const gap = 3;

  return (
    <div className="bg-white rounded-xl shadow p-4">
      <div className="flex items-baseline justify-between mb-2">
        <p className="font-medium text-slate-900">Tu año entrenando</p>
        <p className="text-xs text-slate-500">
          {total} entreno{total === 1 ? "" : "s"} en 12 meses
        </p>
      </div>
      <div ref={scrollRef} className="overflow-x-auto -mx-1 px-1">
        <svg
          width={WEEKS * (cell + gap) + 18}
          height={7 * (cell + gap) + 16}
          role="img"
          aria-label="Calendario de entrenos del último año"
        >
          {monthLabels.map((m) => (
            <text key={`${m.col}-${m.label}`} x={18 + m.col * (cell + gap)} y={10} fontSize={9} fill="#94a3b8">
              {m.label}
            </text>
          ))}
          {["L", "", "M", "", "V", "", "D"].map((l, i) => (
            <text key={i} x={0} y={16 + i * (cell + gap) + cell - 2} fontSize={9} fill="#94a3b8">
              {l}
            </text>
          ))}
          {columns.map((col, w) =>
            col.map((c, d) =>
              c.future ? null : (
                <rect
                  key={c.iso}
                  x={18 + w * (cell + gap)}
                  y={16 + d * (cell + gap)}
                  width={cell}
                  height={cell}
                  rx={2.5}
                  fill={COLORS[level(c.iso)]}
                  stroke={selected === c.iso ? "#0f172a" : "none"}
                  strokeWidth={1.5}
                  className="cursor-pointer"
                  onClick={() => setSelected(selected === c.iso ? null : c.iso)}
                >
                  <title>{c.iso}</title>
                </rect>
              )
            )
          )}
        </svg>
      </div>
      <div className="flex items-center justify-between mt-2 min-h-[1.25rem]">
        <p className="text-xs text-slate-600">
          {selected
            ? sel
              ? `${selLabel}: ${sel.workouts} entreno${sel.workouts === 1 ? "" : "s"} · ${Math.round(sel.volume).toLocaleString("es-CO")} kg`
              : `${selLabel}: descanso`
            : "Toca un día para ver qué hiciste."}
        </p>
        <div className="flex items-center gap-1 text-[10px] text-slate-400">
          Menos
          {COLORS.map((c) => (
            <span key={c} className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: c }} />
          ))}
          Más
        </div>
      </div>
    </div>
  );
}
