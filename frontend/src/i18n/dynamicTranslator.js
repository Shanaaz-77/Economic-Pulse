// Presentation-layer dynamic translator for API-returned descriptions, disclaimers,
// historical episodes, and regional prompts. Preserves all numbers, dates, and official sources.

const EXACT_TRANSLATIONS = {
  hi: {
    // Availability & Card status strings
    'Official data is not currently available for this indicator.': 'इस संकेतक के लिए वर्तमान में आधिकारिक डेटा उपलब्ध नहीं है।',
    'Official data awaiting onboarding': 'आधिकारिक डेटा प्रतीक्षित है',
    'Observed': 'अवलोकित',
    'In DQ Review': 'डेटा गुणवत्ता समीक्षा में',
    'Awaiting Onboarding': 'डेटा प्रतीक्षित',
    'Official baseline': 'आधिकारिक आधार',
    'Verified canonical observation': 'सत्यापित आधिकारिक अवलोकन',
    'Current / Unindexed': 'वर्तमान / गैर-सूचकांकित',
    'Not Applicable / Nominal': 'लागू नहीं / नाममात्र',
    'Official Standard': 'आधिकारिक मानक',
    'Exact Period Match': 'सटीक अवधि मिलान',
    'PostgreSQL Core / Official Cache': 'PostgreSQL कोर / आधिकारिक कैश',
    // Domain categories
    'growth': 'विकास (GDP)',
    'inflation': 'मुद्रास्फीति',
    'employment': 'रोज़गार',
    'fiscal': 'राजकोषीय',
    'monetary': 'मौद्रिक',
    'external': 'बाहरी क्षेत्र',
    'industrial': 'औद्योगिक',
    // Disclaimers
    'Statistical correlation does not establish causation. Observed associations may reflect confounding macroeconomic shocks, bidirectional policy feedback, or simultaneous external trends.':
      'सांख्यिकीय सहसंबंध कारण-प्रभाव सिद्ध नहीं करता। देखे गए संबंध साझा समष्टि आर्थिक आघातों, दो-तरफ़ा नीतिगत प्रभाव या बाहरी रुझानों को दर्शा सकते हैं।',
    'Correlation describes statistical association. It does not establish that one indicator causes changes in another.':
      'सहसंबंध केवल सांख्यिकीय संबंध बताता है। यह सिद्ध नहीं करता कि एक संकेतक दूसरे में बदलाव का कारण है।',
    'Strict inner join on shared observation frequency and canonical period boundaries without synthetic interpolation.':
      'समान आवृत्ति और आधिकारिक अवधि सीमाओं पर सख्त मिलान (बिना किसी कृत्रिम अनुमान के)।',
    // Regional messages & limitations
    'Awaiting official state-level dataset ingestion (RBI HBS / MoSPI NAS / Economic Survey / State DES); no synthetic state figures generated.':
      'आधिकारिक राज्य-स्तरीय डेटासेट अंतर्ग्रहण की प्रतीक्षा है (RBI HBS / MoSPI NAS / Economic Survey / State DES); कोई कृत्रिम राज्य आंकड़ा नहीं बनाया गया है।',
    'No synthetic state-level figures are generated when official observations are absent.':
      'जब आधिकारिक अवलोकन उपलब्ध न हों, तब कोई कृत्रिम राज्य-स्तरीय आंकड़ा नहीं बनाया जाता।',
    'Pre-2014 Andhra Pradesh aggregates are structurally discontinuous after the June 2, 2014 Telangana bifurcation.':
      '2 जून 2014 को तेलंगाना विभाजन के बाद 2014 से पहले के आंध्र प्रदेश के आंकड़े संरचनात्मक रूप से अलग हैं।',
    // Transmission verdict & notes
    'Caution: Persistent Level Trend Risk': 'सावधानी: लगातार स्तर प्रवृत्ति जोखिम',
    'Direct daily RBI Policy Repo Rate series awaits RBI DBIE non-commercial clearance; Overnight Call Rate captures the monthly policy corridor cleanly.':
      'दैनिक RBI नीतिगत रेपो दर श्रृंखला RBI DBIE की अनुमति की प्रतीक्षा में है; ओवरनाइट कॉल रेट मासिक नीतिगत दायरे को स्पष्ट रूप से दर्शाती है।',
    'Under Taylor-rule and flexible inflation targeting frameworks, sustained upward deviations in CPI inflation lead central banks to raise short-term policy rates, lifting overnight interbank money-market rates.':
      'टेलर-नियम और लचीले मुद्रास्फीति लक्ष्य ढांचे के तहत, CPI मुद्रास्फीति में लगातार वृद्धि होने पर केंद्रीय बैंक अल्पकालिक नीतिगत दरें बढ़ाते हैं, जिससे अंतर-बैंक कॉल दरें बढ़ती हैं।',
    'Higher CPI Inflation → MPC Repo/Corridor Tightening → Higher Overnight Call/Money-Market Rate → Tighter Financial Conditions.':
      'अधिक CPI मुद्रास्फीति → MPC रेपो दर में सख्ती → उच्च ओवरनाइट कॉल दर → सख्त वित्तीय स्थितियाँ।',
    'Raw levels exhibit high persistence (AR1 >= 0.85); compare First Difference (Δ) or YoY / % Change transformations to evaluate whether co-movement holds beyond shared secular trends.':
      'मूल स्तरों में उच्च निरंतरता (AR1 >= 0.85) दिखती है; यह जाँचने के लिए प्रथम अंतर (Δ) या वार्षिक % परिवर्तन की तुलना करें।',
    // Confounding variables
    'Administered interest-rate regimes prior to post-1991 financial liberalisation':
      '1991 के वित्तीय उदारीकरण से पहले की प्रशासित ब्याज दर व्यवस्थाएँ',
    'Global monetary conditions (US Fed funds rate) and banking-system excess liquidity (SDF/VRRR)':
      'वैश्विक मौद्रिक स्थितियाँ (US Fed दर) और बैंकिंग प्रणाली की अतिरिक्त तरलता (SDF/VRRR)',
    'Temporary supply shocks from erratic monsoons or global crude oil spikes':
      'अनियमित मानसून या वैश्विक कच्चे तेल की कीमतों में उछाल से अस्थायी आपूर्ति आघात',
    // Frequencies & Scopes
    'Annual': 'वार्षिक',
    'Monthly': 'मासिक',
    'Quarterly': 'तिमाही',
    'Daily': 'दैनिक',
    // 38 Official Indicator Titles
    'Central government debt, total (% of GDP)': 'केंद्र सरकार का कुल ऋण (GDP का %)',
    'Current account balance (% of GDP)': 'चालू खाता शेष (GDP का %)',
    'Exports of goods and services (% of GDP)': 'वस्तुओं और सेवाओं का निर्यात (GDP का %)',
    'Imports of goods and services (% of GDP)': 'वस्तुओं और सेवाओं का आयात (GDP का %)',
    'Official exchange rate (LCU per US$, period average)': 'आधिकारिक विनिमय दर (INR प्रति US$, औसत)',
    'Total reserves (includes gold, current US$)': 'कुल विदेशी मुद्रा भंडार (स्वर्ण सहित, US$)',
    'GDP (constant 2015 US$)': 'जीडीपी (स्थिर 2015 US$)',
    'GDP (current US$)': 'जीडीपी (वर्तमान US$)',
    'GDP growth (annual %)': 'जीडीपी वृद्धि (वार्षिक %)',
    'GDP per capita (constant 2015 US$)': 'प्रति व्यक्ति जीडीपी (स्थिर 2015 US$)',
    'GDP per capita (current US$)': 'प्रति व्यक्ति जीडीपी (वर्तमान US$)',
    'Gross fixed capital formation (% of GDP)': 'सकल स्थिर पूंजी निर्माण (GDP का %)',
    'Inflation, consumer prices (annual %)': 'उपभोक्ता मूल्य मुद्रास्फीति (वार्षिक %)',
    'Lending interest rate (%)': 'ऋण ब्याज दर (%)',
    'Population, total': 'कुल जनसंख्या',
    'Tax revenue (% of GDP)': 'कर राजस्व (GDP का %)',
    'Unemployment, total (% of total labor force, ILO est.)': 'बेरोज़गारी दर (कुल श्रम बल का %, ILO)',
    'Broad money (% of GDP)': 'व्यापक मुद्रा (M3, GDP का %)',
    'Consumer price index (2010 = 100)': 'उपभोक्ता मूल्य सूचकांक (2010 = 100)',
    'Foreign direct investment, net inflows (BoP, current US$)': 'प्रत्यक्ष विदेशी निवेश, शुद्ध अंतर्प्रवाह (US$)',
    'Inflation, GDP deflator (annual %)': 'जीडीपी डिफ्लेटर मुद्रास्फीति (वार्षिक %)',
    'Gross savings (% of GDP)': 'सकल बचत (GDP का %)',
    'Agriculture, forestry, and fishing, value added (% of GDP)': 'कृषि, वानिकी और मत्स्य पालन (GDP का %)',
    'Industry (including construction), value added (% of GDP)': 'उद्योग और निर्माण (GDP का %)',
    'Manufacturing, value added (% of GDP)': 'विनिर्माण क्षेत्र का योगदान (GDP का %)',
    'Services, value added (% of GDP)': 'सेवा क्षेत्र का योगदान (GDP का %)',
    'Labor force, total': 'कुल श्रम बल',
    'Manufacturing, value added (annual % growth)': 'विनिर्माण क्षेत्र वृद्धि (वार्षिक %)',
    'Domestic credit to private sector (% of GDP)': 'निजी क्षेत्र को घरेलू ऋण (GDP का %)',
    'Real interest rate (%)': 'वास्तविक ब्याज दर (%)',
    'Real GSDP Growth at Constant Prices (Selected Major States, 2011-12 Base)': 'वास्तविक राज्य जीडीपी (GSDP) वृद्धि (2011-12 आधार)',
    'Net State Domestic Product at Current Prices (2011-12 Series)': 'शुद्ध राज्य घरेलू उत्पाद (NSDP, वर्तमान मूल्य)',
    'Growth of NSDP at Current Prices (2011-12 Series)': 'NSDP वृद्धि दर (वर्तमान मूल्य, 2011-12 श्रृंखला)',
    'Per Capita NSDP at Current Prices (2011-12 Series)': 'प्रति व्यक्ति NSDP (वर्तमान मूल्य, 2011-12 श्रृंखला)',
    'Growth of Per Capita NSDP at Current Prices (2011-12 Series)': 'प्रति व्यक्ति NSDP वृद्धि दर (वर्तमान मूल्य)',
    'State Labour Force Participation Rate (Age 15+, CWS, %)': 'राज्य श्रम बल भागीदारी दर (आयु 15+, CWS, %)',
    'State Unemployment Rate (Age 15+, CWS, %)': 'राज्य बेरोज़गारी दर (आयु 15+, CWS, %)',
    'State Worker Population Ratio (Age 15+, CWS, %)': 'राज्य श्रमिक जनसंख्या अनुपात (आयु 15+, CWS, %)',
    // Indicator descriptions & hypotheses
    'Demand-pull vs. supply-shock duality: buoyant aggregate demand can raise both output growth and CPI inflation together, whereas commodity or food supply shocks typically raise inflation while dampening real growth.':
      'मांग-जनित बनाम आपूर्ति-आघात प्रभाव: मजबूत मांग विकास और CPI मुद्रास्फीति दोनों को बढ़ा सकती है, जबकि खाद्य या ईंधन आपूर्ति आघात महंगाई बढ़ाकर विकास को धीमा करते हैं।',
    'Monetary policy feedback: persistent CPI acceleration above tolerance bands can prompt tighter financial conditions that moderate subsequent growth with a lag.':
      'मौद्रिक नीति प्रतिक्रिया: सहनशीलता सीमा से ऊपर लगातार CPI वृद्धि से ब्याज दरें सख्त होती हैं, जिससे कुछ समय बाद विकास धीमा हो सकता है।',
    'Supply-shock vs. demand-shock identification using core/food CPI sub-indices and high-frequency output gap measures.':
      'कोर और खाद्य CPI उप-सूचकांकों तथा उच्च-आवृत्ति उत्पादन अंतर के आधार पर आपूर्ति बनाम मांग आघात की पहचान आवश्यक है।',
    'Lag-structure regression controlling for monetary policy rates, fiscal impulse, and global commodity prices.':
      'मौद्रिक नीति दरों, राजकोषीय प्रोत्साहन और वैश्विक कमोडिटी कीमतों को नियंत्रित करते हुए लैग-संरचना प्रतिगमन आवश्यक है।',
    // Historical episode titles
    '1991 BoP Crisis & Economic Liberalisation': '1991 भुगतान संतुलन संकट और आर्थिक उदारीकरण',
    '2008–09 Global Financial Crisis': '2008–09 वैश्विक वित्तीय संकट',
    '2013 Taper Tantrum & High-CPI Episode': '2013 टेपर टैंट्रम और उच्च CPI अवधि',
    '2016–17 Flexible Inflation Targeting & Demonetization': '2016–17 लचीला मुद्रास्फीति लक्ष्य और विमुद्रीकरण',
    '2020–21 COVID-19 Pandemic Contraction & Rebound': '2020–21 कोविड-19 महामारी संकुचन और पुनरुद्धार',
    '2022–23 Global Commodity Shock & Rate Tightening': '2022–23 वैश्विक कमोडिटी आघात और दर वृद्धि',
  },
  te: {
    'Official data is not currently available for this indicator.': 'ఈ సూచికకు ప్రస్తుతం అధికారిక డేటా అందుబాటులో లేదు.',
    'Official data awaiting onboarding': 'అధికారిక డేటా కోసం వేచి ఉంది',
    'Observed': 'పరిశీలించబడింది',
    'In DQ Review': 'డేటా నాణ్యత సమీక్షలో',
    'Awaiting Onboarding': 'డేటా కోసం వేచి ఉంది',
    'Official baseline': 'అధికారిక ఆధారం',
    'Verified canonical observation': 'ధృవీకరించబడిన అధికారిక పరిశీలన',
    'Current / Unindexed': 'ప్రస్తుతం / సూచీకరించబడనిది',
    'Not Applicable / Nominal': 'వర్తించదు / నామమాత్రపు',
    'Official Standard': 'అధికారిక ప్రమాణం',
    'Exact Period Match': 'ఖచ్చితమైన కాల సరిపోలిక',
    'PostgreSQL Core / Official Cache': 'PostgreSQL కోర్ / అధికారిక క్యాష్',
    'growth': 'వృద్ధి (GDP)',
    'inflation': 'ద్రవ్యోల్బణం',
    'employment': 'ఉపాధి',
    'fiscal': 'ఆర్థిక (Fiscal)',
    'monetary': 'ద్రవ్య విధానం',
    'external': 'బాహ్య రంగం',
    'industrial': 'పారిశ్రామిక',
    'Statistical correlation does not establish causation. Observed associations may reflect confounding macroeconomic shocks, bidirectional policy feedback, or simultaneous external trends.':
      'గణాంక సహసంబంధం కారణ-ఫలిత సంబంధాన్ని నిర్ధారించదు. గమనించిన సంబంధాలు ఉమ్మడి స్థూల ఆర్థిక షాక్‌లు, విధాన ప్రతిస్పందన లేదా బాహ్య ధోరణులను ప్రతిబింబించవచ్చు.',
    'Correlation describes statistical association. It does not establish that one indicator causes changes in another.':
      'సహసంబంధం గణాంక అనుబంధాన్ని మాత్రమే వివరిస్తుంది. ఒక సూచిక మరొకదానిలో మార్పుకు కారణమని ఇది నిరూపించదు.',
    'Strict inner join on shared observation frequency and canonical period boundaries without synthetic interpolation.':
      'ఒకే తరచుదనం మరియు ఖచ్చితమైన కాలావధుల ఆధారంగా కృత్రిమ విలువలు లేకుండా నేరుగా సరిపోల్చబడింది.',
    'Awaiting official state-level dataset ingestion (RBI HBS / MoSPI NAS / Economic Survey / State DES); no synthetic state figures generated.':
      'అధికారిక రాష్ట్ర-స్థాయి డేటాసెట్ కోసం వేచి ఉంది (RBI HBS / MoSPI NAS / Economic Survey / State DES); కృత్రిమ రాష్ట్ర గణాంకాలు రూపొందించబడలేదు.',
    'No synthetic state-level figures are generated when official observations are absent.':
      'అధికారిక పరిశీలనలు లేనప్పుడు కృత్రిమ రాష్ట్ర-స్థాయి గణాంకాలు ఎప్పుడూ రూపొందించబడవు.',
    'Pre-2014 Andhra Pradesh aggregates are structurally discontinuous after the June 2, 2014 Telangana bifurcation.':
      'జూన్ 2, 2014 తెలంగాణ విభజన తర్వాత 2014 ముందు ఆంధ్రప్రదేశ్ గణాంకాలు నిర్మాణాత్మకంగా వేరుగా ఉంటాయి.',
    'Caution: Persistent Level Trend Risk': 'హెచ్చరిక: దీర్ఘకాలిక స్థాయి ధోరణి ప్రమాదం',
    'Direct daily RBI Policy Repo Rate series awaits RBI DBIE non-commercial clearance; Overnight Call Rate captures the monthly policy corridor cleanly.':
      'రోజువారీ RBI రెపో రేటు శ్రేణి RBI DBIE అనుమతి కోసం వేచి ఉంది; ఓవర్‌నైట్ కాల్ రేటు నెలవారీ విధాన కారిడార్‌ను స్పష్టంగా చూపుతుంది.',
    'Under Taylor-rule and flexible inflation targeting frameworks, sustained upward deviations in CPI inflation lead central banks to raise short-term policy rates, lifting overnight interbank money-market rates.':
      'టేలర్ నియమం మరియు ద్రవ్యోల్బణ లక్ష్య విధానం ప్రకారం, CPI ద్రవ్యోల్బణం నిరంతరం పెరిగితే కేంద్ర బ్యాంకులు స్వల్పకాలిక విధాన వడ్డీ రేట్లను పెంచుతాయి.',
    'Higher CPI Inflation → MPC Repo/Corridor Tightening → Higher Overnight Call/Money-Market Rate → Tighter Financial Conditions.':
      'అధిక CPI ద్రవ్యోల్బణం → MPC రెపో రేటు పెంపు → అధిక ఓవర్‌నైట్ కాల్ రేటు → కఠిన ఆర్థిక పరిస్థితులు.',
    'Raw levels exhibit high persistence (AR1 >= 0.85); compare First Difference (Δ) or YoY / % Change transformations to evaluate whether co-movement holds beyond shared secular trends.':
      'అసలు స్థాయిలలో అధిక కొనసాగింపు (AR1 >= 0.85) ఉంది; అసలు సంబంధాన్ని పరీక్షించడానికి మొదటి తేడా (Δ) లేదా వార్షిక % మార్పులను పోల్చండి.',
    'Administered interest-rate regimes prior to post-1991 financial liberalisation':
      '1991 ఆర్థిక సరళీకరణకు ముందు ఉన్న నియంత్రిత వడ్డీ రేటు విధానాలు',
    'Global monetary conditions (US Fed funds rate) and banking-system excess liquidity (SDF/VRRR)':
      'ప్రపంచ ద్రవ్య పరిస్థితులు (US Fed రేటు) మరియు బ్యాంకింగ్ వ్యవస్థ అదనపు లిక్విడిటీ (SDF/VRRR)',
    'Temporary supply shocks from erratic monsoons or global crude oil spikes':
      'అసమాన రుతుపవనాలు లేదా ప్రపంచ ముడి చమురు ధరల పెరుగుదల వల్ల తాత్కాలిక సరఫరా షాక్‌లు',
    'Annual': 'వార్షిక',
    'Monthly': 'నెలవారీ',
    'Quarterly': 'త్రైమాసిక',
    'Daily': 'రోజువారీ',
    'Central government debt, total (% of GDP)': 'కేంద్ర ప్రభుత్వ మొత్తం రుణం (GDP లో %)',
    'Current account balance (% of GDP)': 'కరెంట్ ఖాతా సమతుల్యత (GDP లో %)',
    'Exports of goods and services (% of GDP)': 'వస్తువులు మరియు సేవల ఎగుమతులు (GDP లో %)',
    'Imports of goods and services (% of GDP)': 'వస్తువులు మరియు సేవల దిగుమతులు (GDP లో %)',
    'Official exchange rate (LCU per US$, period average)': 'అధికారిక మారకం రేటు (US$ కు INR, సగటు)',
    'Total reserves (includes gold, current US$)': 'మొత్తం విదేశీ మారక నిల్వలు (బంగారంతో సహా, US$)',
    'GDP (constant 2015 US$)': 'GDP (స్థిర 2015 US$)',
    'GDP (current US$)': 'GDP (ప్రస్తుత US$)',
    'GDP growth (annual %)': 'GDP వృద్ధి (వార్షిక %)',
    'GDP per capita (constant 2015 US$)': 'తలసరి GDP (స్థిర 2015 US$)',
    'GDP per capita (current US$)': 'తలసరి GDP (ప్రస్తుత US$)',
    'Gross fixed capital formation (% of GDP)': 'స్థూల స్థిర మూలధన నిర్మాణం (GDP లో %)',
    'Inflation, consumer prices (annual %)': 'వినియోగదారుల ధరల ద్రవ్యోల్బణం (వార్షిక %)',
    'Lending interest rate (%)': 'రుణ వడ్డీ రేటు (%)',
    'Population, total': 'మొత్తం జనాభా',
    'Tax revenue (% of GDP)': 'పన్ను ఆదాయం (GDP లో %)',
    'Unemployment, total (% of total labor force, ILO est.)': 'నిరుద్యోగిత రేటు (మొత్తం శ్రామిక శక్తిలో %, ILO)',
    'Broad money (% of GDP)': 'బ్రాడ్ మనీ (M3, GDP లో %)',
    'Consumer price index (2010 = 100)': 'వినియోగదారుల ధరల సూచిక (2010 = 100)',
    'Foreign direct investment, net inflows (BoP, current US$)': 'విదేశీ ప్రత్యక్ష పెట్టుబడులు, నికర ప్రవాహం (US$)',
    'Inflation, GDP deflator (annual %)': 'GDP డిఫ్లేటర్ ద్రవ్యోల్బణం (వార్షిక %)',
    'Gross savings (% of GDP)': 'స్థూల పొదుపు (GDP లో %)',
    'Agriculture, forestry, and fishing, value added (% of GDP)': 'వ్యవసాయం, అటవీ మరియు మత్స్య రంగం (GDP లో %)',
    'Industry (including construction), value added (% of GDP)': 'పరిశ్రమలు మరియు నిర్మాణం (GDP లో %)',
    'Manufacturing, value added (% of GDP)': 'తయారీ రంగం వాటా (GDP లో %)',
    'Services, value added (% of GDP)': 'సేవా రంగం వాటా (GDP లో %)',
    'Labor force, total': 'మొత్తం శ్రామిక శక్తి',
    'Manufacturing, value added (annual % growth)': 'తయారీ రంగ వృద్ధి (వార్షిక %)',
    'Domestic credit to private sector (% of GDP)': 'ప్రైవేట్ రంగానికి దేశీయ రుణం (GDP లో %)',
    'Real interest rate (%)': 'నిజమైన వడ్డీ రేటు (%)',
    'Real GSDP Growth at Constant Prices (Selected Major States, 2011-12 Base)': 'నిజమైన రాష్ట్ర GSDP వృద్ధి (2011-12 ఆధారం)',
    'Net State Domestic Product at Current Prices (2011-12 Series)': 'నికర రాష్ట్ర దేశీయోత్పత్తి (NSDP, ప్రస్తుత ధరలు)',
    'Growth of NSDP at Current Prices (2011-12 Series)': 'NSDP వృద్ధి రేటు (ప్రస్తుత ధరలు, 2011-12 శ్రేణి)',
    'Per Capita NSDP at Current Prices (2011-12 Series)': 'తలసరి NSDP (ప్రస్తుత ధరలు, 2011-12 శ్రేణి)',
    'Growth of Per Capita NSDP at Current Prices (2011-12 Series)': 'తలసరి NSDP వృద్ధి రేటు (ప్రస్తుత ధరలు)',
    'State Labour Force Participation Rate (Age 15+, CWS, %)': 'రాష్ట్ర శ్రామిక శక్తి భాగస్వామ్య రేటు (15+, CWS, %)',
    'State Unemployment Rate (Age 15+, CWS, %)': 'రాష్ట్ర నిరుద్యోగిత రేటు (15+, CWS, %)',
    'State Worker Population Ratio (Age 15+, CWS, %)': 'రాష్ట్ర కార్మిక జనాభా నిష్పత్తి (15+, CWS, %)',
    'Demand-pull vs. supply-shock duality: buoyant aggregate demand can raise both output growth and CPI inflation together, whereas commodity or food supply shocks typically raise inflation while dampening real growth.':
      'డిమాండ్ vs సరఫరా షాక్ ప్రభావం: బలమైన డిమాండ్ వృద్ధి మరియు CPI ద్రవ్యోల్బణం రెండింటినీ పెంచవచ్చు, కానీ ఆహార లేదా ఇంధన సరఫరా షాక్‌లు ద్రవ్యోల్బణాన్ని పెంచి వృద్ధిని తగ్గిస్తాయి.',
    'Monetary policy feedback: persistent CPI acceleration above tolerance bands can prompt tighter financial conditions that moderate subsequent growth with a lag.':
      'ద్రవ్య విధాన ప్రతిస్పందన: సహన పరిధి కంటే ఎక్కువగా CPI పెరిగితే కఠిన ఆర్థిక పరిస్థితులు ఏర్పడి తదుపరి వృద్ధి నెమ్మదించవచ్చు.',
    'Supply-shock vs. demand-shock identification using core/food CPI sub-indices and high-frequency output gap measures.':
      'కోర్/ఆహార CPI ఉప-సూచికలు మరియు అధిక-తరచుదన అవుట్‌పుట్ గ్యాప్ ఆధారంగా సరఫరా vs డిమాండ్ షాక్ గుర్తింపు అవసరం.',
    'Lag-structure regression controlling for monetary policy rates, fiscal impulse, and global commodity prices.':
      'ద్రవ్య విధాన రేట్లు, ఆర్థిక ప్రేరణ మరియు ప్రపంచ కమోడిటీ ధరలను నియంత్రిస్తూ లాగ్-స్ట్రక్చర్ రిగ్రెషన్ అవసరం.',
    '1991 BoP Crisis & Economic Liberalisation': '1991 చెల్లింపుల సంతులన సంక్షోభం & ఆర్థిక సరళీకరణ',
    '2008–09 Global Financial Crisis': '2008–09 ప్రపంచ ఆర్థిక సంక్షోభం',
    '2013 Taper Tantrum & High-CPI Episode': '2013 టేపర్ ట్యాంట్రమ్ & అధిక CPI కాలం',
    '2016–17 Flexible Inflation Targeting & Demonetization': '2016–17 ద్రవ్యోల్బణ లక్ష్య విధానం & నోట్ల రద్దు',
    '2020–21 COVID-19 Pandemic Contraction & Rebound': '2020–21 కోవిడ్-19 మహమ్మారి సంకోచం & పునరుద్ధరణ',
    '2022–23 Global Commodity Shock & Rate Tightening': '2022–23 ప్రపంచ కమోడిటీ షాక్ & వడ్డీ రేట్ల పెంపు',
  },
};

