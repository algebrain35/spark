"""
Discovery module: builds the deck. It only reads data (spec section 5).

Module boundary exception (D13): the deck is one query across profiles, preferences,
photos, swipes, matches, blocks and users. D13 proposes read-only views owned by each
module; for the demo the query reads the tables directly. Writes always go through the
owning module. At scale: precomputed decks in Redis, then sharding by geographic cell.
"""

from uuid import UUID

from app.db import db
from app.profiles import age_on, photo_url

BATCH_SIZE = 20          # spec section 5: the app asks for the next batch with 5 cards left
CANDIDATES = 100


class DeckUnavailable(Exception):
    """The user has no profile or no location yet, so there's nothing to match against."""


CANDIDATES_QUERY = """
WITH me AS (
    SELECT p.user_id, p.location, p.birth_date, p.gender,
           pr.min_age, pr.max_age, pr.max_distance_km, pr.show_genders
    FROM profiles p JOIN preferences pr USING (user_id)
    WHERE p.user_id = $1
)
SELECT c.user_id, c.name, c.birth_date, c.bio,
       ST_Distance(c.location, me.location) AS distance_m,
       liked.direction::text AS liked_me
FROM me
JOIN profiles c     ON c.user_id <> me.user_id
JOIN preferences cp ON cp.user_id = c.user_id
JOIN users u        ON u.id = c.user_id AND u.deleted_at IS NULL
LEFT JOIN swipes liked
       ON liked.swiper_id = c.user_id AND liked.swiped_id = me.user_id AND liked.direction <> 'pass'
WHERE c.location IS NOT NULL
  -- Exclude profiles already loaded into the client's deck.
  AND NOT (c.user_id = ANY($3::uuid[]))
  -- each within the other's maximum distance
  AND ST_DWithin(c.location, me.location, LEAST(me.max_distance_km, cp.max_distance_km) * 1000)
  -- each fits the other's age and gender preferences
  AND date_part('year', age(c.birth_date))  BETWEEN me.min_age AND me.max_age
  AND date_part('year', age(me.birth_date)) BETWEEN cp.min_age AND cp.max_age
  AND c.gender  = ANY (me.show_genders)
  AND me.gender = ANY (cp.show_genders)
  -- opened the app in the last 30 days (D11), and has at least one photo
  AND c.last_active_at > now() - interval '30 days'
  AND EXISTS (SELECT 1 FROM photos ph WHERE ph.user_id = c.user_id)
  -- not already liked; not passed in the last 30 days (D7)
  AND NOT EXISTS (
      SELECT 1 FROM swipes s
      WHERE s.swiper_id = me.user_id AND s.swiped_id = c.user_id
        AND (s.direction <> 'pass' OR s.created_at > now() - interval '30 days'))
  -- no block either way; never matched (active or unmatched)
  AND NOT EXISTS (
      SELECT 1 FROM blocks b
      WHERE (b.blocker_id = me.user_id AND b.blocked_id = c.user_id)
         OR (b.blocker_id = c.user_id AND b.blocked_id = me.user_id))
  AND NOT EXISTS (
      SELECT 1 FROM matches m
      WHERE m.user_a = LEAST(me.user_id, c.user_id) AND m.user_b = GREATEST(me.user_id, c.user_id))
ORDER BY distance_m
LIMIT $2
"""


def distance_text(metres: float) -> str:
    """D12: rounded kilometres, never coordinates."""
    if metres < 1000:
        return "Less than 1 km away"
    return f"{round(metres / 1000)} km away"


def order_deck(candidates: list, size: int = BATCH_SIZE) -> list:
    """
    D10: Super Likers first; people who liked you at roughly every fourth card; everyone
    else by distance. Candidates arrive nearest first.
    """
    super_likers = [c for c in candidates if c["liked_me"] == "super_like"]
    likers = [c for c in candidates if c["liked_me"] == "like"]
    rest = [c for c in candidates if c["liked_me"] is None]

    deck = super_likers[:size]
    while len(deck) < size and (likers or rest):
        every_fourth = (len(deck) + 1) % 4 == 0
        if (every_fourth and likers) or not rest:
            deck.append(likers.pop(0))
        else:
            deck.append(rest.pop(0))
    return deck


async def build_deck(
    user_id: UUID,
    excluded_ids: list[UUID] | None = None,
) -> list[dict]:
    has_location = await db.fetchval(
        "SELECT location IS NOT NULL FROM profiles WHERE user_id = $1", user_id)
    if not has_location:
        raise DeckUnavailable()

    candidates = await db.fetch(
        CANDIDATES_QUERY, user_id, CANDIDATES, excluded_ids or []
    )
    deck = order_deck(candidates)

    photo_rows = await db.fetch(
        "SELECT user_id, object_key FROM photos WHERE user_id = ANY($1::uuid[]) ORDER BY user_id, position",
        [c["user_id"] for c in deck],
    )
    photos: dict[UUID, list[str]] = {}
    for row in photo_rows:
        photos.setdefault(row["user_id"], []).append(photo_url(row["object_key"]))

    return [
        {
            "user_id": c["user_id"],
            "name": c["name"],
            "age": age_on(c["birth_date"]),
            "bio": c["bio"],
            "distance": distance_text(c["distance_m"]),
            "photos": photos.get(c["user_id"], []),
            # Only Super Likes are shown (with a star); a regular like is never revealed.
            "super_liked_you": c["liked_me"] == "super_like",
        }
        for c in deck
    ]
