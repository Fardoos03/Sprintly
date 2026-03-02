from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from app.core.security import decode_token
from app.db.session import SessionLocal
from app.models.user import User
from app.websocket.manager import connection_manager

router = APIRouter()


@router.websocket("/projects/{project_id}")
async def project_ws(websocket: WebSocket, project_id: int, token: str = Query(...)):
    db: Session = SessionLocal()
    try:
        payload = decode_token(token)
        email = payload.get("sub")
        if not email:
            await websocket.close(code=1008)
            return

        user = db.query(User).filter(User.email == email).first()
        if not user:
            await websocket.close(code=1008)
            return

        await connection_manager.connect(project_id, websocket)
        while True:
            await websocket.receive_text()
    except ValueError:
        await websocket.close(code=1008)
    except WebSocketDisconnect:
        pass
    finally:
        connection_manager.disconnect(project_id, websocket)
        db.close()
