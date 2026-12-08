import type { ExerciseResponse } from "../types/exercise";
import type { RoutineExerciseRequest, RoutineRequest } from "../types/routine";

// Plantillas de rutinas listas para usar. Los ejercicios se referencian por
// NOMBRE (los 30 ejercicios base de V2__seed_exercises.sql) porque los ids
// pueden variar entre bases de datos; al usarlas se traducen a ids.

export interface TemplateExercise {
  name: string;
  sets: number;
  repsMin: number | null;
  repsMax: number | null;
  rest: number; // segundos
  notes?: string; // intensidad o indicación, se ve al entrenar
}

export interface RoutineTemplate {
  name: string;
  description: string;
  exercises: TemplateExercise[];
}

export interface TemplateProgram {
  id: string;
  name: string;
  level: "Principiante" | "Intermedio";
  daysPerWeek: string;
  summary: string;
  routines: RoutineTemplate[];
}

// Atajo para escribir las plantillas de forma compacta.
const ex = (name: string, sets: number, repsMin: number | null, repsMax: number | null, rest: number, notes?: string): TemplateExercise =>
  ({ name, sets, repsMin, repsMax, rest, notes });

export const TEMPLATE_PROGRAMS: TemplateProgram[] = [
  {
    id: "casa-pecho-prioridad",
    name: "Casa · Pecho prioridad (5 días)",
    level: "Intermedio",
    daysPerWeek: "5 días/semana",
    summary:
      "Barra, barra Z, barra romana, mancuernas, banco con soportes y estación de dominadas. Pecho 3 veces por semana para hacerlo crecer. Cada 6–8 semanas haz una semana de descarga (la mitad de las series, mismo peso).",
    routines: [
      {
        name: "D1 · Pecho pesado + espalda",
        description: "Semana: D1 lun · D2 mar · D3 mié · jue descanso o saco · D4 vie · D5 sáb. Si una serie llega al tope de reps con buena técnica, sube el peso la próxima vez.",
        exercises: [
          ex("Press banca con barra", 4, 5, 8, 150, "Usa los soportes del banco. Reserva 2 reps (podrías hacer 2 más)."),
          ex("Press inclinado con mancuernas", 3, 8, 10, 120, "Banco a 30°. Baja hondo y estira el pecho. Reserva 1–2 reps."),
          ex("Dominadas", 4, 6, 10, 120, "Agarre abierto. Reserva 1–2 reps."),
          ex("Remo con barra", 3, 8, 10, 120, "Espalda neutra, tira hacia el ombligo. Reserva 2 reps (podrías hacer 2 más)."),
          ex("Aperturas inclinadas con mancuernas", 2, 12, 15, 90, "Pausa de 1 s abajo estirando. Reserva 1 · la última serie al fallo."),
          ex("Elevaciones laterales", 3, 12, 20, 60, "Reserva 1 · la última serie al fallo."),
        ],
      },
      {
        name: "D2 · Pierna (cuádriceps) + abdomen",
        description: "Pierna sin rack: búlgaras, goblet y rumano. Reps por pierna en los ejercicios a una pierna.",
        exercises: [
          ex("Sentadilla búlgara", 4, 8, 12, 90, "Con mancuernas, pie de atrás sobre el banco. Reps por pierna. Reserva 1–2 reps."),
          ex("Sentadilla goblet", 3, 10, 15, 90, "Pausa de 2 s abajo. Reserva 2 reps (podrías hacer 2 más)."),
          ex("Peso muerto rumano", 3, 8, 10, 120, "Con barra, siente el estiramiento atrás del muslo. Reserva 2 reps (podrías hacer 2 más)."),
          ex("Subidas al cajón (step-up)", 2, 10, 12, 90, "Al banco, con mancuernas. Reps por pierna. Reserva 1–2 reps."),
          ex("Elevación de talones a una pierna", 4, 10, 15, 60, "En un escalón con mancuerna, pausa arriba. Reserva 1 · la última serie al fallo."),
          ex("Elevación de rodillas en silla romana", 3, 10, 15, 60, "En la estación, sin balancearte. Reserva 1 · la última serie al fallo."),
        ],
      },
      {
        name: "D3 · Empuje (pecho volumen)",
        description: "Pecho alto e inferior, hombro y tríceps.",
        exercises: [
          ex("Press inclinado con barra", 4, 8, 10, 150, "Banco a 30°. Si los soportes no sirven inclinados, hazlo con mancuernas. Reserva 2 reps (podrías hacer 2 más)."),
          ex("Fondos", 3, 8, 12, 120, "Tronco inclinado adelante para el pecho. Si pasas de 12, agrega peso con una mochila. Reserva 1–2 reps."),
          ex("Press militar con mancuernas", 3, 8, 10, 120, "Sentado, respaldo a 80°. Reserva 2 reps (podrías hacer 2 más)."),
          ex("Aperturas con mancuernas", 3, 12, 15, 90, "Banco plano, pausa de 1 s abajo. Reserva 1 · la última serie al fallo."),
          ex("Elevaciones laterales", 3, 15, 20, 60, "Reserva 1 · la última serie al fallo."),
          ex("Press francés", 3, 10, 12, 90, "Con la barra Z (o la romana). Reserva 1–2 reps."),
        ],
      },
      {
        name: "D4 · Tirón + pecho",
        description: "Espalda y bíceps, y un último estímulo de pecho con flexiones.",
        exercises: [
          ex("Dominadas con agarre supino", 4, 6, 10, 120, "Reserva 1–2 reps."),
          ex("Remo con mancuernas en banco inclinado", 3, 10, 12, 90, "Pecho apoyado en el banco. Reserva 1–2 reps."),
          ex("Remo con mancuerna", 3, 10, 12, 90, "Reserva 1–2 reps."),
          ex("Pájaros", 3, 12, 15, 60, "Pecho apoyado en el banco inclinado. Reserva 1 · la última serie al fallo."),
          ex("Curl con barra Z", 3, 8, 12, 90, "Reserva 1 · la última serie al fallo."),
          ex("Curl martillo", 2, 10, 12, 60, "Con la barra romana (agarre neutro). Ambas series al fallo."),
          ex("Flexiones declinadas", 2, 10, 20, 90, "Pies sobre el banco. Ambas series al fallo con buena técnica."),
        ],
      },
      {
        name: "D5 · Pierna (glúteo e isquios) + abdomen",
        description: "Cadera y femorales. El peso muerto nunca al fallo.",
        exercises: [
          ex("Hip thrust con barra", 4, 8, 12, 120, "Espalda apoyada en el banco, pausa de 1 s arriba. Reserva 1–2 reps."),
          ex("Peso muerto convencional", 3, 5, 6, 150, "Reserva 2–3 reps. Técnica perfecta, nunca al fallo."),
          ex("Zancadas caminando", 3, 10, 12, 90, "Con mancuernas. Reps por pierna. Reserva 2 reps (podrías hacer 2 más)."),
          ex("Curl femoral deslizante", 3, 10, 12, 90, "Talones sobre una toalla, cadera arriba. Reserva 1–2 reps."),
          ex("Elevación de talones a una pierna", 4, 10, 15, 60, "Reserva 1 · la última serie al fallo."),
          ex("Elevación de rodillas colgado", 3, 8, 12, 60, "Sin balancearte. Reserva 1 · la última serie al fallo."),
        ],
      },
    ],
  },
  {
    id: "principiante-maquinas",
    name: "Principiante en máquinas",
    level: "Principiante",
    daysPerWeek: "2–3 días/semana",
    summary: "Cuerpo completo con máquinas y poleas: fácil de aprender y seguro para empezar.",
    routines: [
      {
        name: "Full Body Principiante",
        description: "Cuerpo completo en máquinas. Repite 2–3 veces por semana con un día de descanso entre sesiones.",
        exercises: [
          ex("Prensa", 3, 10, 12, 90),
          ex("Press de pecho en máquina", 3, 10, 12, 90),
          ex("Jalón al pecho", 3, 10, 12, 90),
          ex("Remo en polea baja", 3, 10, 12, 90),
          ex("Curl femoral sentado", 2, 10, 12, 75),
          ex("Press de hombro en máquina", 2, 10, 12, 75),
          ex("Crunch en máquina", 2, 12, 15, 60),
        ],
      },
    ],
  },
  {
    id: "en-casa",
    name: "En casa (mancuernas)",
    level: "Principiante",
    daysPerWeek: "3 días/semana",
    summary: "Solo mancuernas, un banco y tu peso corporal. Para entrenar en casa o en un gimnasio pequeño.",
    routines: [
      {
        name: "Casa A",
        description: "Cuerpo completo con mancuernas. Alterna con Casa B.",
        exercises: [
          ex("Sentadilla goblet", 3, 10, 15, 90),
          ex("Press banca con mancuernas", 3, 8, 12, 90),
          ex("Remo con mancuerna", 3, 10, 12, 90),
          ex("Peso muerto rumano con mancuernas", 3, 10, 12, 90),
          ex("Elevaciones laterales", 3, 12, 15, 60),
          ex("Plancha", 3, null, null, 45),
        ],
      },
      {
        name: "Casa B",
        description: "Cuerpo completo con mancuernas. Alterna con Casa A.",
        exercises: [
          ex("Sentadilla búlgara", 3, 8, 12, 90),
          ex("Press militar con mancuernas", 3, 8, 12, 90),
          ex("Flexiones", 3, 8, 15, 75),
          ex("Puente de glúteos", 3, 12, 15, 60),
          ex("Curl alterno con mancuernas", 2, 10, 12, 60),
          ex("Extensión sobre la cabeza con mancuerna", 2, 10, 12, 60),
          ex("Dead bug", 3, 8, 12, 45),
        ],
      },
    ],
  },
  {
    id: "full-body",
    name: "Full Body",
    level: "Intermedio",
    daysPerWeek: "3 días/semana",
    summary: "Dos sesiones de cuerpo completo (A y B) alternadas, con los básicos de barra.",
    routines: [
      {
        name: "Full Body A",
        description: "Alterna A y B en 3 días por semana (ej. A-B-A, luego B-A-B).",
        exercises: [
          ex("Sentadilla", 3, 6, 8, 150),
          ex("Press banca con barra", 3, 6, 8, 150),
          ex("Remo con barra", 3, 8, 10, 120),
          ex("Elevaciones laterales", 3, 12, 15, 60),
          ex("Curl con barra Z", 2, 10, 12, 60),
          ex("Plancha", 3, null, null, 60),
        ],
      },
      {
        name: "Full Body B",
        description: "Alterna A y B en 3 días por semana.",
        exercises: [
          ex("Peso muerto convencional", 3, 5, 6, 180),
          ex("Press militar", 3, 6, 8, 150),
          ex("Dominadas", 3, 6, 10, 120),
          ex("Zancadas con mancuernas", 3, 10, 12, 90),
          ex("Extensión en polea con cuerda", 2, 10, 12, 60),
          ex("Elevación de rodillas colgado", 3, 10, 15, 60),
        ],
      },
    ],
  },
  {
    id: "torso-pierna",
    name: "Torso / Pierna",
    level: "Intermedio",
    daysPerWeek: "4 días/semana",
    summary: "Dos días de torso y dos de pierna, uno pesado y uno de más repeticiones de cada uno.",
    routines: [
      {
        name: "Torso A (fuerza)",
        description: "Básicos pesados de pecho, espalda y hombro.",
        exercises: [
          ex("Press banca con barra", 4, 5, 8, 180),
          ex("Remo con barra", 4, 6, 8, 150),
          ex("Press militar con mancuernas", 3, 8, 10, 120),
          ex("Jalón al pecho", 3, 8, 10, 120),
          ex("Curl con barra Z", 3, 8, 10, 75),
          ex("Press banca agarre cerrado", 3, 8, 10, 90),
        ],
      },
      {
        name: "Pierna A (fuerza)",
        description: "Sentadilla y bisagra de cadera pesadas.",
        exercises: [
          ex("Sentadilla", 4, 5, 8, 180),
          ex("Peso muerto rumano", 3, 6, 8, 150),
          ex("Prensa", 3, 10, 12, 120),
          ex("Curl femoral tumbado", 3, 10, 12, 90),
          ex("Elevación de talones de pie", 4, 10, 15, 60),
          ex("Elevación de piernas en banco", 3, 12, 15, 60),
        ],
      },
      {
        name: "Torso B (volumen)",
        description: "Más repeticiones y ángulos distintos.",
        exercises: [
          ex("Press inclinado con mancuernas", 3, 8, 12, 120),
          ex("Remo con mancuernas en banco inclinado", 3, 10, 12, 90),
          ex("Cruce de poleas medio", 3, 12, 15, 60),
          ex("Jalón al pecho agarre cerrado", 3, 10, 12, 90),
          ex("Elevaciones laterales en polea", 3, 12, 15, 60),
          ex("Face pull", 3, 12, 15, 60),
          ex("Curl inclinado con mancuernas", 2, 10, 12, 60),
          ex("Extensión sobre la cabeza en polea", 2, 10, 12, 60),
        ],
      },
      {
        name: "Pierna B (volumen)",
        description: "Unilaterales, glúteo y aislamientos.",
        exercises: [
          ex("Sentadilla hack", 3, 8, 12, 120),
          ex("Hip thrust con barra", 3, 8, 12, 120),
          ex("Sentadilla búlgara", 3, 10, 12, 90),
          ex("Extensión de piernas", 3, 12, 15, 75),
          ex("Curl femoral sentado", 3, 12, 15, 75),
          ex("Elevación de talones sentado", 4, 12, 20, 60),
        ],
      },
    ],
  },
  {
    id: "push-pull-legs",
    name: "Push / Pull / Legs",
    level: "Intermedio",
    daysPerWeek: "3 o 6 días/semana",
    summary: "Empuje, tirón y pierna. Hazlo una vez por semana (3 días) o dos veces (6 días).",
    routines: [
      {
        name: "Push (Empuje)",
        description: "Pecho, hombros y tríceps.",
        exercises: [
          ex("Press banca con barra", 4, 6, 8, 150),
          ex("Press inclinado con mancuernas", 3, 8, 10, 120),
          ex("Press militar con mancuernas", 3, 8, 10, 120),
          ex("Cruce de poleas alto", 3, 12, 15, 60),
          ex("Elevaciones laterales", 4, 12, 15, 60),
          ex("Extensión en polea con cuerda", 3, 10, 12, 60),
          ex("Extensión sobre la cabeza en polea", 2, 10, 12, 60),
        ],
      },
      {
        name: "Pull (Tirón)",
        description: "Espalda, deltoides posterior y bíceps.",
        exercises: [
          ex("Dominadas", 4, 6, 10, 150),
          ex("Remo con barra", 3, 8, 10, 120),
          ex("Jalón al pecho agarre cerrado", 3, 10, 12, 90),
          ex("Remo en polea baja", 3, 10, 12, 90),
          ex("Face pull", 3, 12, 15, 60),
          ex("Curl con barra Z", 3, 8, 10, 60),
          ex("Curl martillo", 3, 10, 12, 60),
        ],
      },
      {
        name: "Legs (Pierna)",
        description: "Cuádriceps, femorales, glúteo y pantorrilla.",
        exercises: [
          ex("Sentadilla", 4, 6, 8, 180),
          ex("Peso muerto rumano", 3, 8, 10, 150),
          ex("Hip thrust con barra", 3, 8, 12, 120),
          ex("Prensa", 3, 10, 12, 120),
          ex("Curl femoral tumbado", 3, 10, 12, 90),
          ex("Extensión de piernas", 3, 12, 15, 75),
          ex("Elevación de talones de pie", 4, 10, 15, 60),
        ],
      },
    ],
  },
  {
    id: "pierna-gluteo",
    name: "Enfoque glúteo y pierna",
    level: "Intermedio",
    daysPerWeek: "4 días/semana",
    summary: "Dos días de tren inferior con énfasis en glúteo y dos de tren superior más ligeros.",
    routines: [
      {
        name: "Glúteo y femoral",
        description: "Bisagra de cadera y aislamientos de glúteo.",
        exercises: [
          ex("Hip thrust con barra", 4, 8, 12, 120),
          ex("Peso muerto rumano", 3, 8, 10, 150),
          ex("Sentadilla búlgara", 3, 10, 12, 90),
          ex("Curl femoral tumbado", 3, 10, 12, 75),
          ex("Abducción de cadera en máquina", 3, 12, 20, 60),
          ex("Patada de glúteo en polea", 3, 12, 15, 60),
        ],
      },
      {
        name: "Cuádriceps y glúteo",
        description: "Sentadilla, prensa y trabajo de glúteo medio.",
        exercises: [
          ex("Sentadilla", 4, 6, 10, 150),
          ex("Prensa", 3, 10, 12, 120),
          ex("Zancadas caminando", 3, 10, 12, 90),
          ex("Extensión de piernas", 3, 12, 15, 75),
          ex("Puente de glúteos con barra", 3, 10, 15, 75),
          ex("Caminata lateral con banda", 3, 15, 20, 45),
          ex("Elevación de talones de pie", 3, 12, 15, 60),
        ],
      },
      {
        name: "Tren superior",
        description: "Espalda, pecho, hombro y brazos con volumen moderado.",
        exercises: [
          ex("Jalón al pecho", 3, 10, 12, 90),
          ex("Press inclinado con mancuernas", 3, 10, 12, 90),
          ex("Remo en polea baja", 3, 10, 12, 90),
          ex("Elevaciones laterales", 3, 12, 15, 60),
          ex("Curl alterno con mancuernas", 2, 10, 12, 60),
          ex("Extensión en polea con cuerda", 2, 10, 12, 60),
          ex("Plancha", 3, null, null, 45),
        ],
      },
    ],
  },
];

