import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, Check, Copy, Crown, Flame, Share2, Trash2, UserPlus } from "lucide-react";
import { friendsApi } from "../api/friends";
import { RankBadge } from "../components/RankBadge";
import { buildZones } from "../hooks/useMeasurements";
import { BODY_ZONES, type ZoneCode } from "../data/bodyZones";
import { overallRank, rankFromScore, type Rank } from "../utils/rank";
import { liftStatuses, overallStrength } from "../utils/strength";
import { ApiRequestError } from "../types/common";
import type { ChallengesResponse, FeedItem, LeaderboardEntry } from "../types/friend";
import { FriendsFeed } from "../components/FriendsFeed";
import { WeeklyChallenges } from "../components/WeeklyChallenges";

type Board = "general" | "fuerza" | "constancia" | ZoneCode;
type Section = "actividad" | "retos" | "clasificacion";

const SECTIONS: { id: Section; label: string }[] = [
  { id: "actividad", label: "Actividad" },
  { id: "retos", label: "Retos" },
  { id: "clasificacion", label: "Clasificación" },
];

interface Row {
  userId: number;
  name: string;
  me: boolean;
  rank: Rank | null;
  workouts: number;
}

/** Rango de una zona: promedio de sus lados con meta (brazo der. + izq., etc.). */
function zoneRank(entry: LeaderboardEntry, zone: ZoneCode): Rank | null {
  const ranked = buildZones(entry.measurements, entry.goals).filter((z) => z.zone === zone && z.status?.rank);
  if (ranked.length === 0) return null;
  return rankFromScore(ranked.reduce((acc, z) => acc + z.status!.rank!.score, 0) / ranked.length);
}

function inviteLink(code: string): string {
  return `${window.location.origin}/amigos?agregar=${code}`;
}

