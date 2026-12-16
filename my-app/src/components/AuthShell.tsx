import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { CalendarCheck, FileText, Mail } from "lucide-react";
import styles from "../pages/Auth.module.css";

// 로그인 · 회원가입 공통 틀: 왼쪽은 서비스 소개, 오른쪽은 입력 폼
// 메인 화면처럼 로그인 전 화면이라 다크 모드와 상관없이 밝게 고정한다 (.shell 참고)
const POINTS = [
    { icon: FileText, title: "올리면 바로 요약", desc: "PDF · DOCX · TXT를 AI가 3~4문장으로 정리해요" },
    { icon: Mail, title: "Gmail을 문서처럼", desc: "메일을 문서로 가져와 요약까지 붙여 줘요" },
    { icon: CalendarCheck, title: "메일 속 일정 찾기", desc: "마감이 있는 요청을 일정으로 제안해요" },
];

type Props = {
    title: string;
    sub: string;
    children: ReactNode;
};

export default function AuthShell({ title, sub, children }: Props) {
    return (
        <div className={styles.shell}>
            <aside className={styles.brand}>
                <Link to="/" className={styles.brandLogo}>Neatly</Link>

                <div className={styles.brandBody}>
                    <h2 className={styles.brandTitle}>
                        흩어진 문서와 메일을
                        <br />
                        <span>한 곳에서 깔끔하게</span>
                    </h2>
                    <ul className={styles.points}>
                        {POINTS.map((p) => (
                            <li key={p.title}>
                                <span className={styles.pointIcon}><p.icon size={18} strokeWidth={1.75} /></span>
                                <div>
                                    <b>{p.title}</b>
                                    <p>{p.desc}</p>
                                </div>
                            </li>
                        ))}
                    </ul>

                    {/* 실제 화면 대신 CSS로 그린 미리보기 */}
                    <div className={styles.brandPreview} aria-hidden="true">
                        <div className={styles.previewHead}>
                            <b>3분기_마케팅_보고서.pdf</b>
                            <span>보고서</span>
                        </div>
                        <div className={styles.previewSummary}>
                            <b>AI 요약</b>
                            3분기 매출은 전 분기보다 18% 늘었고 신규 고객의 절반이 인스타그램 광고로 들어왔어요.
                        </div>
                    </div>
                </div>

                <p className={styles.brandFoot}>© Neatly</p>
            </aside>

            <main className={styles.formSide}>
                <div className={styles.form}>
                    <Link to="/" className={styles.mobileLogo}>Neatly</Link>
                    <h1 className={styles.formTitle}>{title}</h1>
                    <p className={styles.formSub}>{sub}</p>
                    {children}
                </div>
            </main>
        </div>
    );
}
