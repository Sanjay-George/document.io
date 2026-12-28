import { Code } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import "./demo-parts.css";

export interface CodeFile {
    name: string;
    firstLine: number;
    lines: ReactNode[];
    /** Line numbers to highlight, both included. */
    mark?: { from: number; to: number; kind: "selected" | "added" };
}

interface TypedTextProps {
    text: string;
    typing: boolean;
    secondsPerWord: number;
    /** Words typed before this text starts. */
    wordsBefore?: number;
}

/** Text that appears word by word while `typing`. */
export function TypedText({ text, typing, secondsPerWord, wordsBefore = 0 }: TypedTextProps) {
    return (
        <span className={typing ? "pd-typing" : ""}>
            {text.split(" ").map((word, i) => (
                <span key={i} style={{ "--delay": `${(wordsBefore + i) * secondsPerWord + 0.3}s` } as CSSProperties}>
                    {word}{" "}
                </span>
            ))}
        </span>
    );
}

interface DemoEditorProps {
    tabs: string[];
    file: CodeFile;
    prompt: ReactNode;
    logs: string[];
    logsDone: number;
}

/** Code editor with the coding agent's chat beside the open file. */
export function DemoEditor({ tabs, file, prompt, logs, logsDone }: DemoEditorProps) {
    const getMarkClass = (line: number) =>
        file.mark && line >= file.mark.from && line <= file.mark.to ? file.mark.kind : "";

    return (
        <div className="pd-editor">
            <div>
                <div className="pd-tabs">
                    {tabs.map((tab) => (
                        <span key={tab} className={tab === file.name ? "active" : ""}>{tab}</span>
                    ))}
                </div>
                <pre className="pd-code">
                    {file.lines.map((line, i) => (
                        <span key={i} data-line={file.firstLine + i} className={getMarkClass(file.firstLine + i)}>{line}</span>
                    ))}
                </pre>
            </div>
            <div className="pd-chat">
                <div className="pd-chat-head">Your coding agent</div>
                <p>{prompt}</p>
                {logs.map((log, i) => (
                    <div key={log} className={`pd-log ${logsDone > i ? "done" : ""}`}>{log}</div>
                ))}
            </div>
        </div>
    );
}

/** Browser window showing a sample web page. */
export function DemoWindow({ url, children }: { url: string; children: ReactNode }) {
    return (
        <div className="pd-window">
            <div className="pd-bar">
                <div className="pd-dots"><i /><i /><i /></div>
                <div className="pd-url">{url}</div>
            </div>
            <div className="pd-app">{children}</div>
        </div>
    );
}

export function NoteSource({ children }: { children: ReactNode }) {
    return <div className="pd-note-source"><Code size={12} />{children}</div>;
}

export function PlayToggle({ playing, onToggle }: { playing: boolean; onToggle: () => void }) {
    return (
        <div className="pd-under">
            <button type="button" onClick={onToggle}>{playing ? "Pause" : "Play"}</button>
        </div>
    );
}
