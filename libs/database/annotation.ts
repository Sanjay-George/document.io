import { ObjectId } from "mongodb";
import { dbName, getClient, uri } from "./db_client";
import { AnchorMeta, Annotation, Reply } from "../models/annotation";
import { AnnotationFilters } from "../filters/annotation_filters";

const client = getClient();

export default class AnnotationDB {

    private db = client.db(dbName);
    private collection = this.db.collection('annotations');
    /** The same collection, typed for the reply fields so `$push` type-checks. */
    private replies = this.db.collection<Pick<Annotation, 'replies' | 'resolved'>>('annotations');

    constructor() {
        client.connect();
    }

    async insert(data: Annotation) {
        if (!this.validateData(data)) {
            throw new Error("Invalid data");
        }
        const result = await this.collection.insertOne({
            ...data,
            documentationId: new ObjectId(data.documentationId),
            created: new Date(),
            updated: new Date(),
        });
        return result.insertedId;
    }

    private validateData(data: Annotation) {
        if ((!data.title && !data.value) || !data.target || !data.url || !data.documentationId) {
            return false;
        }
        return true;
    }

    async get(id: string): Promise<Annotation> {
        const annotation = await this.collection
            .findOne({ _id: new ObjectId(id) });
        return this.mapToAnnotation(annotation);
    }

    async getAll(documentationId: string, filters?: AnnotationFilters): Promise<Annotation[]> {
        const query = { documentationId: new ObjectId(documentationId), ...filters };
        const annotatations = await this.collection.find(query).toArray();
        return annotatations.map(this.mapToAnnotation);
    }

    async update(id: string, data: Annotation) {
        if (!this.validateData(data)) {
            throw new Error("Invalid data");
        }
        const changes: Record<string, unknown> = {
            title: data.title ?? null,
            value: data.value,
            target: data.target,
            url: data.url,
            urlPattern: data.urlPattern ?? null,
            type: data.type,
            index: data.index,
            updated: new Date(),
        };
        // Only touch `anchor` when supplied, so updates to legacy notes (which
        // carry no anchor) don't overwrite it with null.
        if (data.anchor !== undefined) {
            changes.anchor = data.anchor;
        }
        if (data.anchorAsLastSeen !== undefined) {
            changes.anchorAsLastSeen = data.anchorAsLastSeen;
        }
        const result = await this.collection.updateOne(
            { _id: new ObjectId(id) },
            { $set: changes }
        );
        return result.modifiedCount > 0;
    }

    /** Store how the note's element looks now; leaves `updated` alone. */
    async setAnchorAsLastSeen(id: string, anchor: AnchorMeta) {
        const result = await this.collection.updateOne(
            { _id: new ObjectId(id) },
            { $set: { anchorAsLastSeen: anchor } }
        );
        return result.matchedCount > 0;
    }

    /** Append a reply; a reply reopens a resolved note. Null when the note doesn't exist. */
    async addReply(id: string, reply: Pick<Reply, 'text' | 'by' | 'client'>): Promise<Reply | null> {
        const saved: Reply = { ...reply, id: new ObjectId().toString(), created: new Date() };
        const result = await this.replies.updateOne(
            { _id: new ObjectId(id) },
            { $push: { replies: saved }, $set: { resolved: false } }
        );
        return result.matchedCount > 0 ? saved : null;
    }

    /** Change the text of your own reply; false when there is no such reply. */
    async updateReply(id: string, replyId: string, text: string) {
        const result = await this.replies.updateOne(
            { _id: new ObjectId(id), replies: { $elemMatch: { id: replyId, by: 'you' } } },
            { $set: { 'replies.$.text': text } }
        );
        return result.matchedCount > 0;
    }

    /** False when the note doesn't exist; a reply that's already gone is fine. */
    async deleteReply(id: string, replyId: string) {
        const result = await this.replies.updateOne(
            { _id: new ObjectId(id) },
            { $pull: { replies: { id: replyId } } }
        );
        return result.matchedCount > 0;
    }

    async setResolved(id: string, resolved: boolean) {
        const result = await this.collection.updateOne(
            { _id: new ObjectId(id) },
            { $set: { resolved } }
        );
        return result.matchedCount > 0;
    }

    async delete(id: string) {
        const result = await this.collection.deleteOne({ _id: new ObjectId(id) });
        return result.deletedCount > 0;
    }

    async deleteByDocumentationId(documentationId: string) {
        const result = await this.collection.deleteMany({ documentationId: new ObjectId(documentationId) });
        return result.deletedCount > 0;
    }

    private mapToAnnotation(data: any): Annotation {
        return {
            id: data._id.toString(),
            ...data,
        }
    }
}