import { Component, Suspense, lazy, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDown, ArrowUp, Minus, Pause, Play, Ruler, ShieldCheck, Sparkles, Trash2, Trophy } from "lucide-react";
import { BodyMap } from "../components/BodyMap";
import { RankBadge } from "../components/RankBadge";
import { StrengthRanks } from "../components/StrengthRanks";
import { buildZones, useMeasurements, type ZoneEntry } from "../hooks/useMeasurements";
import { measurementsApi } from "../api/measurements";
import { BODY_ZONES, keyLabel, suggestedGoal, zoneByCode, zoneKey, type ZoneCode } from "../data/bodyZones";
import type { Side } from "../types/measurement";
import { TIERS, UNRANKED_COLOR, formatCm } from "../utils/rank";

// three.js pesa: se descarga solo al abrir esta página.
const Body3D = lazy(() => import("../components/Body3D"));

const HAS_WEBGL = (() => {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
})();

/** Medida "media" de cada zona (cm): el modelo se engrosa o adelgaza respecto a esto. */
const BASE_CM: Record<ZoneCode, number> = {
  neck: 38, shoulders: 115, chest: 100, arm: 34, forearm: 28, waist: 82, hips: 98, thigh: 56, calf: 37,
};

/** Si el 3D falla (GPU, memoria), muestra el mapa 2D en su lugar. */
class Fallback3D extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
import { ApiRequestError } from "../types/common";

/** Control para ver cómo se veía el cuerpo en cada medición. */
function Timeline({
  dates,
  index,
  playing,
  onChange,
  onTogglePlay,
}: {
  dates: string[];
  index: number;
  playing: boolean;
  onChange: (i: number) => void;
  onTogglePlay: () => void;
}) {
  const isToday = index === dates.length - 1;
  return (
    <div className="mt-3 flex items-center gap-3">
      <button
        type="button"
        onClick={onTogglePlay}
        className="shrink-0 w-9 h-9 rounded-full bg-slate-900 text-white grid place-items-center"
        aria-label={playing ? "Pausar" : "Reproducir tu progreso"}
      >
        {playing ? <Pause size={16} /> : <Play size={16} className="ml-0.5" />}
      </button>
      <div className="flex-1 min-w-0">
        <div className="flex justify-between text-[11px] text-slate-500 mb-0.5">
          <span>{shortDate(dates[0])}</span>
          <span className="font-semibold text-slate-800">
            {isToday ? "Hoy" : `Medición del ${shortDate(dates[index])}`} · {index + 1}/{dates.length}
          </span>
          <span>{shortDate(dates[dates.length - 1])}</span>
        </div>
        <input
          type="range"
          min={0}
          max={dates.length - 1}
          step={1}
          value={index}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full accent-slate-900"
          aria-label="Fecha de medición"
          aria-valuetext={shortDate(dates[index])}
        />
      </div>
    </div>
  );
}

function daysSince(date: string): number {
  const d = new Date(date + "T00:00:00");
  return Math.floor((Date.now() - d.getTime()) / 86_400_000);
}

function shortDate(date: string): string {
  return new Date(date + "T00:00:00").toLocaleDateString("es-CO", { day: "numeric", month: "short" });
}

