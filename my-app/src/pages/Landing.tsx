import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import AiSummaryDemo from "../components/AiSummaryDemo";
import styles from "./Landing.module.css";
import { CalendarCheck, FileText, Mail, Sparkles } from "lucide-react";

// 로그인 없이 보이는 첫 화면. API를 호출하지 않아서 서버가 자고 있어도 바로 뜬다.
// 다크 모드를 켜 둬도 이 화면은 밝은 화면으로 고정한다 (Landing.module.css의 .page 참고).

const NAV = [
    { href: "#features", label: "기능" },
    { href: "#steps", label: "사용법" },
    { href: "#pricing", label: "요금제" },
    { href: "#faq", label: "자주 묻는 질문" },
];

const WORKS_WITH = ["Gmail", "Google 로그인", "카카오 로그인", "PDF", "DOCX", "TXT"];

const STEPS = [
    { title: "올리기", desc: "파일을 끌어다 놓거나 Gmail을 연결해요." },
    { title: "정리되기", desc: "AI 요약이 붙고 폴더 · 태그로 나뉘어요." },
    { title: "찾아쓰기", desc: "검색 · 브리핑 · AI 질문으로 필요한 것만 꺼내요." },
];

// 가격과 기능은 Plans 화면과 같은 내용
const PLANS = [
    { name: "Free", price: "무료", sub: "", features: ["문서 작성 하루 3개", "AI 요약 · 폴더 정리는 잠금"], cta: "무료로 시작하기", pick: false },
    { name: "Standard", price: "9,900원", sub: "/ 월", features: ["문서 작성 무제한", "폴더 정리", "AI 요약 · AI 질문"], cta: "Standard 시작하기", pick: false },
    { name: "Premium", price: "19,900원", sub: "/ 월", features: ["Standard 모든 기능", "AI 일간 브리핑", "Gmail 자동 정리", "우선 지원"], cta: "Premium 시작하기", pick: true },
];

const FAQS = [
    { q: "어떤 파일을 올릴 수 있나요?", a: "PDF · DOCX · TXT 파일을 올릴 수 있어요. 올리면 텍스트를 뽑아서 AI 요약을 바로 붙여요." },
    { q: "Gmail은 어떻게 연결하나요?", a: "설정에서 Google 계정으로 연결하고 메일 권한만 따로 물어봐요. 가입한 이메일과 다른 Google 계정도 연결할 수 있어요. 네이버 · 다음 메일은 아직 연결할 수 없고 지금은 Gmail만 지원해요." },
    { q: "지운 문서는 되살릴 수 있나요?", a: "휴지통에 30일 동안 보관돼요. 그 안에는 언제든 되살릴 수 있고 30일이 지나면 완전히 지워져요." },
    { q: "처음 접속할 때 왜 느린가요?", a: "서버가 쉬고 있다가 깨어나는 데 최대 1분 정도 걸려요. 한 번 깨어나면 그다음부터는 빨라요." },
];

