-- Código para compartir una rutina con otros usuarios (enlace /rutinas/compartida/{code}).
-- NULL = la rutina no está compartida.
ALTER TABLE workout_routines ADD COLUMN share_code VARCHAR(12);
CREATE UNIQUE INDEX uq_routines_share_code ON workout_routines(share_code) WHERE share_code IS NOT NULL;
