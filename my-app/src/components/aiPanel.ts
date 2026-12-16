// 다른 화면(대시보드 입력창 등)에서 AI 패널을 열 때 쓰는 이벤트
export const OPEN_AI_PANEL = "neatly:open-ai";
export const openAiPanel = (question?: string) =>
    window.dispatchEvent(new CustomEvent(OPEN_AI_PANEL, { detail: { question } }));

// 로그인 화면에서 적어 둔 질문을 로그인 뒤 대시보드까지 들고 간다.
// 같은 탭 안에서만 유지되고 (sessionStorage) 한 번 꺼내면 지운다.
const PENDING_KEY = "neatly:pending-ai-question";

export const savePendingQuestion = (question: string) => {
    try {
        sessionStorage.setItem(PENDING_KEY, question);
    } catch {
        // 저장이 막힌 브라우저면 그냥 넘어간다
    }
};

export const clearPendingQuestion = () => {
    try {
        sessionStorage.removeItem(PENDING_KEY);
    } catch {
        // 위와 같음
    }
};

export const hasPendingQuestion = (): boolean => {
    try {
        return !!sessionStorage.getItem(PENDING_KEY);
    } catch {
        return false;
    }
};

export const takePendingQuestion = (): string | null => {
    try {
        const q = sessionStorage.getItem(PENDING_KEY);
        sessionStorage.removeItem(PENDING_KEY);
        return q;
    } catch {
        return null;
    }
};
