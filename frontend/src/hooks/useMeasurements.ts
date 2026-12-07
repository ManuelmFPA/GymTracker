import { useCallback, useEffect, useMemo, useState } from "react";
import { measurementsApi } from "../api/measurements";
import type { GoalResponse, MeasurementResponse, Side } from "../types/measurement";
import { RANKED_KEYS, zoneKey, type ReferenceMeasures, type ZoneCode } from "../data/bodyZones";
import { overallRank, zoneStatus, type Point, type ZoneStatus } from "../utils/rank";

export interface ZoneEntry {
  zone: ZoneCode;
  side: Side;
  key: string;
  points: Point[];
  status: ZoneStatus | null;
}

/** Agrupa medidas por zona/lado (ordenadas por fecha) y calcula el estado de rango de cada una. */
export function buildZones(
  measurements: MeasurementResponse[],
  goals: GoalResponse[]
): ZoneEntry[] {
  const goalMap = new Map(goals.map((g) => [g.zone, g.target]));
  return RANKED_KEYS.map(({ zone, side }) => {
    const points = measurements
      .filter((m) => m.zone === zone && m.side === side)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((m) => ({ date: m.date, value: m.value, id: m.id }));
    return {
      zone,
      side,
      key: zoneKey(zone, side),
      points,
      status: zoneStatus(points, goalMap.get(zone) ?? null),
    };
  });
}

export function latestReferences(measurements: MeasurementResponse[]): ReferenceMeasures {
  const ref: ReferenceMeasures = {};
  for (const code of ["height", "wrist", "ankle"] as const) {
    const last = measurements
      .filter((m) => m.zone === code)
      .sort((a, b) => b.date.localeCompare(a.date))[0];
    if (last) ref[code] = last.value;
  }
  return ref;
}

export function useMeasurements() {
  const [measurements, setMeasurements] = useState<MeasurementResponse[]>([]);
  const [goals, setGoals] = useState<GoalResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const [m, g] = await Promise.all([measurementsApi.getAll(), measurementsApi.getGoals()]);
      setMeasurements(m);
      setGoals(g);
      setError(null);
    } catch {
      setError("No se pudieron cargar tus medidas");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const zones = useMemo(() => buildZones(measurements, goals), [measurements, goals]);
  const refs = useMemo(() => latestReferences(measurements), [measurements]);
  const overall = useMemo(() => overallRank(zones.map((z) => z.status)), [zones]);
  const lastDate = useMemo(
    () => measurements.reduce<string | null>((acc, m) => (!acc || m.date > acc ? m.date : acc), null),
    [measurements]
  );

  return { measurements, goals, zones, refs, overall, lastDate, isLoading, error, reload };
}
