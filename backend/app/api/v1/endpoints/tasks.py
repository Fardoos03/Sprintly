from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_roles
from app.db.session import get_db
from app.models.user import User
from app.schemas.task import TaskCreate, TaskMove, TaskRead, TaskUpdate
from app.services.task_service import TaskService

router = APIRouter()


@router.get("", response_model=list[TaskRead])
def list_tasks(
    project_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    return TaskService(db).list_tasks(project_id)


@router.post("", response_model=TaskRead, status_code=status.HTTP_201_CREATED)
async def create_task(
    project_id: int,
    payload: TaskCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "manager")),
):
    service = TaskService(db)
    task = service.create_task(project_id, payload)
    await service.emit_task_event(project_id, "task_created", task)
    return task


@router.put("/{task_id}", response_model=TaskRead)
async def update_task(
    project_id: int,
    task_id: int,
    payload: TaskUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role.value == "developer":
        if payload.assignee_id is not None and payload.assignee_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Developers can only self-assign")
        if payload.title is not None or payload.description is not None or payload.priority is not None:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Developers can only update status")

    service = TaskService(db)
    task = service.update_task(project_id, task_id, payload)
    await service.emit_task_event(project_id, "task_updated", task)
    return task


@router.patch("/{task_id}/move", response_model=TaskRead)
async def move_task(
    project_id: int,
    task_id: int,
    payload: TaskMove,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    service = TaskService(db)
    task = service.move_task(project_id, task_id, payload)
    await service.emit_task_event(project_id, "task_moved", task)
    return task


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_task(
    project_id: int,
    task_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "manager")),
):
    service = TaskService(db)
    service.delete_task(project_id, task_id)
    await service.emit_task_event(project_id, "task_deleted")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
