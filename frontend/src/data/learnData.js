// Economic Literacy, Concepts, Case Studies & Interactive Quiz Dataset
// Designed to build economic literacy for citizens, students, journalists, and researchers.

export const LEARN_DATA = {
  concepts: [
    {
      id: 'repo-rate',
      title: 'What is the Policy Repo Rate?',
      tag: 'Monetary Policy',
      difficulty: 'Beginner',
      summary: 'The benchmark interest rate at which the Reserve Bank of India lends short-term money to commercial banks against government securities.',
      fullExplanation: 'When the RBI increases the repo rate, borrowing becomes more expensive for commercial banks. Banks pass this higher cost on to consumers and businesses by raising interest rates on home loans, car loans, and business working capital. This slows down borrowing and spending, helping cool down inflation. Conversely, cutting the repo rate stimulates borrowing and boosts economic activity.',
      keyTakeaway: 'Repo Rate ↑ → Borrowing Costs ↑ → Consumer Spending ↓ → Inflation Cools ↓',
      realWorldExample: 'When home loan floating interest rates moved from 6.8% to 9.0% following RBI repo rate hikes between 2022 and 2023, monthly EMIs on a ₹50 Lakh loan increased by approximately ₹7,000.'
    },
    {
      id: 'cpi-vs-wpi',
      title: 'CPI vs. WPI: Why Does Inflation Feel Different?',
      tag: 'Prices & Cost of Living',
      difficulty: 'Beginner',
      summary: 'CPI tracks the price of goods and services bought by individual households, while WPI tracks bulk wholesale transactions between businesses.',
      fullExplanation: 'CPI includes services like school fees, doctor visits, house rent, and cinema tickets, and assigns a huge 45.86% weight to food. WPI completely excludes services and gives manufactured industrial goods a 64.2% weight. Therefore, when vegetable prices surge, household CPI jumps immediately while factory WPI may remain almost unchanged.',
      keyTakeaway: 'CPI = What households actually pay for food, rent & services. WPI = What factories pay for bulk commodities & metals.',
      realWorldExample: 'In mid-2023, tomato prices surged 300%. CPI headline inflation spiked to 7.4% while WPI remained in negative territory (-1.3%) because wholesale fuel and chemicals were declining globally.'
    },
    {
      id: 'real-vs-nominal',
      title: 'Real GDP vs. Nominal GDP: Stripping Out the Price Illusion',
      tag: 'National Output',
      difficulty: 'Intermediate',
      summary: 'Nominal GDP measures economic output at current prices; Real GDP strips out the effect of inflation to measure actual physical production volume.',
      fullExplanation: 'Imagine an economy that produces 100 bags of wheat sold at ₹10 each in Year 1 (Nominal GDP = ₹1,000). In Year 2, it still produces only 100 bags of wheat, but severe inflation pushes the price to ₹15 each (Nominal GDP = ₹1,500). The economy did NOT grow in physical terms, but Nominal GDP jumped 50%. Real GDP holds prices fixed at a "base year" to reveal the true increase in physical goods and services created.',
      keyTakeaway: 'Nominal GDP = Output × Current Prices. Real GDP = Output × Constant Base Year Prices (Pure Volume Growth).',
      realWorldExample: 'India’s Nominal GDP grew ~10.5% in FY25, but after subtracting ~3.5% inflation (the GDP deflator), Real physical GDP growth was ~7.0%.'
    },
    {
      id: 'fiscal-deficit',
      title: 'Is Government Debt Always Bad? Understanding the Fiscal Deficit',
      tag: 'Fiscal Policy',
      difficulty: 'Intermediate',
      summary: 'The difference between total government spending and non-debt revenues. It represents how much the government must borrow in a year.',
      fullExplanation: 'Borrowing is not inherently harmful; what matters is the quality of the spending. If the government borrows to build high-speed expressways, solar grids, ports, and universities (Capital Expenditure), those assets increase long-term productivity and generate future tax revenues to easily repay the debt. If borrowing is used purely to pay salaries, subsidies, and administrative costs (Revenue Expenditure), it creates a dangerous debt trap.',
      keyTakeaway: 'Borrowing for durable capital infrastructure (Capex) = Good debt. Borrowing for consumption = Risky debt.',
      realWorldExample: 'Between 2020 and 2026, the central government expanded its annual Capex outlay from ₹4.1 Lakh Cr to over ₹11 Lakh Cr, deliberately prioritizing highways and railways over consumption subsidies.'
    },
    {
      id: 'twin-deficits',
      title: 'The Twin Deficits: Fiscal Deficit & Current Account Deficit',
      tag: 'Macro Fragility',
      difficulty: 'Advanced',
      summary: 'When a nation simultaneously experiences a large government budget deficit and a substantial foreign trade current account deficit.',
      fullExplanation: 'When domestic government borrowing exceeds national private savings, the shortfall must be financed from foreign capital inflows. If the government borrows heavily while imports also far outstrip exports, the currency becomes extremely vulnerable to sudden external shocks or global interest rate spikes.',
      keyTakeaway: 'Fiscal Deficit (Internal borrowing) + Current Account Deficit (External trade shortfall) = Macro Vulnerability.',
      realWorldExample: 'During the 1991 Balance of Payments crisis and 2013 Taper Tantrum, India ran high fiscal and trade deficits concurrently, triggering emergency currency depreciation and emergency foreign exchange measures.'
    },
    {
      id: 'crowding-in-out',
      title: 'Crowding-In vs. Crowding-Out: How State Capex Affects Companies',
      tag: 'Investment Dynamics',
      difficulty: 'Advanced',
      summary: 'Does government borrowing suck away loanable funds from private companies (Crowding-Out), or does it create demand that stimulates private plants (Crowding-In)?',
      fullExplanation: 'If banks only have limited deposits and the government borrows heavily to fund welfare schemes, interest rates rise and private firms are "crowded out" of loan markets. However, if government builds a new logistics corridor or seaport, private manufacturers rush to build factories and warehouses along the corridor — this is "crowding in".',
      keyTakeaway: 'Productive infrastructure crowds in private capital; unproductive deficit spikes crowd private firms out.',
      realWorldExample: 'Building the Western Dedicated Freight Corridor stimulated massive private corporate investments in automated multi-modal logistics parks across Gujarat, Haryana, and Rajasthan.'
    }
  ],

  caseStudies: [
    {
      year: '1991',
      title: 'The 1991 Balance of Payments Crisis & Economic Liberalization',
      category: 'External Shock & Structural Reform',
      context: 'Foreign exchange reserves dwindled to barely 2 weeks of import cover (~$1.2 Billion) amid the Gulf War oil shock, fiscal overspending, and political instability.',
      policyResponse: 'Emergency pledged airlift of gold to Bank of England, two-step devaluation of the Rupee, abolition of the industrial "License Raj", tariff reductions, and opening up to FDI.',
      outcome: 'Transformed India from a closed, license-restricted socialist planned economy into an open market powerhouse, kicking off three decades of 6–8% average real growth.',
      lesson: 'External shocks often reveal accumulated domestic fiscal and structural vulnerabilities, forcing decisive market-friendly policy reforms.'
    },
    {
      year: '2013',
      title: 'The "Taper Tantrum" & The Fragile Five',
      category: 'Monetary Spillover',
      context: 'US Fed Chairman Ben Bernanke hinted that the Fed might soon "taper" its quantitative easing bond purchases. Global capital rushed out of emerging markets.',
      policyResponse: 'India’s Rupee plummeted from ₹54 to ₹68.8 per USD; CAD widened to a historic 4.8% of GDP. RBI introduced Special NRI Dollar deposit schemes, hiked emergency rates, and later adopted Flexible Inflation Targeting (FIT) with a 4% statutory CPI target.',
      outcome: 'Reserves rebuilt to record buffers; institutional inflation targeting restored credibility to the Reserve Bank of India.',
      lesson: 'Emerging economies must build deep foreign exchange reserve moats and maintain disciplined domestic inflation to weather global US dollar cycles.'
    },
    {
      year: '2020',
      title: 'The COVID-19 Lockdown Shock & Targeted Relief',
      category: 'Black Swan Supply & Demand Shock',
      context: 'Complete physical cessation of non-essential economic activity in Q1 FY21; real GDP contracted by a historic -23.9% YoY.',
      policyResponse: 'Direct food transfers (PMGKAY), emergency credit line guarantees (ECLGS) for MSMEs to prevent bankruptcies, loan moratoria, and aggressive RBI liquidity injection without uncontrolled currency printing.',
      outcome: 'Rapid V-shaped economic rebound, preservation of bank balance sheets, and historically low corporate non-performing asset (NPA) ratios.',
      lesson: 'Targeted balance-sheet protection and credit guarantees can prevent temporary physical disruptions from permanently destroying financial sector health.'
    },
    {
      year: '2022',
      title: 'The Geopolitical Energy Shock & Food Supply Disruption',
      category: 'Commodity Supply Shock',
      context: 'Russia-Ukraine conflict propelled Brent crude to $130/bbl; global wheat and fertilizer prices spiked, driving US/EU inflation above 9%.',
      policyResponse: 'India diversified crude sourcing (discounted bilateral supplies), lowered domestic fuel excise duties, restricted domestic wheat and non-basmati rice exports to shield citizens, and calibrated repo rate hikes from 4.0% to 6.50%.',
      outcome: 'India maintained inflation between 5–7% (far below peer emerging markets) and registered the fastest major economic growth in the world (+7.2%).',
      lesson: 'Supply-side fiscal interventions (customs duties, strategic stockpiling) must complement central bank monetary tightening during global commodity supply shocks.'
    }
  ],

  quizQuestions: [
    {
      id: 1,
      question: 'When the RBI raises the Policy Repo Rate, what is the expected immediate impact on commercial banks?',
      options: [
        'Commercial banks increase their lending and deposit rates',
        'Commercial banks decrease their home loan interest rates',
        'Commercial banks stop buying government securities',
        'Commercial banks lower their savings account deposit rates'
      ],
      correctAnswer: 0,
      explanation: 'A repo rate hike makes short-term central bank borrowings more expensive for banks. Banks pass this higher cost along to borrowers and depositors by raising MCLR/EBLR lending rates.'
    },
    {
      id: 2,
      question: 'Why can Wholesale Price Index (WPI) inflation be negative while Consumer Price Index (CPI) inflation is positive?',
      options: [
        'CPI includes services and has a much higher food weight (45.86%) than WPI',
        'WPI only measures international transactions in US Dollars',
        'CPI is calculated by private banks whereas WPI is an official government figure',
        'WPI includes household house rent while CPI completely excludes it'
      ],
      correctAnswer: 0,
      explanation: 'CPI reflects household consumption with heavy food weighting (45.86%) and services (housing, health, education), whereas WPI completely excludes services and gives manufactured industrial goods a 64.2% weighting.'
    },
    {
      id: 3,
      question: 'What is the key difference between Real GDP and Nominal GDP?',
      options: [
        'Real GDP is adjusted for inflation using constant base-year prices; Nominal GDP uses current market prices',
        'Real GDP measures physical agriculture while Nominal GDP measures software exports',
        'Nominal GDP includes taxes, whereas Real GDP completely excludes all government revenues',
        'Real GDP is published monthly while Nominal GDP is only calculated every ten years'
      ],
      correctAnswer: 0,
      explanation: 'Real GDP strips out price inflation by using constant prices from a fixed base year (currently 2011-12 in India), showing whether the physical volume of production actually expanded.'
    },
    {
      id: 4,
      question: 'How does government Capital Expenditure (Capex) differ from Revenue Expenditure?',
      options: [
        'Capex creates durable productive assets (railways, highways, ports); Revenue Expenditure covers operational expenses (salaries, subsidies, interest)',
        'Capex is funded only by foreign loans; Revenue Expenditure is funded by domestic donations',
        'Capex has a lower economic multiplier than routine consumption subsidies',
        'Capex must always be spent within thirty days of the Union Budget'
      ],
      correctAnswer: 0,
      explanation: 'Capital Expenditure creates long-term physical infrastructure assets that multiply future national output (estimated multiplier 2.45x–3.25x), whereas revenue expenditure covers routine operational consumption with a multiplier under 1.0x.'
    },
    {
      id: 5,
      question: 'What constitutes a "Twin Deficit" in macroeconomic terms?',
      options: [
        'A high Fiscal Deficit accompanied by a high Current Account Deficit',
        'A deficit in both agriculture output and industrial manufacturing',
        'A drop in both male and female labour force participation simultaneously',
        'A deficit in both direct tax collection and corporate income tax receipts'
      ],
      correctAnswer: 0,
      explanation: 'A Twin Deficit refers to the simultaneous existence of an internal government fiscal deficit and an external current account trade deficit, which can leave a country vulnerable to external capital flight.'
    }
  ]
};
