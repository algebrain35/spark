from uuid import UUID

from app.db import db

BATCH_SIZE = 20

CANDIDATE_QUERY = """
SELECT
    p.user_id AS id,
    p.name,
    EXTRACT(YEAR FROM age(p.birth_date))::int AS age,
    p.bio,
    ST_Distance(p.location, me.location) AS distance_m,
    incoming.direction AS incoming_direction
FROM discovery_profiles me
JOIN discovery_users me_user
    ON me_user.id = me.user_id
JOIN discovery_preferences my_pref
    ON my_pref.user_id = me.user_id
JOIN discovery_profiles p
    ON p.user_id <> me.user_id
JOIN discovery_users u
    ON u.id = p.user_id
JOIN discovery_preferences pref
    ON pref.user_id = p.user_id
LEFT JOIN discovery_swipes incoming
    ON incoming.swiper_id = p.user_id
    AND incoming.swiped_id = me.user_id
WHERE me.user_id = $1
    AND me_user.deleted_at IS NULL
    AND u.deleted_at IS NULL
    AND p.last_active_at >= now() - interval '30 days'

    -- Both users must satisfy each other's distance preferences.
    AND ST_DWithin(
        p.location,
        me.location,
        my_pref.max_distance_km * 1000
    )
    AND ST_DWithin(
        p.location,
        me.location,
        pref.max_distance_km * 1000
    )

    -- Mutual age and gender preferences.
    AND EXTRACT(YEAR FROM age(p.birth_date))
        BETWEEN my_pref.min_age AND my_pref.max_age
    AND EXTRACT(YEAR FROM age(me.birth_date))
        BETWEEN pref.min_age AND pref.max_age
    AND p.gender = ANY(my_pref.show_genders)
    AND me.gender = ANY(pref.show_genders)

    -- Exclude profiles without photos.
    AND EXISTS (
        SELECT 1
        FROM discovery_photos photo
        WHERE photo.user_id = p.user_id
    )

    -- Exclude profiles already loaded by the client.
    AND NOT (p.user_id = ANY($2::uuid[]))

    -- Likes never expire; passes expire after 30 days.
    AND NOT EXISTS (
        SELECT 1
        FROM discovery_swipes s
        WHERE s.swiper_id = me.user_id
            AND s.swiped_id = p.user_id
            AND (
                s.direction IN ('like', 'super_like')
                OR s.created_at >= now() - interval '30 days'
            )
    )

    -- Exclude matched and previously unmatched users.
    AND NOT EXISTS (
        SELECT 1
        FROM discovery_matches m
        WHERE m.user_a = LEAST(me.user_id, p.user_id)
            AND m.user_b = GREATEST(me.user_id, p.user_id)
    )

    -- Exclude blocks in either direction.
    AND NOT EXISTS (
        SELECT 1
        FROM discovery_blocks b
        WHERE (
            b.blocker_id = me.user_id
            AND b.blocked_id = p.user_id
        ) OR (
            b.blocker_id = p.user_id
            AND b.blocked_id = me.user_id
        )
    )
ORDER BY distance_m, p.user_id
"""


async def get_deck(
    user_id: UUID,
    excluded_ids: list[UUID] | None = None,
) -> list[dict]:

    candidates = await db.fetch(
        CANDIDATE_QUERY,
        user_id,
        excluded_ids or [],
    )

    # Separate candidates into their deck priority groups.
    super_likers = []
    likers = []
    others = []

    for candidate in candidates:
        direction = candidate["incoming_direction"]

        if direction == "super_like":
            super_likers.append(candidate)
        elif direction == "like":
            likers.append(candidate)
        else:
            others.append(candidate)

    # Super Likers appear first.
    ordered = super_likers[:BATCH_SIZE]

    # Mix regular likers into roughly every fourth position.
    while len(ordered) < BATCH_SIZE:
        if not likers and not others:
            break

        if likers and (
            (len(ordered) + 1) % 4 == 0 or not others
        ):
            ordered.append(likers.pop(0))
        else:
            ordered.append(others.pop(0))

    # Return public card data without precise locations.
    return [
        {
            "id": str(candidate["id"]),
            "name": candidate["name"],
            "age": candidate["age"],
            "bio": candidate["bio"],
            "distanceKm": (
                0 if candidate["distance_m"] < 1000
                else int(candidate["distance_m"] / 1000 + 0.5)
            ),
            "superLiked": (
                candidate["incoming_direction"] == "super_like"
            ),
        }
        for candidate in ordered
    ]