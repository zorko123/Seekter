"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const detector_1 = require("./detector");
const app = (0, express_1.default)();
app.use(express_1.default.json());
const PORT = Number(process.env.PORT) || 4000;
app.get('/health', (_req, res) => {
    res.json({ ok: true });
});
app.post('/detect', async (req, res) => {
    const url = req.body?.url;
    if (!url || typeof url !== 'string') {
        return res.status(400).json({ error: 'Missing or invalid url' });
    }
    try {
        const result = await (0, detector_1.runPlaywrightDetection)(url);
        res.json(result);
    }
    catch (err) {
        console.error('[Worker] Detection error:', err);
        res.status(500).json({ error: 'Detection failed' });
    }
});
app.listen(PORT, () => {
    console.log(`Tech detection worker listening on port ${PORT}`);
});
