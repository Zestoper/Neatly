import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getDocuments } from "../api/documents";
import { getFolders } from "../api/folders";
import { api } from "../api/client";
import { generateBriefing, getBriefingByDate } from "../api/briefing";
import { syncEmails, getSyncStatus } from "../api/emailSync";
import { EMAILS_CHANGED, notifyEmailsChanged } from "../api/emails";
import { getTodayEvents, deleteEvent, type CalendarEvent } from "../api/calendar";
import { useToast } from "../context/ToastContext";
import styles from "./Dashboard.module.css";
import { Clock, FileText, Mail, Search, Sparkles, Check } from "lucide-react";
import AiChatFab from "../components/AiChatFab";
import { openAiPanel, takePendingQuestion } from "../components/aiPanel";

type Tag = {
    id: string;
    name: string;
};

type Document = {
    id: string;
    title: string;
    created_at: string;
    sender?: string | null;
    tags: Tag[];
};

type Folder = {
    id: string;
    name: string;
};

type DueTask = {
    id: string;
    title: string;
    email_subject: string | null;
    event_date: string;
};

export default function Dashboard() {
    const navigate = useNavigate();
    const [documents, setDocuments] = useState<Document[]>([]);
    const [loading, setLoading] = useState(true);
    const [userName, setUserName] = useState<string | null>(null);
    const [folders, setFolders] = useState<Folder[]>([]);
    const [query, setQuery] = useState("");

    useEffect(() => {
        const token = localStorage.getItem("token");
        if (!token) window.location.href = "/login";
    }, []);

    useEffect(() => {
        const init = async () => {
            try {
                const [docsData, meData] = await Promise.all([
                    getDocuments(),
                    api.get("/auth/me"),
                ]);
                setDocuments(docsData);
                setUserName(meData.data.name ?? null);
                setGmailConnected(!!meData.data.gmail_access_token);
            } catch {

            } finally {
                setLoading(false);
            }
        };
        init();
    }, []);

    const [todayEvents, setTodayEvents] = useState<CalendarEvent[]>([]);

    useEffect(() => {
        getTodayEvents().then(setTodayEvents).catch(() => {});
    }, []);

    const [gmailConnected, setGmailConnected] = useState(false);
    const [syncStatus, setSyncStatus] = useState<{ last_sync: string | null; new_count: number } | null>(null);
    const [syncingGmail, setSyncingGmail] = useState(false);

    const { showToast, showCalendarAlert } = useToast();
    const plan = localStorage.getItem("plan") ?? "FREE";
    const isPremium = plan === "PREMIUM";

    // 로그인 화면에서 적어 둔 질문이 있으면 AI 패널을 열어 바로 물어본다
    // 패널(AiChatFab)은 불러오기가 끝난 뒤에 그려지니까 loading이 끝난 다음에 꺼낸다
    useEffect(() => {
        if (loading) return;
        const pending = takePendingQuestion();
        if (!pending) return;
        if (plan === "STANDARD" || plan === "PREMIUM") {
            // 패널이 이벤트를 받을 준비가 된 뒤에 보낸다 (질문은 이미 꺼냈으니 취소하지 않는다)
            window.setTimeout(() => openAiPanel(pending), 0);
            return;
        }
        showCalendarAlert(
            "AI 질문은 Standard부터",
            `"${pending}" 질문은 Standard 플랜부터 물어볼 수 있어요.`,
            [{ label: "요금제 보기", path: "/plans" }],
        );
    }, [loading, plan, showCalendarAlert]);

    const [briefing, setBriefing] = useState<{ id: string | null; title: string; content: string; due_tasks?: DueTask[] } | null>(null);
    const [briefingLoading, setBriefingLoading] = useState(false);
    const [selectedFolder, setSelectedFolder] = useState<string>("");
    const [selectedDate, setSelectedDate] = useState<string>(
        new Date().toLocaleDateString("en-CA")
    );

    const todayStr = new Date().toLocaleDateString("en-CA");

    useEffect(() => {
        if (!isPremium) return;
        getFolders()
            .then((data: Folder[]) => setFolders(data))
            .catch(() => {});
    }, [isPremium]);

    const loadBriefing = async (folderId: string, date: string) => {
        setBriefing(null);
        setBriefingLoading(true);
        try {
            if (folderId) {

                const data = await generateBriefing(folderId);
                setBriefing(data);
            } else {

                const existing = await getBriefingByDate(date);
                if (existing.briefing) {
                    setBriefing(existing.briefing);
                } else {
                    const generated = await generateBriefing(undefined, date);
                    setBriefing(generated);
                }
            }
        } catch {

        } finally {
            setBriefingLoading(false);
        }
    };

    useEffect(() => {
        if (!isPremium) return;
        loadBriefing("", todayStr);
    }, [isPremium]);

    useEffect(() => {
        if (!isPremium) return;
        const load = () => {
            getSyncStatus()
                .then((data) => setSyncStatus(data))
                .catch(() => {});
        };
        load();
        // 동기화 · 메일 읽음 뒤에는 안 읽은 메일 수를 다시 불러온다
        window.addEventListener(EMAILS_CHANGED, load);
        return () => window.removeEventListener(EMAILS_CHANGED, load);
    }, [isPremium]);

    const lastSyncRef = useRef<string | null>(null);
    lastSyncRef.current = syncStatus?.last_sync ?? null;
    const documentsRef = useRef(documents);
    documentsRef.current = documents;
    const selectedFolderRef = useRef(selectedFolder);
    selectedFolderRef.current = selectedFolder;
    const selectedDateRef = useRef(selectedDate);
    selectedDateRef.current = selectedDate;

    useEffect(() => {
        if (!isPremium) return;

        const checkForUpdates = async () => {
            try {
                const status = await getSyncStatus();
                if (status.last_sync && status.last_sync !== lastSyncRef.current) {
                    setSyncStatus(status);
                    const docsData = await getDocuments();
                    // 자동 동기화는 새 메일이 없어도 2분마다 last_sync를 바꾼다.
                    // 예전에는 그때마다 브리핑을 다시 만들어서 대시보드를 켜두면 AI 하루 한도가 금방 바닥났다
                    // → 문서가 실제로 늘었을 때만 브리핑을 다시 만든다.
                    const known = new Set(documentsRef.current.map((d) => d.id));
                    const hasNewDoc = docsData.some((d: Document) => !known.has(d.id));
                    setDocuments(docsData);
                    if (hasNewDoc) notifyEmailsChanged();   // 일정 제안 모달 · 안 읽은 수도 바로 다시 확인
                    const nowStr = new Date().toLocaleDateString("en-CA");
                    if (hasNewDoc && !selectedFolderRef.current && selectedDateRef.current === nowStr) {

                        setBriefing(null);
                        setBriefingLoading(true);
                        try {
                            // 서버가 새 메일 동기화 직후 브리핑을 이미 갱신해 둔다 → 저장된 것을 불러온다
                            const existing = await getBriefingByDate(nowStr);
                            setBriefing(existing.briefing ?? (await generateBriefing(undefined, nowStr)));
                        } catch {

                        } finally {
                            setBriefingLoading(false);
                        }
                    }
                }
            } catch {

            }
        };

        // 메일은 Gmail 실시간 알림으로 서버에 바로 들어오므로 화면도 20초마다 확인한다
        const interval = setInterval(checkForUpdates, 20 * 1000);
        const handleVisibility = () => {
            if (document.visibilityState === "visible") checkForUpdates();
        };
        document.addEventListener("visibilitychange", handleVisibility);

        return () => {
            clearInterval(interval);
            document.removeEventListener("visibilitychange", handleVisibility);
        };
    }, [isPremium]);

    useEffect(() => {
        if (!isPremium) return;
        const timer = setInterval(() => {
            setBriefing((prev) => {
                if (!prev?.due_tasks?.length) return prev;
                const now = new Date();
                const remaining = prev.due_tasks.filter((t) => new Date(t.event_date) > now);
                if (remaining.length === prev.due_tasks.length) return prev;
                return { ...prev, due_tasks: remaining };
            });
        }, 30 * 1000);
        return () => clearInterval(timer);
    }, [isPremium]);

    const handleDismissDueTask = async (id: string) => {
        setBriefing((prev) =>
            prev?.due_tasks ? { ...prev, due_tasks: prev.due_tasks.filter((t) => t.id !== id) } : prev
        );
        try {
            await deleteEvent(id);
        } catch {
            showToast("할 일 삭제에 실패했습니다.");
        }
    };

    const handleGmailSync = async () => {
        setSyncingGmail(true);
        try {
            const res = await syncEmails();
            setSyncStatus((prev) => ({ new_count: prev?.new_count ?? 0, last_sync: res.last_sync ?? null }));
            if (res.synced > 0) {
                const docsData = await getDocuments();
                setDocuments(docsData);
                if (isPremium) handleRegenerateBriefing();
                showToast(`새 이메일 ${res.synced}개 동기화됐습니다.`);
            } else {
                showToast("새 이메일이 없습니다.");
            }
        } catch {
            showToast("Gmail 동기화에 실패했습니다.");
        } finally {
            setSyncingGmail(false);
        }
    };

    const handleFolderChange = (folderId: string) => {
        setSelectedFolder(folderId);
        loadBriefing(folderId, selectedDate);
    };

    const handleDateChange = (date: string) => {
        setSelectedDate(date);
        if (!selectedFolder) loadBriefing("", date);
    };

    const handleRegenerateBriefing = async () => {
        setBriefingLoading(true);
        try {
            const data = await generateBriefing(selectedFolder || undefined, selectedFolder ? undefined : selectedDate);
            setBriefing(data);
        } catch {
            showToast("브리핑 생성에 실패했습니다.");
        } finally {
            setBriefingLoading(false);
        }
    };

    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
    const thisWeekCount = documents.filter(
        (doc) => new Date(doc.created_at) >= oneWeekAgo
    ).length;

    const uniqueTagCount = new Set(
        documents.flatMap((doc) => doc.tags.map((t) => t.id))
    ).size;

    const recentDocs = documents
        .slice()
        .sort((a, b) => (a.created_at > b.created_at ? -1 : 1))
        .slice(0, 3);

    const formatDate = (iso: string) =>
        new Date(iso).toLocaleDateString("ko-KR", { month: "long", day: "numeric" });

    if (loading) return <p>불러오는 중...</p>;

    const canAsk = plan === "STANDARD" || plan === "PREMIUM";
    const isEmpty = documents.length === 0;
    const submitSearch = (e: React.FormEvent) => {
        e.preventDefault();
        const q = query.trim();
        if (q) navigate(`/search?q=${encodeURIComponent(q)}`);
    };
    const askAiFromBar = () => {
        if (!canAsk) { navigate("/plans"); return; }
        openAiPanel(query.trim() || undefined);
        setQuery("");
    };
    const unread = syncStatus?.new_count ?? 0;

    return (
        <div className={styles.container}>

            <div className={styles.header}>
                <h1 className={styles.greeting}>
                    안녕하세요{userName ? ` ${userName}님` : ""}
                </h1>
                <span className={styles.planBadge}>{plan}</span>
            </div>

            {/* 검색과 AI 질문을 한 칸에서 (UIbowl · Runway 첫 화면) */}
            <form className={styles.askBar} onSubmit={submitSearch} role="search">
                <Search size={18} className={styles.askIcon} aria-hidden="true" />
                <input
                    className={styles.askInput}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="문서를 찾거나 AI에게 물어보세요"
                    aria-label="문서 검색 또는 AI 질문"
                />
                <button type="submit" className={styles.askSearchBtn}>검색</button>
                <button type="button" className={styles.askAiBtn} onClick={askAiFromBar}>
                    <Sparkles size={14} aria-hidden="true" /> AI에게 묻기
                </button>
            </form>

            {isEmpty ? (
                /* 처음 쓰는 사람용 시작 카드 (UIbowl · Runway 빈 화면) */
                <section className={styles.onboard}>
                    <div className={styles.onboardHead}>
                        <h2 className={styles.onboardTitle}>세 단계만 하면 Neatly가 정리해 드려요</h2>
                        <span className={styles.onboardCount}>{gmailConnected ? 2 : 1} / 3 완료</span>
                    </div>
                    <div className={styles.progress}><div className={styles.progressBar} style={{ width: gmailConnected ? "66%" : "33%" }} /></div>
                    <ol className={styles.steps}>
                        <li className={styles.stepDone}>
                            <span className={styles.stepDot}><Check size={15} strokeWidth={3} /></span>
                            <span className={styles.stepText}><b>가입하기</b></span>
                        </li>
                        <li className={styles.stepNow}>
                            <span className={styles.stepNo}>2</span>
                            <span className={styles.stepText}><b>첫 파일 올리기</b><small>PDF · DOCX · TXT를 올리면 AI가 3~4문장으로 바로 요약해요</small></span>
                            <button type="button" className={styles.stepBtn} onClick={() => navigate("/documents/new")}>파일 올리기</button>
                        </li>
                        <li className={gmailConnected ? styles.stepDone : styles.step}>
                            {gmailConnected
                                ? <span className={styles.stepDot}><Check size={15} strokeWidth={3} /></span>
                                : <span className={styles.stepNo}>3</span>}
                            <span className={styles.stepText}><b>Gmail 연결하기</b><small>새 메일이 오면 문서로 바꿔 요약하고 일정도 찾아 줘요</small></span>
                            {!gmailConnected && <button type="button" className={styles.stepBtnLine} onClick={() => navigate("/settings")}>연결하기</button>}
                        </li>
                    </ol>
                </section>
            ) : (
                <>
                    <div className={styles.statsRow}>
                        <div className={styles.statCard}>
                            <p className={styles.statLabel}>전체 문서</p>
                            <p className={styles.statValue}>{documents.length}</p>
                        </div>
                        <div className={styles.statCard}>
                            <p className={styles.statLabel}>이번 주 추가</p>
                            <p className={styles.statValue}>{thisWeekCount}</p>
                        </div>
                        {isPremium && gmailConnected ? (
                            <button type="button" className={styles.statCardLink} onClick={() => navigate("/emails")}>
                                <span className={styles.statLabel}>안 읽은 메일</span>
                                <span className={styles.statValue}>{unread}</span>
                            </button>
                        ) : (
                            <div className={styles.statCard}>
                                <p className={styles.statLabel}>태그</p>
                                <p className={styles.statValue}>{uniqueTagCount}</p>
                            </div>
                        )}
                    </div>

                    <div className={styles.twoCol}>
                        <section className={styles.section}>
                            <div className={styles.sectionHead}>
                                <h2 className={styles.sectionTitle}>최근 문서</h2>
                                <button type="button" className={styles.moreLink} onClick={() => navigate("/documents")}>전체 보기</button>
                            </div>
                            <div className={styles.recentList}>
                                {recentDocs.map((doc) => (
                                    <button
                                        key={doc.id}
                                        type="button"
                                        className={styles.recentRow}
                                        onClick={() => navigate(`/documents/${doc.id}`)}
                                    >
                                        <span className={doc.sender ? styles.docIconMail : styles.docIcon}>
                                            {doc.sender ? <Mail size={14} /> : <FileText size={14} />}
                                        </span>
                                        <span className={styles.recentTitle}>{doc.title}</span>
                                        <span className={styles.recentDate}>{formatDate(doc.created_at)}</span>
                                    </button>
                                ))}
                            </div>
                        </section>

                        <section className={styles.section}>
                            <h2 className={styles.sectionTitle}>오늘</h2>
                            <div className={styles.todayCard}>
                                {todayEvents.length === 0 ? (
                                    <p className={styles.todayEmpty}>오늘 일정이 없어요</p>
                                ) : todayEvents.map((ev) => (
                                    <button key={ev.id} type="button" className={styles.todayEvent} onClick={() => navigate("/calendar")}>
                                        <span className={styles.todayTime}>
                                            {new Date(ev.event_date).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false })}
                                        </span>
                                        <span className={styles.todayTitle}>{ev.title}</span>
                                    </button>
                                ))}
                                <button type="button" className={styles.moreLink} onClick={() => navigate("/calendar")}>캘린더 열기 →</button>
                            </div>
                            <div className={styles.todayCard}>
                                {isPremium ? (
                                    gmailConnected ? (
                                        <>
                                            <p className={styles.todayStrong}>Gmail 자동 분류 켜짐</p>
                                            {syncStatus?.last_sync && (
                                                <p className={styles.todayMeta}>
                                                    마지막 동기화 {new Date(syncStatus.last_sync).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}
                                                </p>
                                            )}
                                            <button className={styles.upgradeButtonOutline} onClick={handleGmailSync} disabled={syncingGmail}>
                                                {syncingGmail ? "동기화 중..." : "지금 동기화"}
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            <p className={styles.todayStrong}>Gmail이 아직 연결되지 않았어요</p>
                                            <button className={styles.upgradeButtonOutline} onClick={() => navigate("/settings")}>Gmail 연결하기</button>
                                        </>
                                    )
                                ) : (
                                    <>
                                        <p className={styles.todayStrong}>Gmail 자동 분류 <span className={styles.premiumBadge}>Premium</span></p>
                                        <p className={styles.todayMeta}>메일이 오면 요약해서 문서로 정리해요</p>
                                        <button className={styles.upgradeButtonOutline} onClick={() => navigate("/plans")}>업그레이드</button>
                                    </>
                                )}
                            </div>
                        </section>
                    </div>
                </>
            )}

            <div className={styles.premiumCard}>
                <div className={styles.premiumCardHeader}>
                    <p className={styles.premiumCardTitle}>AI 브리핑</p>
                    <span className={styles.premiumBadge}>Premium</span>
                    {isPremium && (
                        <>
                            {!selectedFolder && (
                                <input
                                    type="date"
                                    className={styles.dateInput}
                                    value={selectedDate}
                                    max={todayStr}
                                    onChange={(e) => handleDateChange(e.target.value)}
                                    disabled={briefingLoading}
                                />
                            )}
                            <select
                                className={styles.folderSelect}
                                value={selectedFolder}
                                onChange={(e) => handleFolderChange(e.target.value)}
                                disabled={briefingLoading}
                            >
                                <option value="">전체</option>
                                {folders.map((f) => (
                                    <option key={f.id} value={f.id}>{f.name}</option>
                                ))}
                            </select>
                        </>
                    )}
                </div>
                <p className={styles.premiumCardDesc}>
                    문서와 이메일을 분석해 오늘의 핵심 내용을 요약하고 할 일을 추천합니다.
                </p>

                {isPremium ? (
                    briefingLoading ? (
                        <p className={styles.briefingLoading}>브리핑 생성 중...</p>
                    ) : briefing ? (
                        <div className={styles.briefingContent}>
                            {!!briefing.due_tasks?.length && (
                                <div className={styles.dueTaskList}>
                                    <p className={styles.dueTaskHeading}><Clock size="1em" /> 오늘 마감인 할 일</p>
                                    {briefing.due_tasks.map((t) => (
                                        <div key={t.id} className={styles.dueTaskRow}>
                                            <span className={styles.dueTaskText}>
                                                {t.title}
                                                {t.email_subject ? ` (${t.email_subject})` : ""}
                                            </span>
                                            <button
                                                type="button"
                                                className={styles.dueTaskDismiss}
                                                onClick={() => handleDismissDueTask(t.id)}
                                                aria-label="할 일 삭제"
                                            >
                                                ×
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                            {briefing.content && <p className={styles.briefingText}>{briefing.content}</p>}
                            <button
                                className={styles.upgradeButtonOutline}
                                onClick={handleRegenerateBriefing}
                            >
                                다시 생성
                            </button>
                        </div>
                    ) : (
                        <p className={styles.briefingEmpty}>
                            {selectedFolder ? "해당 폴더에 문서가 없습니다." : "오늘 추가된 문서가 없어 브리핑을 생성할 수 없습니다."}
                        </p>
                    )
                ) : (

                    <div className={styles.premiumPreview}>
                        <p className={styles.premiumPreviewText}>
                            오늘 추가된 문서 3건을 분석했습니다. 주요 키워드는 계약, 일정, 피드백입니다.
                            가장 시급한 항목은 "클라이언트 미팅 준비"로 보입니다.
                        </p>
                        <div className={styles.premiumOverlay}>
                            <p className={styles.premiumOverlayText}>Premium 플랜에서 사용할 수 있어요.</p>
                            <button className={styles.upgradeButton} onClick={() => navigate("/plans")}>
                                업그레이드
                            </button>
                        </div>
                    </div>
                )}
            </div>

            <AiChatFab workspace hideButton />
        </div>
    );
}
