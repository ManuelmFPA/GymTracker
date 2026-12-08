-- Nota por ejercicio de la rutina (p. ej. "Reserva 1–2 reps" o "Última serie al fallo").
-- Se copia al entrenamiento al iniciarlo, para verla mientras entrenas.
ALTER TABLE routine_exercises ADD COLUMN notes VARCHAR(200);
ALTER TABLE workout_exercises ADD COLUMN notes VARCHAR(200);

-- Ejercicios para entrenar en casa con estación de dominadas.
INSERT INTO exercises (name, muscle_group, primary_muscle, equipment, instructions, active)
SELECT v.name, v.muscle_group, v.primary_muscle, v.equipment, v.instructions, TRUE
FROM (VALUES
    ('Elevación de rodillas en silla romana', 'Core', 'Recto abdominal inferior', 'Estación de dominadas',
     'Espalda contra el respaldo y antebrazos en los apoyos; sube las rodillas al pecho sin balancearte y baja lento.'),
    ('Curl femoral deslizante', 'Piernas', 'Femorales', 'Peso corporal',
     'Boca arriba con los talones sobre una toalla o deslizadores y la cadera elevada; lleva los talones hacia los glúteos y vuelve lento.')
) AS v(name, muscle_group, primary_muscle, equipment, instructions)
WHERE NOT EXISTS (
    SELECT 1 FROM exercises e WHERE e.created_by IS NULL AND LOWER(e.name) = LOWER(v.name)
);
