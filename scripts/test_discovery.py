import asyncio
import os
from dotenv import load_dotenv

from app.db import db
from app.discovery.service import get_deck

load_dotenv()


async def main():
    await db.connect(os.environ["DATABASE_URL"])

    try:
        alice_id = await db.fetchval(
            "SELECT id FROM users WHERE email = $1",
            "alice@seed.spark.test",
        )

        print("Testing Discovery for Alice")

        first_batch = await get_deck(alice_id)

        print(f"\nFirst batch: {len(first_batch)} profiles")

        for profile in first_batch:
            print(profile)

        from uuid import UUID

        excluded_ids = [
            UUID(profile["id"]) for profile in first_batch
        ]

        second_batch = await get_deck(alice_id, excluded_ids)

        print(f"\nSecond batch: {len(second_batch)} profiles")

        for profile in second_batch:
            print(profile)

        first_ids = {profile["id"] for profile in first_batch}
        second_ids = {profile["id"] for profile in second_batch}

        print("\nDuplicate profiles:", first_ids & second_ids)

        excluded_ids.extend(
            UUID(profile["id"]) for profile in second_batch
        )

        third_batch = await get_deck(alice_id, excluded_ids)

        print(f"\nThird batch: {len(third_batch)} profiles")

        excluded_ids.extend(
            UUID(profile["id"]) for profile in third_batch
        )

        fourth_batch = await get_deck(alice_id, excluded_ids)

        print(f"Fourth batch: {len(fourth_batch)} profiles")

    finally:
        await db.close()


if __name__ == "__main__":
    asyncio.run(main())