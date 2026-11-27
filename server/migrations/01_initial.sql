CREATE TABLE users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
    email text NOT NULL UNIQUE CHECK (email = lower(btrim(email))),
    password_hash text NOT NULL,
    reports_version bigint NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE readings (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reading_date date NOT NULL,
    slot text NOT NULL,
    glucose_value integer NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT readings_valid_slot CHECK (slot IN (
      'morning', 'after_breakfast', 'after_lunch', 'after_dinner'
    )),
    CONSTRAINT readings_valid_glucose CHECK (glucose_value BETWEEN 40 AND 600),
    CONSTRAINT readings_user_date_slot_unique UNIQUE (user_id, reading_date, slot)
);
