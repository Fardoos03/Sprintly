from __future__ import annotations

from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.task import Task
from app.repositories.project_repository import ProjectRepository
from app.repositories.task_repository import TaskRepository
from app.repositories.user_repository import UserRepository
from app.schemas.task import TaskCreate, TaskMove, TaskUpdate
from app.websocket.manager import connection_manager


class TaskService:
    def __init__(self, db: Session) -> None:
        self.tasks = TaskRepository(db)
        self.projects = ProjectRepository(db)
        self.users = UserRepository(db)

    def list_tasks(self, project_id: int) -> list[Task]:
        self._ensure_project(project_id)
        return self.tasks.list_by_project(project_id)

    def get_task(self, project_id: int, task_id: int) -> Task:
        self._ensure_project(project_id)
        task = self.tasks.get(task_id)
        if not task or task.project_id != project_id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
        return task

    def create_task(self, project_id: int, payload: TaskCreate) -> Task:
        self._ensure_project(project_id)
        self._validate_assignee(payload.assignee_id)
        task = Task(
            project_id=project_id,
            title=payload.title,
            description=payload.description,
            status=payload.status,
            priority=payload.priority,
            assignee_id=payload.assignee_id,
        )
        return self.tasks.create(task)

    def update_task(self, project_id: int, task_id: int, payload: TaskUpdate) -> Task:
        task = self.get_task(project_id, task_id)
        if payload.assignee_id is not None:
            self._validate_assignee(payload.assignee_id)

        for attr, value in payload.model_dump(exclude_unset=True).items():
            setattr(task, attr, value)

        return self.tasks.save(task)

    def move_task(self, project_id: int, task_id: int, payload: TaskMove) -> Task:
        task = self.get_task(project_id, task_id)
        task.status = payload.status
        return self.tasks.save(task)

    def delete_task(self, project_id: int, task_id: int) -> None:
        task = self.get_task(project_id, task_id)
        self.tasks.delete(task)

    async def emit_task_event(self, project_id: int, event: str, task: Optional[Task] = None) -> None:
        payload: dict = {"event": event, "project_id": project_id}
        if task:
            payload["task"] = {
                "id": task.id,
                "title": task.title,
                "description": task.description,
                "status": task.status.value,
                "priority": task.priority.value,
                "project_id": task.project_id,
                "assignee_id": task.assignee_id,
                "updated_at": task.updated_at.isoformat() if task.updated_at else None,
            }
        await connection_manager.broadcast(project_id, payload)

    def _ensure_project(self, project_id: int) -> None:
        project = self.projects.get(project_id)
        if not project:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    def _validate_assignee(self, assignee_id: Optional[int]) -> None:
        if assignee_id is None:
            return
        user = self.users.get_by_id(assignee_id)
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assignee not found")
