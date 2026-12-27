"""Standalone loopback integration test. Never mounted in the application."""

import asyncio
import json
import os
import socket
from contextlib import asynccontextmanager
from pathlib import Path

import uvicorn
from fastapi import FastAPI
from fastapi.responses import StreamingResponse

os.environ.update(ENVIRONMENT="development", DATABASE_URL="sqlite+aiosqlite:///:memory:")

from app.auth import _ensure_demo_principal
from app.database import SessionLocal, init_db
from app.routers import approvals
from app.services import trust


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    async with SessionLocal() as db:
        owner = await _ensure_demo_principal(db, "user_demo_admin", "admin@example.invalid")
    app.state.owner = owner
    app.state.release = asyncio.Event()
    yield


fixture = FastAPI(lifespan=lifespan)
fixture.include_router(approvals.router)


@fixture.post("/release")
async def release():
    fixture.state.release.set()


async def new_request() -> str:
    owner = fixture.state.owner
    async with SessionLocal() as db:
        request = await trust.evaluate(
            db,
            tenant_id=owner.tenant_id,
            principal_id=owner.user_id,
            principal_type="user",
            workflow_id="preview",
            action="budget_spend",
            resource_type="budget",
            resource_id="synthetic-budget",
            payload={},
        )
        await db.commit()
        return request["approval_id"]


@fixture.post("/stream")
async def stream(body: dict):
    ids = {"threadId": body["threadId"], "runId": body["runId"]}

    async def events():
        fixture.state.release.clear()
        yield frame("RUN_STARTED", **ids)
        approval_id = await new_request()
        async with SessionLocal() as db:
            reviewer = await _ensure_demo_principal(db, "user_demo_approver", "approver@example.invalid")
            approval = await approvals.get_approval(approval_id, reviewer, db)
        yield frame("STATE_SNAPSHOT", snapshot=approval.model_dump(mode="json"))
        await asyncio.wait_for(fixture.state.release.wait(), timeout=8)
        yield frame("RUN_FINISHED", **ids)

    return StreamingResponse(events(), media_type="text/event-stream")


def frame(kind: str, **data) -> str:
    return "data: " + json.dumps({"type": kind, **data}) + "\n\n"


async def main() -> int:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        server = uvicorn.Server(uvicorn.Config(fixture, log_level="warning"))
        task = asyncio.create_task(server.serve(sockets=[sock]))
        try:
            while not server.started:
                if task.done():
                    raise RuntimeError("Fixture startup failed")
                await asyncio.sleep(0.01)
            proc = await asyncio.create_subprocess_exec(
                "npm",
                "test",
                "--",
                "tests/spike",
                cwd=Path(__file__).resolve().parents[2] / "control-tower",
                env={
                    **os.environ,
                    "L9_SPIKE_PORT": str(sock.getsockname()[1]),
                    "COPILOTKIT_TELEMETRY_DISABLED": "true",
                },
            )
            return await proc.wait()
        finally:
            server.should_exit = True
            await task


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
