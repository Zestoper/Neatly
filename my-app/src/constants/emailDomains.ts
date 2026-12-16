// 회원가입은 아래 메일 서비스 주소만 받는다 (백엔드 routers/users.py ALLOWED_EMAIL_DOMAINS와 같은 목록)
// 카카오 · Google 소셜 로그인은 이 제한을 받지 않는다
export const ALLOWED_EMAIL_DOMAINS = [
    "naver.com", "gmail.com", "daum.net", "hanmail.net", "kakao.com", "nate.com",
    "icloud.com", "me.com", "outlook.com", "hotmail.com", "live.com", "yahoo.com",
];

export const isAllowedEmailDomain = (email: string) =>
    ALLOWED_EMAIL_DOMAINS.includes(email.trim().split("@").pop()?.toLowerCase() ?? "");