export default function Amigos() {
  const [params, setParams] = useSearchParams();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [myCode, setMyCode] = useState<string | null>(null);
  const [code, setCode] = useState(params.get("agregar")?.toUpperCase() ?? "");
  const [board, setBoard] = useState<Board>("general");
  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [section, setSection] = useState<Section>("actividad");
  const [feed, setFeed] = useState<FeedItem[] | null>(null);
  const [challenges, setChallenges] = useState<ChallengesResponse | null>(null);

  const reload = useCallback(async () => {
    try {
      const [list, mine] = await Promise.all([friendsApi.getLeaderboard(), friendsApi.getMyCode()]);
      setEntries(list);
      setMyCode(mine);
      setError(null);
    } catch {
      setError("No se pudo cargar la clasificación");
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Actividad y retos van aparte: si fallan, la clasificación igual se ve.
  const reloadSocial = useCallback(async () => {
    const [f, c] = await Promise.allSettled([friendsApi.getFeed(), friendsApi.getChallenges()]);
    if (f.status === "fulfilled") setFeed(f.value);
    if (c.status === "fulfilled") setChallenges(c.value);
  }, []);

  useEffect(() => {
    void reload();
    void reloadSocial();
  }, [reload, reloadSocial]);

  const rows: Row[] = useMemo(() => {
    const list = entries.map((e) => ({
      userId: e.userId,
      name: e.name,
      me: e.me,
      workouts: e.workoutsLast30Days,
      rank:
        board === "general"
          ? overallRank(buildZones(e.measurements, e.goals).map((z) => z.status))
          : board === "fuerza"
            ? overallStrength(liftStatuses(e.strength))
            : board === "constancia"
              ? null
              : zoneRank(e, board),
    }));
    if (board === "constancia") return list.sort((a, b) => b.workouts - a.workouts);
    return list.sort((a, b) => (b.rank?.score ?? -1) - (a.rank?.score ?? -1));
  }, [entries, board]);

  const friends = entries.filter((e) => !e.me);

  async function addFriend(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    setIsAdding(true);
    setError(null);
    setNotice(null);
    try {
      const friend = await friendsApi.add(code);
      setNotice(`¡${friend.name} ya está en tu clasificación!`);
      setCode("");
      if (params.has("agregar")) setParams({}, { replace: true });
      await Promise.all([reload(), reloadSocial()]);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "No se pudo agregar a tu amigo");
    } finally {
      setIsAdding(false);
    }
  }

  async function removeFriend(id: number, name: string) {
    if (!window.confirm(`¿Quitar a ${name} de tus amigos? Ninguno de los dos verá al otro en la clasificación.`)) return;
    try {
      await friendsApi.remove(id);
      await reload();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "No se pudo quitar a tu amigo");
    }
  }

  async function shareCode() {
    if (!myCode) return;
    const link = inviteLink(myCode);
    if (navigator.share) {
      try {
        await navigator.share({ title: "GymTracker", text: `Agrégame en GymTracker con el código ${myCode}`, url: link });
        return;
      } catch {
        return; // la persona canceló el menú de compartir
      }
    }
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function copyCode() {
    if (!myCode) return;
    await navigator.clipboard.writeText(myCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (isLoading) {
    return <div className="p-4 text-sm text-slate-500">Cargando clasificación...</div>;
  }

  const boards: { id: Board; label: string }[] = [
    { id: "general", label: "General" },
    { id: "fuerza", label: "Fuerza" },
    { id: "constancia", label: "Constancia" },
    ...BODY_ZONES.map((z) => ({ id: z.code as Board, label: z.label })),
  ];

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center gap-2">
        <Link to="/fisico" className="p-1 -ml-1 text-slate-500 hover:text-slate-800" aria-label="Volver a Físico">
          <ArrowLeft size={22} />
        </Link>
        <h1 className="text-xl font-semibold text-slate-900">Amigos</h1>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {notice && <p className="text-sm text-emerald-700 bg-emerald-50 rounded-lg px-3 py-2">{notice}</p>}

      <div className="flex gap-1 bg-slate-200/70 rounded-xl p-1">
        {SECTIONS.map((sec) => (
          <button
            key={sec.id}
            onClick={() => setSection(sec.id)}
            className={`flex-1 text-sm font-medium py-2 rounded-lg transition ${
              section === sec.id ? "bg-white shadow text-slate-900" : "text-slate-600"
            }`}
          >
            {sec.label}
          </button>
        ))}
      </div>

      {section === "actividad" &&
        (feed ? (
          <FriendsFeed items={feed} onChange={setFeed} />
        ) : (
          <p className="text-sm text-slate-500">Cargando actividad...</p>
        ))}

      {section === "retos" &&
        (challenges ? (
          <WeeklyChallenges data={challenges} />
        ) : (
          <p className="text-sm text-slate-500">Cargando retos...</p>
        ))}

      {section === "clasificacion" && (
        <>
          {/* Tablas */}
          <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4">
            {boards.map((b) => (
              <button
                key={b.id}
                onClick={() => setBoard(b.id)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-sm font-medium border ${
                  board === b.id ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200"
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>

          <ol className="bg-white rounded-xl shadow divide-y divide-slate-100">
            {rows.map((r, i) => (
              <li key={r.userId} className={`flex items-center gap-3 px-3 py-2.5 ${r.me ? "bg-blue-50" : ""}`}>
                <span className="w-6 text-center font-bold text-slate-400">
                  {i === 0 && (board === "constancia" ? r.workouts > 0 : r.rank) ? (
                    <Crown size={18} className="inline text-amber-500" />
                  ) : (
                    i + 1
                  )}
                </span>
                {board === "constancia" ? (
                  <div className="w-10 h-10 shrink-0 rounded-full bg-orange-100 flex items-center justify-center">
                    <Flame size={20} className="text-orange-500" />
                  </div>
                ) : (
                  <RankBadge rank={r.rank} size={40} />
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-900 truncate">
                    {r.name} {r.me && <span className="text-xs font-normal text-blue-600">(tú)</span>}
                  </p>
                  <p className="text-xs text-slate-500">
                    {board === "constancia"
                      ? `${r.workouts} entreno${r.workouts === 1 ? "" : "s"} en 30 días`
                      : r.rank
                        ? `${r.rank.label} · ${r.rank.lp} PL`
                        : board === "fuerza"
                          ? "Sin rango (le falta registrar su peso o sus marcas)"
                          : "Sin rango (le falta medir o poner metas)"}
                  </p>
                </div>
              </li>
            ))}
          </ol>

        </>
      )}

      {friends.length === 0 && (
        <p className="text-sm text-slate-500 text-center">
          Aún no tienes amigos agregados. Comparte tu código para competir.
        </p>
      )}

      {/* Mi código */}
      <div className="bg-white rounded-xl shadow p-4 space-y-3">
        <p className="text-sm font-medium text-slate-700">Tu código de amigo</p>
        <div className="flex items-center gap-2">
          <button
            onClick={copyCode}
            className="flex-1 font-mono text-2xl tracking-[0.25em] text-center bg-slate-100 rounded-lg py-2 text-slate-900"
            aria-label="Copiar código"
          >
            {myCode}
          </button>
          <button onClick={copyCode} className="p-3 rounded-lg border border-slate-200 text-slate-600" aria-label="Copiar código">
            {copied ? <Check size={18} className="text-emerald-600" /> : <Copy size={18} />}
          </button>
          <button onClick={shareCode} className="p-3 rounded-lg bg-blue-600 text-white" aria-label="Compartir invitación">
            <Share2 size={18} />
          </button>
        </div>
        <p className="text-xs text-slate-500">
          Tus amigos verán tus rangos y medidas de cada zona (no tu estatura ni muñeca/tobillo).
        </p>
      </div>

      {/* Agregar */}
      <form onSubmit={addFriend} className="bg-white rounded-xl shadow p-4 space-y-3">
        <label htmlFor="friend-code" className="text-sm font-medium text-slate-700 block">
          Agregar con el código de un amigo
        </label>
        <div className="flex gap-2">
          <input
            id="friend-code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="ABCD2345"
            maxLength={12}
            autoCapitalize="characters"
            autoComplete="off"
            className="flex-1 min-w-0 font-mono tracking-widest uppercase border border-slate-300 rounded-lg px-3 py-2"
          />
          <button
            type="submit"
            disabled={isAdding || !code.trim()}
            className="inline-flex items-center gap-1.5 bg-blue-600 text-white text-sm font-medium px-3 py-2 rounded-lg disabled:opacity-50"
          >
            <UserPlus size={16} /> {isAdding ? "Agregando..." : "Agregar"}
          </button>
        </div>
      </form>

      {friends.length > 0 && (
        <div className="bg-white rounded-xl shadow p-4">
          <p className="text-sm font-medium text-slate-700 mb-2">Tus amigos</p>
          <ul className="divide-y divide-slate-100">
            {friends.map((f) => (
              <li key={f.userId} className="flex items-center justify-between py-2">
                <span className="text-slate-800">{f.name}</span>
                <button
                  onClick={() => removeFriend(f.userId, f.name)}
                  className="p-2 text-slate-400 hover:text-red-600"
                  aria-label={`Quitar a ${f.name}`}
                >
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
