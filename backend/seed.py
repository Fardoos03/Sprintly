from app.core.security import get_password_hash
from app.db.session import Base, SessionLocal, engine
from app.models.enums import TaskPriority, TaskStatus, UserRole
from app.models.project import Project
from app.models.task import Task
from app.models.user import User


DEMO_USERS = [
    {"full_name": "Alex Admin", "email": "admin@demo.com", "role": UserRole.admin},
    {"full_name": "Maya Manager", "email": "manager@demo.com", "role": UserRole.manager},
    {"full_name": "Devon Developer", "email": "developer@demo.com", "role": UserRole.developer},
]


def seed() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        users: dict[str, User] = {}
        for user_data in DEMO_USERS:
            user = db.query(User).filter(User.email == user_data["email"]).first()
            if not user:
                user = User(
                    full_name=user_data["full_name"],
                    email=user_data["email"],
                    role=user_data["role"],
                    hashed_password=get_password_hash("demo1234"),
                )
                db.add(user)
                db.flush()
            users[user.email] = user

        project = db.query(Project).filter(Project.name == "Sprintly Launch").first()
        if not project:
            project = Project(
                name="Sprintly Launch",
                description="Prepare MVP for internal product showcase.",
                owner_id=users["manager@demo.com"].id,
            )
            db.add(project)
            db.flush()

        existing_task = db.query(Task).filter(Task.project_id == project.id).first()
        if not existing_task:
            db.add_all(
                [
                    Task(
                        title="Design system foundation",
                        description="Create color tokens and shared typography styles.",
                        status=TaskStatus.backlog,
                        priority=TaskPriority.high,
                        project_id=project.id,
                        assignee_id=users["developer@demo.com"].id,
                    ),
                    Task(
                        title="Implement JWT login flow",
                        description="Connect Angular auth service to FastAPI token endpoint.",
                        status=TaskStatus.in_progress,
                        priority=TaskPriority.urgent,
                        project_id=project.id,
                        assignee_id=users["developer@demo.com"].id,
                    ),
                    Task(
                        title="Review API error contracts",
                        description="Validate status codes and client-side toasts for edge cases.",
                        status=TaskStatus.review,
                        priority=TaskPriority.medium,
                        project_id=project.id,
                        assignee_id=users["manager@demo.com"].id,
                    ),
                    Task(
                        title="Create demo recording script",
                        description="Outline a polished 3-minute walkthrough of dashboard and board.",
                        status=TaskStatus.done,
                        priority=TaskPriority.low,
                        project_id=project.id,
                        assignee_id=users["admin@demo.com"].id,
                    ),
                ]
            )

        db.commit()
        print("Seed completed.")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
