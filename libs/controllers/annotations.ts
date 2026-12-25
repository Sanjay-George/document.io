import express from "express";
import { AnchorMeta, Annotation, Reply } from "../models/annotation";
import AnnotationDB from "../database/annotation";

const annotationDB = new AnnotationDB();
const router = express.Router();


/**
 * Gets an annotation by ID
 * @param {string} req.params.id - The ID of the annotation to retrieve
 * @returns {Page} The annotation with the specified ID
 * @throws {Error} Throws an error if the annotation could not be retrieved
 */
router.get("/:id", async (req, res) => {
    try {
        const id = req.params.id;
        const annotation = await annotationDB.get(id);
        res.send(JSON.stringify(annotation));
    }
    catch (ex) {
        console.error(ex);
        res.sendStatus(500);
    }
});


/**
 * Inserts a new annotation
 * @param {Page} req.body - The annotation to insert
 * @returns {string} The ID of the inserted annotation
 */
router.post("/", async (req, res) => {
    try {
        const annotation = req.body as Annotation;
        if (!validateData(annotation)) {
            res.sendStatus(400);
            return;
        }
        const id = await annotationDB.insert(annotation);
        res.send(id);
    }
    catch (ex) {
        console.error(ex);
        res.sendStatus(500);
    }
});

const validateData = (data: Annotation) => {
    if (!data.value || !data.target || !data.url || !data.documentationId) {
        return false;
    }
    return true;
}


/**
 * Updates an annotation
 * @param {string} req.params.id - The ID of the annotation to update
 * @param {Annotation} req.body - The updated annotation
 * @returns {boolean} True if the annotation was updated, false otherwise
 */
router.put("/:id", async (req, res) => {
    try {
        const id = req.params.id;
        const annotation = req.body as Annotation;
        if (!validateData(annotation)) {
            res.sendStatus(400);
            return;
        }
        const result = await annotationDB.update(id, annotation);
        res.send(result);
    }
    catch (ex) {
        console.error(ex);
        res.sendStatus(500);
    }
});


/**
 * Updates multiple annotations
 * @param {Annotation[]} req.body - The annotations to update
 * @returns {boolean[]} An array of booleans indicating whether each annotation was updated
 */
router.put("/", async (req, res) => {
    try {
        const annotations = req.body as Annotation[];
        if (!annotations || annotations.length === 0) {
            res.sendStatus(400);
            return;
        }
        const resultArr = []
        for (const annotation of annotations) {
            if (!validateData(annotation)) {
                res.sendStatus(400);
                continue;
            }
            resultArr.push(await annotationDB.update(annotation.id, annotation));
        }
        res.send(resultArr);
    }
    catch (ex) {
        console.error(ex);
        res.sendStatus(500);
    }
});

/**
 * Stores the fingerprint the companion saw at a note's last sure placement
 * @param {string} req.params.id - The ID of the annotation
 * @param {AnchorMeta} req.body - The fingerprint
 * @returns {boolean} True if the annotation exists
 */
router.put("/:id/anchor-as-last-seen", async (req, res) => {
    try {
        const anchor = req.body as AnchorMeta;
        if (!anchor?.selector || !anchor.tag) {
            res.sendStatus(400);
            return;
        }
        res.send(await annotationDB.setAnchorAsLastSeen(req.params.id, anchor));
    }
    catch (ex) {
        console.error(ex);
        res.sendStatus(500);
    }
});

/**
 * Adds a reply to an annotation
 * @param {string} req.params.id - The ID of the annotation
 * @param {Reply} req.body - text, by ('you' or 'agent') and, for an agent, its client name
 * @returns {Reply} The saved reply
 */
router.post("/:id/replies", async (req, res) => {
    try {
        const { text, by, client } = req.body as Reply;
        if (!text?.trim() || (by !== "you" && by !== "agent")) {
            res.sendStatus(400);
            return;
        }
        const reply = await annotationDB.addReply(req.params.id, { text: text.trim(), by, client });
        if (!reply) {
            res.sendStatus(404);
            return;
        }
        res.send(reply);
    }
    catch (ex) {
        console.error(ex);
        res.sendStatus(500);
    }
});

/**
 * Edits one of your own replies
 * @param {string} req.params.id - The ID of the annotation
 * @param {string} req.params.replyId - The ID of the reply; an agent's reply can't be edited
 * @param {string} req.body.text
 * @returns {boolean} True if the reply was saved
 */
router.put("/:id/replies/:replyId", async (req, res) => {
    try {
        const { text } = req.body;
        if (typeof text !== "string" || !text.trim()) {
            res.sendStatus(400);
            return;
        }
        if (!await annotationDB.updateReply(req.params.id, req.params.replyId, text.trim())) {
            res.sendStatus(404);
            return;
        }
        res.send(true);
    }
    catch (ex) {
        console.error(ex);
        res.sendStatus(500);
    }
});

/**
 * Deletes a reply, yours or an agent's
 * @param {string} req.params.id - The ID of the annotation
 * @param {string} req.params.replyId - The ID of the reply
 * @returns {boolean} True if the reply is gone
 */
router.delete("/:id/replies/:replyId", async (req, res) => {
    try {
        if (!await annotationDB.deleteReply(req.params.id, req.params.replyId)) {
            res.sendStatus(404);
            return;
        }
        res.send(true);
    }
    catch (ex) {
        console.error(ex);
        res.sendStatus(500);
    }
});

/**
 * Resolves or reopens an annotation's replies
 * @param {string} req.params.id - The ID of the annotation
 * @param {boolean} req.body.resolved
 * @returns {boolean} True if the annotation exists
 */
router.put("/:id/resolved", async (req, res) => {
    try {
        const { resolved } = req.body;
        if (typeof resolved !== "boolean") {
            res.sendStatus(400);
            return;
        }
        res.send(await annotationDB.setResolved(req.params.id, resolved));
    }
    catch (ex) {
        console.error(ex);
        res.sendStatus(500);
    }
});

/**
 * Deletes a annotation
 * @param {string} req.params.id - The ID of the annotation to delete
 * @returns {boolean} True if the annotation was deleted, false otherwise
 */
router.delete("/:id", async (req, res) => {
    try {
        const id = req.params.id;
        const result = await annotationDB.delete(id);
        res.send(result);
    }
    catch (ex) {
        console.error(ex);
        res.sendStatus(500);
    }
});


export default router;