import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowUp, Sparkles, X } from "lucide-react";
import { clearPendingQuestion, savePendingQuestion } from "./aiPanel";
import styles from "../pages/Auth.module.css";

// 로그인 · 회원가입 공통 틀: 왼쪽은 AI 질문 입력창, 오른쪽은 입력 폼
// 여기서 적은 질문은 저장해 뒀다가 로그인 뒤 대시보드 AI 패널에서 바로 물어본다 (Dashboard.tsx)
// 메인 화면처럼 로그인 전 화면이라 다크 모드와 상관없이 밝게 고정한다 (.shell 참고)
const CHIPS = [
    { label: "메일 요약", question: "오늘 들어온 메일 요약해 줘" },
    { label: "마감 찾기", question: "마감이 다가오는 일 알려 줘" },
    { label: "이번 주 문서", question: "이번 주에 추가된 문서 정리해 줘" },
    { label: "계약 메일", question: "지난주 받은 계약 관련 메일 찾아 줘" },
];

type Props = {
    title: ReactNode;
    sub?: string;
    children: ReactNode;
};

export default function AuthShell({ title, sub, children }: Props) {
    const [question, setQuestion] = useState("");
    const [saved, setSaved] = useState<string | null>(null);

    const keep = (q: string) => {
        const text = q.trim();
        if (!text) return;
        savePendingQuestion(text);
        setSaved(text);
        setQuestion("");
    };

    const onSubmit = (e: FormEvent) => {
        e.preventDefault();
        keep(question);
    };

    const cancel = () => {
        clearPendingQuestion();
        setSaved(null);
    };

    return (
        <div className={styles.shell}>
            <aside className={styles.brand}>
                <Link to="/" className={styles.brandLogo}>Neatly</Link>

                <div className={styles.aiDemo}>
                    <div className={styles.aiTitle}><Sparkles size={20} aria-hidden="true" /> Neatly AI</div>
                    <form className={styles.aiBox} onSubmit={onSubmit}>
                        <textarea
                            className={styles.aiInput}
                            rows={2}
                            placeholder="내 문서와 메일에 대해 물어보세요"
                            aria-label="로그인 뒤 AI에게 물어볼 질문"
                            value={question}
                            onChange={(e) => setQuestion(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                                    e.preventDefault();
                                    keep(question);
                                }
                            }}
                            maxLength={300}
                        />
                        <div className={styles.aiBoxBar}>
                            <span>로그인하면 바로 물어봐요</span>
                            <button type="submit" className={styles.aiSend} disabled={!question.trim()} aria-label="질문 담아 두기">
                                <ArrowUp size={16} strokeWidth={2.4} />
                            </button>
                        </div>
                    </form>

                    {saved ? (
                        <div className={styles.aiSaved} role="status">
                            <span>“{saved}” 질문을 담아 뒀어요. 로그인하면 바로 물어볼게요.</span>
                            <button type="button" onClick={cancel} aria-label="담아 둔 질문 지우기"><X size={14} /></button>
                        </div>
                    ) : (
                        <div className={styles.aiChips}>
                            {CHIPS.map((c) => (
                                <button key={c.label} type="button" onClick={() => keep(c.question)}>{c.label}</button>
                            ))}
                        </div>
                    )}
                </div>
            </aside>

            <main className={styles.formSide}>
                <div className={styles.form}>
                    <Link to="/" className={styles.formLogo}>Neatly</Link>
                    <h1 className={styles.formTitle}>{title}</h1>
                    {sub && <p className={styles.formSub}>{sub}</p>}
                    {children}
                </div>
                <nav className={styles.formLinks}>
                    <Link to="/">홈페이지</Link>
                    <Link to="/#pricing">요금제</Link>
                    <Link to="/#faq">자주 묻는 질문</Link>
                </nav>
            </main>
        </div>
    );
}