export default function Landing() {
    const loggedIn = !!localStorage.getItem("token");
    const { hash } = useLocation();

    // 다른 화면에서 /#pricing 처럼 들어오면 그 구역으로 이동 (페이지 안에서 스크롤하는 구조라 직접 옮긴다)
    useEffect(() => {
        if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    }, [hash]);
    const startTo = loggedIn ? "/dashboard" : "/register";
    const startLabel = loggedIn ? "대시보드로 이동" : "무료로 시작하기";

    return (
        <div className={styles.page}>
            <header className={styles.nav}>
                <div className={styles.navInner}>
                    <Link to="/" className={styles.logo}>Neatly</Link>
                    <nav className={styles.navLinks} aria-label="구역 이동">
                        {NAV.map((n) => (
                            <a key={n.href} href={n.href}>{n.label}</a>
                        ))}
                    </nav>
                    <div className={styles.navActions}>
                        {!loggedIn && <Link to="/login" className={styles.textLink}>로그인</Link>}
                        <Link to={startTo} className={styles.primarySm}>{startLabel}</Link>
                    </div>
                </div>
            </header>

            <main>
                {/* 히어로: 왼쪽 글 · 오른쪽 대시보드 미리보기 */}
                <section className={styles.hero}>
                    <div className={styles.heroText}>
                        <span className={styles.badge}>AI 문서 · 메일 비서</span>
                        <h1 className={styles.headline}>
                            흩어진 문서와 메일을
                            <br />
                            <span className={styles.accent}>한 곳에서 깔끔하게</span>
                        </h1>
                        <p className={styles.sub}>
                            올리기만 하면 AI가 요약하고 정리해요.{" "}
                            <br className={styles.brDesktop} />
                            Gmail까지 연결해서 읽어야 할 것만 빠르게 확인하세요.
                        </p>
                        <div className={styles.ctaRow}>
                            <Link to={startTo} className={styles.primary}>{startLabel}</Link>
                            {!loggedIn && <Link to="/login" className={styles.ghost}>로그인</Link>}
                        </div>
                        {!loggedIn && <p className={styles.note}>Google · 카카오 계정으로 바로 가입할 수 있어요</p>}
                    </div>

                    {/* 실제 화면 대신 CSS로 그린 미리보기 */}
                    <div className={styles.preview} aria-hidden="true">
                        <div className={styles.previewCard}>
                            <div className={styles.previewAsk}>
                                <span>지난주 받은 계약 관련 메일 찾아 줘</span>
                                <b>AI에게 묻기</b>
                            </div>
                            <div className={styles.previewDemo}>
                                <AiSummaryDemo />
                            </div>
                        </div>
                    </div>
                </section>

                <section className={styles.worksWith}>
                    <div className={styles.worksInner}>
                        <span className={styles.worksLabel}>이것들과 같이 써요</span>
                        {WORKS_WITH.map((w) => (
                            <span key={w} className={styles.chip}>{w}</span>
                        ))}
                    </div>
                </section>

                {/* 기능: 카드마다 작은 동작 예시 */}
                <section id="features" className={styles.section}>
                    <h2 className={styles.sectionTitle}>문서 관리에 필요한 것만</h2>
                    <p className={styles.sectionSub}>올리고 · 연결하고 · 물어보면 끝이에요</p>
                    <div className={styles.grid}>
                        <article className={styles.feature}>
                            <span className={styles.featureIcon}><FileText size={20} strokeWidth={1.75} /></span>
                            <h3>업로드하면 바로 요약</h3>
                            <p>PDF · DOCX · TXT를 올리면 텍스트를 뽑아 AI가 3~4문장으로 요약해요.</p>
                            <div className={styles.mini}>
                                <b className={styles.miniLabel}>AI 요약</b>
                                <span>4분기에는 숏폼 광고 예산을 30% 늘리자고 제안해요.</span>
                            </div>
                        </article>
                        <article className={styles.feature}>
                            <span className={styles.featureIcon}><Mail size={20} strokeWidth={1.75} /></span>
                            <h3>Gmail을 문서처럼</h3>
                            <p>새 메일이 오면 바로 문서로 바꿔 요약하고 폴더 · 태그까지 붙여 줘요.</p>
                            <div className={styles.miniList}>
                                <div className={styles.mini}>받은편지함 → <b>문서 + 요약</b></div>
                                <div className={styles.mini}>발신자 필터 · 스팸 정리 <b className={styles.miniLabel}>Premium</b></div>
                            </div>
                        </article>
                        <article className={styles.feature}>
                            <span className={styles.featureIcon}><CalendarCheck size={20} strokeWidth={1.75} /></span>
                            <h3>메일 속 일정 자동 찾기</h3>
                            <p>마감이 있는 업무 요청을 찾아 일정으로 제안해요. 바로 넣지 않고 먼저 물어봐요.</p>
                            <div className={`${styles.mini} ${styles.miniRow}`}>
                                <span>보고서 제출 · 금 18:00</span>
                                <span className={styles.miniBtns}>
                                    <i className={styles.pillGhost}>무시</i>
                                    <i className={styles.pillFill}>추가</i>
                                </span>
                            </div>
                        </article>
                        <article className={styles.feature}>
                            <span className={styles.featureIcon}><Sparkles size={20} strokeWidth={1.75} /></span>
                            <h3>AI 브리핑과 질문</h3>
                            <p>오늘 들어온 문서를 한 번에 브리핑하고 내 문서 내용으로 질문에 답해요.</p>
                            <div className={styles.miniList}>
                                <div className={`${styles.mini} ${styles.miniPill}`}>오늘 들어온 메일 요약해 줘</div>
                                <div className={`${styles.mini} ${styles.miniPill}`}>마감이 다가오는 일 알려 줘</div>
                            </div>
                        </article>
                    </div>
                </section>

                <section id="steps" className={styles.section}>
                    <h2 className={styles.sectionTitle}>세 단계면 끝</h2>
                    <ol className={styles.steps}>
                        {STEPS.map((s, i) => (
                            <li key={s.title} className={styles.step}>
                                <span className={styles.stepNo}>{i + 1}</span>
                                <h3>{s.title}</h3>
                                <p>{s.desc}</p>
                            </li>
                        ))}
                    </ol>
                </section>

                <section id="pricing" className={styles.section}>
                    <h2 className={styles.sectionTitle}>필요한 만큼만 고르세요</h2>
                    <p className={styles.sectionSub}>포트폴리오 데모 버전이라 실제 결제 없이 모든 플랜을 무료로 체험할 수 있어요.</p>
                    <div className={styles.plans}>
                        {PLANS.map((p) => (
                            <div key={p.name} className={p.pick ? `${styles.plan} ${styles.planPick}` : styles.plan}>
                                <div className={styles.planHead}>
                                    <b>{p.name}</b>
                                    {p.pick && <span className={styles.planBadge}>추천</span>}
                                </div>
                                <div className={styles.planPrice}>
                                    {p.price}
                                    {p.sub && <span> {p.sub}</span>}
                                </div>
                                <ul>
                                    {p.features.map((f) => <li key={f}>{f}</li>)}
                                </ul>
                                <Link
                                    to={loggedIn ? "/plans" : "/register"}
                                    className={p.pick ? styles.planCtaFill : styles.planCta}
                                >
                                    {loggedIn ? "요금제 보기" : p.cta}
                                </Link>
                            </div>
                        ))}
                    </div>
                </section>

                <section id="faq" className={`${styles.section} ${styles.faqSection}`}>
                    <h2 className={styles.sectionTitle}>자주 묻는 질문</h2>
                    <div className={styles.faqList}>
                        {FAQS.map((f, i) => (
                            <details key={f.q} className={styles.faq} open={i === 0}>
                                <summary>{f.q}</summary>
                                <p>{f.a}</p>
                            </details>
                        ))}
                    </div>
                </section>

                <section className={styles.finalWrap}>
                    <div className={styles.final}>
                        <h2>지금 바로 정리를 시작해 보세요</h2>
                        <p>Free 플랜으로 가입하고 바로 써 볼 수 있어요</p>
                        <Link to={startTo} className={styles.primary}>{startLabel}</Link>
                    </div>
                </section>
            </main>

            <footer className={styles.footer}>
                <b>Neatly</b>
                <span>© Neatly</span>
            </footer>
        </div>
    );
}
