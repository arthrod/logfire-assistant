from fastapi import APIRouter

from app.api.routes.v1 import (
    agent,
    attachments,
    auth,
    conversations,
    health,
    projects,
    prompts,
    users,
)

v1_router = APIRouter()

v1_router.include_router(health.router, tags=["health"])
v1_router.include_router(auth.router, prefix="/auth", tags=["auth"])
v1_router.include_router(users.router, prefix="/users", tags=["users"])
v1_router.include_router(conversations.router, prefix="/conversations", tags=["conversations"])
v1_router.include_router(agent.router, tags=["agent"])
v1_router.include_router(projects.router, prefix="/projects", tags=["projects"])
v1_router.include_router(attachments.router, prefix="/attachments", tags=["attachments"])
v1_router.include_router(prompts.router, prefix="/prompts", tags=["prompts"])
