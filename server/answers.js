// Checked answers for common emergencies and questions, in English, Kannada and Hindi.
// These are used before the AI, so the most important safety steps are always correct and clear.

const TOPICS = [
  {
    match: /accident|crash|collision|ಅಪಘಾತ|ದುರ್ಘಟನೆ|दुर्घटना|हादसा|ऐक्सीडेंट/i,
    answers: {
      en: [
        'Safety first.',
        '1. Do not stand in the middle of the road. Keep a safe distance from the vehicles.',
        '2. If a wire is down, or there is fire or petrol smell, move at least 10 metres away. Do not smoke.',
        '3. Call 112 at once. Give the place, the nearest landmark and the number of injured people.',
        '4. Do not move an injured person unless there is fire or other danger.',
        '5. If there is bleeding, press a clean cloth firmly on the wound.',
        '6. Keep the injured person warm and calm. Do not give food or water.',
        '7. Warn approaching drivers from a safe distance by waving your arms.',
        '8. If you can, note the vehicle number and tell the police.',
        'If the road is damaged, report it on the Report a Problem page of ModernVillage.',
      ].join('\n'),
      kn: [
        'ಮೊದಲು ಸುರಕ್ಷತೆ.',
        '1. ರಸ್ತೆಯ ಮಧ್ಯದಲ್ಲಿ ನಿಲ್ಲಬೇಡಿ. ವಾಹನಗಳಿಂದ ಸುರಕ್ಷಿತ ದೂರದಲ್ಲಿರಿ.',
        '2. ತಂತಿ ಬಿದ್ದಿದ್ದರೆ, ಬೆಂಕಿ ಅಥವಾ ಪೆಟ್ರೋಲ್ ವಾಸನೆ ಇದ್ದರೆ ಕನಿಷ್ಠ 10 ಮೀಟರ್ ದೂರ ಹೋಗಿ. ಧೂಮಪಾನ ಮಾಡಬೇಡಿ.',
        '3. ತಕ್ಷಣ 112 ಗೆ ಕರೆ ಮಾಡಿ. ಸ್ಥಳದ ಹೆಸರು, ಹತ್ತಿರದ ಗುರುತು ಮತ್ತು ಗಾಯಗೊಂಡವರ ಸಂಖ್ಯೆ ಹೇಳಿ.',
        '4. ಬೆಂಕಿ ಅಥವಾ ಬೇರೆ ಅಪಾಯ ಇಲ್ಲದಿದ್ದರೆ ಗಾಯಗೊಂಡವರನ್ನು ಅಲುಗಾಡಿಸಬೇಡಿ.',
        '5. ರಕ್ತ ಬರುತ್ತಿದ್ದರೆ ಸ್ವಚ್ಛವಾದ ಬಟ್ಟೆಯಿಂದ ಗಾಯದ ಮೇಲೆ ಗಟ್ಟಿಯಾಗಿ ಒತ್ತಿ ಹಿಡಿಯಿರಿ.',
        '6. ಗಾಯಗೊಂಡವರನ್ನು ಬೆಚ್ಚಗಿಡಿ ಮತ್ತು ಶಾಂತವಾಗಿರಲು ಹೇಳಿ. ಆಹಾರ ಅಥವಾ ನೀರು ಕೊಡಬೇಡಿ.',
        '7. ಬರುತ್ತಿರುವ ವಾಹನಗಳಿಗೆ ಸುರಕ್ಷಿತ ದೂರದಿಂದ ಕೈ ಬೀಸಿ ಎಚ್ಚರಿಕೆ ಕೊಡಿ.',
        '8. ಸಾಧ್ಯವಾದರೆ ವಾಹನದ ನಂಬರ್ ಬರೆದಿಟ್ಟುಕೊಳ್ಳಿ ಮತ್ತು ಪೊಲೀಸರಿಗೆ ತಿಳಿಸಿ.',
        'ರಸ್ತೆ ಹಾಳಾಗಿದ್ದರೆ ModernVillage ನ ‘ಸಮಸ್ಯೆ ವರದಿ ಮಾಡಿ’ ಪುಟದಲ್ಲಿ ವರದಿ ಮಾಡಿ.',
      ].join('\n'),
      hi: [
        'सबसे पहले सुरक्षा।',
        '1. सड़क के बीच में न खड़े हों। वाहनों से सुरक्षित दूरी रखें।',
        '2. तार गिरा हो, आग लगी हो या पेट्रोल की गंध आए, तो कम से कम 10 मीटर दूर चले जाएं। धूम्रपान न करें।',
        '3. तुरंत 112 पर कॉल करें। जगह का नाम, पास का कोई निशान और घायलों की संख्या बताएं।',
        '4. आग या कोई और खतरा न हो तो घायल व्यक्ति को न हिलाएं।',
        '5. खून बह रहा हो तो साफ कपड़े से घाव पर कसकर दबाव दें।',
        '6. घायल को गर्म रखें और शांत रहने को कहें। खाना या पानी न दें।',
        '7. आ रहे वाहनों को सुरक्षित दूरी से हाथ हिलाकर चेतावनी दें।',
        '8. हो सके तो वाहन का नंबर लिख लें और पुलिस को सूचना दें।',
        'सड़क खराब हो तो ModernVillage ऐप के "समस्या दर्ज करें" पेज पर शिकायत करें।',
      ].join('\n'),
    },
  },
  {
    match: /wire|electric|current|shock|ತಂತಿ|ವಿದ್ಯುತ್|बिजली|तार/i,
    answers: {
      en: [
        'If an electric wire is down:',
        '1. Stay at least 10 metres away. Keep children and animals away.',
        '2. Do not touch the wire or anything touching it.',
        '3. If someone has been shocked, do not touch them. Call 112.',
        '4. Inform the electricity company (MESCOM for Udupi district) and the Panchayat JE at once.',
        '5. Report it on ModernVillage under the Electrical category.',
      ].join('\n'),
      kn: [
        'ವಿದ್ಯುತ್ ತಂತಿ ಬಿದ್ದಿದ್ದರೆ:',
        '1. ಕನಿಷ್ಠ 10 ಮೀಟರ್ ದೂರದಲ್ಲಿರಿ. ಮಕ್ಕಳು ಮತ್ತು ಪ್ರಾಣಿಗಳನ್ನು ದೂರ ಇಡಿ.',
        '2. ತಂತಿಯನ್ನು ಅಥವಾ ತಂತಿ ತಾಗಿರುವ ಯಾವುದೇ ವಸ್ತುವನ್ನು ಮುಟ್ಟಬೇಡಿ.',
        '3. ಯಾರಿಗಾದರೂ ವಿದ್ಯುತ್ ತಗುಲಿದ್ದರೆ ಅವರನ್ನು ಮುಟ್ಟಬೇಡಿ. 112 ಗೆ ಕರೆ ಮಾಡಿ.',
        '4. ಮೆಸ್ಕಾಂ (MESCOM) ಮತ್ತು ಪಂಚಾಯತ್ JE ಗೆ ತಕ್ಷಣ ತಿಳಿಸಿ.',
        '5. ModernVillage ನಲ್ಲಿ ‘ವಿದ್ಯುತ್’ ವರ್ಗದಲ್ಲಿ ವರದಿ ಮಾಡಿ.',
      ].join('\n'),
      hi: [
        'अगर बिजली का तार गिरा हो:',
        '1. कम से कम 10 मीटर दूर रहें। बच्चों और जानवरों को दूर रखें।',
        '2. तार या तार छू रही किसी चीज़ को न छुएं।',
        '3. किसी को करंट लगा हो तो उसे न छुएं। 112 पर कॉल करें।',
        '4. बिजली कंपनी (उडुपी जिले के लिए MESCOM) और पंचायत JE को तुरंत सूचित करें।',
        '5. ModernVillage पर "बिजली" श्रेणी में शिकायत दर्ज करें।',
      ].join('\n'),
    },
  },
  {
    match: /water|pipe|drain|ನೀರು|ಚರಂಡಿ|पानी|नाली|जल/i,
    answers: {
      en: [
        'For a water or drainage problem:',
        '1. Boil water before drinking until the supply is confirmed safe.',
        '2. Keep drinking water covered and stored in clean containers.',
        '3. Report it on ModernVillage under Water Supply and Drainage, with the exact place.',
        '4. If anyone has diarrhoea or vomiting, tell the local health worker or the nearest health centre.',
      ].join('\n'),
      kn: [
        'ನೀರು ಅಥವಾ ಚರಂಡಿ ಸಮಸ್ಯೆಗೆ:',
        '1. ನೀರು ಸುರಕ್ಷಿತ ಎಂದು ಖಚಿತವಾಗುವವರೆಗೆ ಕುದಿಸಿ ಕುಡಿಯಿರಿ.',
        '2. ಕುಡಿಯುವ ನೀರನ್ನು ಮುಚ್ಚಿ ಸ್ವಚ್ಛ ಪಾತ್ರೆಯಲ್ಲಿ ಇಡಿ.',
        '3. ಸ್ಥಳದ ನಿಖರ ವಿವರದೊಂದಿಗೆ ModernVillage ನಲ್ಲಿ ‘ನೀರು ಮತ್ತು ಚರಂಡಿ’ ವರ್ಗದಲ್ಲಿ ವರದಿ ಮಾಡಿ.',
        '4. ಯಾರಿಗಾದರೂ ಅತಿಸಾರ ಅಥವಾ ವಾಂತಿ ಇದ್ದರೆ ಆರೋಗ್ಯ ಕಾರ್ಯಕರ್ತರಿಗೆ ಅಥವಾ ಹತ್ತಿರದ ಆರೋಗ್ಯ ಕೇಂದ್ರಕ್ಕೆ ತಿಳಿಸಿ.',
      ].join('\n'),
      hi: [
        'पानी या नाली की समस्या के लिए:',
        '1. जब तक पानी सुरक्षित न हो, उबालकर पिएं।',
        '2. पीने का पानी ढककर साफ बर्तन में रखें।',
        '3. ModernVillage पर "पानी और नाली" श्रेणी में जगह की पूरी जानकारी के साथ शिकायत करें।',
        '4. किसी को दस्त या उल्टी हो तो स्वास्थ्य कार्यकर्ता या पास के स्वास्थ्य केंद्र को बताएं।',
      ].join('\n'),
    },
  },
  {
    match: /report|complain|how to|ವರದಿ|ದೂರು|रिपोर्ट|शिकायत/i,
    answers: {
      en: [
        'To report a problem:',
        '1. Open Report a Problem and verify your email.',
        '2. Set the exact location, add a photo of the actual problem, and describe it.',
        '3. The photo must match the title and description, or the report will not be accepted.',
        '4. Choose your Gram Panchayat and submit.',
      ].join('\n'),
      kn: [
        'ಸಮಸ್ಯೆ ವರದಿ ಮಾಡಲು:',
        '1. ‘ಸಮಸ್ಯೆ ವರದಿ ಮಾಡಿ’ ಪುಟ ತೆರೆದು ನಿಮ್ಮ ಇಮೇಲ್ ಪರಿಶೀಲಿಸಿ.',
        '2. ಸ್ಥಳವನ್ನು ಸರಿಯಾಗಿ ಗುರುತಿಸಿ, ಸಮಸ್ಯೆಯ ನಿಜವಾದ ಫೋಟೋ ಸೇರಿಸಿ ಮತ್ತು ವಿವರ ಬರೆಯಿರಿ.',
        '3. ಫೋಟೋ ಶೀರ್ಷಿಕೆ ಮತ್ತು ವಿವರಕ್ಕೆ ಹೊಂದಿಕೆಯಾಗಬೇಕು. ಇಲ್ಲದಿದ್ದರೆ ವರದಿ ಸ್ವೀಕರಿಸಲಾಗುವುದಿಲ್ಲ.',
        '4. ನಿಮ್ಮ ಗ್ರಾಮ ಪಂಚಾಯತ್ ಆಯ್ಕೆ ಮಾಡಿ ಸಲ್ಲಿಸಿ.',
      ].join('\n'),
      hi: [
        'समस्या दर्ज करने के लिए:',
        '1. "समस्या दर्ज करें" पेज खोलें और अपना ईमेल सत्यापित करें।',
        '2. सही जगह चुनें, समस्या की असली फोटो डालें और विवरण लिखें।',
        '3. फोटो शीर्षक और विवरण से मेल खानी चाहिए, नहीं तो रिपोर्ट स्वीकार नहीं होगी।',
        '4. अपनी ग्राम पंचायत चुनें और भेजें।',
      ].join('\n'),
    },
  },
  {
    match: /scheme|housing|yojana|subsid|ಯೋಜನೆ|ಆವಾಸ|योजना|आवास/i,
    answers: {
      en: [
        'For government schemes:',
        '1. Search on the Schemes page and open the official website link.',
        '2. Confirm eligibility and the last date on the official website.',
        '3. For a housing scheme, keep Aadhaar, an income certificate and bank details ready.',
        '4. If unsure, ask the Gram Panchayat office. Do not rely on rumours.',
      ].join('\n'),
      kn: [
        'ಸರ್ಕಾರಿ ಯೋಜನೆಗಳಿಗೆ:',
        '1. ‘ಯೋಜನೆಗಳು’ ಪುಟದಲ್ಲಿ ಹುಡುಕಿ ಮತ್ತು ಅಧಿಕೃತ ವೆಬ್‌ಸೈಟ್ ಲಿಂಕ್ ತೆರೆಯಿರಿ.',
        '2. ಅರ್ಹತೆ ಮತ್ತು ಕೊನೆಯ ದಿನಾಂಕವನ್ನು ಅಧಿಕೃತ ತಾಣದಲ್ಲಿ ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಿ.',
        '3. ಆವಾಸ ಯೋಜನೆಗೆ ಆಧಾರ್, ಆದಾಯ ಪ್ರಮಾಣ ಪತ್ರ ಮತ್ತು ಬ್ಯಾಂಕ್ ವಿವರ ಸಿದ್ಧವಾಗಿಟ್ಟುಕೊಳ್ಳಿ.',
        '4. ಸಂದೇಹವಿದ್ದರೆ ಗ್ರಾಮ ಪಂಚಾಯತ್ ಕಚೇರಿಯನ್ನು ಸಂಪರ್ಕಿಸಿ. ಊಹಾಪೋಹಗಳನ್ನು ನಂಬಬೇಡಿ.',
      ].join('\n'),
      hi: [
        'सरकारी योजनाओं के लिए:',
        '1. "योजनाएं" पेज पर खोजें और आधिकारिक वेबसाइट का लिंक खोलें।',
        '2. पात्रता और अंतिम तारीख आधिकारिक वेबसाइट पर जांचें।',
        '3. आवास योजना के लिए आधार, आय प्रमाण पत्र और बैंक विवरण तैयार रखें।',
        '4. संदेह हो तो ग्राम पंचायत कार्यालय से पूछें। अफवाहों पर भरोसा न करें।',
      ].join('\n'),
    },
  },
];

// Returns a checked answer for the question in the chosen language, or null.
export function curatedAnswer(question, lang) {
  const text = String(question || '');
  const code = lang === 'kn-IN' ? 'kn' : lang === 'hi-IN' ? 'hi' : 'en';
  const topic = TOPICS.find(t => t.match.test(text));
  return topic ? topic.answers[code] : null;
}

// Removes reasoning tags and any line written in a script that does not match the language.
const OTHER_SCRIPTS = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\u0400-\u04ff]/;
export function cleanAiReply(text, lang) {
  let s = String(text || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<\/?[a-z_:][^>]*>/gi, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/^#+\s*/gm, '');
  const keep = (line) => !OTHER_SCRIPTS.test(line);
  s = s.split('\n').filter(keep).join('\n');
  if (lang === 'kn-IN' || lang === 'hi-IN') {
    // Drop lines that are mostly Latin letters (a stray English sentence in a Kannada or Hindi answer).
    s = s.split('\n').filter(line => {
      const letters = (line.match(/[A-Za-z]/g) || []).length;
      return letters < 6 || letters / Math.max(line.length, 1) < 0.5;
    }).join('\n');
  }
  return s.replace(/\n{3,}/g, '\n\n').trim();
}
