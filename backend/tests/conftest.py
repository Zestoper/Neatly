"""테스트 공통 준비 — 임시 SQLite 파일을 써서 DB 서버나 API 키 없이 실행된다."""
import os
import sys
import tempfile
from pathlib import Path

_DIR = tempfile.TemporaryDirectory()
# .env보다 환경변수가 먼저라서 앱을 불러오기 전에 바꿔 두면 실제 DB에 연결되지 않는다
os.environ["DATABASE_URL"] = f"sqlite:///{_DIR.name}/test.db"
os.environ["SECRET_KEY"] = "test"
for key in ("GROQ_API_KEY", "CEREBRAS_API_KEY"):
    os.environ[key] = "test"
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event

from database import SessionLocal, engine
from main import app
from models import Base, User
from routers.auth import create_access_token


@pytest.fixture(autouse=True)
def _clean_tables():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)


@pytest.fixture
def db():
    session = SessionLocal()
    yield session
    session.close()


@pytest.fixture
def user_id(db) -> str:
    user = User(email="me@example.com", password_hash="x", name="나")
    db.add(user)
    db.commit()
    return user.id


@pytest.fixture
def client(user_id):
    # with 없이 써서 예약 작업(스케줄러)은 시작하지 않는다
    http = TestClient(app)
    http.headers["Authorization"] = f"Bearer {create_access_token({'sub': user_id})}"
    return http


@pytest.fixture
def count_queries(client):
    """주소를 한 번 호출하고 (응답, 실행된 쿼리 수)를 돌려준다. 로그인 확인 쿼리 1번이 포함된다."""
    def _count(url: str):
        queries: list[str] = []

        def _record(conn, cursor, statement, *args):
            queries.append(statement)

        event.listen(engine, "before_cursor_execute", _record)
        try:
            res = client.get(url)
        finally:
            event.remove(engine, "before_cursor_execute", _record)
        assert res.status_code == 200, res.text
        return res.json(), len(queries)
    return _count
