-- 003: tables owned by the swipes module. Spec section 4, D5, D6.

CREATE TYPE swipe_direction AS ENUM ('like', 'pass', 'super_like');

CREATE TABLE swipes (
    swiper_id  uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    swiped_id  uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    direction  swipe_direction NOT NULL,
    -- When a pass older than 30 days is overwritten (D7), set created_at = now() too,
    -- so the daily-limit count and the 30-day pass window stay correct.
    created_at timestamptz NOT NULL DEFAULT now(),

    PRIMARY KEY (swiper_id, swiped_id),        -- one swipe per pair (D5)
    CHECK (swiper_id <> swiped_id)
);

-- "Who liked me": discovery mixes these people into the deck (D10).
CREATE INDEX swipes_liked_me ON swipes (swiped_id) WHERE direction <> 'pass';


CREATE TABLE matches (
    id           uuid PRIMARY KEY DEFAULT uuidv7(),
    user_a       uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    user_b       uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_at   timestamptz NOT NULL DEFAULT now(),
    unmatched_at timestamptz,

    CHECK (user_a < user_b),                   -- lower id always in user_a (D6)
    CONSTRAINT matches_pair_key UNIQUE (user_a, user_b)   -- also indexes lookups by user_a
);

CREATE INDEX matches_user_b ON matches (user_b);
