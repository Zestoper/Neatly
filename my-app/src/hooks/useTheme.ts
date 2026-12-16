import { useEffect, useState } from 'react'

// 화면 테마: 밝게 · 어둡게 · 시스템(기기 설정 따라감). 고른 값은 브라우저에 저장한다.
export type ThemeChoice = 'light' | 'dark' | 'system'
const KEY = 'theme'

function resolve(choice: ThemeChoice): 'light' | 'dark' {
    if (choice !== 'system') return choice
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function applyTheme(choice: ThemeChoice) {
    document.documentElement.dataset.theme = resolve(choice)
}

export function readTheme(): ThemeChoice {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
}

export function useTheme() {
    const [choice, setChoice] = useState<ThemeChoice>(readTheme)
    useEffect(() => {
        applyTheme(choice)
        if (choice === 'system') localStorage.removeItem(KEY)
        else localStorage.setItem(KEY, choice)
        if (choice !== 'system') return
        const mq = window.matchMedia('(prefers-color-scheme: dark)')
        const on = () => applyTheme('system')
        mq.addEventListener('change', on)
        return () => mq.removeEventListener('change', on)
    }, [choice])
    return { choice, setChoice }
}
