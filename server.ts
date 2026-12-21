import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import projectRouter from "./libs/controllers/projects";
import documentationRouter from "./libs/controllers/documentations";
import annotationRouter from "./libs/controllers/annotations";

dotenv.config();

const port = process.env.PORT || 5000;
const app = express();
app.use(express.json());

// TODO: restrict origins (docs/security-hardening.md, Phase 1)
app.use(cors());

// Routes
app.use('/projects', projectRouter);
app.use('/documentations', documentationRouter);
app.use('/annotations', annotationRouter);


app.listen(port, () => {
    console.log(`Node server listening on port: ${port}`);
});


// handle unhandled promise rejections
process.on('unhandledRejection', async (err: any) => {
    console.error('Unhandled Rejection', err);
});

// handle uncaught exceptionss
process.on('uncaughtException', async (err: any) => {
    console.error('Uncaught Exception', err);
});