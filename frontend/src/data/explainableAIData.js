// Explainable AI (XAI) Dataset for Macroeconomic Predictions
// Incorporates SHAP (Shapley Additive exPlanations) and LIME (Local Interpretable Model-agnostic Explanations).
// Explicitly highlights: "SHAP/LIME explains model attribution, NOT economic causality."

export const XAI_DATA = {
  modelMetadata: {
    modelName: 'Macro-Ensemble Stacking (XGBoost + Bayesian VAR + LSTM)',
    targetVariable: 'Real GDP Growth Rate (% YoY, Q1 2026-27)',
    baseValue: 6.20, // Expected baseline value E[f(x)]
    predictedValue: 7.40,
    r2Score: 0.884,
    mae: 0.38,
    validationDate: 'September 2026 Run',
    disclaimer: 'SHAP values allocate prediction shares according to cooperative game theory. A high positive SHAP value indicates that the feature pushed the model output upward; it does NOT prove a causal transmission.'
  },

  globalFeatureImportance: [
    { feature: 'Central Govt Capital Outlay (Capex)', importance: 0.242, category: 'Fiscal', direction: 'Positive', description: 'Logistics, highway, and railway infrastructure expenditure.' },
    { feature: 'Commercial Bank Non-Food Credit Growth', importance: 0.186, category: 'Monetary', direction: 'Positive', description: 'Working capital and term loan disbursements to private enterprises.' },
    { feature: 'Brent Crude Oil Import Price ($/bbl)', importance: 0.154, category: 'External Shock', direction: 'Negative', description: 'Energy landing cost and trade balance pressure.' },
    { feature: 'High-Tech Services Export Velocity', importance: 0.128, category: 'External Sector', direction: 'Positive', description: 'GCC, cloud engineering, and professional business service billings.' },
    { feature: 'Monsoon Precipitation vs Normal (LPA)', importance: 0.098, category: 'Agricultural', direction: 'Positive', description: 'Kharif crop sowing acreage and rural reservoir levels.' },
    { feature: 'Manufacturing Capacity Utilization Rate', importance: 0.082, category: 'Real Output', direction: 'Positive', description: 'OBICUS survey of factory capacity utilization (>75%).' },
    { feature: 'US 10-Year Treasury Yield Spread', importance: 0.064, category: 'Global Financial', direction: 'Negative', description: 'Cross-border risk sentiment and emerging market capital flow pressure.' },
    { feature: 'Gross GST Monthly Collections', importance: 0.046, category: 'Consumption', direction: 'Positive', description: 'Formal inter-state commerce volume and compliance velocity.' }
  ],

  shapWaterfall: [
    { step: 0, feature: 'Base Value E[f(x)]', contribution: 6.20, cumulative: 6.20, type: 'base' },
    { step: 1, feature: 'Public Capital Expenditure Surge', contribution: +0.48, cumulative: 6.68, type: 'positive', value: '₹11.1 Lakh Cr Outlay' },
    { step: 2, feature: 'Services & GCC Export Resilience', contribution: +0.36, cumulative: 7.04, type: 'positive', value: '+12.4% YoY Growth' },
    { step: 3, feature: 'Commercial Bank Credit Expansion', contribution: +0.31, cumulative: 7.35, type: 'positive', value: '+15.2% YoY Growth' },
    { step: 4, feature: 'Above-Normal Kharif Sowing & Rainfall', contribution: +0.18, cumulative: 7.53, type: 'positive', value: '+2.0% above LPA' },
    { step: 5, feature: 'Global Trade Slowdown in Merchandise', contribution: -0.09, cumulative: 7.44, type: 'negative', value: 'EU/US Demand Stagnation' },
    { step: 6, feature: 'Private Capex Hesitancy in Non-Infra', contribution: -0.04, cumulative: 7.40, type: 'negative', value: 'Capacity Utilization ~76%' },
    { step: 7, feature: 'Final Forecast Output f(x)', contribution: 0, cumulative: 7.40, type: 'final' }
  ],

  limeLocalExplanation: {
    description: 'Local linear surrogate model built around current macroeconomic feature space (radius ε = 0.15 standard deviations).',
    rules: [
      { rule: 'Public Capex > ₹10.5 Lakh Cr', weight: +0.44, status: 'Active (Supports Growth)' },
      { rule: 'Brent Crude < $80.00 / bbl', weight: +0.28, status: 'Active (Supports Growth)' },
      { rule: 'CPI Inflation < 4.5%', weight: +0.22, status: 'Active (Supports Real Wages)' },
      { rule: 'Merchandise Exports YoY < 3.0%', weight: -0.12, status: 'Active (Dampens Growth)' }
    ]
  },

  modelLimitations: [
    { title: 'Attribution vs Causation', detail: 'SHAP computes mathematical attributions within the trained decision trees. If two variables are highly collinear (e.g. GST collections and electricity demand), the algorithm arbitrarily splits credit between them.' },
    { title: 'Structural Breaks', detail: 'Models trained on historical data may falter during unprecedented regime shifts (such as sudden pandemic lockdowns or historic geopolitical trade embargoes).' },
    { title: 'Informal Sector Blindspot', detail: 'High-frequency economic indicators primarily capture formal listed corporate activity and tax receipts, potentially under-representing informal rural household microenterprises.' }
  ]
};
