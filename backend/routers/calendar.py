from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from models import CalendarEvent, User, Document
from routers.auth import get_current_user
from database import get_db
from pydantic import BaseModel
from datetime import datetime, date, timezone, timedelta

_KST = timezone(timedelta(hours=9))

router = APIRouter(prefix="/calendar", tags=["calendar"])

class EventCreate(BaseModel):
    title: str
    description: str | None = None
    event_date: datetime
    document_id: str | None = None
    email_id: str | None = None
    email_subject: str | None = None

class EventUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    event_date: datetime | None = None
    document_id: str | None = None
    email_id: str | None = None
    email_subject: str | None = None

def _event_dicts(events: list[CalendarEvent], db: Session) -> list[dict]:
    """일정마다 문서를 따로 찾지 않고, 연결된 문서 제목을 쿼리 한 번으로 가져온다."""
    doc_ids = {ev.document_id for ev in events if ev.document_id}
    titles = dict(
        db.query(Document.id, Document.title).filter(Document.id.in_(doc_ids)).tuples()
    ) if doc_ids else {}
    return [_event_dict(ev, titles) for ev in events]

def _event_dict(ev: CalendarEvent, titles: dict[str, str]) -> dict:
    doc = None
    if ev.document_id in titles:
        doc = {"id": str(ev.document_id), "title": titles[ev.document_id]}
    return {
        "id": str(ev.id),
        "title": ev.title,
        "description": ev.description,
        "event_date": ev.event_date.isoformat(),
        "document_id": str(ev.document_id) if ev.document_id else None,
        "document": doc,
        "email_id": ev.email_id,
        "email_subject": ev.email_subject,
        "auto_extracted": bool(ev.auto_extracted),
        "created_at": ev.created_at.isoformat(),
    }

@router.get("/events")
def list_events(
    year: int | None = None,
    month: int | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(CalendarEvent).filter(
        CalendarEvent.user_id == current_user.id,
        CalendarEvent.confirmed == True,
    )
    if year and month:
        from calendar import monthrange
        _, last_day = monthrange(year, month)
        start = datetime(year, month, 1)
        end = datetime(year, month, last_day, 23, 59, 59)
        q = q.filter(CalendarEvent.event_date >= start, CalendarEvent.event_date <= end)
    events = q.order_by(CalendarEvent.event_date).all()
    return _event_dicts(events, db)

@router.get("/events/today")
def today_events(
    client_date: str | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if client_date:
        try:
            today = date.fromisoformat(client_date)
        except ValueError:
            today = date.today()
    else:
        today = date.today()
    start = datetime(today.year, today.month, today.day, 0, 0, 0)
    end = datetime(today.year, today.month, today.day, 23, 59, 59)
    events = (
        db.query(CalendarEvent)
        .filter(
            CalendarEvent.user_id == current_user.id,
            CalendarEvent.confirmed == True,
            CalendarEvent.event_date >= start,
            CalendarEvent.event_date <= end,
        )
        .order_by(CalendarEvent.event_date)
        .all()
    )
    return _event_dicts(events, db)

# ── 메일에서 찾은 일정 확인 ──
# 동기화 중 AI가 메일에서 마감일이 있는 할 일을 찾으면 바로 캘린더에 넣지 않고 '제안'으로 저장한다.
# 화면이 제안 목록을 받아 모달로 보여주고 사용자가 추가/안 함을 고른다.

class SuggestionConfirm(BaseModel):
    title: str | None = None
    event_date: datetime | None = None


@router.get("/suggestions")
def list_suggestions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """아직 확인하지 않은 메일 일정 제안 (이미 지난 일정은 제외)."""
    now_kst = datetime.now(_KST).replace(tzinfo=None)
    events = (
        db.query(CalendarEvent)
        .filter(
            CalendarEvent.user_id == current_user.id,
            CalendarEvent.confirmed == False,
            CalendarEvent.event_date >= now_kst,
        )
        .order_by(CalendarEvent.event_date)
        .all()
    )
    return _event_dicts(events, db)


@router.post("/suggestions/{event_id}/confirm")
def confirm_suggestion(
    event_id: str,
    body: SuggestionConfirm | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ev = db.query(CalendarEvent).filter(
        CalendarEvent.id == event_id,
        CalendarEvent.user_id == current_user.id,
    ).first()
    if not ev:
        raise HTTPException(status_code=404, detail="일정을 찾을 수 없습니다.")
    if body and body.title and body.title.strip():
        ev.title = body.title.strip()
    if body and body.event_date:
        ev.event_date = body.event_date.replace(tzinfo=None)
    ev.confirmed = True
    db.commit()
    db.refresh(ev)
    return _event_dicts([ev], db)[0]


@router.post("/events")
def create_event(
    body: EventCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ev = CalendarEvent(
        user_id=current_user.id,
        title=body.title,
        description=body.description,
        event_date=body.event_date,
        document_id=body.document_id,
        email_id=body.email_id,
        email_subject=body.email_subject,
    )
    db.add(ev)
    db.commit()
    db.refresh(ev)
    return _event_dicts([ev], db)[0]

@router.put("/events/{event_id}")
def update_event(
    event_id: str,
    body: EventUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ev = db.query(CalendarEvent).filter(
        CalendarEvent.id == event_id,
        CalendarEvent.user_id == current_user.id,
    ).first()
    if not ev:
        raise HTTPException(status_code=404, detail="이벤트를 찾을 수 없습니다.")
    if body.title is not None:
        ev.title = body.title
    if body.description is not None:
        ev.description = body.description
    if body.event_date is not None:
        ev.event_date = body.event_date
    if "document_id" in body.model_fields_set:
        ev.document_id = body.document_id
    if "email_id" in body.model_fields_set:
        ev.email_id = body.email_id
        ev.email_subject = body.email_subject
    db.commit()
    db.refresh(ev)
    return _event_dicts([ev], db)[0]

@router.delete("/events/{event_id}")
def delete_event(
    event_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ev = db.query(CalendarEvent).filter(
        CalendarEvent.id == event_id,
        CalendarEvent.user_id == current_user.id,
    ).first()
    if not ev:
        raise HTTPException(status_code=404, detail="이벤트를 찾을 수 없습니다.")
    db.delete(ev)
    db.commit()
    return {"message": "삭제되었습니다."}
