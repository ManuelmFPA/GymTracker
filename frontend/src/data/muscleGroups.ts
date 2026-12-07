// Grupos musculares del catálogo de ejercicios, en el orden en que se muestran
// (filtros, selector al crear ejercicio). Deben coincidir con exercises.muscle_group
// de las migraciones V2 y V5 del backend.
export const MUSCLE_GROUPS = [
  "Pecho",
  "Espalda",
  "Hombros",
  "Bíceps",
  "Tríceps",
  "Piernas",
  "Glúteos",
  "Pantorrillas",
  "Antebrazos",
  "Core",
  "Cardio",
] as const;
