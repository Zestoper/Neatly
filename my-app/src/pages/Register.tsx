import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { checkEmailAvailable, registerUser } from "../api/users";
import { socialLoginUrl } from "../api/auth";
import { useToast } from "../context/ToastContext";
import { isAllowedEmailDomain } from "../constants/emailDomains";
import AuthShell from "../components/AuthShell";
import styles from "./Auth.module.css";

// 회원가입을 이메일 → 비밀번호 → 내 정보 3단계로 나눈다.
// 서버에는 마지막 단계에서 한 번만 보낸다 (POST /register 그대로).
type Step = 1 | 2 | 3;

const STEP_TEXT: Record<Step, { title: string; sub: string }> = {
    1: { title: "Neatly 시작하기", sub: "Free 플랜으로 가입하고 바로 써 볼 수 있어요." },
    2: { title: "비밀번호 정하기", sub: "로그인할 때 쓸 비밀번호예요." },
    3: { title: "조금만 알려 주세요", sub: "가입에 필요한 정보예요." },
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Register() {
    const [step, setStep] = useState<Step>(1);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [passwordCheck, setPasswordCheck] = useState("");
    const [name, setName] = useState("");
    const [phone, setPhone] = useState("");
    const [birthDate, setBirthDate] = useState("");
    const [agreed, setAgreed] = useState(false);
    const [loading, setLoading] = useState(false);
    const { showToast } = useToast();

    // 이메일 중복 확인: 입력을 멈추고 0.5초 뒤에 서버에 물어본다
    // result는 "어떤 이메일을 확인했는지"까지 같이 들고 있어서 입력이 바뀌면 자동으로 무효가 된다
    const [emailCheck, setEmailCheck] = useState<{ email: string; available: boolean } | null>(null);
    const [checkingEmail, setCheckingEmail] = useState<string | null>(null);
    const checkSeq = useRef(0);
    const trimmedEmail = email.trim();
    const emailFormatOk = EMAIL_RE.test(trimmedEmail);
    const emailDomainOk = emailFormatOk && isAllowedEmailDomain(trimmedEmail);
    const emailLooksValid = emailDomainOk; // 서버에 물어볼 만한 이메일인지

    const runEmailCheck = async (target: string): Promise<boolean | null> => {
        const seq = ++checkSeq.current;
        setCheckingEmail(target);
        try {
            const available = await checkEmailAvailable(target);
            if (seq === checkSeq.current) setEmailCheck({ email: target, available });
            return available;
        } catch {
            return null; // 서버가 잠들어 있거나 오류면 막지 않고 마지막 가입 단계에서 다시 확인한다
        } finally {
            if (seq === checkSeq.current) setCheckingEmail(null);
        }
    };

    // 다 치기 전(naver.co 까지만 친 상태 등)에 빨간 안내가 깜빡이지 않게 입력을 멈춘 뒤에만 도메인 안내를 띄운다
    const [settledEmail, setSettledEmail] = useState("");
    useEffect(() => {
        const t = window.setTimeout(() => setSettledEmail(trimmedEmail), 600);
        return () => window.clearTimeout(t);
    }, [trimmedEmail]);

    useEffect(() => {
        if (step !== 1 || !emailLooksValid) return;
        const t = window.setTimeout(() => { runEmailCheck(trimmedEmail); }, 500);
        return () => window.clearTimeout(t);
    }, [trimmedEmail, emailLooksValid, step]);

    const emailStatus: "idle" | "checking" | "ok" | "taken" | "domain" =
        emailFormatOk && !emailDomainOk ? (settledEmail === trimmedEmail ? "domain" : "idle")
        : !emailLooksValid ? "idle"
        : emailCheck?.email === trimmedEmail ? (emailCheck.available ? "ok" : "taken")
        : checkingEmail === trimmedEmail ? "checking"
        : "idle";

    const longEnough = password.length >= 8;
    const same = password.length > 0 && password === passwordCheck;

    const nextFromEmail = async (e: FormEvent) => {
        e.preventDefault();
        if (!emailFormatOk) {
            showToast("이메일 주소를 다시 확인해주세요.");
            return;
        }
        if (!emailDomainOk) return; // 입력칸 아래 안내가 이미 보인다
        // 아직 확인 전이면 지금 확인한다
        const available = emailCheck?.email === trimmedEmail ? emailCheck.available : await runEmailCheck(trimmedEmail);
        if (available === false) return; // 입력칸 아래 안내가 이미 보인다
        setEmail(trimmedEmail);
        setStep(2);
    };

    const nextFromPassword = (e: FormEvent) => {
        e.preventDefault();
        if (!longEnough) {
            showToast("비밀번호는 8자 이상이어야 합니다.");
            return;
        }
        if (!same) {
            showToast("비밀번호가 서로 달라요.");
            return;
        }
        setStep(3);
    };

    const handleRegister = async (e: FormEvent) => {
        e.preventDefault();
        if (!name.trim()) {
            showToast("이름을 입력해주세요.");
            return;
        }
        if (!agreed) {
            showToast("개인정보 수집 및 이용에 동의해주세요.");
            return;
        }
        setLoading(true);
        try {
            await registerUser(email, password, name.trim(), phone, birthDate);
            window.location.href = "/login";
        } catch (error: unknown) {
            const msg = (error as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
            showToast(msg ?? "이미 사용 중인 이메일이거나 오류가 발생했습니다.");
            // 이메일이 겹치는 경우가 대부분이라 첫 단계로 돌려보낸다
            setStep(1);
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthShell title={STEP_TEXT[step].title} sub={STEP_TEXT[step].sub}>
            <div className={styles.progress} aria-label={`3단계 중 ${step}단계`}>
                {[1, 2, 3].map((n) => (
                    <i key={n} className={n <= step ? styles.progressOn : undefined} />
                ))}
            </div>

            {step === 1 && (
                <form className={styles.stepForm} onSubmit={nextFromEmail}>
                    <div className={styles.socialRow}>
                        <a href={socialLoginUrl("kakao")} className={`${styles.socialBtn} ${styles.kakaoBtn}`}>
                            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3C6.48 3 2 6.58 2 11c0 2.85 1.86 5.35 4.66 6.77l-.95 3.48c-.08.3.26.54.52.37l4.16-2.75c.53.07 1.06.11 1.61.11 5.52 0 10-3.58 10-8S17.52 3 12 3z" /></svg>
                            카카오로 시작하기
                        </a>
                        <a href={socialLoginUrl("google")} className={`${styles.socialBtn} ${styles.googleBtn}`}>
                            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg>
                            Google로 시작하기
                        </a>
                    </div>

                    <p className={styles.mailNote}>메일 정리는 Gmail만 연결할 수 있어요. Gmail을 쓴다면 Google로 시작하기가 가장 편해요.</p>

                    <div className={styles.socialDivider}><span>또는 이메일로 가입</span></div>

                    <label className={styles.field}>
                        <span>이메일</span>
                        <input
                            className={styles.input}
                            type="email"
                            autoComplete="email"
                            placeholder="name@example.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            autoFocus
                            aria-invalid={emailStatus === "taken" || emailStatus === "domain"}
                            aria-describedby="email-status"
                        />
                    </label>
                    <p id="email-status" className={styles.emailStatus} aria-live="polite">
                        {emailStatus === "checking" && <span>확인하는 중…</span>}
                        {emailStatus === "ok" && <span className={styles.emailOk}><Check size={14} /> 가입할 수 있는 이메일이에요</span>}
                        {emailStatus === "domain" && (
                            <span className={styles.emailTaken}>naver · gmail · daum 같은 메일 주소로만 가입할 수 있어요. 회사 Google 계정은 위의 Google로 시작하기를 눌러 주세요.</span>
                        )}
                        {emailStatus === "taken" && (
                            <span className={styles.emailTaken}>
                                이미 가입된 이메일이에요. <Link to="/login">로그인하기</Link>
                            </span>
                        )}
                    </p>

                    <button type="submit" className={styles.button} disabled={emailStatus === "taken" || emailStatus === "domain"}>이메일로 계속하기</button>

                    <p className={styles.footer}>
                        이미 계정이 있으신가요? <Link to="/login">로그인</Link>
                    </p>
                </form>
            )}

            {step === 2 && (
                <form className={styles.stepForm} onSubmit={nextFromPassword}>
                    <div className={styles.chosenEmail}>
                        <b>{email}</b>
                        <button type="button" className={styles.linkBtn} onClick={() => setStep(1)}>바꾸기</button>
                    </div>

                    <label className={styles.field}>
                        <span>비밀번호</span>
                        <input
                            className={styles.input}
                            type="password"
                            autoComplete="new-password"
                            placeholder="비밀번호"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            autoFocus
                        />
                    </label>
                    <ul className={styles.rules}>
                        <li className={longEnough ? styles.ruleOk : undefined}><Check size={14} /> 8자 이상</li>
                        <li className={same ? styles.ruleOk : undefined}><Check size={14} /> 두 비밀번호가 같아요</li>
                    </ul>
                    <label className={styles.field}>
                        <span>비밀번호 확인</span>
                        <input
                            className={styles.input}
                            type="password"
                            autoComplete="new-password"
                            placeholder="한 번 더 입력"
                            value={passwordCheck}
                            onChange={(e) => setPasswordCheck(e.target.value)}
                        />
                    </label>

                    <div className={styles.stepNav}>
                        <button type="button" className={styles.backBtn} onClick={() => setStep(1)}>이전</button>
                        <button type="submit" className={styles.button}>다음</button>
                    </div>
                </form>
            )}

            {step === 3 && (
                <form className={styles.stepForm} onSubmit={handleRegister}>
                    <label className={styles.field}>
                        <span>이름</span>
                        <input
                            className={styles.input}
                            autoComplete="name"
                            placeholder="이름"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            autoFocus
                        />
                    </label>
                    <div className={styles.fieldRow}>
                        <label className={styles.field}>
                            <span>전화번호 <em>(선택)</em></span>
                            <input
                                className={styles.input}
                                type="tel"
                                autoComplete="tel"
                                placeholder="010-0000-0000"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                            />
                        </label>
                        <label className={styles.field}>
                            <span>생년월일 <em>(선택)</em></span>
                            <input
                                className={styles.input}
                                type="date"
                                value={birthDate}
                                onChange={(e) => setBirthDate(e.target.value)}
                            />
                        </label>
                    </div>

                    <label className={styles.checkboxRow}>
                        <input
                            type="checkbox"
                            checked={agreed}
                            onChange={(e) => setAgreed(e.target.checked)}
                        />
                        개인정보 수집 및 이용에 동의합니다.
                    </label>

                    <div className={styles.stepNav}>
                        <button type="button" className={styles.backBtn} onClick={() => setStep(2)}>이전</button>
                        <button type="submit" className={styles.button} disabled={loading}>
                            {loading ? "가입 중..." : "가입 완료"}
                        </button>
                    </div>
                </form>
            )}
        </AuthShell>
    );
}
