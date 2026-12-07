import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, ChevronsUp, PartyPopper } from "lucide-react";
import { BodyMap } from "../components/BodyMap";
import { RankBadge } from "../components/RankBadge";
import { buildZones, latestReferences } from "../hooks/useMeasurements";
import { measurementsApi } from "../api/measurements";
import { RANKED_KEYS, REFERENCE_ZONES, zoneByCode, zoneKey, type ZoneCode } from "../data/bodyZones";
import type { GoalResponse, MeasurementEntry, MeasurementResponse, Side } from "../types/measurement";
import { UNRANKED_COLOR, formatCm, type Rank } from "../utils/rank";
import { playRestDone, unlockAudio } from "../utils/sound";
import { ApiRequestError } from "../types/common";

function today(): string {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function parseCm(v: string): number | null {
  const n = Number(v.replace(",", "."));
  return v.trim() && Number.isFinite(n) && n > 0 ? Math.round(n * 10) / 10 : null;
}

function fullLabel(zone: ZoneCode, side: Side) {
  const base = zoneByCode(zone)!.label;
  return side === "R" ? `${base} derecho` : side === "L" ? `${base} izquierdo` : base;
}

interface Change {
  key: string;
  zone: ZoneCode;
  side: Side;
  before: number | null;
  after: number;
  rankBefore: Rank | null;
  rankAfter: Rank | null;
  promoted: boolean;
  demoted: boolean;
}

export default function Medir() {
  const navigate = useNavigate();
  const [existing, setExisting] = useState<MeasurementResponse[]>([]);
  const [goals, setGoals] = useState<GoalResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState(0); // 0 = inicio, 1..N = zonas, N+1 = resumen
  const [date, setDate] = useState(today());
  const [refValues, setRefValues] = useState<Record<string, string>>({});
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Change[] | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    Promise.all([measurementsApi.getAll(), measurementsApi.getGoals()])
      .then(([m, g]) => {
        setExisting(m);
        setGoals(g);
        const refs = latestReferences(m);
        setRefValues(Object.fromEntries(Object.entries(refs).map(([k, v]) => [k, String(v)])));
      })
      .catch(() => setError("No se pudieron cargar tus medidas anteriores"))
      .finally(() => setLoading(false));
  }, []);

  const total = RANKED_KEYS.length;
  const current = step >= 1 && step <= total ? RANKED_KEYS[step - 1] : null;

  useEffect(() => {
    if (current) inputRef.current?.focus();
  }, [step, current]);

  const lastByKey = useMemo(() => {
    const map = new Map<string, number>();
    [...existing]
      .filter((m) => m.date !== date)
      .sort((a, b) => a.date.localeCompare(b.date))
      .forEach((m) => map.set(zoneKey(m.zone, m.side), m.value));
    return map;
  }, [existing, date]);

  const entries: MeasurementEntry[] = useMemo(() => {
    const list: MeasurementEntry[] = [];
    for (const { zone, side } of RANKED_KEYS) {
      const v = parseCm(values[zoneKey(zone, side)] ?? "");
      if (v != null) list.push({ zone, side, value: v });
    }
    for (const r of REFERENCE_ZONES) {
      const v = parseCm(refValues[r.code] ?? "");
      const prev = latestReferences(existing)[r.code];
      if (v != null && v !== prev) list.push({ zone: r.code, side: "C", value: v });
    }
    return list;
  }, [values, refValues, existing]);

  const changes: Change[] = useMemo(() => {
    const before = buildZones(existing, goals);
    const merged: MeasurementResponse[] = [
      ...existing.filter((m) => !(m.date === date && entries.some((e) => e.zone === m.zone && e.side === m.side))),
      ...entries.map((e, i) => ({ id: -1 - i, date, ...e })),
    ];
    const after = buildZones(merged, goals);
    return after
      .filter((a) => entries.some((e) => e.zone === a.zone && e.side === a.side))
      .map((a) => {
        const b = before.find((x) => x.key === a.key)!;
        const rb = b.status?.rank ?? null;
        const ra = a.status?.rank ?? null;
        return {
          key: a.key,
          zone: a.zone,
          side: a.side,
          before: lastByKey.get(a.key) ?? null,
          after: entries.find((e) => e.zone === a.zone && e.side === a.side)!.value,
          rankBefore: rb,
          rankAfter: ra,
          promoted: !!(rb && ra && ra.step > rb.step),
          demoted: !!(rb && ra && ra.step < rb.step),
        };
      });
  }, [existing, goals, entries, date, lastByKey]);

  function next() {
    setStep((s) => Math.min(total + 1, s + 1));
  }
  function back() {
    setStep((s) => Math.max(0, s - 1));
  }

  async function save() {
    unlockAudio();
    if (entries.length === 0) {
      setError("No ingresaste ninguna medida");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await measurementsApi.saveSession({ date, entries });
      setResult(changes);
      if (changes.some((c) => c.promoted)) playRestDone();
    } catch (e) {
      setError(e instanceof ApiRequestError ? e.message : "No se pudo guardar la medición");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="p-4 text-sm text-slate-500">Cargando...</div>;

  // ---------- Resultado ----------
  if (result) {
    const promos = result.filter((c) => c.promoted);
    return (
      <div className="p-4 space-y-4">
        <div className="bg-gradient-to-br from-slate-900 to-slate-700 text-white rounded-xl p-5 text-center">
          <PartyPopper className="mx-auto mb-2" size={32} />
          <h1 className="text-xl font-bold">{promos.length > 0 ? "¡Subiste de rango!" : "Medición guardada"}</h1>
          <p className="text-sm opacity-80">
            {promos.length > 0
              ? `${promos.length} ${promos.length === 1 ? "zona ascendió" : "zonas ascendieron"}`
              : `${result.length} medidas registradas`}
          </p>
        </div>
        {promos.length > 0 && (
          <ul className="space-y-2">
            {promos.map((c) => (
              <li key={c.key} className="bg-white rounded-xl shadow p-3 flex items-center gap-3 animate-[pop_0.5s_ease-out]">
                <RankBadge rank={c.rankBefore} size={40} />
                <ChevronsUp className="text-emerald-600" />
                <RankBadge rank={c.rankAfter} size={56} />
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">{fullLabel(c.zone, c.side)}</p>
                  <p className="text-sm" style={{ color: c.rankAfter!.tier.color }}>
                    {c.rankBefore!.label} → <b>{c.rankAfter!.label}</b>
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          onClick={() => navigate("/fisico")}
          className="w-full bg-blue-600 text-white font-medium py-2.5 rounded-lg hover:bg-blue-700"
        >
          Ver mi físico
        </button>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-900">Nueva medición</h1>
        <Link to="/fisico" className="text-sm text-slate-500">Cancelar</Link>
      </div>

      {/* progreso */}
      <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
        <div className="h-full bg-blue-600 transition-all" style={{ width: `${(step / (total + 1)) * 100}%` }} />
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {/* ---------- Inicio ---------- */}
      {step === 0 && (
        <div className="bg-white rounded-xl shadow p-4 space-y-4">
          <div className="text-sm text-slate-600 space-y-1">
            <p>Te guiaremos por <b>{total} medidas</b>, de arriba a abajo. Para que sean comparables:</p>
            <ul className="list-disc list-inside text-slate-600">
              <li>Mídete en frío (antes de entrenar), mejor en la mañana.</li>
              <li>Cinta ajustada pero sin apretar la piel.</li>
              <li>Puedes saltar cualquier zona.</li>
            </ul>
          </div>
          <label className="block text-sm">
            <span className="text-slate-700 font-medium">Fecha</span>
            <input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2" />
          </label>
          <div>
            <p className="text-sm font-medium text-slate-700">Medidas de referencia (opcional)</p>
            <p className="text-xs text-slate-500 mb-2">Con tu estatura, muñeca y tobillo calculamos metas realistas según tu estructura ósea. Solo hace falta una vez.</p>
            <div className="grid grid-cols-3 gap-2">
              {REFERENCE_ZONES.map((r) => (
                <label key={r.code} className="text-xs text-slate-600" title={r.howTo}>
                  {r.label}
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    placeholder="cm"
                    value={refValues[r.code] ?? ""}
                    onChange={(e) => setRefValues((p) => ({ ...p, [r.code]: e.target.value }))}
                    className="mt-1 w-full border border-slate-300 rounded-lg px-2 py-2 text-sm"
                  />
                </label>
              ))}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">Muñeca: justo encima del hueso. Tobillo: en la parte más delgada.</p>
          </div>
          <button type="button" onClick={next} className="w-full bg-blue-600 text-white font-medium py-2.5 rounded-lg inline-flex items-center justify-center gap-1">
            Empezar <ArrowRight size={16} />
          </button>
        </div>
      )}

      {/* ---------- Zona ---------- */}
      {current && (() => {
        const z = zoneByCode(current.zone)!;
        const key = zoneKey(current.zone, current.side);
        const last = lastByKey.get(key);
        const val = parseCm(values[key] ?? "");
        const diff = val != null && last != null ? Math.round((val - last) * 10) / 10 : null;
        return (
          <form
            className="bg-white rounded-xl shadow p-4 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              next();
            }}
          >
            <p className="text-xs text-slate-500">Medida {step} de {total}</p>
            <div className="flex gap-3 items-start">
              <BodyMap
                view={z.view}
                colorFor={(zone, side) => (zone === current.zone && side === current.side ? "#2563eb" : UNRANKED_COLOR)}
                focus={current}
                className="w-28 shrink-0"
              />
              <div className="min-w-0">
                <h2 className="text-lg font-semibold text-slate-900">{fullLabel(current.zone, current.side)}</h2>
                <p className="text-xs text-slate-500 mb-2">{z.muscles.join(" · ")}</p>
                <p className="text-sm text-slate-700">{z.howTo}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="number"
                inputMode="decimal"
                step="0.1"
                placeholder={last != null ? `Última: ${last}` : "cm"}
                value={values[key] ?? ""}
                onChange={(e) => setValues((p) => ({ ...p, [key]: e.target.value }))}
                className="flex-1 border border-slate-300 rounded-lg px-3 py-3 text-lg"
              />
              <span className="text-slate-500">cm</span>
            </div>
            {diff != null && (
              <p className={`text-sm ${diff === 0 ? "text-slate-500" : "text-slate-700"}`}>
                Antes {formatCm(last!)} → ahora {formatCm(val!)} ({diff > 0 ? "+" : ""}{diff.toLocaleString("es-CO")} cm)
              </p>
            )}
            {val != null && last != null && Math.abs(val - last) > Math.max(5, last * 0.15) && (
              <p className="text-xs text-amber-700 bg-amber-50 rounded p-2">Es un cambio grande respecto a la vez anterior. Revisa que la cinta esté en el mismo lugar.</p>
            )}
            <div className="flex gap-2">
              <button type="button" onClick={back} className="px-3 py-2.5 rounded-lg bg-slate-100 text-slate-700" aria-label="Atrás">
                <ArrowLeft size={18} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setValues((p) => ({ ...p, [key]: "" }));
                  next();
                }}
                className="px-4 py-2.5 rounded-lg bg-slate-100 text-slate-700 text-sm font-medium"
              >
                Saltar
              </button>
              <button type="submit" className="flex-1 bg-blue-600 text-white font-medium py-2.5 rounded-lg inline-flex items-center justify-center gap-1">
                {step === total ? "Ver resumen" : "Siguiente"} <ArrowRight size={16} />
              </button>
            </div>
          </form>
        );
      })()}

      {/* ---------- Resumen ---------- */}
      {step === total + 1 && (
        <div className="space-y-3">
          <div className="bg-white rounded-xl shadow">
            <h2 className="px-4 pt-3 pb-2 font-semibold text-slate-900">Resumen</h2>
            {changes.length === 0 ? (
              <p className="px-4 pb-4 text-sm text-slate-500">No ingresaste medidas de zonas.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {changes.map((c) => (
                  <li key={c.key} className="flex items-center gap-3 px-4 py-2.5">
                    <RankBadge rank={c.rankAfter} size={34} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900">{fullLabel(c.zone, c.side)}</p>
                      <p className="text-xs text-slate-500">
                        {c.rankAfter ? c.rankAfter.label : "Sin meta"}
                        {c.promoted && <span className="text-emerald-600 font-semibold"> · ¡Asciende!</span>}
                        {c.demoted && <span className="text-red-500"> · baja desde {c.rankBefore!.label}</span>}
                      </p>
                    </div>
                    <p className="text-sm text-right">
                      {c.before != null && <span className="text-slate-400">{c.before} → </span>}
                      <b className="text-slate-900">{c.after}</b>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={back} className="px-4 py-2.5 rounded-lg bg-slate-100 text-slate-700 text-sm font-medium">
              Atrás
            </button>
            <button
              type="button"
              disabled={saving || entries.length === 0}
              onClick={save}
              className="flex-1 bg-blue-600 text-white font-medium py-2.5 rounded-lg disabled:opacity-50"
            >
              {saving ? "Guardando..." : "Guardar medición"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
