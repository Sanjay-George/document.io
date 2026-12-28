"use client";

import { MousePointer2 } from "lucide-react";
import { DemoEditor, DemoWindow, TypedText } from "./DemoParts";
import { useScenes } from "./useScenes";
import { workflows } from "./workflows";
import "./workflow-demo.css";

/** Looping demo: someone pins a note on a web page, then an agent acts on it or it waits for their return. */
export default function WorkflowDemo({ name }: { name: keyof typeof workflows }) {
    const { label, url, sceneMs, app, note, secondsPerWord, agent } = workflows[name];
    const { ref, scene, playing, togglePlaying } = useScenes(sceneMs, sceneMs.length - 1);

    const away = !agent && scene === 3;
    const noteOpen = scene >= 1 && (agent || scene < 3 || scene > 4);
    const state = [
        scene === 0 && "picking",
        scene >= 1 && !away && "picked",
        scene >= 2 && !away && "saved",
        scene >= 4 && "done",
        away && "away",
    ].filter(Boolean).join(" ");
    const file = agent && (scene >= 4 ? agent.after : agent.before);

    return (
        <div>
            <div ref={ref} role="img" aria-label={label} className={`wd wd-${name} ${state}`}>
                <DemoWindow url={url}>
                    <div className="wd-page">{app}</div>
                    <div className={`pd-note ${noteOpen ? "open" : ""}`}>
                        <div className="pd-note-title">
                            <i>1</i>
                            <TypedText text={note.title} typing={scene === 1} secondsPerWord={secondsPerWord} />
                        </div>
                        {note.body && (
                            <p>
                                <TypedText
                                    text={note.body}
                                    typing={scene === 1}
                                    secondsPerWord={secondsPerWord}
                                    wordsBefore={note.title.split(" ").length}
                                />
                            </p>
                        )}
                        {scene <= 1 && <div className="wd-save"><span>Save</span></div>}
                        {agent && scene >= 5 && <div className="wd-reply"><b>Your coding agent</b>{agent.reply}</div>}
                    </div>
                    {!agent && <div className="wd-later">Three weeks later</div>}
                    <MousePointer2 className="wd-cursor" size={22} />
                </DemoWindow>

                {agent && file && (
                    <DemoEditor
                        tabs={[...new Set([agent.before.name, agent.after.name])]}
                        file={file}
                        prompt={<TypedText text={agent.prompt} typing={scene === 2} secondsPerWord={0.2} />}
                        logs={agent.logs}
                        logsDone={scene - 2}
                    />
                )}
            </div>

            <div className="pd-under">
                <span></span>
                <button type="button" onClick={togglePlaying}>{playing ? "Pause" : "Play"}</button>
            </div>
        </div>
    );
}