export default function Fisico() {
  const { measurements, zones, refs, overall, lastDate, goals, isLoading, error, reload } = useMeasurements();
  const [view, setView] = useState<"3d" | "front" | "back">(HAS_WEBGL ? "3d" : "front");
  const [focusRequest, setFocusRequest] = useState(0);
  const [selected, setSelected] = useState<{ zone: ZoneCode; side: Side } | null>(null);

  const byKey = useMemo(() => new Map(zones.map((z) => [z.key, z])), [zones]);
  const current = selected ? byKey.get(zoneKey(selected.zone, selected.side)) ?? null : null;

  // Línea de tiempo: el cuerpo se dibuja con las medidas hasta la fecha elegida (null = hoy).
  const dates = useMemo(
    () => [...new Set(measurements.filter((m) => byKey.has(zoneKey(m.zone, m.side))).map((m) => m.date))].sort(),
    [measurements, byKey]
  );
  const [timeIdx, setTimeIdx] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const atDate = timeIdx == null ? null : dates[timeIdx] ?? null;
  const viewZones = useMemo(
    () => (atDate ? buildZones(measurements.filter((m) => m.date <= atDate), goals) : zones),
    [atDate, measurements, goals, zones]
  );
  const viewByKey = useMemo(() => new Map(viewZones.map((z) => [z.key, z])), [viewZones]);
  const viewCurrent = selected ? viewByKey.get(zoneKey(selected.zone, selected.side)) ?? null : null;

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setTimeIdx((i) => {
        const next = (i ?? -1) + 1;
        if (next >= dates.length - 1) {
          setPlaying(false);
          return null; // termina en hoy
        }
        return next;
      });
    }, 900);
    return () => window.clearInterval(id);
  }, [playing, dates.length]);

  function togglePlay() {
    if (playing) {
      setPlaying(false);
      return;
    }
    setTimeIdx(0);
    setPlaying(true);
  }
  const missingGoals = BODY_ZONES.filter(
    (z) => !goals.some((g) => g.zone === z.code) && zones.some((e) => e.zone === z.code && e.points.length > 0)
  );

  function colorFor(zone: ZoneCode, side: Side): string {
    const entry = viewByKey.get(zoneKey(zone, side));
    return entry?.status?.rank?.tier.color ?? UNRANKED_COLOR;
  }

  // En 3D (fondo oscuro) "sin meta" se ve blanco hueso para contrastar con el maniquí.
  function colorFor3d(zone: ZoneCode, side: Side): string {
    return viewByKey.get(zoneKey(zone, side))?.status?.rank?.tier.color ?? "#d6dce4";
  }

  function thicknessFor(zone: ZoneCode, side: Side): number {
    const latest = viewByKey.get(zoneKey(zone, side))?.status?.latest;
    if (!latest) return 1;
    return Math.min(1.3, Math.max(0.8, Math.pow(latest / BASE_CM[zone], 1.5)));
  }

  function isApex(zone: ZoneCode, side: Side): boolean {
    return (viewByKey.get(zoneKey(zone, side))?.status?.rank?.step ?? 0) >= 28;
  }

  function select(zone: ZoneCode, side: Side, scrollTo: "zona-detalle" | "mapa-cuerpo" | null = "zona-detalle") {
    setSelected({ zone, side });
    if (scrollTo) {
      requestAnimationFrame(() =>
        document.getElementById(scrollTo)?.scrollIntoView({ behavior: "smooth", block: "start" })
      );
    }
  }

  if (isLoading) {
    return <div className="p-4 text-sm text-slate-500">Cargando tu físico...</div>;
  }

  const hasData = measurements.some((m) => byKey.has(zoneKey(m.zone, m.side)));

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-900">Físico</h1>
        <div className="flex items-center gap-2">
        <Link
          to="/amigos"
          className="inline-flex items-center gap-1.5 bg-amber-100 text-amber-800 text-sm font-medium px-3 py-2 rounded-lg hover:bg-amber-200"
        >
          <Trophy size={16} /> Amigos
        </Link>
        <Link
          to="/fisico/medir"
          className="inline-flex items-center gap-1.5 bg-blue-600 text-white text-sm font-medium px-3 py-2 rounded-lg hover:bg-blue-700"
        >
          <Ruler size={16} /> Medir
        </Link>
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {!hasData ? (
        <EmptyState />
      ) : (
        <>
          {/* Rango general */}
          <div
            className="rounded-xl p-4 flex items-center gap-4 text-white shadow"
            style={{
              background: overall
                ? `linear-gradient(135deg, ${overall.tier.color}, #0f172a)`
                : "linear-gradient(135deg, #64748b, #0f172a)",
            }}
          >
            <RankBadge rank={overall} size={72} />
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-wide opacity-80">Rango general</p>
              <p className="text-2xl font-bold leading-tight">{overall ? overall.label : "Sin rango"}</p>
              {overall && <p className="text-sm opacity-90">{overall.lp} PL</p>}
              {lastDate && (
                <p className="text-xs opacity-75 mt-1">
                  Última medición: {shortDate(lastDate)}
                  {daysSince(lastDate) >= 14 ? " · ¡Ya toca medir de nuevo!" : ` · próxima en ${14 - daysSince(lastDate)} días`}
                </p>
              )}
            </div>
          </div>

          {missingGoals.length > 0 && (
            <GoalsPrompt zones={missingGoals.map((z) => z.code)} refs={refs} onSaved={reload} />
          )}

          {/* Mapa */}
          <div id="mapa-cuerpo" className="bg-white rounded-xl shadow p-3 overflow-hidden scroll-mt-2">
            <div className="flex justify-center gap-1 mb-2">
              {(HAS_WEBGL ? (["3d", "front", "back"] as const) : (["front", "back"] as const)).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  className={`px-4 py-1.5 text-sm rounded-full font-medium ${
                    view === v ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {v === "3d" ? "3D" : v === "front" ? "Frente" : "Espalda"}
                </button>
              ))}
            </div>
            {view === "3d" ? (
              <div className="relative h-[440px] -mx-3 bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950">
                <Fallback3D fallback={<BodyMap view="front" colorFor={colorFor} selected={selected} onSelect={select} className="w-full max-w-[260px] mx-auto block" />}>
                  <Suspense fallback={<p className="absolute inset-0 grid place-items-center text-sm text-slate-300">Cargando modelo 3D...</p>}>
                    <Body3D
                      colorFor={colorFor3d}
                      thicknessFor={thicknessFor}
                      apexFor={isApex}
                      selected={selected}
                      selectedLabel={viewCurrent ? `${keyLabel(viewCurrent.zone, viewCurrent.side)} · ${viewCurrent.status?.rank?.label ?? "Sin meta"}` : undefined}
                      onSelect={(z, sd) => select(z, sd, null)}
                      focusRequest={focusRequest}
                      focusAzimuth={selected && zoneByCode(selected.zone)?.view === "back" ? Math.PI : 0}
                    />
                  </Suspense>
                </Fallback3D>
                {viewCurrent && (
                  <div className="absolute top-2 inset-x-2 flex items-center gap-2 rounded-xl bg-slate-950/70 backdrop-blur px-2 py-1.5 text-white">
                    <RankBadge rank={viewCurrent.status?.rank ?? null} size={34} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate">{keyLabel(viewCurrent.zone, viewCurrent.side)}</p>
                      <p className="text-[11px] text-slate-300">
                        {viewCurrent.status
                          ? `${viewCurrent.status.rank ? `${viewCurrent.status.rank.label} · ${viewCurrent.status.rank.lp} PL · ` : ""}${formatCm(viewCurrent.status.latest)}`
                          : "Sin medir"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => document.getElementById("zona-detalle")?.scrollIntoView({ behavior: "smooth", block: "start" })}
                      className="text-xs font-medium bg-white/15 hover:bg-white/25 rounded-lg px-2.5 py-1.5"
                    >
                      Detalle ↓
                    </button>
                  </div>
                )}
                <p className="absolute bottom-2 inset-x-0 text-center text-[11px] text-slate-400 pointer-events-none">
                  Arrastra para girar · pellizca para acercar · toca un músculo
                </p>
              </div>
            ) : (
              <>
                <BodyMap
                  view={view}
                  colorFor={colorFor}
                  selected={selected}
                  onSelect={select}
                  className="w-full max-w-[260px] mx-auto block"
                />
                <p className="text-center text-xs text-slate-500 mt-1">Toca un músculo para ver su rango</p>
              </>
            )}
            {dates.length >= 2 && (
              <Timeline
                dates={dates}
                index={timeIdx ?? dates.length - 1}
                playing={playing}
                onChange={(i) => {
                  setPlaying(false);
                  setTimeIdx(i >= dates.length - 1 ? null : i);
                }}
                onTogglePlay={togglePlay}
              />
            )}
            <TierLegend />
          </div>

          {current && <ZoneDetail entry={current} refs={refs} onChanged={reload} onSideChange={(s) => setSelected({ zone: current.zone, side: s })} />}

          {/* Clasificación */}
          <div className="bg-white rounded-xl shadow">
            <h2 className="px-4 pt-3 pb-2 font-semibold text-slate-900">Clasificación de tus músculos</h2>
            <ul className="divide-y divide-slate-100">
              {[...zones]
                .filter((z) => z.points.length > 0)
                .sort((a, b) => (b.status?.rank?.score ?? -1) - (a.status?.rank?.score ?? -1))
                .map((z) => (
                  <li key={z.key}>
                    <button
                      type="button"
                      onClick={() => {
                        if (view === "3d") setFocusRequest((n) => n + 1);
                        else setView(zoneByCode(z.zone)?.view ?? "front");
                        select(z.zone, z.side, "mapa-cuerpo");
                      }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-slate-50"
                    >
                      <RankBadge rank={z.status?.rank ?? null} size={36} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-900">{keyLabel(z.zone, z.side)}</p>
                        <p className="text-xs text-slate-500">
                          {z.status?.rank ? `${z.status.rank.label} · ${z.status.rank.lp} PL` : "Sin meta"}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold text-slate-900">{formatCm(z.status!.latest)}</p>
                        <Delta entry={z} />
                      </div>
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        </>
      )}

      <StrengthRanks />
    </div>
  );
}

function EmptyState() {
  return (
    <div className="bg-white rounded-xl shadow p-5 text-center space-y-3">
      <div className="flex justify-center gap-1">
        {[0, 3, 6, 9].map((i) => (
          <div key={i} className="text-center">
            <RankBadge rank={{ step: 0, tier: TIERS[i], division: i < 7 ? "IV" : null, lp: 0, score: 0, label: TIERS[i].name }} size={52} showDivision={false} />
            <p className="text-[10px] text-slate-500">{TIERS[i].name}</p>
          </div>
        ))}
      </div>
      <h2 className="text-lg font-semibold text-slate-900">Sube de rango cada músculo</h2>
      <ol className="text-sm text-slate-600 text-left space-y-1.5 list-decimal list-inside">
        <li>Mídete con una cinta métrica (te guiamos zona por zona).</li>
        <li>Pon una meta para cada zona: tu medida de hoy es <b>Hierro IV</b> y la meta es <b>Challenger</b>.</li>
        <li>Mídete cada 2 semanas y mira cómo suben tus músculos de rango.</li>
      </ol>
      <Link to="/fisico/medir" className="block w-full bg-blue-600 text-white font-medium py-2.5 rounded-lg hover:bg-blue-700">
        Hacer mi primera medición
      </Link>
    </div>
  );
}

function TierLegend() {
  return (
    <div className="flex flex-wrap justify-center gap-x-2 gap-y-1 mt-2">
      {TIERS.map((t) => (
        <span key={t.id} className="inline-flex items-center gap-1 text-[10px] text-slate-600">
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: t.color }} />
          {t.name}
        </span>
      ))}
      <span className="inline-flex items-center gap-1 text-[10px] text-slate-600">
        <span className="w-2.5 h-2.5 rounded-full" style={{ background: UNRANKED_COLOR }} />
        Sin meta
      </span>
    </div>
  );
}

function Delta({ entry }: { entry: ZoneEntry }) {
  const s = entry.status;
  if (!s || s.delta == null) return <p className="text-xs text-slate-400">primera medida</p>;
  const good = s.delta === 0 ? null : s.direction === "up" ? s.delta > 0 : s.delta < 0;
  const Icon = s.delta > 0 ? ArrowUp : s.delta < 0 ? ArrowDown : Minus;
  return (
    <p className={`text-xs inline-flex items-center gap-0.5 ${good == null ? "text-slate-500" : good ? "text-emerald-600" : "text-red-500"}`}>
      <Icon size={12} />
      {s.delta > 0 ? "+" : ""}
      {s.delta.toLocaleString("es-CO")} cm
    </p>
  );
}

function ZoneDetail({
  entry,
  refs,
  onChanged,
  onSideChange,
}: {
  entry: ZoneEntry;
  refs: ReturnType<typeof useMeasurements>["refs"];
  onChanged: () => Promise<void>;
  onSideChange: (s: Side) => void;
}) {
  const zone = zoneByCode(entry.zone)!;
  const s = entry.status;
  const rank = s?.rank ?? null;
  const [editingGoal, setEditingGoal] = useState(false);

  return (
    <div id="zona-detalle" className="bg-white rounded-xl shadow p-4 space-y-3 scroll-mt-4">
      <div className="flex items-start gap-3">
        <RankBadge rank={rank} size={64} />
        <div className="flex-1 min-w-0">
          <h2 className="text-lg font-semibold text-slate-900">{keyLabel(entry.zone, entry.side)}</h2>
          <p className="text-xs text-slate-500">{zone.muscles.join(" · ")}</p>
          {rank && (
            <p className="text-sm font-semibold mt-0.5" style={{ color: rank.tier.color }}>
              {rank.label} · {rank.lp} PL
            </p>
          )}
        </div>
        {zone.sided && (
          <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs">
            {(["R", "L"] as Side[]).map((sd) => (
              <button
                key={sd}
                type="button"
                onClick={() => onSideChange(sd)}
                className={`px-2 py-1 rounded-md ${entry.side === sd ? "bg-white shadow font-medium" : "text-slate-500"}`}
              >
                {sd === "R" ? "Der." : "Izq."}
              </button>
            ))}
          </div>
        )}
      </div>

      {!s ? (
        <p className="text-sm text-slate-500">Aún no has medido esta zona.</p>
      ) : (
        <>
          {rank && (
            <div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full rounded-full transition-all" style={{ width: `${rank.lp}%`, background: rank.tier.color }} />
              </div>
              {s.next && (
                <p className="text-xs text-slate-600 mt-1">
                  Te {s.direction === "up" ? "faltan" : "sobran"} <b>{formatCm(s.next.missing)}</b> para <b>{s.next.label}</b> ({formatCm(s.next.value)})
                </p>
              )}
              {!s.next && <p className="text-xs font-semibold text-amber-600 mt-1">¡Meta cumplida! Estás en la cima.</p>}
              {s.protectedDrop && (
                <p className="text-xs text-slate-500 mt-1 inline-flex items-center gap-1">
                  <ShieldCheck size={13} className="text-emerald-600" />
                  Bajaste menos de 0,5 cm (margen de error de la cinta): conservas tu rango.
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-3 gap-2 text-center">
            <Stat label="Anterior" value={s.previous != null ? formatCm(s.previous) : "—"} />
            <Stat label="Actual" value={formatCm(s.latest)} strong />
            <Stat label="Cambio" value={<Delta entry={entry} />} />
          </div>

          {entry.points.length > 1 && (
            <div className="h-36 -mx-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={entry.points.map((p) => ({ ...p, label: shortDate(p.date) }))}>
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis domain={["auto", "auto"]} tick={{ fontSize: 10 }} width={32} />
                  <Tooltip formatter={(v) => [`${v} cm`, "Medida"]} />
                  {s.goal != null && (
                    <ReferenceLine y={s.goal} ifOverflow="extendDomain" stroke="#e8b923" strokeDasharray="4 3" label={{ value: "Meta", fontSize: 10, fill: "#a16207", position: "insideTopRight" }} />
                  )}
                  <Line type="monotone" dataKey="value" stroke={rank?.tier.color ?? "#64748b"} strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="flex items-center justify-between text-sm bg-slate-50 rounded-lg px-3 py-2">
            <span className="text-slate-600">
              Inicio {formatCm(s.start)} → Meta{" "}
              <b className="text-slate-900">{s.goal != null ? formatCm(s.goal) : "sin definir"}</b>
              {rank && <span className="text-slate-500"> · {s.progressPct}%</span>}
            </span>
            <button type="button" onClick={() => setEditingGoal((v) => !v)} className="text-blue-600 font-medium text-sm">
              {s.goal != null ? "Editar" : "Definir"}
            </button>
          </div>
          {editingGoal && (
            <GoalEditor
              zone={entry.zone}
              current={s.goal}
              start={s.start}
              suggestion={suggestedGoal(entry.zone, refs)}
              onDone={async () => {
                setEditingGoal(false);
                await onChanged();
              }}
            />
          )}
        </>
      )}

      <details className="text-sm">
        <summary className="cursor-pointer text-slate-700 font-medium">Cómo medir</summary>
        <p className="text-slate-600 mt-1">{zone.howTo}</p>
      </details>

      {entry.points.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-slate-700 font-medium">Historial ({entry.points.length})</summary>
          <ul className="mt-1 divide-y divide-slate-100">
            {[...entry.points].reverse().map((p) => (
              <li key={p.id} className="flex items-center justify-between py-1.5">
                <span className="text-slate-600">{shortDate(p.date)}</span>
                <span className="flex items-center gap-3">
                  <b className="text-slate-900">{formatCm(p.value)}</b>
                  <button
                    type="button"
                    aria-label="Borrar medida"
                    className="text-slate-400 hover:text-red-500"
                    onClick={async () => {
                      if (!p.id || !confirm(`¿Borrar la medida del ${shortDate(p.date)}?`)) return;
                      await measurementsApi.delete(p.id);
                      await onChanged();
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function Stat({ label, value, strong }: { label: string; value: React.ReactNode; strong?: boolean }) {
  return (
    <div className="bg-slate-50 rounded-lg py-2">
      <p className="text-[11px] text-slate-500">{label}</p>
      <div className={`text-sm ${strong ? "font-bold text-slate-900" : "text-slate-700"}`}>{value}</div>
    </div>
  );
}

function GoalEditor({
  zone,
  current,
  start,
  suggestion,
  onDone,
}: {
  zone: ZoneCode;
  current: number | null;
  start: number;
  suggestion: number | null;
  onDone: () => Promise<void>;
}) {
  const [value, setValue] = useState(current != null ? String(current) : suggestion != null ? String(suggestion) : "");
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const label = zoneByCode(zone)!.label;

  async function save() {
    const n = Number(value.replace(",", "."));
    if (!n || n <= 0) {
      setErr("Ingresa una meta válida en cm");
      return;
    }
    setSaving(true);
    try {
      await measurementsApi.setGoal(zone, n);
      await onDone();
    } catch (e) {
      setErr(e instanceof ApiRequestError ? e.message : "No se pudo guardar la meta");
    } finally {
      setSaving(false);
    }
  }

  const n = Number(value.replace(",", "."));
  return (
    <div className="border border-slate-200 rounded-lg p-3 space-y-2">
      <p className="text-xs text-slate-600">
        Meta de <b>{label}</b> (aplica a ambos lados). Tu primera medida fue {formatCm(start)}.
        {n > 0 && n < start && " Como es menor, el objetivo es bajar."}
      </p>
      <div className="flex gap-2">
        <input
          type="number"
          inputMode="decimal"
          step="0.1"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-sm"
          placeholder="cm"
        />
        <button type="button" disabled={saving} onClick={save} className="bg-blue-600 text-white text-sm font-medium px-4 rounded-lg disabled:opacity-50">
          Guardar
        </button>
      </div>
      {suggestion != null && (
        <button type="button" onClick={() => setValue(String(suggestion))} className="text-xs text-blue-600 inline-flex items-center gap-1">
          <Sparkles size={12} /> Sugerida por tu estructura ósea: {formatCm(suggestion)}
        </button>
      )}
      {suggestion == null && zone !== "hips" && (
        <p className="text-xs text-slate-500">Registra tu estatura, muñeca y tobillo al medir para ver una meta sugerida.</p>
      )}
      {err && <p className="text-xs text-red-600">{err}</p>}
    </div>
  );
}

function GoalsPrompt({
  zones,
  refs,
  onSaved,
}: {
  zones: ZoneCode[];
  refs: ReturnType<typeof useMeasurements>["refs"];
  onSaved: () => Promise<void>;
}) {
  const suggestions = zones
    .map((z) => ({ zone: z, value: suggestedGoal(z, refs) }))
    .filter((s): s is { zone: ZoneCode; value: number } => s.value != null);
  const [saving, setSaving] = useState(false);

  async function applyAll() {
    setSaving(true);
    try {
      await Promise.all(suggestions.map((s) => measurementsApi.setGoal(s.zone, s.value)));
      await onSaved();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm space-y-2">
      <p className="text-amber-900">
        <b>Define tus metas para entrar a la clasificatoria.</b> Sin meta, la zona sale en gris. Faltan:{" "}
        {zones.map((z) => zoneByCode(z)!.label).join(", ")}.
      </p>
      {suggestions.length > 0 ? (
        <button type="button" disabled={saving} onClick={applyAll} className="w-full bg-amber-500 text-white font-medium py-2 rounded-lg disabled:opacity-50 inline-flex items-center justify-center gap-1.5">
          <Sparkles size={15} /> Usar metas sugeridas ({suggestions.length})
        </button>
      ) : (
        <p className="text-amber-800 text-xs">Toca cada músculo y elige “Definir”. Si registras estatura, muñeca y tobillo te sugerimos metas realistas.</p>
      )}
    </div>
  );
}
