-- Medidas corporales (cinta métrica) y metas por zona, para los rangos por músculo.
-- side: 'L' izquierda, 'R' derecha, 'C' zonas sin lado (pecho, cintura...).
CREATE TABLE body_measurement (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    zone VARCHAR(20) NOT NULL,
    side CHAR(1) NOT NULL DEFAULT 'C',
    value DOUBLE PRECISION NOT NULL,
    date DATE NOT NULL,
    CONSTRAINT uq_body_measurement UNIQUE (user_id, zone, side, date)
);
CREATE INDEX idx_body_measurement_user ON body_measurement(user_id, date);

-- Meta por zona (aplica a ambos lados). La medida inicial es la primera registrada.
CREATE TABLE measurement_goal (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    zone VARCHAR(20) NOT NULL,
    target DOUBLE PRECISION NOT NULL,
    CONSTRAINT uq_measurement_goal UNIQUE (user_id, zone)
);