const PATTERN_RULES = {
  hi: [
    [
      /^Latest official ([A-Z0-9_-]+) release:\s*(.+)$/i,
      (_, reg, yr) => `नवीनतम आधिकारिक ${reg} डेटा: ${yr}`,
    ],
    [
      /^Explore (.+?)'s Economic Clusters \((\d+) mapped\)$/i,
      (_, st, cnt) => `${st} के आर्थिक केंद्र देखें (${cnt} चिह्नित)`,
    ],
    [
      /^Inspect Data Gaps for (.+)$/i,
      (_, st) => `${st} के लिए डेटा अंतराल जाँचें`,
    ],
    [
      /^Regime shift detected:\s*correlation flipped sign from r=([^\s]+) \(([^)]+)\) to r=([^\s]+) \(([^)]+)\)\.?$/i,
      (_, r1, p1, r2, p2) =>
        `व्यवस्था परिवर्तन देखा गया: सहसंबंध r=${r1} (${p1}) से बदलकर r=${r2} (${p2}) हो गया।`,
    ],
    [
      /^Across N=(\d+) aligned periods \(([^)]+)\),\s*(.+?) and (.+?) exhibit (.+?) \(Pearson r = ([^,]+), Spearman ρ = ([^)]+)\)\..*$/i,
      (_, n, span, a, b, _rel, r, rho) =>
        `${n} संरेखित अवधियों (${span}) में ${a} और ${b} के बीच सांख्यिकीय संबंध देखा गया (Pearson r = ${r}, Spearman ρ = ${rho})। यह केवल सह-गति दर्शाता है, कारण-प्रभाव का प्रमाण नहीं।`,
    ],
    [
      /^Sample size N=(\d+) supports p-value interpretation.*$/i,
      (_, n) => `नमूना आकार N=${n} सांख्यिकीय p-मान व्याख्या के लिए पर्याप्त है।`,
    ],
    [
      /^National\s*•\s*(.+)$/i,
      (_, code) => `राष्ट्रीय • ${code}`,
    ],
    [
      /^State\s*•\s*(.+)$/i,
      (_, code) => `राज्य • ${code}`,
    ],
    [
      /^Over (\d+) verified periods \(([^)]+)\) in ([^,]+), (.+?) moved from ([^\s]+) to ([^\s]+) ([^(]+)\(range: low of ([^\s]+) in ([^\s]+) to high of ([^\s]+) in ([^)]+)\)\.?$/i,
      (_, n, span, reg, label, v1, v2, unit, lo, loP, hi, hiP) =>
        `${reg} में ${n} सत्यापित अवधियों (${span}) में ${label} ${v1} से ${v2} ${unit.trim()} रहा (न्यूनतम ${lo} [${loP}], अधिकतम ${hi} [${hiP}])।`,
    ],
    [
      /^Across (\d+) period-to-period transitions, both series moved in the same direction (\d+) times \(([^)]+)\) and in opposite directions (\d+) times \(([^)]+)\)\.?$/i,
      (_, n, same, samePct, opp, oppPct) =>
        `${n} अवधि-दर-अवधि बदलावों में दोनों श्रृंखलाएँ ${same} बार (${samePct}) एक ही दिशा में और ${opp} बार (${oppPct}) विपरीत दिशा में चलीं।`,
    ],
    [
      /^Widest indexed divergence occurred in ([^\s]+) \(indexed gap = ([^;]+); ([^=]+)= ([^,]+), ([^=]+)= ([^)]+)\)(?:, followed by ([^)]+)\))?\.?$/i,
      (_, yr, gap, a, va, b, vb) =>
        `सबसे बड़ा सूचकांक अंतर ${yr} में देखा गया (अंतर = ${gap}; ${a}= ${va}, ${b}= ${vb})।`,
    ],
    [
      /^Quarantined staging outliers excluded:\s*(.+)$/i,
      (_, codes) => `डेटा गुणवत्ता में रोके गए आउटलायर अलग रखे गए: ${codes}`,
    ],
    [
      /^(.+?)\s*\(World Bank WDI ([^)]+)\)\.?$/i,
      (_, desc, code) => `${desc} — आधिकारिक World Bank WDI श्रृंखला (${code})।`,
    ],
  ],
  te: [
    [
      /^Latest official ([A-Z0-9_-]+) release:\s*(.+)$/i,
      (_, reg, yr) => `తాజా అధికారిక ${reg} విడుదల: ${yr}`,
    ],
    [
      /^Explore (.+?)'s Economic Clusters \((\d+) mapped\)$/i,
      (_, st, cnt) => `${st} ఆర్థిక కేంద్రాలను చూడండి (${cnt} మ్యాప్ చేయబడ్డాయి)`,
    ],
    [
      /^Inspect Data Gaps for (.+)$/i,
      (_, st) => `${st} కోసం డేటా అంతరాలను పరిశీలించండి`,
    ],
    [
      /^Regime shift detected:\s*correlation flipped sign from r=([^\s]+) \(([^)]+)\) to r=([^\s]+) \(([^)]+)\)\.?$/i,
      (_, r1, p1, r2, p2) =>
        `విధాన మార్పు గుర్తించబడింది: సహసంబంధం r=${r1} (${p1}) నుండి r=${r2} (${p2}) కు మారింది.`,
    ],
    [
      /^Across N=(\d+) aligned periods \(([^)]+)\),\s*(.+?) and (.+?) exhibit (.+?) \(Pearson r = ([^,]+), Spearman ρ = ([^)]+)\)\..*$/i,
      (_, n, span, a, b, _rel, r, rho) =>
        `${n} సరిపోలిన కాలావధులలో (${span}) ${a} మరియు ${b} మధ్య గణాంక సంబంధం కనిపించింది (Pearson r = ${r}, Spearman ρ = ${rho}). ఇది సహ-చలనాన్ని మాత్రమే చూపుతుంది, కారణ-ఫలితాన్ని కాదు.`,
    ],
    [
      /^Sample size N=(\d+) supports p-value interpretation.*$/i,
      (_, n) => `నమూనా పరిమాణం N=${n} గణాంక p-విలువ వివరణకు అనుకూలంగా ఉంది.`,
    ],
    [
      /^National\s*•\s*(.+)$/i,
      (_, code) => `జాతీయ • ${code}`,
    ],
    [
      /^State\s*•\s*(.+)$/i,
      (_, code) => `రాష్ట్రం • ${code}`,
    ],
    [
      /^Over (\d+) verified periods \(([^)]+)\) in ([^,]+), (.+?) moved from ([^\s]+) to ([^\s]+) ([^(]+)\(range: low of ([^\s]+) in ([^\s]+) to high of ([^\s]+) in ([^)]+)\)\.?$/i,
      (_, n, span, reg, label, v1, v2, unit, lo, loP, hi, hiP) =>
        `${reg} లో ${n} ధృవీకరించబడిన కాలావధులలో (${span}) ${label} ${v1} నుండి ${v2} ${unit.trim()} కు మారింది (కనిష్టం ${lo} [${loP}], గరిష్టం ${hi} [${hiP}]).`,
    ],
    [
      /^Across (\d+) period-to-period transitions, both series moved in the same direction (\d+) times \(([^)]+)\) and in opposite directions (\d+) times \(([^)]+)\)\.?$/i,
      (_, n, same, samePct, opp, oppPct) =>
        `${n} కాల-మధ్య మార్పులలో రెండు శ్రేణులు ${same} సార్లు (${samePct}) ఒకే దిశలో మరియు ${opp} సార్లు (${oppPct}) వ్యతిరేక దిశలో కదిలాయి.`,
    ],
    [
      /^Widest indexed divergence occurred in ([^\s]+) \(indexed gap = ([^;]+); ([^=]+)= ([^,]+), ([^=]+)= ([^)]+)\)(?:, followed by ([^)]+)\))?\.?$/i,
      (_, yr, gap, a, va, b, vb) =>
        `అత్యధిక సూచిక వ్యత్యాసం ${yr} లో నమోదైంది (వ్యత్యాసం = ${gap}; ${a}= ${va}, ${b}= ${vb}).`,
    ],
    [
      /^Quarantined staging outliers excluded:\s*(.+)$/i,
      (_, codes) => `డేటా నాణ్యత సమీక్షలో నిలిపివేసినవి మినహాయించబడ్డాయి: ${codes}`,
    ],
    [
      /^(.+?)\s*\(World Bank WDI ([^)]+)\)\.?$/i,
      (_, desc, code) => `${desc} — అధికారిక World Bank WDI శ్రేణి (${code}).`,
    ],
  ],
};

export function translateDynamicText(text, language = 'en') {
  if (!text || typeof text !== 'string' || language === 'en') return text;
  const trimmed = text.trim();
  if (!trimmed) return text;

  const exact = EXACT_TRANSLATIONS[language]?.[trimmed];
  if (exact) return exact;

  const rules = PATTERN_RULES[language] || [];
  for (const [regex, replacer] of rules) {
    const match = trimmed.match(regex);
    if (match) {
      return replacer(...match);
    }
  }
  return text;
}
