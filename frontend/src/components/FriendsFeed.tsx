import { useState } from "react";
import { friendsApi } from "../api/friends";
import { REACTION_EMOJIS, type FeedItem } from "../types/friend";

function timeAgo(hours: number): string {
  if (hours < 1) return "hace un momento";
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "ayer" : `hace ${days} días`;
}

function minutes(seconds: number | null): string | null {
  if (!seconds || seconds < 60) return null;
  return `${Math.round(seconds / 60)} min`;
}

/** Entrenos recientes tuyos y de tus amigos; a los de tus amigos les puedes reaccionar. */
export function FriendsFeed({ items, onChange }: { items: FeedItem[]; onChange: (items: FeedItem[]) => void }) {
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function react(item: FeedItem, emoji: string) {
    // Se pinta al instante y luego se confirma con el servidor.
    const removing = item.myReaction === emoji;
    const counts = new Map(item.reactions.map((r) => [r.emoji, r.count]));
    if (item.myReaction) counts.set(item.myReaction, (counts.get(item.myReaction) ?? 1) - 1);
    if (!removing) counts.set(emoji, (counts.get(emoji) ?? 0) + 1);
    const updated: FeedItem = {
      ...item,
      myReaction: removing ? null : emoji,
      reactions: [...counts.entries()].filter(([, c]) => c > 0).map(([e, c]) => ({ emoji: e, count: c })),
    };
    const previous = items;
    onChange(items.map((i) => (i.workoutId === item.workoutId ? updated : i)));
    setBusy(item.workoutId);
    setError(null);
    try {
      await friendsApi.react(item.workoutId, removing ? "" : emoji);
      if (!removing && "vibrate" in navigator) navigator.vibrate(20);
    } catch {
      onChange(previous);
      setError("No se pudo enviar la reacción");
    } finally {
      setBusy(null);
    }
  }

  if (items.length === 0) {
    return (
      <p className="text-sm text-slate-500 bg-white rounded-xl shadow p-4">
        Aún no hay entrenos en las últimas 2 semanas. Cuando tú o tus amigos terminen uno, aparecerá aquí.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {error && <p className="text-sm text-red-600">{error}</p>}
      {items.map((item) => {
        const stats = [
          `${item.sets} serie${item.sets === 1 ? "" : "s"}`,
          item.volume > 0 ? `${Math.round(item.volume).toLocaleString("es-CO")} kg` : null,
          minutes(item.durationSeconds),
        ].filter(Boolean);
        return (
          <div key={item.workoutId} className={`bg-white rounded-xl shadow p-3 ${item.me ? "ring-1 ring-blue-100" : ""}`}>
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center font-semibold ${
                  item.me ? "bg-blue-100 text-blue-700" : "bg-orange-100 text-orange-700"
                }`}
              >
                {item.userName.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-slate-900 leading-tight">
                  <span className="font-semibold">{item.me ? "Tú" : item.userName}</span> terminó{" "}
                  <span className="font-medium">{item.routineName ?? "un entreno"}</span>
                </p>
                <p className="text-xs text-slate-500">
                  {timeAgo(item.hoursAgo)} · {stats.join(" · ")}
                </p>
              </div>
            </div>

            {item.me ? (
              item.reactions.length > 0 && (
                <p className="text-xs text-slate-600 mt-2 pl-[3.25rem]">{item.reactedBy.join(" · ")}</p>
              )
            ) : (
              <div className="flex gap-1.5 mt-2 pl-[3.25rem]">
                {REACTION_EMOJIS.map((emoji) => {
                  const count = item.reactions.find((r) => r.emoji === emoji)?.count ?? 0;
                  const mine = item.myReaction === emoji;
                  return (
                    <button
                      key={emoji}
                      onClick={() => void react(item, emoji)}
                      disabled={busy === item.workoutId}
                      className={`px-2 py-1 rounded-full text-sm border transition active:scale-110 ${
                        mine ? "bg-blue-50 border-blue-300" : "bg-white border-slate-200 hover:border-slate-300"
                      }`}
                      aria-pressed={mine}
                      aria-label={`Reaccionar ${emoji}`}
                    >
                      {emoji}
                      {count > 0 && <span className="ml-1 text-xs text-slate-600">{count}</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
