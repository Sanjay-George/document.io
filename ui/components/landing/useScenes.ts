import { useEffect, useRef, useState } from "react";

/** Loops through timed scenes while `ref` is on screen; stays on `stillScene` when motion is reduced. */
export function useScenes(sceneMs: number[], stillScene: number) {
    const ref = useRef<HTMLDivElement>(null);
    const [scene, setScene] = useState(stillScene);
    const [playing, setPlaying] = useState(false);
    const [onScreen, setOnScreen] = useState(false);

    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        setScene(0);
        setPlaying(true);
    }, []);

    useEffect(() => {
        if (!ref.current) return;
        const observer = new IntersectionObserver(
            (entries) => setOnScreen(entries[entries.length - 1].isIntersecting),
            { threshold: 0.45 },
        );
        observer.observe(ref.current);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (!playing || !onScreen) return;
        const timer = setTimeout(() => setScene((scene + 1) % sceneMs.length), sceneMs[scene]);
        return () => clearTimeout(timer);
    }, [playing, onScreen, scene, sceneMs]);

    return { ref, scene, playing, togglePlaying: () => setPlaying(!playing) };
}
