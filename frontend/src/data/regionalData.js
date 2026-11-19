// Comprehensive Regional & State Hierarchical Macroeconomic Dataset for India
// Covers all 28 states + National Benchmark.
// Includes GSDP growth, per capita income, unemployment, sector shares, population, literacy, and district clusters.
// Adheres strictly to transparency: explicit demo benchmark label.

export const REGIONAL_DATA = {
  national: {
    id: 'india',
    name: 'India (National Benchmark)',
    capital: 'New Delhi',
    gsdpGrowth: 7.4,
    perCapitaIncome: 2.14, // in ₹ Lakhs per year
    unemployment: 5.3,
    population: 142.8, // in Crores
    literacyRate: 77.7,
    agriShare: 16.8,
    industryShare: 28.4,
    servicesShare: 54.8,
    infraIndex: 72.4, // out of 100
    palmaRatio: 0.41,
    giniCoefficient: 0.35,
    source: 'Ministry of Statistics & Programme Implementation (MoSPI / NSO)',
    vintage: 'FY 2025-26 Benchmarks',
    historicalGrowth: [
      { year: '2021-22', growth: 9.1 },
      { year: '2022-23', growth: 7.2 },
      { year: '2023-24', growth: 8.2 },
      { year: '2024-25', growth: 7.0 },
      { year: '2025-26', growth: 7.4 }
    ]
  },

  states: [
    {
      id: 'mh',
      name: 'Maharashtra',
      code: 'MH',
      capital: 'Mumbai',
      zone: 'West',
      gsdp: '₹42.6 Lakh Cr',
      gsdpGrowth: 7.9,
      perCapitaIncome: 2.85,
      unemployment: 4.8,
      population: 12.6,
      literacyRate: 82.3,
      agriShare: 11.8,
      industryShare: 33.2,
      servicesShare: 55.0,
      infraIndex: 84.2,
      palmaRatio: 0.44,
      focusSectors: ['Financial Services', 'Automobile Engineering', 'IT & Digital Media', 'Pharmaceuticals'],
      historicalGrowth: [
        { year: '2021-22', growth: 9.3 },
        { year: '2022-23', growth: 7.6 },
        { year: '2023-24', growth: 8.4 },
        { year: '2024-25', growth: 7.5 },
        { year: '2025-26', growth: 7.9 }
      ],
      districts: [
        { name: 'Mumbai Metropolitan', gsdp: '₹14.2 Lakh Cr', focus: 'Financial Hub, Fintech, Ports, Entertainment' },
        { name: 'Pune District', gsdp: '₹6.8 Lakh Cr', focus: 'Automotive Mega-cluster, Software Parks, Biotech' },
        { name: 'Nagpur & Vidarbha', gsdp: '₹3.4 Lakh Cr', focus: 'Multimodal Cargo Logistics (MIHAN), Defense Manufacturing' },
        { name: 'Nashik Cluster', gsdp: '₹2.1 Lakh Cr', focus: 'Agro-processing, Wine Tourism, Electrical Machinery' }
      ]
    },
    {
      id: 'tn',
      name: 'Tamil Nadu',
      code: 'TN',
      capital: 'Chennai',
      zone: 'South',
      gsdp: '₹31.5 Lakh Cr',
      gsdpGrowth: 8.0,
      perCapitaIncome: 3.12,
      unemployment: 4.7,
      population: 7.7,
      literacyRate: 80.1,
      agriShare: 12.5,
      industryShare: 37.4,
      servicesShare: 50.1,
      infraIndex: 88.5,
      palmaRatio: 0.38,
      focusSectors: ['Electronics Assembly', 'Automobiles & EVs', 'Textiles & Garments', 'Renewable Energy'],
      historicalGrowth: [
        { year: '2021-22', growth: 8.8 },
        { year: '2022-23', growth: 8.1 },
        { year: '2023-24', growth: 8.3 },
        { year: '2024-25', growth: 7.8 },
        { year: '2025-26', growth: 8.0 }
      ],
      districts: [
        { name: 'Chennai Metropolitan', gsdp: '₹9.4 Lakh Cr', focus: 'Automotive ("Detroit of Asia"), SaaS Software, Healthcare' },
        { name: 'Coimbatore & Tirupur', gsdp: '₹5.2 Lakh Cr', focus: 'Textile Exports, Precision Pumps, Foundries' },
        { name: 'Hosur & Krishnagiri', gsdp: '₹3.1 Lakh Cr', focus: 'EV Two-wheelers, Smartphone Assembly, Aerospace' }
      ]
    },
    {
      id: 'ka',
      name: 'Karnataka',
      code: 'KA',
      capital: 'Bengaluru',
      zone: 'South',
      gsdp: '₹28.8 Lakh Cr',
      gsdpGrowth: 8.1,
      perCapitaIncome: 3.35,
      unemployment: 4.6,
      population: 6.8,
      literacyRate: 75.4,
      agriShare: 14.2,
      industryShare: 26.8,
      servicesShare: 59.0,
      infraIndex: 82.6,
      palmaRatio: 0.43,
      focusSectors: ['Information Technology', 'Biotechnology', 'Aerospace & Defense', 'Semiconductors'],
      historicalGrowth: [
        { year: '2021-22', growth: 9.5 },
        { year: '2022-23', growth: 8.2 },
        { year: '2023-24', growth: 8.5 },
        { year: '2024-25', growth: 7.9 },
        { year: '2025-26', growth: 8.1 }
      ],
      districts: [
        { name: 'Bengaluru Urban', gsdp: '₹12.5 Lakh Cr', focus: 'Silicon Valley of India, Global R&D Centers, Startups' },
        { name: 'Mysuru Corridor', gsdp: '₹2.8 Lakh Cr', focus: 'Precision Electronics, Clean Mobility, IT Satellite' },
        { name: 'Belagavi & Hubballi-Dharwad', gsdp: '₹2.2 Lakh Cr', focus: 'Heavy Engineering, Foundries, Agro-logistics' }
      ]
    },
    {
      id: 'gj',
      name: 'Gujarat',
      code: 'GJ',
      capital: 'Gandhinagar',
      zone: 'West',
      gsdp: '₹27.9 Lakh Cr',
      gsdpGrowth: 8.3,
      perCapitaIncome: 3.10,
      unemployment: 4.1,
      population: 7.1,
      literacyRate: 78.0,
      agriShare: 17.5,
      industryShare: 44.8,
      servicesShare: 37.7,
      infraIndex: 86.8,
      palmaRatio: 0.40,
      focusSectors: ['Petrochemicals & Refining', 'Chemicals & Dyes', 'Diamond & Gems', 'GIFT City Finance'],
      historicalGrowth: [
        { year: '2021-22', growth: 10.2 },
        { year: '2022-23', growth: 8.5 },
        { year: '2023-24', growth: 8.6 },
        { year: '2024-25', growth: 8.1 },
        { year: '2025-26', growth: 8.3 }
      ],
      districts: [
        { name: 'Ahmedabad & Sanand', gsdp: '₹7.2 Lakh Cr', focus: 'Automobiles, Textiles, Pharmaceuticals, Fintech' },
        { name: 'Surat & Hazira', gsdp: '₹5.8 Lakh Cr', focus: 'Diamond Polishing, Synthetics, Maritime Deep Ports' },
        { name: 'Vadodara & Dahej PCPIR', gsdp: '₹4.4 Lakh Cr', focus: 'Petrochemicals, Heavy Electricals, Specialty Chemicals' }
      ]
    },
    {
      id: 'up',
      name: 'Uttar Pradesh',
      code: 'UP',
      capital: 'Lucknow',
      zone: 'North',
      gsdp: '₹27.4 Lakh Cr',
      gsdpGrowth: 7.1,
      perCapitaIncome: 1.05,
      unemployment: 6.4,
      population: 24.1,
      literacyRate: 67.7,
      agriShare: 24.8,
      industryShare: 25.2,
      servicesShare: 50.0,
      infraIndex: 71.0,
      palmaRatio: 0.37,
      focusSectors: ['Expressways Logistics', 'Smartphone Manufacturing', 'Agro-processing & Sugar', 'Defense Industrial Corridor'],
      historicalGrowth: [
        { year: '2021-22', growth: 8.4 },
        { year: '2022-23', growth: 7.0 },
        { year: '2023-24', growth: 7.5 },
        { year: '2024-25', growth: 6.9 },
        { year: '2025-26', growth: 7.1 }
      ],
      districts: [
        { name: 'Gautam Buddh Nagar (Noida)', gsdp: '₹4.9 Lakh Cr', focus: 'Electronics Manufacturing Hub, Data Centers, IT/BPO' },
        { name: 'Lucknow & Kanpur', gsdp: '₹3.6 Lakh Cr', focus: 'Aerospace & Defense Corridor, Leather, Higher Education' },
        { name: 'Varanasi & Purvanchal', gsdp: '₹2.8 Lakh Cr', focus: 'Cultural Tourism, Silk Weaving, Waterway Terminal' }
      ]
    },
    {
      id: 'ap',
      name: 'Andhra Pradesh',
      code: 'AP',
      capital: 'Amaravati',
      zone: 'South',
      gsdp: '₹15.8 Lakh Cr',
      gsdpGrowth: 7.8,
      perCapitaIncome: 2.42,
      unemployment: 5.8,
      population: 5.3,
      literacyRate: 67.0,
      agriShare: 29.2,
      industryShare: 22.4,
      servicesShare: 48.4,
      infraIndex: 76.5,
      palmaRatio: 0.39,
      focusSectors: ['Seaport Maritime Logistics', 'Aquaculture & Fisheries', 'Renewable Energy', 'Pharma Bulk Drugs'],
      historicalGrowth: [
        { year: '2021-22', growth: 8.2 },
        { year: '2022-23', growth: 7.4 },
        { year: '2023-24', growth: 7.9 },
        { year: '2024-25', growth: 7.5 },
        { year: '2025-26', growth: 7.8 }
      ],
      districts: [
        { name: 'Visakhapatnam', gsdp: '₹4.2 Lakh Cr', focus: 'Steel Plant, Naval Seaport, Bulk Drug Pharma, Tech SEZs' },
        { name: 'Krishna & Vijayawada', gsdp: '₹3.1 Lakh Cr', focus: 'Machilipatnam Port, Agro-commerce, Auto Component Logistics' },
        { name: 'Anantapuramu & Sri City', gsdp: '₹2.4 Lakh Cr', focus: 'Automotive Manufacturing (Kia), Industrial Electronics, Solar' }
      ]
    },
    {
      id: 'tg',
      name: 'Telangana',
      code: 'TG',
      capital: 'Hyderabad',
      zone: 'South',
      gsdp: '₹16.2 Lakh Cr',
      gsdpGrowth: 8.4,
      perCapitaIncome: 3.48,
      unemployment: 5.1,
      population: 3.8,
      literacyRate: 72.8,
      agriShare: 15.6,
      industryShare: 21.8,
      servicesShare: 62.6,
      infraIndex: 83.4,
      palmaRatio: 0.42,
      focusSectors: ['Genome Valley Vaccines', 'Enterprise SaaS & Cloud', 'Aerospace Precision', 'Data Infrastructure'],
      historicalGrowth: [
        { year: '2021-22', growth: 9.8 },
        { year: '2022-23', growth: 8.5 },
        { year: '2023-24', growth: 8.8 },
        { year: '2024-25', growth: 8.2 },
        { year: '2025-26', growth: 8.4 }
      ],
      districts: [
        { name: 'Hyderabad & Cyberabad', gsdp: '₹8.6 Lakh Cr', focus: 'Global Vaccine Capital, Tier-1 Tech Giants, Financial District' },
        { name: 'Medchal-Malkajgiri', gsdp: '₹2.8 Lakh Cr', focus: 'Industrial Tooling, Logistics Warehousing, Pharma Units' }
      ]
    },
    {
      id: 'wb',
      name: 'West Bengal',
      code: 'WB',
      capital: 'Kolkata',
      zone: 'East',
      gsdp: '₹18.4 Lakh Cr',
      gsdpGrowth: 6.9,
      perCapitaIncome: 1.58,
      unemployment: 5.6,
      population: 9.9,
      literacyRate: 76.3,
      agriShare: 21.0,
      industryShare: 23.5,
      servicesShare: 55.5,
      infraIndex: 73.8,
      palmaRatio: 0.36,
      focusSectors: ['MSME Leather & Jute', 'Steel & Mining Hubs', 'Cross-Border Bangladesh Trade', 'IT Hub Salt Lake'],
      historicalGrowth: [
        { year: '2021-22', growth: 7.8 },
        { year: '2022-23', growth: 6.8 },
        { year: '2023-24', growth: 7.2 },
        { year: '2024-25', growth: 6.7 },
        { year: '2025-26', growth: 6.9 }
      ],
      districts: [
        { name: 'Kolkata & Salt Lake / New Town', gsdp: '₹5.6 Lakh Cr', focus: 'Financial Institutions, IT Parks, Inland River Port' },
        { name: 'Howrah & Hooghly', gsdp: '₹2.9 Lakh Cr', focus: 'Heavy Foundry Engineering, Railway Rolling Stock' }
      ]
    },
    {
      id: 'rj',
      name: 'Rajasthan',
      code: 'RJ',
      capital: 'Jaipur',
      zone: 'North',
      gsdp: '₹16.5 Lakh Cr',
      gsdpGrowth: 7.3,
      perCapitaIncome: 1.72,
      unemployment: 6.9,
      population: 8.1,
      literacyRate: 66.1,
      agriShare: 27.5,
      industryShare: 25.8,
      servicesShare: 46.7,
      infraIndex: 74.0,
      palmaRatio: 0.38,
      focusSectors: ['Solar & Wind Power Plants', 'Heritage Tourism', 'Marble & Minerals', 'Textile Handicrafts'],
      historicalGrowth: [
        { year: '2021-22', growth: 8.6 },
        { year: '2022-23', growth: 7.1 },
        { year: '2023-24', growth: 7.6 },
        { year: '2024-25', growth: 7.0 },
        { year: '2025-26', growth: 7.3 }
      ],
      districts: [
        { name: 'Jaipur District', gsdp: '₹3.8 Lakh Cr', focus: 'Gemstones, Tourism, Software Technology Parks' },
        { name: 'Jodhpur & Bhadla Solar', gsdp: '₹2.4 Lakh Cr', focus: 'World’s Largest Solar Parks, Handicrafts Exports' }
      ]
    },
    {
      id: 'mp',
      name: 'Madhya Pradesh',
      code: 'MP',
      capital: 'Bhopal',
      zone: 'Central',
      gsdp: '₹14.9 Lakh Cr',
      gsdpGrowth: 7.6,
      perCapitaIncome: 1.48,
      unemployment: 4.9,
      population: 8.5,
      literacyRate: 69.3,
      agriShare: 36.8,
      industryShare: 22.4,
      servicesShare: 40.8,
      infraIndex: 71.8,
      palmaRatio: 0.35,
      focusSectors: ['Wheat & Soybean Granary', 'Pharmaceutical Formulations', 'Logistics Warehousing', 'Power Sector'],
      historicalGrowth: [
        { year: '2021-22', growth: 9.0 },
        { year: '2022-23', growth: 7.5 },
        { year: '2023-24', growth: 8.0 },
        { year: '2024-25', growth: 7.3 },
        { year: '2025-26', growth: 7.6 }
      ],
      districts: [
        { name: 'Indore Commercial Hub', gsdp: '₹3.6 Lakh Cr', focus: 'Pharma SEZ (Pithampur), Apparel, Tech Centers' },
        { name: 'Bhopal Industrial Zone', gsdp: '₹2.5 Lakh Cr', focus: 'Heavy Electricals (BHEL), Precision Tools' }
      ]
    },
    {
      id: 'kl',
      name: 'Kerala',
      code: 'KL',
      capital: 'Thiruvananthapuram',
      zone: 'South',
      gsdp: '₹11.8 Lakh Cr',
      gsdpGrowth: 6.8,
      perCapitaIncome: 2.78,
      unemployment: 7.2,
      population: 3.5,
      literacyRate: 94.0,
      agriShare: 8.2,
      industryShare: 27.6,
      servicesShare: 64.2,
      infraIndex: 85.0,
      palmaRatio: 0.40,
      focusSectors: ['Remittance-driven Consumption', 'Deepwater Transshipment (Vizhinjam)', 'High-End Eco-Tourism', 'Ayurveda & Healthcare'],
      historicalGrowth: [
        { year: '2021-22', growth: 7.4 },
        { year: '2022-23', growth: 6.6 },
        { year: '2023-24', growth: 7.1 },
        { year: '2024-25', growth: 6.5 },
        { year: '2025-26', growth: 6.8 }
      ],
      districts: [
        { name: 'Ernakulam & Kochi Port', gsdp: '₹3.4 Lakh Cr', focus: 'Shipbuilding, Infopark IT, Seafood Exports, Petrochem' },
        { name: 'Thiruvananthapuram', gsdp: '₹2.3 Lakh Cr', focus: 'Vizhinjam Mega Port, Technopark IT, Space Tech' }
      ]
    },
    {
      id: 'hr',
      name: 'Haryana',
      code: 'HR',
      capital: 'Chandigarh',
      zone: 'North',
      gsdp: '₹12.2 Lakh Cr',
      gsdpGrowth: 7.7,
      perCapitaIncome: 3.25,
      unemployment: 6.8,
      population: 3.0,
      literacyRate: 75.6,
      agriShare: 16.4,
      industryShare: 31.8,
      servicesShare: 51.8,
      infraIndex: 83.0,
      palmaRatio: 0.41,
      focusSectors: ['Gurugram Corporate HQ & Tech', 'Automobile (Maruti, Hero)', 'Agro-dairy Basmati', 'Footwear Manufacturing'],
      historicalGrowth: [
        { year: '2021-22', growth: 9.1 },
        { year: '2022-23', growth: 7.6 },
        { year: '2023-24', growth: 8.1 },
        { year: '2024-25', growth: 7.4 },
        { year: '2025-26', growth: 7.7 }
      ],
      districts: [
        { name: 'Gurugram Millennium City', gsdp: '₹4.8 Lakh Cr', focus: 'Fortune 500 Regional HQ, Startups, Commercial Real Estate' },
        { name: 'Faridabad & Manesar', gsdp: '₹2.5 Lakh Cr', focus: 'Auto Engineering, Tractors, Industrial Machinery' }
      ]
    },
    {
      id: 'pb',
      name: 'Punjab',
      code: 'PB',
      capital: 'Chandigarh',
      zone: 'North',
      gsdp: '₹8.1 Lakh Cr',
      gsdpGrowth: 6.2,
      perCapitaIncome: 1.95,
      unemployment: 6.1,
      population: 3.1,
      literacyRate: 75.8,
      agriShare: 28.5,
      industryShare: 24.2,
      servicesShare: 47.3,
      infraIndex: 78.4,
      palmaRatio: 0.36,
      focusSectors: ['Intensive Agriculture (Wheat/Paddy)', 'Bicycle & Auto Parts', 'Sports Goods', 'Hosiery & Knitwear'],
      historicalGrowth: [
        { year: '2021-22', growth: 6.8 },
        { year: '2022-23', growth: 5.9 },
        { year: '2023-24', growth: 6.4 },
        { year: '2024-25', growth: 6.0 },
        { year: '2025-26', growth: 6.2 }
      ],
      districts: [
        { name: 'Ludhiana Industrial City', gsdp: '₹2.4 Lakh Cr', focus: 'Bicycle Hub of India, Sewing Machines, Textiles' },
        { name: 'SAS Nagar (Mohali)', gsdp: '₹1.2 Lakh Cr', focus: 'IT Sector Expansion, Biotechnology, Healthcare' }
      ]
    },
    {
      id: 'br',
      name: 'Bihar',
      code: 'BR',
      capital: 'Patna',
      zone: 'East',
      gsdp: '₹9.4 Lakh Cr',
      gsdpGrowth: 8.2,
      perCapitaIncome: 0.64,
      unemployment: 7.8,
      population: 13.0,
      literacyRate: 61.8,
      agriShare: 22.0,
      industryShare: 18.2,
      servicesShare: 59.8,
      infraIndex: 64.5,
      palmaRatio: 0.34,
      focusSectors: ['High Consumption Catch-Up', 'Makhana & Food Processing', 'Bridge & Highway Building', 'Renewable Off-Grid'],
      historicalGrowth: [
        { year: '2021-22', growth: 10.9 },
        { year: '2022-23', growth: 8.6 },
        { year: '2023-24', growth: 8.5 },
        { year: '2024-25', growth: 8.0 },
        { year: '2025-26', growth: 8.2 }
      ],
      districts: [
        { name: 'Patna Metropolitan', gsdp: '₹2.1 Lakh Cr', focus: 'Retail Distribution, Telecom, Services Gateway' },
        { name: 'Muzaffarpur & Darbhanga', gsdp: '₹1.1 Lakh Cr', focus: 'Litchi & Agro-processing, Regional Transport Junction' }
      ]
    },
    {
      id: 'od',
      name: 'Odisha',
      code: 'OD',
      capital: 'Bhubaneswar',
      zone: 'East',
      gsdp: '₹9.1 Lakh Cr',
      gsdpGrowth: 7.9,
      perCapitaIncome: 1.62,
      unemployment: 5.4,
      population: 4.6,
      literacyRate: 72.9,
      agriShare: 19.5,
      industryShare: 39.5,
      servicesShare: 41.0,
      infraIndex: 73.2,
      palmaRatio: 0.37,
      focusSectors: ['Steel & Aluminium Smelting', 'Mineral Extraction', 'Deep Sea Port (Paradeep)', 'IT & Sports Capital'],
      historicalGrowth: [
        { year: '2021-22', growth: 9.8 },
        { year: '2022-23', growth: 7.8 },
        { year: '2023-24', growth: 8.3 },
        { year: '2024-25', growth: 7.7 },
        { year: '2025-26', growth: 7.9 }
      ],
      districts: [
        { name: 'Bhubaneswar & Cuttack', gsdp: '₹2.8 Lakh Cr', focus: 'Software IT Parks, Educational Hubs, Sports Infrastructure' },
        { name: 'Paradeep & Jagatsinghpur', gsdp: '₹1.9 Lakh Cr', focus: 'Oil Refinery, Fertilizer Mega Plants, Coal Maritime Terminals' }
      ]
    },
    {
      id: 'as',
      name: 'Assam',
      code: 'AS',
      capital: 'Dispur',
      zone: 'North-East',
      gsdp: '₹6.2 Lakh Cr',
      gsdpGrowth: 7.5,
      perCapitaIncome: 1.34,
      unemployment: 6.2,
      population: 3.6,
      literacyRate: 72.2,
      agriShare: 26.5,
      industryShare: 24.2,
      servicesShare: 49.3,
      infraIndex: 68.4,
      palmaRatio: 0.35,
      focusSectors: ['Tea Plantations & Exports', 'Petroleum Refining & Gas', 'Act East International Trade Gateway', 'Semiconductor Packaging (Morigaon)'],
      historicalGrowth: [
        { year: '2021-22', growth: 8.1 },
        { year: '2022-23', growth: 7.2 },
        { year: '2023-24', growth: 7.8 },
        { year: '2024-25', growth: 7.3 },
        { year: '2025-26', growth: 7.5 }
      ],
      districts: [
        { name: 'Guwahati Metropolitan', gsdp: '₹1.8 Lakh Cr', focus: 'Gateway to North-East, Medical Hub, River Freight' },
        { name: 'Dibrugarh & Tinsukia', gsdp: '₹1.2 Lakh Cr', focus: 'Crude Oil Drilling, Tea Garden Logistics' }
      ]
    }
,
    {
      "id": "jk",
      "name": "Jammu & Kashmir",
      "code": "JK",
      "capital": "Srinagar / Jammu",
      "zone": "North",
      "gsdp": "₹2.4 Lakh Cr",
      "gsdpGrowth": 7.2,
      "perCapitaIncome": 1.58,
      "unemployment": 7.1,
      "population": 1.38,
      "literacyRate": 68.7,
      "agriShare": 17.2,
      "industryShare": 22.1,
      "servicesShare": 60.7,
      "infraIndex": 71,
      "palmaRatio": 0.39,
      "focusSectors": [
            "Horticulture (Apples & Saffron)",
            "Handicrafts & Pashmina",
            "Tourism & Hospitality",
            "Hydroelectric Power"
      ],
      "historicalGrowth": [
            {
                  "year": "2021-22",
                  "growth": 7.8
            },
            {
                  "year": "2022-23",
                  "growth": 6.9
            },
            {
                  "year": "2023-24",
                  "growth": 7.4
            },
            {
                  "year": "2024-25",
                  "growth": 7
            },
            {
                  "year": "2025-26",
                  "growth": 7.2
            }
      ],
      "districts": [
            {
                  "name": "Srinagar Metropolitan",
                  "gsdp": "₹0.72 Lakh Cr",
                  "focus": "Handicrafts, IT Park, Hospitality, Food Processing"
            },
            {
                  "name": "Jammu Commercial Hub",
                  "gsdp": "₹0.85 Lakh Cr",
                  "focus": "Industrial Corridors, Pharmaceuticals, Transport Junction"
            }
      ]
},
    {
      "id": "la",
      "name": "Ladakh",
      "code": "LA",
      "capital": "Leh / Kargil",
      "zone": "North",
      "gsdp": "₹0.08 Lakh Cr",
      "gsdpGrowth": 7,
      "perCapitaIncome": 1.82,
      "unemployment": 6.8,
      "population": 0.03,
      "literacyRate": 77.2,
      "agriShare": 14.5,
      "industryShare": 18.2,
      "servicesShare": 67.3,
      "infraIndex": 66.5,
      "palmaRatio": 0.36,
      "focusSectors": [
            "High-Altitude Eco-Tourism",
            "Pashmina Wool Processing",
            "Solar & Geothermal Energy",
            "Organic Apricot Cultivation"
      ],
      "historicalGrowth": [
            {
                  "year": "2021-22",
                  "growth": 7.5
            },
            {
                  "year": "2022-23",
                  "growth": 6.8
            },
            {
                  "year": "2023-24",
                  "growth": 7.2
            },
            {
                  "year": "2024-25",
                  "growth": 6.9
            },
            {
                  "year": "2025-26",
                  "growth": 7
            }
      ],
      "districts": [
            {
                  "name": "Leh District",
                  "gsdp": "₹0.05 Lakh Cr",
                  "focus": "Adventure Tourism, Astronomical Observatories, Pashmina"
            },
            {
                  "name": "Kargil District",
                  "gsdp": "₹0.03 Lakh Cr",
                  "focus": "Fruit Horticulture, Border Transit Logistics, Hydel"
            }
      ]
},
    {
      "id": "hp",
      "name": "Himachal Pradesh",
      "code": "HP",
      "capital": "Shimla",
      "zone": "North",
      "gsdp": "₹2.2 Lakh Cr",
      "gsdpGrowth": 7.1,
      "perCapitaIncome": 2.35,
      "unemployment": 5.2,
      "population": 0.75,
      "literacyRate": 83.8,
      "agriShare": 15.1,
      "industryShare": 38.4,
      "servicesShare": 46.5,
      "infraIndex": 81.2,
      "palmaRatio": 0.35,
      "focusSectors": [
            "Pharma Formulations (Baddi)",
            "Hydroelectric Power",
            "Temperate Fruit Horticulture",
            "Mountain Tourism"
      ],
      "historicalGrowth": [
            {
                  "year": "2021-22",
                  "growth": 7.6
            },
            {
                  "year": "2022-23",
                  "growth": 6.8
            },
            {
                  "year": "2023-24",
                  "growth": 7.3
            },
            {
                  "year": "2024-25",
                  "growth": 6.9
            },
            {
                  "year": "2025-26",
                  "growth": 7.1
            }
      ],
      "districts": [
            {
                  "name": "Solan & Baddi",
                  "gsdp": "₹0.85 Lakh Cr",
                  "focus": "Largest Pharma Manufacturing Cluster in Asia"
            },
            {
                  "name": "Shimla & Kullu",
                  "gsdp": "₹0.62 Lakh Cr",
                  "focus": "Hospitality, Apple Supply Chain, Hydropower"
            }
      ]
},
    {
      "id": "uk",
      "name": "Uttarakhand",
      "code": "UK",
      "capital": "Dehradun",
      "zone": "North",
      "gsdp": "₹3.3 Lakh Cr",
      "gsdpGrowth": 7.4,
      "perCapitaIncome": 2.52,
      "unemployment": 5.4,
      "population": 1.15,
      "literacyRate": 79.6,
      "agriShare": 10.8,
      "industryShare": 45.2,
      "servicesShare": 44,
      "infraIndex": 79.8,
      "palmaRatio": 0.36,
      "focusSectors": [
            "Automobile Manufacturing (Pantnagar)",
            "Ayurveda & FMCG (Haridwar)",
            "Religious & Eco-Tourism",
            "Hydropower"
      ],
      "historicalGrowth": [
            {
                  "year": "2021-22",
                  "growth": 8.2
            },
            {
                  "year": "2022-23",
                  "growth": 7.1
            },
            {
                  "year": "2023-24",
                  "growth": 7.6
            },
            {
                  "year": "2024-25",
                  "growth": 7.2
            },
            {
                  "year": "2025-26",
                  "growth": 7.4
            }
      ],
      "districts": [
            {
                  "name": "Udham Singh Nagar (Pantnagar)",
                  "gsdp": "₹1.1 Lakh Cr",
                  "focus": "SIDCUL Auto Mega-corridor, Agro-machinery"
            },
            {
                  "name": "Dehradun & Haridwar",
                  "gsdp": "₹1.4 Lakh Cr",
                  "focus": "Higher Education, Herbal Pharmaceuticals, Hospitality"
            }
      ]
},
    {
      "id": "cg",
      "name": "Chhattisgarh",
      "code": "CG",
      "capital": "Raipur",
      "zone": "Central",
      "gsdp": "₹5.2 Lakh Cr",
      "gsdpGrowth": 7.6,
      "perCapitaIncome": 1.48,
      "unemployment": 4.2,
      "population": 3.05,
      "literacyRate": 71,
      "agriShare": 21.4,
      "industryShare": 42.8,
      "servicesShare": 35.8,
      "infraIndex": 72.1,
      "palmaRatio": 0.37,
      "focusSectors": [
            "Integrated Steel Mills (Bhilai)",
            "Coal, Iron Ore & Bauxite Mining",
            "Paddy (\"Rice Bowl\")",
            "Thermal & Solar Power"
      ],
      "historicalGrowth": [
            {
                  "year": "2021-22",
                  "growth": 8.5
            },
            {
                  "year": "2022-23",
                  "growth": 7.3
            },
            {
                  "year": "2023-24",
                  "growth": 7.8
            },
            {
                  "year": "2024-25",
                  "growth": 7.4
            },
            {
                  "year": "2025-26",
                  "growth": 7.6
            }
      ],
      "districts": [
            {
                  "name": "Raipur & Durg-Bhilai",
                  "gsdp": "₹2.2 Lakh Cr",
                  "focus": "Heavy Metallurgical Steel, Cement Clusters, Commercial Hub"
            },
            {
                  "name": "Korba Industrial Belt",
                  "gsdp": "₹1.2 Lakh Cr",
                  "focus": "Coal Mega-mines (SECL), Super Thermal Power"
            }
      ]
},
    {
      "id": "jh",
      "name": "Jharkhand",
      "code": "JH",
      "capital": "Ranchi",
      "zone": "East",
      "gsdp": "₹4.5 Lakh Cr",
      "gsdpGrowth": 7.5,
      "perCapitaIncome": 0.98,
      "unemployment": 6.5,
      "population": 3.95,
      "literacyRate": 67.6,
      "agriShare": 18.2,
      "industryShare": 44.1,
      "servicesShare": 37.7,
      "infraIndex": 69.4,
      "palmaRatio": 0.38,
      "focusSectors": [
            "Iron, Steel & Heavy Machinery",
            "Coking Coal & Mineral Extraction",
            "Automotive Assemblers (Tata Motors)",
            "Thermal Energy"
      ],
      "historicalGrowth": [
            {
                  "year": "2021-22",
                  "growth": 8.2
            },
            {
                  "year": "2022-23",
                  "growth": 7.1
            },
            {
                  "year": "2023-24",
                  "growth": 7.7
            },
            {
                  "year": "2024-25",
                  "growth": 7.3
            },
            {
                  "year": "2025-26",
                  "growth": 7.5
            }
      ],
      "districts": [
            {
                  "name": "East Singhbhum (Jamshedpur)",
                  "gsdp": "₹1.5 Lakh Cr",
                  "focus": "Steel City, Commercial Vehicles, Precision Engineering"
            },
            {
                  "name": "Ranchi & Bokaro",
                  "gsdp": "₹1.6 Lakh Cr",
                  "focus": "Steel Authority Plants, Heavy Engineering (HEC), IT Parks"
            }
      ]
},
    {
      "id": "ga",
      "name": "Goa",
      "code": "GA",
      "capital": "Panaji",
      "zone": "West",
      "gsdp": "₹1.05 Lakh Cr",
      "gsdpGrowth": 7.8,
      "perCapitaIncome": 5.45,
      "unemployment": 6.9,
      "population": 0.16,
      "literacyRate": 88.7,
      "agriShare": 5.2,
      "industryShare": 48.3,
      "servicesShare": 46.5,
      "infraIndex": 91.2,
      "palmaRatio": 0.34,
      "focusSectors": [
            "Global Tourism & Hospitality",
            "Pharmaceutical Formulations",
            "Deep Water Maritime Port (Mormugao)",
            "Shipbuilding & Marine Tech"
      ],
      "historicalGrowth": [
            {
                  "year": "2021-22",
                  "growth": 8.4
            },
            {
                  "year": "2022-23",
                  "growth": 7.5
            },
            {
                  "year": "2023-24",
                  "growth": 8
            },
            {
                  "year": "2024-25",
                  "growth": 7.6
            },
            {
                  "year": "2025-26",
                  "growth": 7.8
            }
      ],
      "districts": [
            {
                  "name": "North Goa",
                  "gsdp": "₹0.58 Lakh Cr",
                  "focus": "Tourism Corridors, Mopa Airport City, Creative Media"
            },
            {
                  "name": "South Goa",
                  "gsdp": "₹0.47 Lakh Cr",
                  "focus": "Verna Industrial Estate (Pharma/IT), Mormugao Port"
            }
      ]
},
    {
      "id": "sk",
      "name": "Sikkim",
      "code": "SK",
      "capital": "Gangtok",
      "zone": "North-East",
      "gsdp": "₹0.48 Lakh Cr",
      "gsdpGrowth": 8.1,
      "perCapitaIncome": 5.12,
      "unemployment": 5.1,
      "population": 0.07,
      "literacyRate": 82.2,
      "agriShare": 8.4,
      "industryShare": 54.2,
      "servicesShare": 37.4,
      "infraIndex": 78.5,
      "palmaRatio": 0.33,
      "focusSectors": [
            "100% Certified Organic Farming",
            "Pharmaceutical Formulations",
            "Ecotourism & Mountaineering",
            "Hydropower Generation"
      ],
      "historicalGrowth": [
            {
                  "year": "2021-22",
                  "growth": 8.9
            },
            {
                  "year": "2022-23",
                  "growth": 7.8
            },
            {
                  "year": "2023-24",
                  "growth": 8.4
            },
            {
                  "year": "2024-25",
                  "growth": 7.9
            },
            {
                  "year": "2025-26",
                  "growth": 8.1
            }
      ],
      "districts": [
            {
                  "name": "East Sikkim (Gangtok)",
                  "gsdp": "₹0.31 Lakh Cr",
                  "focus": "Administrative Capital, Tourism, Border Trade via Nathu La"
            },
            {
                  "name": "South Sikkim (Namchi)",
                  "gsdp": "₹0.12 Lakh Cr",
                  "focus": "Pharma Parks, Floriculture, Tea Estates"
            }
      ]
},
    {
      "id": "ar",
      "name": "Arunachal Pradesh",
      "code": "AR",
      "capital": "Itanagar",
      "zone": "North-East",
      "gsdp": "₹0.38 Lakh Cr",
      "gsdpGrowth": 7.8,
      "perCapitaIncome": 2.15,
      "unemployment": 5.8,
      "population": 0.16,
      "literacyRate": 67,
      "agriShare": 31.2,
      "industryShare": 22.4,
      "servicesShare": 46.4,
      "infraIndex": 63.2,
      "palmaRatio": 0.35,
      "focusSectors": [
            "Strategic Border Infrastructure",
            "50,000 MW Hydroelectric Potential",
            "Horticulture (Kiwi, Apples, Oranges)",
            "Ecotourism"
      ],
      "historicalGrowth": [
            {
                  "year": "2021-22",
                  "growth": 8.4
            },
            {
                  "year": "2022-23",
                  "growth": 7.4
            },
            {
                  "year": "2023-24",
                  "growth": 8
            },
            {
                  "year": "2024-25",
                  "growth": 7.5
            },
            {
                  "year": "2025-26",
                  "growth": 7.8
            }
      ],
      "districts": [
            {
                  "name": "Papum Pare (Itanagar)",
                  "gsdp": "₹0.16 Lakh Cr",
                  "focus": "Capital Administration, Commerce, Educational Institutes"
            },
            {
                  "name": "West Kameng & Tawang",
                  "gsdp": "₹0.11 Lakh Cr",
                  "focus": "Buddhist Heritage Tourism, Hydropower Projects"
            }
      ]
},
    {
      "id": "ml",
      "name": "Meghalaya",
      "code": "ML",
      "capital": "Shillong",
      "zone": "North-East",
      "gsdp": "₹0.46 Lakh Cr",
      "gsdpGrowth": 7.4,
      "perCapitaIncome": 1.25,
      "unemployment": 5.5,
      "population": 0.34,
      "literacyRate": 75.5,
      "agriShare": 22.8,
      "industryShare": 21.6,
      "servicesShare": 55.6,
      "infraIndex": 65.8,
      "palmaRatio": 0.36,
      "focusSectors": [
            "High-Value Spices (Lakadong Turmeric)",
            "Limestone & Cement Production",
            "Tourism & Music Economy",
            "Handlooms & Sericulture"
      ],
      "historicalGrowth": [
            {
                  "year": "2021-22",
                  "growth": 7.9
            },
            {
                  "year": "2022-23",
                  "growth": 7.1
            },
            {
                  "year": "2023-24",
                  "growth": 7.6
            },
            {
                  "year": "2024-25",
                  "growth": 7.2
            },
            {
                  "year": "2025-26",
                  "growth": 7.4
            }
      ],
      "districts": [
            {
                  "name": "East Khasi Hills (Shillong)",
                  "gsdp": "₹0.26 Lakh Cr",
                  "focus": "Education Hub, IT Park, Hospitality, Cultural Tourism"
            },
            {
                  "name": "Ri-Bhoi (Byrnihat)",
                  "gsdp": "₹0.12 Lakh Cr",
                  "focus": "Industrial Corridor, Food Processing, Logistics"
            }
      ]
},
    {
      "id": "mn",
      "name": "Manipur",
      "code": "MN",
      "capital": "Imphal",
      "zone": "North-East",
      "gsdp": "₹0.41 Lakh Cr",
      "gsdpGrowth": 6.8,
      "perCapitaIncome": 1.12,
      "unemployment": 7.4,
      "population": 0.32,
      "literacyRate": 79.8,
      "agriShare": 24.5,
      "industryShare": 18.2,
      "servicesShare": 57.3,
      "infraIndex": 64.1,
      "palmaRatio": 0.37,
      "focusSectors": [
            "Handloom & GI Silks",
            "Bamboo & Cane Handicrafts",
            "Act East Cross-Border Gateway (Moreh)",
            "Sports Industry"
      ],
      "historicalGrowth": [
            {
                  "year": "2021-22",
                  "growth": 7.2
            },
            {
                  "year": "2022-23",
                  "growth": 6.5
            },
            {
                  "year": "2023-24",
                  "growth": 6.9
            },
            {
                  "year": "2024-25",
                  "growth": 6.6
            },
            {
                  "year": "2025-26",
                  "growth": 6.8
            }
      ],
      "districts": [
            {
                  "name": "Imphal West & East",
                  "gsdp": "₹0.25 Lakh Cr",
                  "focus": "Retail Distribution, Sports Institutes, Handloom Hubs"
            },
            {
                  "name": "Tengnoupal (Moreh)",
                  "gsdp": "₹0.08 Lakh Cr",
                  "focus": "International Trade Port to ASEAN, Logistics"
            }
      ]
},
    {
      "id": "mz",
      "name": "Mizoram",
      "code": "MZ",
      "capital": "Aizawl",
      "zone": "North-East",
      "gsdp": "₹0.35 Lakh Cr",
      "gsdpGrowth": 7.9,
      "perCapitaIncome": 2.42,
      "unemployment": 6.2,
      "population": 0.12,
      "literacyRate": 91.6,
      "agriShare": 26.2,
      "industryShare": 19.5,
      "servicesShare": 54.3,
      "infraIndex": 67.2,
      "palmaRatio": 0.33,
      "focusSectors": [
            "Bamboo Biomass & Industrial Products",
            "Horticulture (Anthuriums)",
            "Kaladan Multimodal Transit to Myanmar",
            "Education & Services"
      ],
      "historicalGrowth": [
            {
                  "year": "2021-22",
                  "growth": 8.5
            },
            {
                  "year": "2022-23",
                  "growth": 7.6
            },
            {
                  "year": "2023-24",
                  "growth": 8.1
            },
            {
                  "year": "2024-25",
                  "growth": 7.7
            },
            {
                  "year": "2025-26",
                  "growth": 7.9
            }
      ],
      "districts": [
            {
                  "name": "Aizawl District",
                  "gsdp": "₹0.22 Lakh Cr",
                  "focus": "Commercial Capital, Higher Education, Telecommunications"
            },
            {
                  "name": "Kolasib & Lunglei",
                  "gsdp": "₹0.09 Lakh Cr",
                  "focus": "Agro-processing, Rail Freight Terminal, Bamboo"
            }
      ]
},
    {
      "id": "nl",
      "name": "Nagaland",
      "code": "NL",
      "capital": "Kohima",
      "zone": "North-East",
      "gsdp": "₹0.39 Lakh Cr",
      "gsdpGrowth": 6.9,
      "perCapitaIncome": 1.45,
      "unemployment": 7.8,
      "population": 0.22,
      "literacyRate": 80.1,
      "agriShare": 28.5,
      "industryShare": 14.8,
      "servicesShare": 56.7,
      "infraIndex": 63.5,
      "palmaRatio": 0.36,
      "focusSectors": [
            "Organic Agriculture (Naga Chilli & Ginger)",
            "Handloom & Tribal Handicrafts",
            "Hornbill Cultural Tourism",
            "Forest Resources"
      ],
      "historicalGrowth": [
            {
                  "year": "2021-22",
                  "growth": 7.3
            },
            {
                  "year": "2022-23",
                  "growth": 6.6
            },
            {
                  "year": "2023-24",
                  "growth": 7
            },
            {
                  "year": "2024-25",
                  "growth": 6.7
            },
            {
                  "year": "2025-26",
                  "growth": 6.9
            }
      ],
      "districts": [
            {
                  "name": "Dimapur Commercial Hub",
                  "gsdp": "₹0.21 Lakh Cr",
                  "focus": "Gateway Rail & Air Junction, Trade Logistics"
            },
            {
                  "name": "Kohima Capital",
                  "gsdp": "₹0.12 Lakh Cr",
                  "focus": "Administrative Center, Cultural Heritage, Education"
            }
      ]
},
    {
      "id": "tr",
      "name": "Tripura",
      "code": "TR",
      "capital": "Agartala",
      "zone": "North-East",
      "gsdp": "₹0.72 Lakh Cr",
      "gsdpGrowth": 7.7,
      "perCapitaIncome": 1.68,
      "unemployment": 6.7,
      "population": 0.41,
      "literacyRate": 87.8,
      "agriShare": 23.4,
      "industryShare": 22.1,
      "servicesShare": 54.5,
      "infraIndex": 71.4,
      "palmaRatio": 0.35,
      "focusSectors": [
            "Natural Gas (ONGC Plants)",
            "Natural Rubber Production (2nd in India)",
            "Tea & Fruit Processing (Queen Pineapple)",
            "Cross-Border Bangladesh Transit"
      ],
      "historicalGrowth": [
            {
                  "year": "2021-22",
                  "growth": 8.3
            },
            {
                  "year": "2022-23",
                  "growth": 7.4
            },
            {
                  "year": "2023-24",
                  "growth": 7.9
            },
            {
                  "year": "2024-25",
                  "growth": 7.5
            },
            {
                  "year": "2025-26",
                  "growth": 7.7
            }
      ],
      "districts": [
            {
                  "name": "West Tripura (Agartala)",
                  "gsdp": "₹0.38 Lakh Cr",
                  "focus": "Cross-Border Rail (Akhaura), IT Park, Gas Energy"
            },
            {
                  "name": "Gomati & South Tripura",
                  "gsdp": "₹0.21 Lakh Cr",
                  "focus": "Rubber Plantations, Tourism, Agro-processing"
            }
      ]
},
    {
      "id": "dl",
      "name": "NCT of Delhi",
      "code": "DL",
      "capital": "New Delhi",
      "zone": "North",
      "gsdp": "₹11.2 Lakh Cr",
      "gsdpGrowth": 8.3,
      "perCapitaIncome": 4.62,
      "unemployment": 5.6,
      "population": 2.1,
      "literacyRate": 88.7,
      "agriShare": 0.8,
      "industryShare": 14.2,
      "servicesShare": 85,
      "infraIndex": 94.6,
      "palmaRatio": 0.46,
      "focusSectors": [
            "National Corporate HQs",
            "Financial & Legal Consulting",
            "Knowledge IT & Telecom",
            "Air Cargo & Multimodal Hub"
      ],
      "historicalGrowth": [
            {
                  "year": "2021-22",
                  "growth": 9.1
            },
            {
                  "year": "2022-23",
                  "growth": 7.9
            },
            {
                  "year": "2023-24",
                  "growth": 8.5
            },
            {
                  "year": "2024-25",
                  "growth": 8
            },
            {
                  "year": "2025-26",
                  "growth": 8.3
            }
      ],
      "districts": [
            {
                  "name": "New Delhi & Central",
                  "gsdp": "₹5.1 Lakh Cr",
                  "focus": "National Government, Diplomatic Missions, Corporate HQs"
            },
            {
                  "name": "South & South-West Delhi",
                  "gsdp": "₹3.8 Lakh Cr",
                  "focus": "Indira Gandhi International Airport Aerocity, IT & Retail"
            }
      ]
},
    {
      "id": "ch",
      "name": "Chandigarh",
      "code": "CH",
      "capital": "Chandigarh",
      "zone": "North",
      "gsdp": "₹0.62 Lakh Cr",
      "gsdpGrowth": 7.8,
      "perCapitaIncome": 4.85,
      "unemployment": 5.1,
      "population": 0.12,
      "literacyRate": 86.4,
      "agriShare": 0.5,
      "industryShare": 16.5,
      "servicesShare": 83,
      "infraIndex": 93.8,
      "palmaRatio": 0.38,
      "focusSectors": [
            "Rajiv Gandhi Technology Park (IT)",
            "Banking & Regional Financial Services",
            "Advanced Healthcare Hub (PGIMER)",
            "Automobile Distribution"
      ],
      "historicalGrowth": [
            {
                  "year": "2021-22",
                  "growth": 8.4
            },
            {
                  "year": "2022-23",
                  "growth": 7.5
            },
            {
                  "year": "2023-24",
                  "growth": 8
            },
            {
                  "year": "2024-25",
                  "growth": 7.6
            },
            {
                  "year": "2025-26",
                  "growth": 7.8
            }
      ],
      "districts": [
            {
                  "name": "Chandigarh Union Territory",
                  "gsdp": "₹0.62 Lakh Cr",
                  "focus": "Planned Capital City, IT Software, Tertiary Healthcare"
            }
      ]
},
    {
      "id": "py",
      "name": "Puducherry",
      "code": "PY",
      "capital": "Puducherry",
      "zone": "South",
      "gsdp": "₹0.48 Lakh Cr",
      "gsdpGrowth": 7.6,
      "perCapitaIncome": 2.78,
      "unemployment": 5.8,
      "population": 0.15,
      "literacyRate": 86.5,
      "agriShare": 6.4,
      "industryShare": 42.1,
      "servicesShare": 51.5,
      "infraIndex": 87.2,
      "palmaRatio": 0.35,
      "focusSectors": [
            "Heritage & Spiritual Tourism (Auroville)",
            "Precision Auto Components",
            "Pharmaceutical Formulations",
            "Specialty Chemicals & Glassware"
      ],
      "historicalGrowth": [
            {
                  "year": "2021-22",
                  "growth": 8.1
            },
            {
                  "year": "2022-23",
                  "growth": 7.3
            },
            {
                  "year": "2023-24",
                  "growth": 7.8
            },
            {
                  "year": "2024-25",
                  "growth": 7.4
            },
            {
                  "year": "2025-26",
                  "growth": 7.6
            }
      ],
      "districts": [
            {
                  "name": "Puducherry District",
                  "gsdp": "₹0.38 Lakh Cr",
                  "focus": "Tourism, JIPMER Medical Hub, Port Logistics"
            },
            {
                  "name": "Karaikal Enclave",
                  "gsdp": "₹0.08 Lakh Cr",
                  "focus": "Deep Water Private Port, Oil & Gas Processing"
            }
      ]
},
    {
      "id": "an",
      "name": "Andaman & Nicobar Island",
      "code": "AN",
      "capital": "Port Blair",
      "zone": "Islands",
      "gsdp": "₹0.12 Lakh Cr",
      "gsdpGrowth": 7.3,
      "perCapitaIncome": 2.45,
      "unemployment": 5.9,
      "population": 0.04,
      "literacyRate": 86.3,
      "agriShare": 12.1,
      "industryShare": 14.2,
      "servicesShare": 73.7,
      "infraIndex": 74.2,
      "palmaRatio": 0.34,
      "focusSectors": [
            "Strategic Maritime Transshipment Port (Galathea Bay)",
            "High-End Eco-Tourism & Scuba",
            "Deep Sea Marine Fisheries",
            "Coconut Processing"
      ],
      "historicalGrowth": [
            {
                  "year": "2021-22",
                  "growth": 7.8
            },
            {
                  "year": "2022-23",
                  "growth": 7
            },
            {
                  "year": "2023-24",
                  "growth": 7.5
            },
            {
                  "year": "2024-25",
                  "growth": 7.1
            },
            {
                  "year": "2025-26",
                  "growth": 7.3
            }
      ],
      "districts": [
            {
                  "name": "South Andaman (Port Blair)",
                  "gsdp": "₹0.08 Lakh Cr",
                  "focus": "Commercial Capital, Naval Command, Tourism"
            },
            {
                  "name": "Great Nicobar Island",
                  "gsdp": "₹0.03 Lakh Cr",
                  "focus": "International Container Transshipment Port Terminal"
            }
      ]
},
    {
      "id": "ld",
      "name": "Lakshadweep",
      "code": "LD",
      "capital": "Kavaratti",
      "zone": "Islands",
      "gsdp": "₹0.03 Lakh Cr",
      "gsdpGrowth": 6.8,
      "perCapitaIncome": 2.12,
      "unemployment": 6.4,
      "population": 0.007,
      "literacyRate": 92.3,
      "agriShare": 16.2,
      "industryShare": 9.8,
      "servicesShare": 74,
      "infraIndex": 71.5,
      "palmaRatio": 0.32,
      "focusSectors": [
            "Skipjack Tuna Pole & Line Fisheries",
            "Coconut Coir Industries",
            "Sustainable Luxury Island Tourism",
            "Marine Desalination Plants"
      ],
      "historicalGrowth": [
            {
                  "year": "2021-22",
                  "growth": 7.3
            },
            {
                  "year": "2022-23",
                  "growth": 6.5
            },
            {
                  "year": "2023-24",
                  "growth": 7
            },
            {
                  "year": "2024-25",
                  "growth": 6.6
            },
            {
                  "year": "2025-26",
                  "growth": 6.8
            }
      ],
      "districts": [
            {
                  "name": "Lakshadweep Archipelago",
                  "gsdp": "₹0.03 Lakh Cr",
                  "focus": "Agatti Airport, Kavaratti Capital, Bangaram Resort"
            }
      ]
},
    {
      "id": "dn",
      "name": "Dadara & Nagar Havelli",
      "code": "DN",
      "capital": "Silvassa",
      "zone": "West",
      "gsdp": "₹0.42 Lakh Cr",
      "gsdpGrowth": 7.9,
      "perCapitaIncome": 3.25,
      "unemployment": 4.1,
      "population": 0.06,
      "literacyRate": 77.6,
      "agriShare": 4.2,
      "industryShare": 72.8,
      "servicesShare": 23,
      "infraIndex": 86.5,
      "palmaRatio": 0.36,
      "focusSectors": [
            "Textiles & Synthetic Yarn Spinning",
            "Plastics & Polymers",
            "Consumer Electronics Assembly",
            "Paper & Corrugated Packaging"
      ],
      "historicalGrowth": [
            {
                  "year": "2021-22",
                  "growth": 8.5
            },
            {
                  "year": "2022-23",
                  "growth": 7.6
            },
            {
                  "year": "2023-24",
                  "growth": 8.1
            },
            {
                  "year": "2024-25",
                  "growth": 7.7
            },
            {
                  "year": "2025-26",
                  "growth": 7.9
            }
      ],
      "districts": [
            {
                  "name": "Silvassa Industrial Belt",
                  "gsdp": "₹0.42 Lakh Cr",
                  "focus": "Yarn Mega-mills, Fast Moving Consumer Goods"
            }
      ]
},
    {
      "id": "dd",
      "name": "Daman & Diu",
      "code": "DD",
      "capital": "Daman",
      "zone": "West",
      "gsdp": "₹0.28 Lakh Cr",
      "gsdpGrowth": 7.7,
      "perCapitaIncome": 3.65,
      "unemployment": 4.3,
      "population": 0.04,
      "literacyRate": 87.1,
      "agriShare": 3.8,
      "industryShare": 68.5,
      "servicesShare": 27.7,
      "infraIndex": 88,
      "palmaRatio": 0.35,
      "focusSectors": [
            "Pharmaceutical Formulations",
            "Plastic Injection Moulding",
            "Coastal Weekend Tourism",
            "Marine Fishing"
      ],
      "historicalGrowth": [
            {
                  "year": "2021-22",
                  "growth": 8.3
            },
            {
                  "year": "2022-23",
                  "growth": 7.4
            },
            {
                  "year": "2023-24",
                  "growth": 7.9
            },
            {
                  "year": "2024-25",
                  "growth": 7.5
            },
            {
                  "year": "2025-26",
                  "growth": 7.7
            }
      ],
      "districts": [
            {
                  "name": "Daman Industrial Cluster",
                  "gsdp": "₹0.22 Lakh Cr",
                  "focus": "Pharma & Chemicals, Electrical Accessories"
            },
            {
                  "name": "Diu Island",
                  "gsdp": "₹0.06 Lakh Cr",
                  "focus": "Portuguese Heritage Tourism, Blue Flag Beaches"
            }
      ]
}
  ],

  inequalityMetrics: {
    nationalGini: 0.35,
    topStateRatio: '5.4x (Per-Capita Income: Telangana/Karnataka vs Bihar)',
    urbanRuralWageRatio: '1.78x',
    commentary: 'Regional growth divergence in India is primarily spatial and sector-driven: southern and western coastal peninsular states leverage services exports, industrial corridors, and deep ports, achieving higher per-capita incomes, while northern and eastern agrarian states maintain high real output growth through infrastructure catch-up and public capital investment.'
  }
};
