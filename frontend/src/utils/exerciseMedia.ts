import { EXERCISE_MEDIA } from "../data/exerciseMedia";

// Nombres de las formas de FRONT/BACK en BodyMap.
export type MuscleShape =
  | "Cuello" | "Deltoides" | "Pectoral" | "Bíceps" | "Antebrazo" | "Oblicuo" | "Abdomen"
  | "Abductor" | "Cuádriceps" | "Aductor" | "Gemelo" | "Trapecio" | "Deltoides post."
  | "Dorsal" | "Tríceps" | "Lumbar" | "Glúteo" | "Femoral" | "Sóleo";

export interface ExerciseVisual {
  /** Carpeta de fotos en /exercises/, o null si el ejercicio no tiene. */
  img: string | null;
  /** Músculo principal (rojo fuerte). */
  primary: Set<MuscleShape>;
  /** Músculos que también trabajan (rojo suave). */
  secondary: Set<MuscleShape>;
  /** Texto del músculo para mostrar, p. ej. "Pectoral mayor / Tríceps". */
  label: string | null;
}

function plain(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Traduce un músculo escrito en el catálogo ("Deltoides lateral") a formas del dibujo. */
function shapesFor(token: string): MuscleShape[] {
  const t = plain(token);
  if (t.includes("triceps")) return ["Tríceps"];
  if (t.includes("cuerpo completo")) return ["Pectoral", "Dorsal", "Deltoides", "Cuádriceps", "Glúteo", "Abdomen"];
  const out: MuscleShape[] = [];
  if (t.includes("pectoral")) out.push("Pectoral");
  if (t.includes("dorsal")) out.push("Dorsal");
  if (t.includes("trapecio")) out.push(...(t.includes("superior") ? (["Trapecio", "Cuello"] as const) : (["Trapecio"] as const)));
  if (t.includes("manguito")) out.push("Deltoides post.");
  if (t.includes("deltoides")) {
    if (t.includes("posterior")) out.push("Deltoides post.");
    else if (t.includes("anterior")) out.push("Deltoides");
    else out.push("Deltoides", "Deltoides post.");
  }
  if (t.includes("braquiorradial") || t.includes("antebrazo") || t.includes("agarre") || t.includes("flexores") || t.includes("extensores")) {
    out.push("Antebrazo");
  } else if (t.includes("biceps") || t.includes("braquial")) {
    out.push("Bíceps");
  }
  if (t.includes("oblicuo")) out.push("Oblicuo");
  if (t.includes("abdom") || t.includes("core") || t.includes("transverso")) out.push("Abdomen");
  if (t.includes("lumbar") || t.includes("espalda baja") || t.includes("erectores")) out.push("Lumbar");
  if (t.includes("cuadriceps")) out.push("Cuádriceps");
  if (t.includes("gluteo")) out.push(...(t.includes("medio") ? (["Glúteo", "Abductor"] as const) : (["Glúteo"] as const)));
  if (t.includes("isquio") || t.includes("femoral")) out.push("Femoral");
  if (t.includes("aductor")) out.push("Aductor");
  if (t.includes("gastrocnemio") || t.includes("gemelo") || t.includes("pantorrilla")) out.push("Gemelo");
  if (t.includes("soleo")) out.push("Sóleo");
  return out;
}

// Para ejercicios creados por el usuario sin músculo principal: se usa el grupo.
const GROUP_SHAPES: Record<string, MuscleShape[]> = {
  pecho: ["Pectoral"],
  espalda: ["Dorsal", "Trapecio"],
  piernas: ["Cuádriceps", "Femoral"],
  hombros: ["Deltoides", "Deltoides post."],
  biceps: ["Bíceps"],
  triceps: ["Tríceps"],
  core: ["Abdomen", "Oblicuo"],
  gluteos: ["Glúteo"],
  pantorrillas: ["Gemelo", "Sóleo"],
  antebrazos: ["Antebrazo"],
};

/**
 * Foto y músculos de un ejercicio. Los del catálogo base se buscan por nombre;
 * para los personalizados se usa su músculo principal o, si no tiene, su grupo.
 */
export function exerciseVisual(
  name: string,
  primaryMuscle?: string | null,
  muscleGroup?: string | null
): ExerciseVisual {
  const media = EXERCISE_MEDIA[name.trim().toLowerCase()];
  const label = media?.m ?? primaryMuscle ?? null;
  const primary = new Set<MuscleShape>();
  const secondary = new Set<MuscleShape>();
  (label ?? "").split("/").forEach((token, i) => {
    for (const shape of shapesFor(token)) (i === 0 ? primary : secondary).add(shape);
  });
  if (primary.size === 0 && muscleGroup) {
    for (const shape of GROUP_SHAPES[plain(muscleGroup)] ?? []) primary.add(shape);
  }
  for (const shape of primary) secondary.delete(shape);
  return { img: media?.img ?? null, primary, secondary, label };
}

export function exerciseImageUrl(folder: string, frame: 0 | 1): string {
  return `/exercises/${folder}/${frame}.webp`;
}
