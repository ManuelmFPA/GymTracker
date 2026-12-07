import { useCallback, useEffect, useMemo, useState } from "react";
import { Dumbbell, Info } from "lucide-react";
import { RankBadge } from "./RankBadge";
import { strengthApi } from "../api/strength";
import { bodyWeightApi } from "../api/bodyweight";
import { ApiRequestError } from "../types/common";
import type { StrengthResponse } from "../types/strength";
import { formatKg, liftStatuses, overallStrength } from "../utils/strength";

function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Rangos de fuerza: 1RM estimado de los levantamientos clave frente a tu peso corporal. */
export function StrengthRanks() {
  const [data, setData] = useState<StrengthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [weight, setWeight] = useState("");
  const [saving, setSaving] = useState(false);
  const [showInfo, setShowInfo] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await strengthApi.get());
      setError(null);
    } catch {
      setError("No se pudieron cargar tus marcas de fuerza");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const lifts = useMemo(() => liftStatuses(data), [data]);
  const overall = useMemo(() => overallStrength(lifts), [lifts]);

  async function chooseSex(sex: "M" | "F") {
    if (!data || data.sex === sex) return;
    setData({ ...data, sex });
    try {
      await strengthApi.setSex(sex);
    } catch {
      setError("No se pudo guardar tu elección");
      void load();
    }
  }

  async function saveWeight(e: React.FormEvent) {
    e.preventDefault();
    const value = Number(weight.replace(",", "."));
    if (!(value > 20 && value < 400)) {
      setError("Escribe un peso válido en kg");
      return;
    }
    setSaving(true);
    try {
      await bodyWeightApi.add({ weight: value, date: localToday() });
      setWeight("");
      await load();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "No se pudo guardar tu peso");
    } finally {
      setSaving(false);
    }
  }

  if (!data) {
    return error ? <p className="text-sm text-red-600">{error}</p> : null;
  }

  const sex = data.sex ?? "M";

  return (
    <section className="bg-white rounded-xl shadow p-4 space-y-3" aria-labelledby="fuerza-titulo">
      <div className="flex items-center justify-between gap-2">
        <h2 id="fuerza-titulo" className="font-semibold text-slate-900 flex items-center gap-2">
          <Dumbbell size={18} className="text-slate-500" /> Rangos de fuerza
        </h2>
        <button
          onClick={() => setShowInfo((v) => !v)}
          className="p-1 text-slate-400 hover:text-slate-700"
          aria-label="Cómo se calcula"
          aria-expanded={showInfo}
        >
          <Info size={18} />
        </button>
      </div>

      {showInfo && (
        <p className="text-xs text-slate-600 bg-slate-50 rounded-lg p-3">
          Tomamos tu mejor serie de 1 a 12 repeticiones (sin calentamiento) y estimamos tu máximo a una
          repetición con la fórmula de Epley: peso × (1 + reps ÷ 30). Lo dividimos entre tu peso corporal y lo
          comparamos con estándares aproximados: intermedio ≈ Platino, avanzado ≈ Diamante y élite ≈ Gran
          Maestro.
        </p>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex items-center gap-2 text-sm">
        <span className="text-slate-500">Estándares:</span>
        {(["M", "F"] as const).map((s) => (
          <button
            key={s}
            onClick={() => chooseSex(s)}
            className={`px-3 py-1 rounded-full border text-sm ${
              sex === s ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200"
            }`}
            aria-pressed={sex === s}
          >
            {s === "M" ? "Hombre" : "Mujer"}
          </button>
        ))}
      </div>

      {!data.bodyWeight ? (
        <form onSubmit={saveWeight} className="bg-amber-50 rounded-lg p-3 space-y-2">
          <label htmlFor="peso-fuerza" className="text-sm text-amber-900 block">
            Para calcular tus rangos de fuerza necesitamos tu peso corporal.
          </label>
          <div className="flex gap-2">
            <input
              id="peso-fuerza"
              inputMode="decimal"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              placeholder="Peso en kg"
              className="flex-1 min-w-0 border border-amber-200 rounded-lg px-3 py-2 bg-white"
            />
            <button
              type="submit"
              disabled={saving || !weight}
              className="bg-amber-600 text-white text-sm font-medium px-3 py-2 rounded-lg disabled:opacity-50"
            >
              {saving ? "Guardando..." : "Guardar"}
            </button>
          </div>
        </form>
      ) : (
        <div className="flex items-center gap-3 rounded-lg bg-slate-50 p-3">
          <RankBadge rank={overall} size={48} />
          <div>
            <p className="text-xs text-slate-500">Fuerza general · pesas {formatKg(data.bodyWeight)}</p>
            <p className="font-semibold text-slate-900">
              {overall ? `${overall.label} · ${overall.lp} PL` : "Sin rango todavía"}
            </p>
          </div>
        </div>
      )}

      <ul className="divide-y divide-slate-100">
        {lifts.map((l) => (
          <li key={l.key} className="flex items-center gap-3 py-2.5">
            <RankBadge rank={l.rank} size={40} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-medium text-slate-900 truncate">{l.label}</p>
                {l.rank && <p className="text-xs font-semibold shrink-0" style={{ color: l.rank.tier.color }}>{l.rank.label}</p>}
              </div>
              {l.best ? (
                <>
                  <p className="text-xs text-slate-500">
                    1RM ≈ {formatKg(l.best.oneRepMax)} ({formatKg(l.best.weight)} × {l.best.reps})
                    {l.ratio != null && ` · ${l.ratio.toLocaleString("es-CO", { maximumFractionDigits: 2 })}× tu peso · ${l.level}`}
                  </p>
                  {l.next && (
                    <p className="text-xs text-slate-400">
                      {l.next.label} con 1RM de {formatKg(l.next.oneRepMax)} (+{formatKg(l.next.missing)})
                    </p>
                  )}
                </>
              ) : (
                <p className="text-xs text-slate-400">Aún no has registrado series de este ejercicio</p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
