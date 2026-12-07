-- Sexo para elegir la tabla de estándares de fuerza ('M' o 'F'; NULL = sin elegir, se usa 'M').
ALTER TABLE users ADD COLUMN sex VARCHAR(1);
ALTER TABLE users ADD CONSTRAINT ck_users_sex CHECK (sex IS NULL OR sex IN ('M', 'F'));
