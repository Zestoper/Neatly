"""데이터가 늘어도 쿼리 수가 늘지 않는지 확인한다 (N+1 방지)."""
from datetime import datetime, timedelta

import pytest

from models import CalendarEvent, ChatRoom, ChatRoomMember, Document, DocumentTag, Tag, User

LOGIN = 1  # 모든 요청에 들어가는 로그인 확인 쿼리


@pytest.fixture
def add_documents(db, user_id):
    """태그가 2개씩 붙은 문서를 n개 만든다."""
    def _add(n: int, **kwargs) -> None:
        tags = [Tag(user_id=user_id, name=name) for name in ("업무", "회의")]
        docs = [Document(user_id=user_id, title=f"보고서 {i}", raw_text="본문", **kwargs) for i in range(n)]
        db.add_all(tags + docs)
        db.flush()
        db.add_all(DocumentTag(document_id=d.id, tag_id=t.id) for d in docs for t in tags)
        db.commit()
    return _add


@pytest.mark.parametrize("n", [1, 100])
def test_document_list(add_documents, count_queries, n):
    add_documents(n)
    docs, queries = count_queries("/documents")
    assert len(docs) == n
    assert all({t["name"] for t in d["tags"]} == {"업무", "회의"} for d in docs)
    assert queries == LOGIN + 2  # 문서 목록 1번 + 태그 1번


@pytest.mark.parametrize("n", [1, 100])
def test_trash(add_documents, count_queries, n):
    add_documents(n, deleted_at=datetime(2026, 1, 1))
    docs, queries = count_queries("/documents/trash")
    assert len(docs) == n
    assert queries == LOGIN + 2


@pytest.mark.parametrize("n", [1, 100])
def test_search(add_documents, count_queries, n):
    add_documents(n)
    docs, queries = count_queries("/search?q=보고서")
    assert len(docs) == n
    assert all({t["name"] for t in d["tags"]} == {"업무", "회의"} for d in docs)
    assert queries == LOGIN + 3  # 본문 검색 1번 + 태그 이름 검색 1번 + 태그 1번


@pytest.mark.parametrize("n", [1, 100])
def test_calendar_events(db, user_id, count_queries, n):
    docs = [Document(user_id=user_id, title=f"회의록 {i}") for i in range(n)]
    db.add_all(docs)
    db.flush()
    start = datetime(2026, 1, 1, 9)
    db.add_all(CalendarEvent(user_id=user_id, title=f"회의 {i}", document_id=d.id, event_date=start + timedelta(minutes=i))
               for i, d in enumerate(docs))
    db.commit()
    events, queries = count_queries("/calendar/events?year=2026&month=1")
    assert len(events) == n
    assert [e["document"]["title"] for e in events] == [f"회의록 {i}" for i in range(n)]
    assert queries == LOGIN + 2  # 일정 1번 + 연결된 문서 1번


@pytest.mark.parametrize("n", [1, 50])
def test_chat_contacts(db, user_id, count_queries, n):
    others = [User(email=f"u{i}@example.com", password_hash="x", name=f"친구{i}") for i in range(n)]
    db.add_all(others)
    db.flush()
    room = ChatRoom(name="팀", created_by=user_id)
    db.add(room)
    db.flush()
    db.add_all(ChatRoomMember(room_id=room.id, user_id=uid) for uid in [user_id, *(o.id for o in others)])
    db.commit()
    contacts, queries = count_queries("/chat/contacts")
    assert {c["name"] for c in contacts} == {o.name for o in others}
    assert queries == LOGIN + 3  # 내 채팅방 1번 + 함께 있는 사람 1번 + 사용자 정보 1번


def test_calendar_event_without_document(client, db, user_id):
    """문서가 없거나 이미 완전히 지워진 일정도 정상으로 나온다."""
    db.add_all(CalendarEvent(user_id=user_id, title="회의", document_id=doc_id, event_date=datetime(2026, 1, 1))
               for doc_id in (None, "deleted-document"))
    db.commit()
    events = client.get("/calendar/events").json()
    assert [e["document"] for e in events] == [None, None]


def test_chat_contact_in_many_rooms_appears_once(client, db, user_id):
    friend = User(email="f@example.com", password_hash="x", name="친구")
    rooms = [ChatRoom(name=f"방{i}", created_by=user_id) for i in range(3)]
    db.add_all([friend, *rooms])
    db.flush()
    db.add_all(ChatRoomMember(room_id=r.id, user_id=uid) for r in rooms for uid in (user_id, friend.id))
    db.commit()
    assert [c["name"] for c in client.get("/chat/contacts").json()] == ["친구"]
