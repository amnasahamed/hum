"""
APScheduler setup: run ingest_all every INGEST_SCHEDULE_HOURS hours.
"""
import os
import logging
from apscheduler.schedulers.asyncio import AsyncIOScheduler

from .service import ingest_all

logger = logging.getLogger(__name__)

_scheduler: AsyncIOScheduler | None = None


def start_scheduler(db) -> AsyncIOScheduler:
    global _scheduler
    if _scheduler and _scheduler.running:
        return _scheduler

    hours = int(os.environ.get("INGEST_SCHEDULE_HOURS", "12"))

    async def _job():
        logger.info("Scheduled ingest job started")
        try:
            result = await ingest_all(db)
            logger.info(f"Scheduled ingest job done: total_new={result.get('total_new', 0)}")
        except Exception as e:
            logger.exception(f"Scheduled ingest job failed: {e}")

    scheduler = AsyncIOScheduler(timezone="UTC")
    scheduler.add_job(
        _job,
        "interval",
        hours=hours,
        id="ingest_all",
        max_instances=1,
        coalesce=True,
        replace_existing=True,
    )
    scheduler.start()
    _scheduler = scheduler
    logger.info(f"Ingestion scheduler started (every {hours}h)")
    return scheduler


def stop_scheduler():
    global _scheduler
    if _scheduler and _scheduler.running:
        _scheduler.shutdown(wait=False)
        logger.info("Ingestion scheduler stopped")
        _scheduler = None
