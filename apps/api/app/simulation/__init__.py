"""In-memory orchestration simulation for synthetic tasks only.

Public surface:
    Orchestrator      — central coordination hub
    AgentRegistry     — capability-based agent discovery
    TaskQueue         — dependency-resolving task scheduler
    StateManager      — in-memory event bus + snapshots
    McpRouter         — platform-agnostic LLM transport
"""

from app.simulation.core.agent_registry import AgentRegistry
from app.simulation.core.orchestrator import Orchestrator
from app.simulation.core.state_manager import StateManager
from app.simulation.core.task_queue import TaskQueue
from app.simulation.mcp.registry import McpRouter, ModelRegistry

__version__ = "0.1.0"

__all__ = [
    "Orchestrator",
    "AgentRegistry",
    "TaskQueue",
    "StateManager",
    "McpRouter",
    "ModelRegistry",
    "__version__",
]
