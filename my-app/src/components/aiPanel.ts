// 다른 화면(대시보드 입력창 등)에서 AI 패널을 열 때 쓰는 이벤트
export const OPEN_AI_PANEL = "neatly:open-ai";
export const openAiPanel = (question?: string) =>
    window.dispatchEvent(new CustomEvent(OPEN_AI_PANEL, { detail: { question } }));
