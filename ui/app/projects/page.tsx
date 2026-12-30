"use client";

import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { useProjects } from "@/data_access/swr/projects";
import List from "./components/List";
import Form from "./components/Form";
import { HubModal, Button, EmptyState, SearchInput, Spinner } from "@/components/hub";
import { matchesSearch } from "@/lib/utils";

type Sort = "newest" | "name";

export default function ProjectsHub() {
    const { data, isLoading, error } = useProjects();
    const [sort, setSort] = useState<Sort>("newest");
    const [search, setSearch] = useState("");
    const [modalOpen, setModalOpen] = useState(false);
    const [editId, setEditId] = useState<string | null>(null);

    const projects: any[] = data || [];
    const countAll = projects.length;

    const visible = useMemo(
        () =>
            projects
                .filter((p) => matchesSearch(search, p.title, p.description))
                .sort((a, b) =>
                    sort === "name"
                        ? (a.title || "").localeCompare(b.title || "")
                        : (b.created || "").localeCompare(a.created || "")
                ),
        [projects, search, sort]
    );

    const openNew = () => {
        setEditId(null);
        setModalOpen(true);
    };
    const openEdit = (id: string) => {
        setEditId(id);
        setModalOpen(true);
    };

    const renderProjects = () => {
        if (error && !data) {
            return (
                <EmptyState
                    showIcon={false}
                    title="Can't reach the API"
                    body="Check that it's running and that its CORS_ORIGINS setting allows this address."
                />
            );
        }
        if (isLoading) return <Spinner />;
        if (countAll === 0) {
            return (
                <EmptyState
                    title="Nothing documented yet"
                    body="A project holds related documentation. Create one to start documenting a workflow at its source."
                    action={
                        <Button variant="primary" onClick={openNew}>
                            New project
                        </Button>
                    }
                />
            );
        }
        if (visible.length === 0) {
            return <EmptyState showIcon={false} title="No matching projects" body="Try a different search." />;
        }
        return <List projects={visible} onEdit={openEdit} />;
    };

    return (
        <div className="hub-container">
            {/* masthead */}
            <div className="hub-masthead">
                <div>
                    <h1 className="hub-h1">Projects</h1>
                    <p className="hub-lead">Each project holds the documentation for one app or website.</p>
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

            {renderProjects()}

            <HubModal open={modalOpen} onClose={() => setModalOpen(false)}>
                <Form projectId={editId} onClose={() => setModalOpen(false)} />
            </HubModal>
        </div>
    );
}
