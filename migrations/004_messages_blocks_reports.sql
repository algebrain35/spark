-- 004: messages (chat module); blocks and reports (safety module). Spec section 4.

CREATE TABLE messages (
    id        uuid PRIMARY KEY DEFAULT uuidv7(),   -- time-ordered, so chats sort by id
    match_id  uuid NOT NULL REFERENCES matches (id) ON DELETE CASCADE,
    sender_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    body      text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
    read_at   timestamptz
);

-- History and catch-up: WHERE match_id = $1 AND id > $2 ORDER BY id.
CREATE INDEX messages_match_id ON messages (match_id, id);


CREATE TABLE blocks (
    blocker_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    blocked_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),

    PRIMARY KEY (blocker_id, blocked_id),
    CHECK (blocker_id <> blocked_id)
);

-- "Has anyone blocked me?" runs for every deck and every swipe.
CREATE INDEX blocks_blocked_id ON blocks (blocked_id);


CREATE TABLE reports (
    id          uuid PRIMARY KEY DEFAULT uuidv7(),
    -- SET NULL, not CASCADE: a report stays available for review even after
    -- either account is deleted. (D9 lists what deletion removes; reports aren't on it.)
    reporter_id uuid REFERENCES users (id) ON DELETE SET NULL,
    reported_id uuid REFERENCES users (id) ON DELETE SET NULL,
    reason      text NOT NULL,                     -- list of reasons: open question
    details     text NOT NULL DEFAULT '',
    status      text NOT NULL DEFAULT 'open'
                CHECK (status IN ('open', 'reviewed', 'actioned', 'dismissed')),
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX reports_status ON reports (status);
