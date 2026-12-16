from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session
from sqlalchemy import or_
import bcrypt
from database import SessionLocal
from models import User
from typing import Optional
from routers.auth import get_current_user, get_db

router = APIRouter()

# 회원가입은 아래 메일 서비스 주소만 받는다 (프론트 my-app/src/constants/emailDomains.ts와 같은 목록)
# 카카오 · Google 소셜 로그인은 이 제한을 받지 않는다
ALLOWED_EMAIL_DOMAINS = {
    "naver.com", "gmail.com", "daum.net", "hanmail.net", "kakao.com", "nate.com",
    "icloud.com", "me.com", "outlook.com", "hotmail.com", "live.com", "yahoo.com",
}
DOMAIN_ERROR = "naver · gmail · daum 같은 메일 서비스 주소로만 가입할 수 있어요."

def email_domain_allowed(email: str) -> bool:
    return email.rsplit("@", 1)[-1].lower() in ALLOWED_EMAIL_DOMAINS

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str
    phone: Optional[str] = None
    birth_date: Optional[str] = None

def hash_password(plain_password: str) -> str:
    return bcrypt.hashpw(plain_password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

class UserUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    birth_date: Optional[str] = None
    plan: Optional[str] = None

@router.patch("/users/me")
def update_me(
    data: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)

):
    VALID_PLANS = {"FREE", "STANDARD", "PREMIUM"}

    if data.name is not None:
        current_user.name = data.name
    if data.phone is not None:
        current_user.phone = data.phone
    if data.birth_date is not None:
        current_user.birth_date = data.birth_date
    if data.plan is not None:
        if data.plan not in VALID_PLANS:

            raise HTTPException(status_code=400, detail="유효하지 않은 플랜입니다.")
        current_user.plan = data.plan

    db.commit()
    db.refresh(current_user)

    return {
        "id": str(current_user.id),
        "email": current_user.email,
        "name": current_user.name,
        "phone": current_user.phone,
        "birth_date": current_user.birth_date,
        "plan": current_user.plan,
    }

@router.get("/users/search")
def search_users(
    q: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not q.strip():
        return []
    results = (
        db.query(User)
        .filter(
            or_(
                User.name.ilike(f"%{q}%"),
                User.email.ilike(f"%{q}%"),
            ),
            User.id != current_user.id,
        )
        .limit(10)
        .all()
    )
    return [
        {"id": str(u.id), "name": u.name or "", "email": u.email}
        for u in results
    ]

# 회원가입 첫 단계에서 이메일을 입력하자마자 이미 가입된 주소인지 알려 준다 (가입 때 검사와 같은 기준)
@router.get("/register/check-email")
def check_email(email: EmailStr, db: Session = Depends(get_db)):
    if not email_domain_allowed(email):
        return {"available": False, "reason": "domain", "detail": DOMAIN_ERROR}
    exists = db.query(User.id).filter(User.email == email).first() is not None
    return {"available": not exists, "reason": "taken" if exists else None}

@router.post("/register")
def register(user: UserCreate, db: Session = Depends(get_db)):
    if len(user.password) < 8:
        raise HTTPException(status_code=400, detail="비밀번호는 8자 이상이어야 합니다.")
    if not email_domain_allowed(user.email):
        raise HTTPException(status_code=400, detail=DOMAIN_ERROR)
    if db.query(User).filter(User.email == user.email).first():
        raise HTTPException(status_code=400, detail="이미 존재하는 이메일입니다.")

    hashed_pw = hash_password(user.password)
    new_user = User(
        email=user.email,
        password_hash=hashed_pw,
        name=user.name,
        phone=user.phone,
        birth_date=user.birth_date,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return {"id": str(new_user.id), "email": new_user.email}
