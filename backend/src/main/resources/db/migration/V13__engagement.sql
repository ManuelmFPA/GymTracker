-- Meta semanal de entrenos (racha) y reacciones de amigos a los entrenos.
ALTER TABLE users ADD COLUMN weekly_goal INT NOT NULL DEFAULT 3;

CREATE TABLE workout_reactions (
    id BIGSERIAL PRIMARY KEY,
    workout_id BIGINT NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    emoji VARCHAR(8) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_workout_reaction UNIQUE (workout_id, user_id)
);
CREATE INDEX idx_workout_reactions_workout ON workout_reactions(workout_id);
