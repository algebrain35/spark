# app/db.py
import asyncpg


class Database:
    def __init__(self) -> None:
        self._pool: asyncpg.Pool | None = None

    async def connect(self, dsn: str) -> None:
        self._pool = await asyncpg.create_pool(dsn, min_size=1, max_size=10)

    async def close(self) -> None:
        if self._pool is not None:
            await self._pool.close()

    @property
    def pool(self) -> asyncpg.Pool:
        if self._pool is None:
            raise RuntimeError("database not connected; is main.py's lifespan running?")
        return self._pool

    # shortcuts for single queries
    async def fetch(self, query, *args):    return await self.pool.fetch(query, *args)
    async def fetchrow(self, query, *args): return await self.pool.fetchrow(query, *args)
    async def fetchval(self, query, *args): return await self.pool.fetchval(query, *args)
    async def execute(self, query, *args):  return await self.pool.execute(query, *args)

    def acquire(self):
        """For transactions: async with db.acquire() as conn, conn.transaction(): ..."""
        return self.pool.acquire()


db = Database()