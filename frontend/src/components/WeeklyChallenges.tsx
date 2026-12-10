import { useState } from "react";
import { Crown, Trophy } from "lucide-react";
import type { Challenge, ChallengesResponse } from "../types/friend";

const MEDALS = ["🥇", "🥈", "🥉"];

function daysLeft(weekEnd: string): string {
  const [y, m, d] = weekEnd.split("-").map(Number);
  const end = new Date(y, m - 1, d, 23, 59, 59);
  const days = Math.ceil((end.getTime() - Date.now()) / 86_400_000);
  if (days <= 1) return "Termina hoy";
  return `Quedan ${days} días`;
}

function format(c: Challenge, value: number): string {
  if (c.key === "volume") return `${Math.round(value).toLocaleString("es-CO")} kg`;
  return `${value} ${value === 1 ? c.unit.replace(/s$/, "") : c.unit}`;
}

/** Retos de la semana entre tú y tus amigos: volumen, entrenos y series. */
export function WeeklyChallenges({ data }: { data: ChallengesResponse }) {
  const [key, setKey] = useState<Challenge["key"]>("volume");
  const challenge = data.challenges.find((c) => c.key === key) ?? data.challenges[0];
  const top = Math.max(1, ...challenge.standings.map((s) => s.value));

  return (
    <div className="bg-white rounded-xl shadow p-4">
      <div className="flex items-center justify-between mb-3">
        <p className="font-medium text-slate-900 flex items-center gap-1.5">
          <Trophy size={18} className="text-amber-500" /> Retos de la semana
        </p>
        <span className="text-xs text-slate-500">{daysLeft(data.weekEnd)}</span>
      </div>

      <div className="flex gap-1 bg-slate-100 rounded-lg p-1 mb-3">
        {data.challenges.map((c) => (
          <button
            key={c.key}
            onClick={() => setKey(c.key)}
            className={`flex-1 text-xs font-medium py-1.5 rounded-md transition ${
              c.key === key ? "bg-white shadow text-slate-900" : "text-slate-500"
            }`}
          >
            {c.title}
          </button>
        ))}
      </div>

      <ol className="space-y-2">
        {challenge.standings.map((s, i) => (
          <li key={s.userId}>
            <div className="flex items-center justify-between text-sm mb-0.5">
              <span className={`truncate ${s.me ? "font-semibold text-blue-700" : "text-slate-700"}`}>
                <span className="inline-block w-6">{s.value > 0 ? MEDALS[i] ?? `${i + 1}.` : `${i + 1}.`}</span>
                {s.name}
                {s.me && " (tú)"}
              </span>
              <span className="text-xs font-medium text-slate-600 shrink-0">{format(challenge, s.value)}</span>
            </div>
            <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden ml-6">
              <div
                className={`h-full rounded-full transition-[width] duration-700 ${s.me ? "bg-blue-500" : "bg-amber-400"}`}
                style={{ width: `${(s.value / top) * 100}%` }}
              />
            </div>
          </li>
        ))}
      </ol>

      {challenge.standings.length < 2 && (
        <p className="text-xs text-slate-500 mt-3">Agrega amigos con tu código para competir contra ellos.</p>
      )}

      {challenge.lastWeekWinner && (
        <p className="text-xs text-slate-600 mt-3 pt-3 border-t border-slate-100 flex items-center gap-1.5">
          <Crown size={14} className="text-amber-500" />
          {challenge.lastWeekWinner.me ? (
            <>Semana pasada ganaste tú con {format(challenge, challenge.lastWeekWinner.value)}</>
          ) : (
            <>
              Semana pasada ganó <span className="font-medium">{challenge.lastWeekWinner.name}</span> con{" "}
              {format(challenge, challenge.lastWeekWinner.value)}
            </>
          )}
        </p>
      )}
    </div>
  );
}
