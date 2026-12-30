"use client";

import { use, useState } from "react";
import { Plus, Download } from "lucide-react";
import { useProject } from "@/data_access/swr/projects";
import { useDocumentations } from "@/data_access/swr/documentations";
import List from "./components/List";
import Form from "./components/Form";
import ImportForm from "./components/ImportForm";
import {
    HubModal,
    ModalHeader,
    Breadcrumb,
    Button,
    SearchInput,
    EmptyState,
    Spinner,
    MeatballMenu,
} from "@/components/hub";
import { useCompanionInstalled } from "@/lib/companion";
import { COMPANION_URL, matchesSearch } from "@/lib/utils";

const slugify = (n?: string) =>
    (n || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export default function ProjectDetails({ params }: { params: Promise<{ id: string }> }) {
    const projectId = use(params)?.id;
    const { data: project, isLoading: projectLoading } = useProject(projectId as any);
    const { data: docs, isLoading: docsLoading, error: docsError } = useDocumentations(projectId as any);

    const companionInstalled = useCompanionInstalled();

    const [modalOpen, setModalOpen] = useState(false);
    const [editDocId, setEditDocId] = useState<string | null>(null);
    const [importOpen, setImportOpen] = useState(false);
    const [search, setSearch] = useState("");

    const openNewDoc = () => {
        setEditDocId(null);
        setModalOpen(true);
    };
    const openEditDoc = (id: string) => {
        setEditDocId(id);
        setModalOpen(true);
    };
    const closeModal = () => setModalOpen(false);

    if (projectLoading) {
        return (
            <div className="hub-container hub-container--detail">
                <Spinner />
            </div>
        );
    }

    const list: any[] = docs || [];
    const visible = list.filter((doc) => matchesSearch(search, doc.title, doc.url));

    const renderDocumentations = () => {
        if (docsError && !docs) {
            return (
                <EmptyState
                    variant="detail"
                    showIcon={false}
                    title="Can't reach the API"
                    body="Check that it's running and that its CORS_ORIGINS setting allows this address."
                />
            );
        }
        if (docsLoading) return <Spinner />;
        if (list.length === 0) {
            return (
                <EmptyState
                    variant="detail"
                    title="No documentation yet"
                    body="Each documentation points at a real URL. Add one, then open it to annotate the live page."
                    action={
                        <Button variant="dark" onClick={openNewDoc}>
                            Add documentation
                        </Button>
                    }
                />
            );
        }
        if (visible.length === 0) {
            return (
                <EmptyState variant="detail" showIcon={false} title="No matching documentation" body="Try a different search." />
            );
        }
        return <List projectId={projectId} documentations={visible} onEdit={openEditDoc} />;
    };

    return (
        <div className="hub-container hub-container--detail">
            <Breadcrumb
                items={[
                    { label: "projects", href: "/projects" },
                    { label: slugify(project?.title), current: true },
                ]}
            />

            {/* header */}
            <div className="hub-detail-head">
                <div style={{ minWidth: 0 }}>
                    <h1 className="hub-detail-h1">{project?.title}</h1>
                    {project?.description && <p className="hub-detail-lead">{project.description}</p>}
                </div>
                <div className="hub-detail-actions">
                    <Button variant="primary" icon={<Plus size={16} strokeWidth={2.2} />} onClick={openNewDoc}>
                        Add documentation
                    </Button>
                    <MeatballMenu
                        items={[
                            {
                                label: "Import",
                                icon: <Download size={15} />,
                                onClick: () => setImportOpen(true),
                            },
                        ]}
                    />
                </div>
            </div>

            {companionInstalled === false && list.length > 0 && (
                <p className="hub-companion-hint">
                    <a href={COMPANION_URL} target="_blank" rel="noopener noreferrer">Install the companion</a> to see
                    notes on the page. Already installed? Reload this tab.
                </p>
            )}

            {list.length > 0 && (
                <div className="hub-controls">
                    <span className="hub-count">
                        {search.trim() && `${visible.length} of `}
                        {list.length} {list.length === 1 ? "documentation" : "documentations"}
                    </span>
                    <SearchInput value={search} onChange={setSearch} label="Search documentation" />
                </div>
            )}

            {renderDocumentations()}

            {/* composer */}
            <HubModal open={modalOpen} onClose={closeModal}>
                <Form projectId={projectId} documentationId={editDocId} onClose={closeModal} />
            </HubModal>

            {/* import */}
            <HubModal open={importOpen} onClose={() => setImportOpen(false)}>
                <ModalHeader title="Import data" onClose={() => setImportOpen(false)} />
                <div className="hub-modal-body">
                    <ImportForm documentationId={projectId} postSubmit={() => setImportOpen(false)} />
                </div>
            </HubModal>
        </div>
    );
}
