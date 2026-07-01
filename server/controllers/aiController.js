import { asyncHandler } from '../middleware/error.js';
import { forecastProduct } from '../services/ai/forecast.js';
import { reorderSuggestions } from '../services/ai/reorderSuggestions.js';
import { detectAnomalies } from '../services/ai/anomalyDetection.js';
import { askAssistant } from '../services/ai/assistant.js';

// GET /api/ai/forecast/:productId
export const getForecast = asyncHandler(async (req, res) => {
  const result = await forecastProduct(req.params.productId);
  res.json(result);
});

// GET /api/ai/reorder-suggestions
export const getReorderSuggestions = asyncHandler(async (req, res) => {
  const suggestions = await reorderSuggestions();
  res.json(suggestions);
});

// GET /api/ai/anomalies
export const getAnomalies = asyncHandler(async (req, res) => {
  const anomalies = await detectAnomalies();
  res.json(anomalies);
});

// POST /api/ai/assistant/query  { question }
export const assistantQuery = asyncHandler(async (req, res) => {
  const { question } = req.body;
  const result = await askAssistant(question);
  res.json(result);
});
