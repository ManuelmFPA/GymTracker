-- La flexión clásica faltaba en el catálogo base (solo existían variantes).
-- Idempotente, igual que V5: no se inserta si ya existe un ejercicio base con ese nombre.
INSERT INTO exercises (name, muscle_group, primary_muscle, equipment, instructions, active)
SELECT 'Flexiones', 'Pecho', 'Pectoral mayor / Tríceps', 'Peso corporal',
       'Manos algo más abiertas que los hombros y cuerpo recto; baja el pecho al suelo y empuja.', TRUE
WHERE NOT EXISTS (
    SELECT 1 FROM exercises e WHERE e.created_by IS NULL AND LOWER(e.name) = 'flexiones'
);
