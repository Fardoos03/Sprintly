from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.project import Project
from app.repositories.project_repository import ProjectRepository
from app.schemas.project import ProjectCreate, ProjectUpdate


class ProjectService:
    def __init__(self, db: Session) -> None:
        self.projects = ProjectRepository(db)

    def list_projects(self) -> list[Project]:
        return self.projects.list_all()

    def get_project(self, project_id: int) -> Project:
        project = self.projects.get(project_id)
        if not project:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
        return project

    def create_project(self, payload: ProjectCreate, owner_id: int) -> Project:
        project = Project(name=payload.name, description=payload.description, owner_id=owner_id)
        return self.projects.create(project)

    def update_project(self, project_id: int, payload: ProjectUpdate) -> Project:
        project = self.get_project(project_id)
        if payload.name is not None:
            project.name = payload.name
        if payload.description is not None:
            project.description = payload.description
        return self.projects.save(project)

    def delete_project(self, project_id: int) -> None:
        project = self.get_project(project_id)
        self.projects.delete(project)
