import { createContext, useCallback, useContext, useEffect, useState } from 'react';

// Languages shown in the switcher. The code is used for the page and for the AI replies.
export const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'kn', label: 'ಕನ್ನಡ' },
  { code: 'hi', label: 'हिन्दी' },
];

// The chatbot and AI use language codes like "kn-IN".
export const CHAT_CODE = { en: 'en-IN', kn: 'kn-IN', hi: 'hi-IN' };

const DICT = {
  en: {
    'nav.home': 'Home', 'nav.report': 'Report', 'nav.reports': 'Reports', 'nav.myReports': 'My Reports',
    'nav.digipin': 'DIGIPIN', 'nav.chat': 'Chat', 'nav.schemes': 'Schemes', 'nav.logout': 'Log out',
    'nav.menu': 'Menu', 'nav.language': 'Language',

    'landing.tag': 'Your village, your voice',
    'landing.title1': 'Your Village,', 'landing.title2': 'Your Voice',
    'landing.sub': 'Report problems in your village, get AI safety advice, and reach your Gram Panchayat, in Kannada, Hindi or English.',
    'landing.report': '📸 Report a Problem', 'landing.panchayat': '🏛️ Panchayat Login', 'landing.manager': '🧰 Manager Login',
    'landing.featuresTitle': 'How ModernVillage helps',
    'landing.f1t': 'AI safety advice', 'landing.f1d': 'Take a photo and get safety steps straight away',
    'landing.f2t': 'Multilingual chatbot', 'landing.f2d': 'Ask in Kannada, Hindi or English, by typing or speaking',
    'landing.f3t': 'Government schemes', 'landing.f3d': 'Find schemes you may be eligible for and apply directly',
    'landing.f4t': 'Electrical issues', 'landing.f4d': 'Report power cuts, broken wires and damaged poles quickly',
    'landing.f5t': 'Water and drainage', 'landing.f5d': 'Report water supply failures and blocked drains',
    'landing.f6t': 'Panchayat dashboard', 'landing.f6d': 'Officials see reports sorted by how urgent they are',
    'landing.ctaTitle': 'Ready to report a problem?', 'landing.ctaSub': 'Help your village. Report. Resolve. Repeat.',
    'landing.ctaBtn': 'Get started →',

    'chat.title': 'ModernVillage Assistant', 'chat.subtitle': 'Kannada · Hindi · English',
    'chat.live': '● Live AI', 'chat.builtin': '● Built-in answers only',
    'chat.notWorking': 'Live AI is not working',
    'chat.placeholder': 'Type or speak in Kannada, Hindi or English...',
    'chat.listening': '🎤 Listening...', 'chat.listeningIn': 'Listening in', 'chat.send': 'Send',
    'chat.thinking': 'Thinking...', 'chat.readAloud': 'Read aloud', 'chat.clear': 'New chat',
    'chat.builtinNote': 'built-in answer', 'chat.error': 'Sorry, I could not answer just now. Please try again.',
    'chat.speak': 'Speak',
    'chat.greeting': 'Hello! I am the ModernVillage assistant. Ask me about village problems, safety steps or government schemes in Kannada, Hindi or English.',
    'chat.q1': 'What to do if an electric wire is broken?',
    'chat.q2': 'How do I report a water problem?',
    'chat.q3': 'What to do after a road accident?',
    'chat.q4': 'How do I apply for a housing scheme?',
  },
  kn: {
    'nav.home': 'ಮುಖಪುಟ', 'nav.report': 'ವರದಿ', 'nav.reports': 'ವರದಿಗಳು', 'nav.myReports': 'ನನ್ನ ವರದಿಗಳು',
    'nav.digipin': 'DIGIPIN', 'nav.chat': 'ಚಾಟ್', 'nav.schemes': 'ಯೋಜನೆಗಳು', 'nav.logout': 'ಲಾಗ್ ಔಟ್',
    'nav.menu': 'ಮೆನು', 'nav.language': 'ಭಾಷೆ',

    'landing.tag': 'ನಿಮ್ಮ ಊರು, ನಿಮ್ಮ ಧ್ವನಿ',
    'landing.title1': 'ನಿಮ್ಮ ಊರು,', 'landing.title2': 'ನಿಮ್ಮ ಧ್ವನಿ',
    'landing.sub': 'ಊರಿನ ಸಮಸ್ಯೆಗಳನ್ನು ವರದಿ ಮಾಡಿ, AI ಸುರಕ್ಷತಾ ಸಲಹೆ ಪಡೆಯಿರಿ, ಗ್ರಾಮ ಪಂಚಾಯತ್‌ಗೆ ತಲುಪಿಸಿ — ಕನ್ನಡ, ಹಿಂದಿ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ.',
    'landing.report': '📸 ಸಮಸ್ಯೆ ವರದಿ ಮಾಡಿ', 'landing.panchayat': '🏛️ ಪಂಚಾಯತ್ ಲಾಗಿನ್', 'landing.manager': '🧰 ವ್ಯವಸ್ಥಾಪಕ ಲಾಗಿನ್',
    'landing.featuresTitle': 'ModernVillage ಹೇಗೆ ಸಹಾಯ ಮಾಡುತ್ತದೆ',
    'landing.f1t': 'AI ಸುರಕ್ಷತಾ ಸಲಹೆ', 'landing.f1d': 'ಫೋಟೋ ತೆಗೆದು ತಕ್ಷಣ ಸುರಕ್ಷತಾ ಕ್ರಮಗಳನ್ನು ತಿಳಿಯಿರಿ',
    'landing.f2t': 'ಬಹುಭಾಷಾ ಚಾಟ್‌ಬಾಟ್', 'landing.f2d': 'ಕನ್ನಡ, ಹಿಂದಿ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ ಅಥವಾ ಮಾತನಾಡಿ',
    'landing.f3t': 'ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು', 'landing.f3d': 'ನೀವು ಅರ್ಹರಾಗಬಹುದಾದ ಯೋಜನೆಗಳನ್ನು ಹುಡುಕಿ ಮತ್ತು ನೇರವಾಗಿ ಅರ್ಜಿ ಸಲ್ಲಿಸಿ',
    'landing.f4t': 'ವಿದ್ಯುತ್ ಸಮಸ್ಯೆಗಳು', 'landing.f4d': 'ವಿದ್ಯುತ್ ಕಡಿತ, ತುಂಡಾದ ತಂತಿ ಮತ್ತು ಹಾನಿಗೊಳಗಾದ ಕಂಬಗಳನ್ನು ತ್ವರಿತವಾಗಿ ವರದಿ ಮಾಡಿ',
    'landing.f5t': 'ನೀರು ಮತ್ತು ಚರಂಡಿ', 'landing.f5d': 'ನೀರು ಪೂರೈಕೆ ವೈಫಲ್ಯ ಮತ್ತು ಮುಚ್ಚಿದ ಚರಂಡಿಗಳನ್ನು ವರದಿ ಮಾಡಿ',
    'landing.f6t': 'ಪಂಚಾಯತ್ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್', 'landing.f6d': 'ಅಧಿಕಾರಿಗಳು ತುರ್ತಿನ ಪ್ರಕಾರ ಕ್ರಮಬದ್ಧಗೊಳಿಸಿದ ವರದಿಗಳನ್ನು ನೋಡುತ್ತಾರೆ',
    'landing.ctaTitle': 'ಸಮಸ್ಯೆ ವರದಿ ಮಾಡಲು ಸಿದ್ಧರೇ?', 'landing.ctaSub': 'ಊರಿಗೆ ಸಹಾಯ ಮಾಡಿ. ವರದಿ ಮಾಡಿ. ಪರಿಹರಿಸಿ.',
    'landing.ctaBtn': 'ಪ್ರಾರಂಭಿಸಿ →',

    'chat.title': 'ModernVillage ಸಹಾಯಕ', 'chat.subtitle': 'ಕನ್ನಡ · ಹಿಂದಿ · ಇಂಗ್ಲಿಷ್',
    'chat.live': '● ಲೈವ್ AI', 'chat.builtin': '● ಅಂತರ್ನಿರ್ಮಿತ ಉತ್ತರಗಳು ಮಾತ್ರ',
    'chat.notWorking': 'ಲೈವ್ AI ಕೆಲಸ ಮಾಡುತ್ತಿಲ್ಲ',
    'chat.placeholder': 'ಕನ್ನಡ, ಹಿಂದಿ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ ಅಥವಾ ಮಾತನಾಡಿ...',
    'chat.listening': '🎤 ಕೇಳುತ್ತಿದ್ದೇನೆ...', 'chat.listeningIn': 'ಕೇಳುತ್ತಿರುವ ಭಾಷೆ', 'chat.send': 'ಕಳುಹಿಸಿ',
    'chat.thinking': 'ಯೋಚಿಸುತ್ತಿದ್ದೇನೆ...', 'chat.readAloud': 'ಗಟ್ಟಿಯಾಗಿ ಓದಿ', 'chat.clear': 'ಹೊಸ ಸಂಭಾಷಣೆ',
    'chat.builtinNote': 'ಅಂತರ್ನಿರ್ಮಿತ ಉತ್ತರ', 'chat.error': 'ಕ್ಷಮಿಸಿ, ಈಗ ಉತ್ತರಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    'chat.speak': 'ಮಾತನಾಡಿ',
    'chat.greeting': 'ನಮಸ್ಕಾರ! ನಾನು ModernVillage ಸಹಾಯಕ. ಊರಿನ ಸಮಸ್ಯೆಗಳು, ಸುರಕ್ಷತಾ ಕ್ರಮಗಳು ಅಥವಾ ಸರ್ಕಾರಿ ಯೋಜನೆಗಳ ಬಗ್ಗೆ ಕನ್ನಡ, ಹಿಂದಿ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಕೇಳಿ.',
    'chat.q1': 'ವಿದ್ಯುತ್ ತಂತಿ ತುಂಡಾಗಿದ್ದರೆ ಏನು ಮಾಡಬೇಕು?',
    'chat.q2': 'ನೀರಿನ ಸಮಸ್ಯೆಯನ್ನು ಹೇಗೆ ವರದಿ ಮಾಡುವುದು?',
    'chat.q3': 'ರಸ್ತೆ ಅಪಘಾತವಾದರೆ ಏನು ಮಾಡಬೇಕು?',
    'chat.q4': 'ಆವಾಸ ಯೋಜನೆಗೆ ಅರ್ಜಿ ಹೇಗೆ ಸಲ್ಲಿಸುವುದು?',
  },
  hi: {
    'nav.home': 'होम', 'nav.report': 'रिपोर्ट', 'nav.reports': 'रिपोर्ट्स', 'nav.myReports': 'मेरी रिपोर्ट',
    'nav.digipin': 'DIGIPIN', 'nav.chat': 'चैट', 'nav.schemes': 'योजनाएं', 'nav.logout': 'लॉग आउट',
    'nav.menu': 'मेन्यू', 'nav.language': 'भाषा',

    'landing.tag': 'आपका गांव, आपकी आवाज़',
    'landing.title1': 'आपका गांव,', 'landing.title2': 'आपकी आवाज़',
    'landing.sub': 'गांव की समस्याओं की रिपोर्ट करें, AI से सुरक्षा सलाह पाएं, और ग्राम पंचायत तक बात पहुंचाएं — कन्नड़, हिंदी या अंग्रेज़ी में।',
    'landing.report': '📸 समस्या दर्ज करें', 'landing.panchayat': '🏛️ पंचायत लॉगिन', 'landing.manager': '🧰 प्रबंधक लॉगिन',
    'landing.featuresTitle': 'ModernVillage कैसे मदद करता है',
    'landing.f1t': 'AI सुरक्षा सलाह', 'landing.f1d': 'फोटो खींचें और तुरंत सुरक्षा के उपाय जानें',
    'landing.f2t': 'बहुभाषी चैटबॉट', 'landing.f2d': 'कन्नड़, हिंदी या अंग्रेज़ी में लिखें या बोलकर पूछें',
    'landing.f3t': 'सरकारी योजनाएं', 'landing.f3d': 'जिन योजनाओं के लिए आप पात्र हो सकते हैं, उन्हें खोजें और सीधे आवेदन करें',
    'landing.f4t': 'बिजली की समस्याएं', 'landing.f4d': 'बिजली कटौती, टूटे तार और खराब खंभों की जल्दी रिपोर्ट करें',
    'landing.f5t': 'पानी और नाली', 'landing.f5d': 'पानी की आपूर्ति और जाम नालियों की रिपोर्ट करें',
    'landing.f6t': 'पंचायत डैशबोर्ड', 'landing.f6d': 'अधिकारी ज़रूरत के हिसाब से क्रम में रखी रिपोर्ट देखते हैं',
    'landing.ctaTitle': 'क्या आप समस्या दर्ज करने के लिए तैयार हैं?', 'landing.ctaSub': 'गांव की मदद करें। रिपोर्ट करें। समाधान पाएं।',
    'landing.ctaBtn': 'शुरू करें →',

    'chat.title': 'ModernVillage सहायक', 'chat.subtitle': 'कन्नड़ · हिंदी · अंग्रेज़ी',
    'chat.live': '● लाइव AI', 'chat.builtin': '● केवल बिल्ट-इन उत्तर',
    'chat.notWorking': 'लाइव AI काम नहीं कर रहा है',
    'chat.placeholder': 'कन्नड़, हिंदी या अंग्रेज़ी में लिखें या बोलें...',
    'chat.listening': '🎤 सुन रहा हूं...', 'chat.listeningIn': 'इस भाषा में सुन रहा हूं', 'chat.send': 'भेजें',
    'chat.thinking': 'सोच रहा हूं...', 'chat.readAloud': 'बोलकर सुनें', 'chat.clear': 'नई बातचीत',
    'chat.builtinNote': 'बिल्ट-इन उत्तर', 'chat.error': 'क्षमा करें, अभी जवाब नहीं दे सका। कृपया फिर से कोशिश करें।',
    'chat.speak': 'बोलें',
    'chat.greeting': 'नमस्ते! मैं ModernVillage सहायक हूं। गांव की समस्याओं, सुरक्षा के उपायों या सरकारी योजनाओं के बारे में कन्नड़, हिंदी या अंग्रेज़ी में पूछें।',
    'chat.q1': 'बिजली का तार टूट जाए तो क्या करें?',
    'chat.q2': 'पानी की समस्या की रिपोर्ट कैसे करें?',
    'chat.q3': 'सड़क दुर्घटना के बाद क्या करें?',
    'chat.q4': 'आवास योजना के लिए आवेदन कैसे करें?',
  },
};

const LangContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try { return localStorage.getItem('mv_lang') || 'en'; } catch { return 'en'; }
  });
  const setLang = (code) => {
    setLangState(code);
    try { localStorage.setItem('mv_lang', code); } catch { /* storage blocked */ }
  };
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  // Missing translations fall back to English, so nothing shows as a blank.
  const t = useCallback((key) => DICT[lang]?.[key] ?? DICT.en[key] ?? key, [lang]);
  return <LangContext.Provider value={{ lang, setLang, t }}>{children}</LangContext.Provider>;
}

export function useT() {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error('useT must be used inside LanguageProvider');
  return ctx;
}
