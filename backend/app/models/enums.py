import enum


class UserRole(str, enum.Enum):
    admin = "admin"
    manager = "manager"
    developer = "developer"


class TaskStatus(str, enum.Enum):
    backlog = "Backlog"
    in_progress = "In Progress"
    review = "Review"
    done = "Done"


class TaskPriority(str, enum.Enum):
    low = "Low"
    medium = "Medium"
    high = "High"
    urgent = "Urgent"
