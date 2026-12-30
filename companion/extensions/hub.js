// Runs only on the Hub (see manifest.json), so other sites can't tell the extension is installed.
document.documentElement.dataset.docioCompanion = "installed"; // read by ui/lib/companion.ts
