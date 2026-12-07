-- Amigos: cada usuario tiene un código para que otros lo agreguen.
-- La amistad es mutua: al agregar se guardan las dos direcciones.
ALTER TABLE users ADD COLUMN friend_code VARCHAR(12);
CREATE UNIQUE INDEX uq_users_friend_code ON users(friend_code) WHERE friend_code IS NOT NULL;

CREATE TABLE friendship (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    friend_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_friendship UNIQUE (user_id, friend_id),
    CONSTRAINT ck_friendship_self CHECK (user_id <> friend_id)
);
CREATE INDEX idx_friendship_user ON friendship(user_id);
