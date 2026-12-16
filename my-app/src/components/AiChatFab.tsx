import { useEffect, useRef, useState } from "react";
import { askAi } from "../api/ai";
import type { ChatHistory } from "../api/ai";
import styles from "./AiChatFab.module.css";
import { OPEN_AI_PANEL } from "./aiPanel";

type ChatMessage = { role: "user" | "ai"; text: string };


type Props = {
    documentId?: string;
    contextText?: string;
    // true면 특정 문서 없이 최근 문서 · 메일 · 일정을 참고해서 답한다 (대시보드)
    workspace?: boolean;
    // true면 떠 있는 버튼 없이 openAiPanel()로만 연다
    hideButton?: boolean;
};

const SUGGESTIONS_WORKSPACE = ["오늘 들어온 메일 요약해 줘", "마감이 다가오는 일 알려 줘", "이번 주에 추가된 문서 정리해 줘"];
const SUGGESTIONS_DOC = ["이 내용 세 줄로 요약해 줘", "내가 해야 할 일만 뽑아 줘", "답장 초안 써 줘"];

export default function AiChatFab({ documentId, contextText, workspace = false, hideButton = false }: Props) {
    const plan = localStorage.getItem("plan");
    const allowed = plan === "STANDARD" || plan === "PREMIUM";

    const [open, setOpen] = useState(false);
    const [question, setQuestion] = useState("");
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [loading, setLoading] = useState(false);
    const bottomRef = useRef<HTMLDivElement>(null);

    const ask = async (raw: string) => {
        const q = raw.trim();
        if (!q || loading) return;
        setQuestion("");
        const history: ChatHistory = messages;
        setMessages((prev) => [...prev, { role: "user", text: q }]);
        setLoading(true);
        try {
            const result = await askAi({ documentId, contextText, question: q, history });
            setMessages((prev) => [...prev, { role: "ai", text: result }]);
        } catch (e) {
            const detail = (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
            setMessages((prev) => [...prev, { role: "ai", text: detail ?? "답변을 가져오지 못했습니다." }]);
        } finally {
            setLoading(false);
            setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
        }
    };

    // 다른 화면에서 openAiPanel(질문)을 부르면 패널을 열고 그 질문을 바로 보낸다
    useEffect(() => {
        const handler = (e: Event) => {
            setOpen(true);
            const q = (e as CustomEvent<{ question?: string }>).detail?.question;
            if (q) ask(q);
        };
        window.addEventListener(OPEN_AI_PANEL, handler);
        return () => window.removeEventListener(OPEN_AI_PANEL, handler);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [messages, loading]);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [open]);

    if (!allowed) return null;
    const suggestions = workspace ? SUGGESTIONS_WORKSPACE : SUGGESTIONS_DOC;

    return (
        <>
            {!hideButton && !open && (
                <button className={styles.fab} onClick={() => setOpen(true)} aria-label="AI에게 질문">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M12 2C12 2 13.3 8.3 20 10C13.3 11.7 12 18 12 18C12 18 10.7 11.7 4 10C10.7 8.3 12 2 12 2Z"/>
                        <path d="M19 2C19 2 19.8 4.8 22 5.5C19.8 6.2 19 9 19 9C19 9 18.2 6.2 16 5.5C18.2 4.8 19 2 19 2Z"/>
                    </svg>
                </button>
            )}

            {open && <div className={styles.backdrop} onClick={() => setOpen(false)} />}
            <aside className={`${styles.panel} ${open ? styles.panelOpen : ""}`} aria-hidden={!open} aria-label="AI에게 질문">
                <div className={styles.header}>
                    <p className={styles.title}>AI에게 질문</p>
                    <button className={styles.closeBtn} onClick={() => setOpen(false)} aria-label="패널 닫기">×</button>
                </div>
                <p className={styles.chatEmpty}>
                    {workspace ? "내 최근 문서 · 메일 · 일정을 바탕으로 답해요" : "이 내용을 바탕으로 답해요"}
                </p>

                <div className={styles.chatBody}>
                    {messages.length === 0 && (
                        <div className={styles.suggestions}>
                            {suggestions.map((s) => (
                                <button key={s} type="button" className={styles.suggestion} onClick={() => ask(s)} disabled={loading}>{s}</button>
                            ))}
                        </div>
                    )}
                    {messages.map((msg, i) => (
                        <div key={i} className={msg.role === "user" ? styles.bubbleUser : styles.bubbleAi}>{msg.text}</div>
                    ))}
                    {loading && (
                        <div className={styles.bubbleAi}>
                            <span className={styles.typing}><span /><span /><span /></span>
                        </div>
                    )}
                    <div ref={bottomRef} />
                </div>

                <div className={styles.inputRow}>
                    <input
                        className={styles.input}
                        placeholder="무엇이든 물어보세요"
                        aria-label="AI에게 할 질문"
                        value={question}
                        onChange={(e) => setQuestion(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); ask(question); }
                        }}
                        disabled={loading}
                    />
                    <button className={styles.sendBtn} onClick={() => ask(question)} disabled={loading || !question.trim()} aria-label="보내기">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <line x1="22" y1="2" x2="11" y2="13" />
                            <polygon points="22 2 15 22 11 13 2 9 22 2" />
                        </svg>
                    </button>
                </div>
            </aside>
        </>
    );
}
