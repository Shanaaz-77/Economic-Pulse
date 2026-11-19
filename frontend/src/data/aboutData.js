// About Economic Pulse: Mission, Architecture, Data Transparency & Team Dataset
// Explicitly documents non-partisan charter, data provenance, and epistemic boundaries.

export const ABOUT_DATA = {
  identity: {
    appName: 'ECONOMIC PULSE',
    tagline: 'Understand the Economy. Question the Claims. Explore the Trade-offs.',
    charter: 'Neutral, evidence-driven, non-partisan macroeconomic intelligence and economic literacy platform.',
    established: '2026',
    edition: 'Research & Public Intelligence Edition'
  },

  mission: {
    visionStatement: 'To make macroeconomic intelligence clear, rigorous, transparent, and accessible to every citizen, researcher, journalist, and policymaker without political bias or simplistic soundbites.',
    problemStatement: 'Public economic discourse is frequently distorted by selective cherry-picking of data, confusing correlation with causation, mistaking nominal price growth for real wealth, and assigning simplistic partisan scores to complex macroeconomic cycles. Citizens and decision-makers lack an integrated, intuitive, and transparent sandbox to explore structural relationships, policy transmission mechanisms, and economic trade-offs.',
    coreObjectives: [
      'Empower public literacy by explaining how macroeconomic indicators directly impact everyday living costs, job creation, and purchasing power.',
      'Provide empirical transparency by tracing every indicator back to official statistical releases (MoSPI, RBI, SEBI, Ministry of Finance).',
      'Demystify policy trade-offs through interactive scenario simulations, demonstrating that every economic intervention involves opportunity costs.',
      'Uphold strict editorial and analytical neutrality — never promoting political parties, never declaring policies absolute best or worst, and always highlighting model uncertainties.'
    ]
  },

  principles: [
    {
      title: 'Radical Provenance & Transparency',
      description: 'Every metric must state its primary source, reference period, publication date, base year, and revision status. Where synthetic or benchmark data is utilized, it must be explicitly labeled.'
    },
    {
      title: 'Correlation vs. Causation Guardrails',
      description: 'Two indicators moving together does not imply that one causes the other. We strictly distinguish between statistical correlation, economic association, empirical causality, and theoretical models.'
    },
    {
      title: 'Uncertainty & Confidence Intervals',
      description: 'Economic forecasts are conditional predictions based on specified assumptions, not deterministic guarantees. We visibly display confidence intervals and model limitations on all predictive interfaces.'
    },
    {
      title: 'Trade-off Centric Analysis',
      description: 'There are no free lunches in macroeconomics. Higher interest rates cool inflation but raise borrowing costs; currency depreciation boosts exports but inflates fuel bills. We systematically showcase both sides of every policy choice.'
    }
  ],

  technologyStack: [
    { layer: 'Frontend Architecture', tech: 'React 18 + Vite', note: 'Fast, modular single-page application with responsive routing.' },
    { layer: 'Visual Design System', tech: 'Tailwind CSS + Glassmorphism', note: 'Strict olive-green, warm off-white, and charcoal palette inspired by modern iOS UI.' },
    { layer: 'Iconography & Visual Assets', tech: 'Lucide React Icons', note: 'Clean, professional vector icons with consistent line-weights.' },
    { layer: 'Data Visualisation', tech: 'Recharts (SVG Responsive Charts)', note: 'Interactive line, area, bar, and scatter charts with smooth tooltips.' },
    { layer: 'Geographical Intelligence', tech: 'Interactive SVG Vector Heatmap', note: 'Custom precision vector map of India with state-level choropleth rendering.' },
    { layer: 'Planned Backend', tech: 'Python + FastAPI + PostgreSQL', note: 'High-performance asynchronous API layer with TimescaleDB time-series storage.' },
    { layer: 'Analytics & Machine Learning', tech: 'Scikit-learn, XGBoost, PyTorch, SHAP', note: 'Multi-target macroeconomic forecasting and cooperative game-theoretic feature attribution.' }
  ],

  dataSources: [
    { name: 'Ministry of Statistics & Programme Implementation (MoSPI / NSO)', coverage: 'National Accounts (Real/Nominal GDP, GVA), CPI Combined Inflation, Index of Industrial Production (IIP), Annual Survey of Industries (ASI), PLFS Labour Surveys.' },
    { name: 'Reserve Bank of India (RBI)', coverage: 'Database on Indian Economy (DBIE), Weekly Statistical Supplement, Monetary Policy Committee Resolutions, Balance of Payments (BoP), External Debt, Weighted Average Call Money Rates.' },
    { name: 'Office of Economic Adviser, DPIIT', coverage: 'Wholesale Price Index (WPI), Eight Core Industries Index, Foreign Direct Investment (FDI) equity inflow statistics.' },
    { name: 'Ministry of Finance & CGA', coverage: 'Union Budget Documents, Monthly Controller General of Accounts (CGA) fiscal deficit and capital expenditure releases, Economic Survey.' },
    { name: 'Financial Benchmark India Pvt Ltd (FBIL)', coverage: 'USD/INR, EUR/INR, GBP/INR daily reference spot rates, Mumbai Interbank Outright Rate (MIBOR), Treasury bill benchmarks.' },
    { name: 'SEBI & Stock Exchanges (NSE / BSE)', coverage: 'NIFTY 50, BSE SENSEX, NIFTY Bank, Market Capitalization, PE/PB ratios, Foreign Portfolio Investor (FPI) gross trading flows.' }
  ],

  limitations: [
    { title: 'Time Lags in National Accounts', detail: 'Official GDP figures are published on a quarterly basis with a 2-month lag (e.g., Q1 April–June data is released on August 31st), requiring nowcasting techniques for real-time tracking.' },
    { title: 'Informal Sector Measurement', detail: 'India’s large informal economy is measured with lower frequency and greater error variance than formal corporate accounts, creating potential gaps during sudden macro shocks.' },
    { title: 'Revision Cycles', detail: 'Preliminary economic estimates undergo multiple planned revisions (1st Revised, 2nd Revised, Final) over a 3-year horizon as more complete corporate and tax data is audited.' },
    { title: 'Epistemic Limits of ML', detail: 'Machine learning algorithms capture historical correlations; structural regime shifts or geopolitical black swan events can violate the stationarity assumptions of predictive models.' }
  ],

  team: [
    { role: 'Macroeconomic Research & Lead Architect', name: 'Economic Pulse Research Group', bio: 'Economists and quantitative systems architects specializing in applied time-series econometrics, public finance, and interactive literacy.' },
    { role: 'Frontend & UI/UX Engineering', name: 'UI/UX & React Systems Group', bio: 'Interface designers and React developers dedicated to evidence-based financial intelligence and high-clarity data communication.' }
  ]
};
