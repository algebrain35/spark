-- Read-only interfaces for the discovery module.
-- Expose only the fields required to build the deck.

CREATE VIEW discovery_users AS
SELECT id, deleted_at
FROM users;

CREATE VIEW discovery_profiles AS
SELECT user_id, name, birth_date, gender, bio,
       location, last_active_at
FROM profiles;

CREATE VIEW discovery_preferences AS
SELECT user_id, min_age, max_age,
       max_distance_km, show_genders
FROM preferences;

CREATE VIEW discovery_photos AS
SELECT user_id, object_key, position
FROM photos;

CREATE VIEW discovery_swipes AS
SELECT swiper_id, swiped_id, direction, created_at
FROM swipes;

CREATE VIEW discovery_matches AS
SELECT user_a, user_b
FROM matches;

CREATE VIEW discovery_blocks AS
SELECT blocker_id, blocked_id
FROM blocks;