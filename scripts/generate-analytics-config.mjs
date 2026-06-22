import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const outputDirectory = resolve(scriptDirectory, "..");
const outputPath = resolve(outputDirectory, "analytics-config.js");

const measurementId = process.env.GA4_MEASUREMENT_ID || "";
const openClawLeadUrl = process.env.OPENCLAW_LEAD_URL || "https://openclaw.paperclip.local";
const leadCaptureEndpoint = process.env.LEAD_CAPTURE_ENDPOINT || "";
const debugMode = String(process.env.ANALYTICS_DEBUG || "false").toLowerCase() === "true";

const fileContent = `window.ANALYTICS_CONFIG = Object.freeze({
    ga4MeasurementId: ${JSON.stringify(measurementId)},
    openClawLeadUrl: ${JSON.stringify(openClawLeadUrl)},
    leadCaptureEndpoint: ${JSON.stringify(leadCaptureEndpoint)},
    debugMode: ${debugMode}
});
`;

mkdirSync(outputDirectory, { recursive: true });
writeFileSync(outputPath, fileContent, "utf8");

if (!measurementId) {
    console.warn("analytics-config.js generated without GA4_MEASUREMENT_ID; tracking remains disabled.");
} else {
    console.log(`analytics-config.js generated with GA4 measurement id: ${measurementId}`);
}

if (!leadCaptureEndpoint) {
    console.warn("analytics-config.js generated without LEAD_CAPTURE_ENDPOINT; footer form only emits analytics event (no persistence).");
} else {
    console.log(`analytics-config.js generated with lead capture endpoint: ${leadCaptureEndpoint}`);
}