function normalize(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
}

export interface ResolvedTemplate {
  request: RoutineRequest;
  // Ejercicio de la rutina con su nombre (para mostrarlo en el editor).
  exercises: (RoutineExerciseRequest & { exerciseName: string })[];
  // Ejercicios de la plantilla que no existen en esta base (se omiten).
  missing: string[];
}

// Traduce una plantilla (nombres) a una rutina lista para guardar (ids).
export function resolveTemplate(template: RoutineTemplate, catalog: ExerciseResponse[]): ResolvedTemplate {
  // Prioriza los ejercicios base sobre personalizados con el mismo nombre.
  const byName = new Map<string, ExerciseResponse>();
  for (const e of catalog) {
    const key = normalize(e.name);
    const current = byName.get(key);
    if (!current || (current.custom && !e.custom)) byName.set(key, e);
  }

  const exercises: ResolvedTemplate["exercises"] = [];
  const missing: string[] = [];
  for (const t of template.exercises) {
    const found = byName.get(normalize(t.name));
    if (!found) {
      missing.push(t.name);
      continue;
    }
    exercises.push({
      exerciseId: found.id,
      exerciseName: found.name,
      exerciseOrder: exercises.length,
      targetSets: t.sets,
      targetRepsMin: t.repsMin,
      targetRepsMax: t.repsMax,
      restSeconds: t.rest,
      notes: t.notes ?? null,
    });
  }

  return {
    request: {
      name: template.name,
      description: template.description,
      exercises: exercises.map(({ exerciseName: _n, ...rest }) => rest),
    },
    exercises,
    missing,
  };
}
