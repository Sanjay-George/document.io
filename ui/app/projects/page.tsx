"use client";

import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { useProjects } from "@/data_access/swr/projects";
import List from "./components/List";
import Form from "./components/Form";
import { HubModal, Button, EmptyState, SearchInput, Spinner } from "@/components/hub";

type Sort = "newest" | "name";

export default function ProjectsHub() {
    const { data, isLoading } = useProjects();
    const [sort, setSort] = useState<Sort>("newest");
    const [search, setSearch] = useState("");
    const [modalOpen, setModalOpen] = useState(false);
    const [editId, setEditId] = useState<string | null>(null);

    const projects: any[] = data || [];
    const countAll = projects.length;

    const visible = useMemo(() => {
        const q = search.trim().toLowerCase();
        return projects
            .filter((p) => [p.title, p.description].some((text) => (text || "").toLowerCase().includes(q)))
            .sort((a, b) =>
                sort === "name"
                    ? (a.title || "").localeCompare(b.title || "")
                    : (b.created || "").localeCompare(a.created || "")
            );
    }, [projects, search, sort]);

    const openNew = () => {
        setEditId(null);
        setModalOpen(true);
    };
    const openEdit = (id: string) => {
        setEditId(id);
        setModalOpen(true);
    };

    return (
        <div className="hub-container">
            {/* masthead */}
            <div className="hub-masthead">
                <div>
                    <h1 className="hub-h1">Projects</h1>
                    <p className="hub-lead">Each project holds the guides for one app or website.</p>
                </div>
                <Button variant="primary" icon={<Plus size={16} strokeWidth={2.2} />} onClick={openNew}>
                    New project
                </Button>
            </div>

            {countAll > 0 && (
                <div className="hub-controls">
                    <span className="hub-count">
                        {search.trim() && `${visible.length} of `}
                        {countAll} {countAll === 1 ? "project" : "projects"}
                    </span>
                    <div className="hub-tools">
                        <select
                            className="hub-sort"
                            value={sort}
                            onChange={(e) => setSort(e.target.value as Sort)}
                            aria-label="Sort projects"
                        >
                            <option value="newest">Newest first</option>
                            <option value="name">Name A–Z</option>
                        </select>
                        <SearchInput value={search} onChange={setSearch} label="Search projects" />
                    </div>
                </div>
            )}

            {isLoading ? (
                <Spinner />
            ) : countAll === 0 ? (
                <EmptyState
                    title="Nothing documented yet"
                    body="A project holds related guides. Create one to start documenting a workflow at its source."
                    action={
                        <Button variant="primary" onClick={openNew}>
                            New project
                        </Button>
                    }
                />
            ) : visible.length === 0 ? (
                <EmptyState showIcon={false} title="No matching projects" body="Try a different search." />
            ) : (
                <List projects={visible} onEdit={openEdit} />
            )}

            <HubModal open={modalOpen} onClose={() => setModalOpen(false)}>
                <Form projectId={editId} onClose={() => setModalOpen(false)} />
            </HubModal>
        </div>
    );
}
