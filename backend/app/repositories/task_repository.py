from __future__ import annotations

from typing import Optional

from sqlalchemy.orm import Session, joinedload

from app.models.task import Task


class TaskRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_by_project(self, project_id: int) -> list[Task]:
        return (
            self.db.query(Task)
            .options(joinedload(Task.assignee))
            .filter(Task.project_id == project_id)
            .order_by(Task.updated_at.desc())
            .all()
        )

    def get(self, task_id: int) -> Optional[Task]:
        return (
            self.db.query(Task)
            .options(joinedload(Task.assignee))
            .filter(Task.id == task_id)
            .first()
        )

    def create(self, task: Task) -> Task:
        self.db.add(task)
        self.db.commit()
        self.db.refresh(task)
        return task

    def save(self, task: Task) -> Task:
        self.db.add(task)
        self.db.commit()
        self.db.refresh(task)
        return task

    def delete(self, task: Task) -> None:
        self.db.delete(task)
        self.db.commit()
