import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowUp, Plus, Sparkles } from "lucide-react";
import styles from "../pages/Auth.module.css";

// 로그인 · 회원가입 공통 틀: 왼쪽은 AI 입력창 미리보기, 오른쪽은 입력 폼
// 메인 화면처럼 로그인 전 화면이라 다크 모드와 상관없이 밝게 고정한다 (.shell 참고)
const CHIPS = ["문서 요약", "메일 정리", "일정 찾기", "오늘 브리핑", "내 문서에 질문"];

type Props = {
    title: ReactNode;
    sub?: string;
    children: ReactNode;
};

export default function AuthShell({ title, sub, children }: Props) {
    return (
        <div className={styles.shell}>
            <aside className={styles.brand}>
                <Link to="/" className={styles.brandLogo}>Neatly</Link>

                {/* 실제 기능이 아니라 그림으로 보여 주는 입력창 */}
                <div className={styles.aiDemo} aria-hidden="true">
                    <div className={styles.aiTitle}><Sparkles size={20} /> Neatly AI</div>
                    <div className={styles.aiBox}>
                        <p>지난주 받은 계약 관련 메일 찾아 줘</p>
                        <div className={styles.aiBoxBar}>
                            <Plus size={18} />
                            <span className={styles.aiSend}><ArrowUp size={16} strokeWidth={2.4} /></span>
                        </div>
                    </div>
                    <div className={styles.aiChips}>
                        {CHIPS.map((c) => <span key={c}>{c}</span>)}
                    </div>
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
