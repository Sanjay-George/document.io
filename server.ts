import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import projectRouter from "./libs/controllers/projects";
import documentationRouter from "./libs/controllers/documentations";
import annotationRouter from "./libs/controllers/annotations";

dotenv.config();

const port = Number(process.env.PORT) || 5000;
// Nothing asks for a login, so only this machine may connect.
const host = process.env.LISTEN_HOST || "127.0.0.1";
const app = express();
app.use(express.json());

// Browsers may call the API only from the Hub; the extension and MCP server don't need CORS.
const allowedOrigins = process.env.CORS_ORIGINS || "http://localhost:3000,http://127.0.0.1:3000";
app.use(cors({ origin: allowedOrigins.split(",") }));

// Routes
app.use('/projects', projectRouter);
app.use('/documentations', documentationRouter);
app.use('/annotations', annotationRouter);


app.listen(port, host, () => {
    console.log(`Node server listening on port: ${port}`);
}).on('error', (err) => {
    console.error(`Could not listen on port ${port}:`, err.message);
    process.exit(1);
});


// handle unhandled promise rejections
process.on('unhandledRejection', async (err: any) => {
    console.error('Unhandled Rejection', err);
});

// handle uncaught exceptionss
process.on('uncaughtException', async (err: any) => {
    console.error('Uncaught Exception', err);
});