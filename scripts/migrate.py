# scripts/migrate.py
import asyncio
import os
import pathlib

import asyncpg
from dotenv import load_dotenv

MIGRATIONS_DIR = pathlib.Path(__file__).resolve().parent.parent / "migrations"
LOCK_ID = 3506          # any fixed number; every runner uses the same one

CREATE_TRACKING_TABLE = """
CREATE TABLE IF NOT EXISTS schema_migrations (
    version    text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
);
"""

load_dotenv()

async def main() -> None:
    conn = await asyncpg.connect(os.environ["DATABASE_URL"])
    try:
        # 1. create the tracking table
        await conn.execute(CREATE_TRACKING_TABLE)

        # 2. lock FIRST, so nobody else can read or apply while we work
        await conn.execute("SELECT pg_advisory_lock($1)", LOCK_ID)

        # 3. now read what's applied
        applied = {row["version"] for row in await conn.fetch("SELECT version FROM schema_migrations")}

        # 4. one transaction per file
        ran = []
        for path in sorted(MIGRATIONS_DIR.glob("*.sql")):
            if path.name in applied:
                continue
            async with conn.transaction():
                await conn.execute(path.read_text())
                await conn.execute("INSERT INTO schema_migrations (version) VALUES ($1)", path.name)
            ran.append(path.name)

        if len(ran) == 0:
            print("Nothing ran. Everything up to date.")
        else:
            print("Ran:")
            for script in ran:
                print(script)
    finally:
        await conn.close()


if __name__ == "__main__":
    asyncio.run(main())