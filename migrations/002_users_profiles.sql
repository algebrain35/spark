-- 002: tables owned by the auth module (users) and the profiles module
-- (profiles, preferences, photos). Spec section 4.

CREATE TABLE users (
    id            uuid PRIMARY KEY DEFAULT uuidv7(),
    email         text NOT NULL,
    password_hash text NOT NULL,
    created_at    timestamptz NOT NULL DEFAULT now(),
    deleted_at    timestamptz
);

-- Email is unique ignoring case: Alice@x.com and alice@x.com are the same account.
-- Look users up with WHERE lower(email) = lower($1) so this index is used.
CREATE UNIQUE INDEX users_email_lower_key ON users (lower(email));


CREATE TABLE profiles (
    user_id             uuid PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    name                text NOT NULL,
    birth_date          date NOT NULL,          -- 18+ is checked by the API at sign-up
    gender              text NOT NULL,          -- seed data uses 'woman', 'man', 'nonbinary'
    bio                 text NOT NULL DEFAULT '' CHECK (char_length(bio) <= 500),
    location            geography (Point, 4326),
    location_updated_at timestamptz,
    last_active_at      timestamptz,
    timezone            text NOT NULL DEFAULT 'UTC'   -- IANA name from the phone, e.g. 'America/Toronto'
);

-- Discovery's ST_DWithin(location, ...) uses this index to check only nearby rows.
CREATE INDEX profiles_location_gist ON profiles USING gist (location);


CREATE TABLE preferences (
    user_id         uuid PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    min_age         integer NOT NULL DEFAULT 18,
    max_age         integer NOT NULL DEFAULT 99,
    max_distance_km integer NOT NULL DEFAULT 50 CHECK (max_distance_km > 0),
    show_genders    text[]  NOT NULL DEFAULT '{}',
    CHECK (18 <= min_age AND min_age <= max_age)
);


CREATE TABLE photos (
    id         uuid PRIMARY KEY DEFAULT uuidv7(),
    user_id    uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    object_key text NOT NULL,                  -- key in S3-compatible storage
    position   smallint NOT NULL CHECK (position BETWEEN 0 AND 5),

    -- DEFERRABLE so a reorder can swap two positions inside one transaction:
    -- the check runs at COMMIT instead of after each row is updated.
    CONSTRAINT photos_user_position_key UNIQUE (user_id, position) DEFERRABLE INITIALLY DEFERRED
);
