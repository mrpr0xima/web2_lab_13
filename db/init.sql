CREATE TABLE engines (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    model varchar(80) NOT NULL,
    cylinders integer NOT NULL CHECK (cylinders > 0),
    power_hp integer NOT NULL CHECK (power_hp > 0),
    acceleration numeric(5,2) NOT NULL CHECK (acceleration > 0)
);
CREATE TABLE equipment (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name varchar(100) NOT NULL,
    airbags integer NOT NULL CHECK (airbags >= 0),
    onboard_computer boolean NOT NULL DEFAULT false,
    air_conditioner boolean NOT NULL DEFAULT false,
    climate_control boolean NOT NULL DEFAULT false
);
CREATE TABLE cars (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    model varchar(100) NOT NULL,
    price numeric(12,2) NOT NULL CHECK (price >= 0),
    engine_id integer NOT NULL REFERENCES engines(id),
    equipment_id integer NOT NULL REFERENCES equipment(id)
);
INSERT INTO engines (model, cylinders, power_hp, acceleration) VALUES
('R4 2.0', 4, 150, 9.5), ('V6 3.0', 6, 250, 6.8), ('V8 4.4', 8, 450, 4.5);
INSERT INTO equipment (name, airbags, onboard_computer, air_conditioner, climate_control) VALUES
('Base', 4, true, true, false), ('Comfort', 6, true, true, true), ('Premium', 8, true, true, true);
-- Умовні навчальні дані, не актуальні ціни чи технічні характеристики.
INSERT INTO cars (model, price, engine_id, equipment_id) VALUES
('Volkswagen Golf', 950000, 1, 1), ('Audi A6', 1850000, 2, 2), ('BMW X5', 3200000, 3, 3);
