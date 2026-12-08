-- Pausa de entrenamientos (manual o automática por inactividad).
-- paused_at: desde cuándo está pausado (el reloj se detuvo ahí).
-- paused_seconds: tiempo total que estuvo pausado y no cuenta en la duración.
-- resumed_at: última vez que se reanudó (la inactividad se cuenta desde ahí).
ALTER TABLE workouts ADD COLUMN paused_at TIMESTAMP;
ALTER TABLE workouts ADD COLUMN paused_seconds BIGINT NOT NULL DEFAULT 0;
ALTER TABLE workouts ADD COLUMN resumed_at TIMESTAMP;
