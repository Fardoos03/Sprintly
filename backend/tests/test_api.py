def register_user(client, full_name, email, role="developer"):
    response = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": full_name,
            "email": email,
            "password": "demo1234",
            "role": role,
        },
    )
    assert response.status_code == 201
    return response.json()


def login_user(client, email, password="demo1234"):
    response = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200
    return response.json()["access_token"]


def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}


def test_register_and_login(client):
    register_user(client, "Test User", "testuser@demo.com")
    token = login_user(client, "testuser@demo.com")

    me = client.get("/api/v1/auth/me", headers=auth_headers(token))
    assert me.status_code == 200
    assert me.json()["email"] == "testuser@demo.com"


def test_project_task_flow(client):
    register_user(client, "Manager User", "manager2@demo.com", role="manager")
    register_user(client, "Dev User", "dev2@demo.com", role="developer")

    manager_token = login_user(client, "manager2@demo.com")
    dev_token = login_user(client, "dev2@demo.com")

    project_response = client.post(
        "/api/v1/projects",
        json={"name": "Alpha", "description": "Ship feature alpha"},
        headers=auth_headers(manager_token),
    )
    assert project_response.status_code == 201
    project = project_response.json()

    users_response = client.get("/api/v1/users", headers=auth_headers(manager_token))
    assert users_response.status_code == 200
    users = users_response.json()
    dev = next(user for user in users if user["email"] == "dev2@demo.com")

    task_response = client.post(
        f"/api/v1/projects/{project['id']}/tasks",
        json={
            "title": "Build API client",
            "description": "Connect to backend",
            "priority": "High",
            "status": "Backlog",
            "assignee_id": dev["id"],
        },
        headers=auth_headers(manager_token),
    )
    assert task_response.status_code == 201
    task = task_response.json()

    move_response = client.patch(
        f"/api/v1/projects/{project['id']}/tasks/{task['id']}/move",
        json={"status": "In Progress"},
        headers=auth_headers(dev_token),
    )
    assert move_response.status_code == 200
    assert move_response.json()["status"] == "In Progress"


def test_developer_cannot_create_project(client):
    register_user(client, "Only Dev", "onlydev@demo.com", role="developer")
    dev_token = login_user(client, "onlydev@demo.com")

    response = client.post(
        "/api/v1/projects",
        json={"name": "No Access", "description": "Should fail"},
        headers=auth_headers(dev_token),
    )
    assert response.status_code == 403
