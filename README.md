# Sprintly 🚀

A modern, local-first **Project Management Tool** inspired by simplified Jira/Trello workflows.

## 20s Product Demo 🎬

<video src="./demo.mp4" controls width="960" preload="metadata">
  Your browser does not support the video tag.
</video>

If the embedded player does not load on your platform, open the video directly: [Watch demo.mp4](./demo.mp4)

It is built for fast team collaboration with:
- Secure JWT authentication 🔐
- Role-based permissions 👥
- Project and task management 📋
- Kanban drag-and-drop workflow 🧩
- Real-time task updates via WebSockets ⚡
- Premium dark SaaS-style UI ✨

## What This Project Is About 🎯

Sprintly helps teams plan and ship work in a clear board-based flow:
- Create and manage projects
- Break work into tasks/tickets
- Move tasks between status columns (`Backlog`, `In Progress`, `Review`, `Done`)
- Assign tasks to team members
- See updates live across connected clients

This project is optimized for **local development and demo recording**, with zero external database setup.

## Tech Stack 🛠️

### Backend
- **Python + FastAPI** for high-performance API development
- **SQLAlchemy ORM** for data modeling and database interaction
- **SQLite** for zero-config local persistence (`.db` file)
- **Alembic** for schema migrations
- **JWT authentication** for secure session handling
- **WebSockets** for real-time board updates
- **Pytest** for basic API endpoint testing

### Frontend
- **Angular (latest stable)**
- **Angular CDK Drag & Drop** for Kanban interactions
- Custom UI with dark theme, gradients, animations, and micro-interactions
- Responsive desktop-focused layout suitable for product demos

## Why Python in the Backend? 🐍

Python + FastAPI was chosen because it gives an excellent balance of:
- **Development speed**: rapid feature delivery with clean syntax
- **Performance**: async-ready API and WebSocket support
- **Strong ecosystem**: mature tooling for auth, ORM, testing, and migrations
- **Readability**: clean service/repository architecture that is easy to scale and maintain

For a project like Sprintly, this makes backend delivery fast without sacrificing code quality.

## Roles & Permissions 🔐

- **Admin**: full access to projects and tasks
- **Manager (Project Manager)**: can create/update projects and manage tasks
- **Developer**: can work with tasks (limited permissions enforced by API)

## Demo Credentials 👤

The seed script creates these users (all passwords are `demo1234`):
- `admin@demo.com`
- `manager@demo.com`
- `developer@demo.com`

## Request Flow (Short) 🔄

1. User logs in from Angular UI.
2. FastAPI returns a JWT token.
3. Angular sends token in `Authorization: Bearer <token>` on API calls.
4. FastAPI validates token and role for each protected endpoint.
5. CRUD operations persist to SQLite via SQLAlchemy.
6. Task changes trigger WebSocket broadcasts so active boards refresh in real-time.

## Project Structure 📁

```text
Sprintly/
├── backend/
│   ├── app/
│   │   ├── api/v1/endpoints/      # REST + WebSocket endpoints
│   │   ├── core/                  # config, security, dependencies
│   │   ├── db/                    # DB session/base
│   │   ├── models/                # SQLAlchemy models + enums
│   │   ├── repositories/          # data access layer
│   │   ├── schemas/               # Pydantic request/response models
│   │   ├── services/              # business logic layer
│   │   └── websocket/             # connection manager
│   ├── alembic/                   # migrations
│   ├── tests/                     # pytest API tests
│   ├── seed.py                    # demo data seeding
│   └── requirements.txt
└── frontend/
    └── src/app/
        ├── core/                  # models, services, guards, interceptor
        ├── features/              # auth, dashboard, board pages
        └── layout/                # shell/sidebar layout
```

## Getting Started (Local) ⚙️

### 1) Run Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python -m alembic upgrade head
python seed.py
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Backend API:
- `http://127.0.0.1:8000`
- Swagger docs: `http://127.0.0.1:8000/docs`

### 2) Run Frontend

```bash
cd frontend
npm install
npm start
```

Frontend app:
- `http://localhost:4200`

## Run Tests ✅

```bash
cd backend
python3 -m pytest -q
```

## Notes 🧠

- This is a **local development setup** (no deployment configuration required).
- SQLite database file is generated locally during migration/usage.
- Secrets/config are loaded via `.env` in `backend/`.

---

Built to be clean, practical, and demo-ready. 💼
