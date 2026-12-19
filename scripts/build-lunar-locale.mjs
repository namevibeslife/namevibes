// Writes the "lunar" block (Tithi, Nakshatra & Moon Phase card) into src/locales/<code>.json for all six languages.
// Idempotent: re-running replaces the block. The 30 tithi names are composed as "<paksha> <base>", the two
// special days (Purnima, Amavasya) stand alone. Hindi/Tamil/Telugu/Kannada/Malayalam are first-pass
// translations that need a native-speaker review (see docs/lunar-day.md).
import fs from 'node:fs';

const BASES_EN = ['Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami', 'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi'];
const NAK_EN = ['Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'];

const L = {
  en: {
    paksha: ['Shukla', 'Krishna'], bases: BASES_EN, purnima: 'Purnima', amavasya: 'Amavasya', nak: NAK_EN,
    ui: {
      title: 'Tithi, Nakshatra & Moon Phase', sunriseUsed: 'Sunrise used: {{time}} · {{place}}', tithiLabel: 'Tithi', nakshatraLabel: 'Nakshatra', pada: 'Pada {{n}}',
      until: 'until {{time}}', untilNextDay: 'until {{time}} (next day)', then: 'Then', waxing: 'Waxing', waning: 'Waning', lit: '{{percent}}% lit',
      moonAlt: 'Moon, {{phase}}, {{percent}} percent lit',
      method: 'Worked out from the positions of the Sun and Moon with the Lahiri ayanamsa, for the selected place. The tithi or star running at sunrise is the one counted for that day.',
      comingUp: 'Coming up', comingUpFor: 'Next 60 days from {{date}} · {{place}}',
      purnima: 'Purnima (full moon)', amavasya: 'Amavasya (new moon)', ekadashi: 'Ekadashi', chaturthi: 'Chaturthi (tithi at sunrise)', pradosham: 'Pradosham', none: 'None in this period',
      kshayaNote: '* This tithi begins after one sunrise and ends before the next, so it never meets a sunrise. It is listed on the day it falls.',
      rules: 'Dates use the tithi running at sunrise (Pradosham: during the first 96 minutes after sunset). Almanacs and traditions can differ by a day, so follow your own panchang for vrata and festival dates.',
    },
  },
  hi: {
    paksha: ['शुक्ल', 'कृष्ण'], bases: ['प्रतिपदा', 'द्वितीया', 'तृतीया', 'चतुर्थी', 'पंचमी', 'षष्ठी', 'सप्तमी', 'अष्टमी', 'नवमी', 'दशमी', 'एकादशी', 'द्वादशी', 'त्रयोदशी', 'चतुर्दशी'], purnima: 'पूर्णिमा', amavasya: 'अमावस्या',
    nak: ['अश्विनी', 'भरणी', 'कृत्तिका', 'रोहिणी', 'मृगशिरा', 'आर्द्रा', 'पुनर्वसु', 'पुष्य', 'आश्लेषा', 'मघा', 'पूर्वा फाल्गुनी', 'उत्तरा फाल्गुनी', 'हस्त', 'चित्रा', 'स्वाति', 'विशाखा', 'अनुराधा', 'ज्येष्ठा', 'मूल', 'पूर्वाषाढ़ा', 'उत्तराषाढ़ा', 'श्रवण', 'धनिष्ठा', 'शतभिषा', 'पूर्वाभाद्रपद', 'उत्तराभाद्रपद', 'रेवती'],
    ui: {
      title: 'तिथि, नक्षत्र और चंद्र कला', sunriseUsed: 'प्रयुक्त सूर्योदय: {{time}} · {{place}}', tithiLabel: 'तिथि', nakshatraLabel: 'नक्षत्र', pada: 'चरण {{n}}',
      until: '{{time}} तक', untilNextDay: '{{time}} तक (अगले दिन)', then: 'फिर', waxing: 'बढ़ता हुआ', waning: 'घटता हुआ', lit: '{{percent}}% प्रकाशित',
      moonAlt: 'चंद्रमा, {{phase}}, {{percent}} प्रतिशत प्रकाशित',
      method: 'चुने हुए स्थान के लिए सूर्य और चंद्रमा की स्थिति से, लाहिरी अयनांश के साथ गणना की गई। जो तिथि या नक्षत्र सूर्योदय पर चल रहा हो, वही उस दिन का माना जाता है।',
      comingUp: 'आगामी', comingUpFor: '{{date}} से अगले 60 दिन · {{place}}',
      purnima: 'पूर्णिमा', amavasya: 'अमावस्या', ekadashi: 'एकादशी', chaturthi: 'चतुर्थी (सूर्योदय पर तिथि)', pradosham: 'प्रदोष', none: 'इस अवधि में कोई नहीं',
      kshayaNote: '* यह तिथि एक सूर्योदय के बाद शुरू होकर अगले सूर्योदय से पहले समाप्त हो जाती है, इसलिए किसी सूर्योदय पर नहीं पड़ती। इसे उसी दिन दिखाया गया है जिस दिन यह आती है।',
      rules: 'तिथियाँ सूर्योदय पर चल रही तिथि के आधार पर हैं (प्रदोष: सूर्यास्त के बाद पहले 96 मिनट में)। पंचांग और परंपराओं में एक दिन का अंतर हो सकता है, इसलिए व्रत और पर्व की तिथि के लिए अपनी परंपरा का पंचांग देखें।',
    },
  },
  ta: {
    paksha: ['வளர்பிறை', 'தேய்பிறை'], bases: ['பிரதமை', 'துவிதியை', 'திருதியை', 'சதுர்த்தி', 'பஞ்சமி', 'சஷ்டி', 'சப்தமி', 'அஷ்டமி', 'நவமி', 'தசமி', 'ஏகாதசி', 'துவாதசி', 'திரயோதசி', 'சதுர்த்தசி'], purnima: 'பௌர்ணமி', amavasya: 'அமாவாசை',
    nak: ['அசுவினி', 'பரணி', 'கார்த்திகை', 'ரோகிணி', 'மிருகசீரிடம்', 'திருவாதிரை', 'புனர்பூசம்', 'பூசம்', 'ஆயில்யம்', 'மகம்', 'பூரம்', 'உத்திரம்', 'அஸ்தம்', 'சித்திரை', 'சுவாதி', 'விசாகம்', 'அனுஷம்', 'கேட்டை', 'மூலம்', 'பூராடம்', 'உத்திராடம்', 'திருவோணம்', 'அவிட்டம்', 'சதயம்', 'பூரட்டாதி', 'உத்திரட்டாதி', 'ரேவதி'],
    ui: {
      title: 'திதி, நட்சத்திரம் மற்றும் சந்திரனின் நிலை', sunriseUsed: 'கணக்கிடப் பயன்படுத்திய சூரிய உதயம்: {{time}} · {{place}}', tithiLabel: 'திதி', nakshatraLabel: 'நட்சத்திரம்', pada: 'பாதம் {{n}}',
      until: '{{time}} வரை', untilNextDay: '{{time}} வரை (அடுத்த நாள்)', then: 'பிறகு', waxing: 'வளர்பிறை', waning: 'தேய்பிறை', lit: '{{percent}}% ஒளிர்வு',
      moonAlt: 'சந்திரன், {{phase}}, {{percent}} சதவீதம் ஒளிர்வு',
      method: 'தேர்ந்தெடுத்த இடத்திற்கு சூரியன் மற்றும் சந்திரனின் நிலையிலிருந்து, லாஹிரி அயனாம்சத்துடன் கணக்கிடப்பட்டது. சூரிய உதய நேரத்தில் நடப்பில் உள்ள திதி அல்லது நட்சத்திரமே அந்த நாளுக்கானதாகக் கருதப்படும்.',
      comingUp: 'வரவிருப்பவை', comingUpFor: '{{date}} முதல் அடுத்த 60 நாட்கள் · {{place}}',
      purnima: 'பௌர்ணமி', amavasya: 'அமாவாசை', ekadashi: 'ஏகாதசி', chaturthi: 'சதுர்த்தி (சூரிய உதயத்தில் திதி)', pradosham: 'பிரதோஷம்', none: 'இந்தக் காலத்தில் இல்லை',
      kshayaNote: '* இந்தத் திதி ஒரு சூரிய உதயத்துக்குப் பிறகு தொடங்கி அடுத்த சூரிய உதயத்துக்கு முன் முடிவதால் எந்த சூரிய உதயத்திலும் வருவதில்லை. அது வரும் நாளிலேயே காட்டப்பட்டுள்ளது.',
      rules: 'தேதிகள் சூரிய உதயத்தில் நடப்பில் உள்ள திதியை அடிப்படையாகக் கொண்டவை (பிரதோஷம்: சூரிய அஸ்தமனத்துக்குப் பின் முதல் 96 நிமிடங்களில்). பஞ்சாங்கங்களும் மரபுகளும் ஒரு நாள் வேறுபடலாம்; விரதம் மற்றும் பண்டிகை தேதிகளுக்கு உங்கள் மரபின் பஞ்சாங்கத்தைப் பின்பற்றுங்கள்.',
    },
  },
  te: {
    paksha: ['శుక్ల', 'కృష్ణ'], bases: ['పాడ్యమి', 'విదియ', 'తదియ', 'చవితి', 'పంచమి', 'షష్ఠి', 'సప్తమి', 'అష్టమి', 'నవమి', 'దశమి', 'ఏకాదశి', 'ద్వాదశి', 'త్రయోదశి', 'చతుర్దశి'], purnima: 'పౌర్ణమి', amavasya: 'అమావాస్య',
    nak: ['అశ్విని', 'భరణి', 'కృత్తిక', 'రోహిణి', 'మృగశిర', 'ఆర్ద్ర', 'పునర్వసు', 'పుష్యమి', 'ఆశ్లేష', 'మఘ', 'పుబ్బ', 'ఉత్తర', 'హస్త', 'చిత్త', 'స్వాతి', 'విశాఖ', 'అనూరాధ', 'జ్యేష్ఠ', 'మూల', 'పూర్వాషాఢ', 'ఉత్తరాషాఢ', 'శ్రవణం', 'ధనిష్ఠ', 'శతభిషం', 'పూర్వాభాద్ర', 'ఉత్తరాభాద్ర', 'రేవతి'],
    ui: {
      title: 'తిథి, నక్షత్రం మరియు చంద్రకళ', sunriseUsed: 'లెక్కకు తీసుకున్న సూర్యోదయం: {{time}} · {{place}}', tithiLabel: 'తిథి', nakshatraLabel: 'నక్షత్రం', pada: 'పాదం {{n}}',
      until: '{{time}} వరకు', untilNextDay: '{{time}} వరకు (మరుసటి రోజు)', then: 'తర్వాత', waxing: 'పెరుగుతున్న', waning: 'తరుగుతున్న', lit: '{{percent}}% ప్రకాశవంతం',
      moonAlt: 'చంద్రుడు, {{phase}}, {{percent}} శాతం ప్రకాశవంతం',
      method: 'ఎంచుకున్న ప్రదేశానికి సూర్య, చంద్రుల స్థానాల నుండి లాహిరి అయనాంశతో లెక్కించబడింది. సూర్యోదయ సమయంలో జరుగుతున్న తిథి లేదా నక్షత్రాన్నే ఆ రోజుదిగా పరిగణిస్తారు.',
      comingUp: 'రాబోయేవి', comingUpFor: '{{date}} నుండి తదుపరి 60 రోజులు · {{place}}',
      purnima: 'పౌర్ణమి', amavasya: 'అమావాస్య', ekadashi: 'ఏకాదశి', chaturthi: 'చతుర్థి (సూర్యోదయ తిథి)', pradosham: 'ప్రదోషం', none: 'ఈ కాలంలో లేవు',
      kshayaNote: '* ఈ తిథి ఒక సూర్యోదయం తర్వాత మొదలై మరుసటి సూర్యోదయానికి ముందే ముగుస్తుంది, కాబట్టి ఏ సూర్యోదయంలోనూ ఉండదు. అది వచ్చే రోజునే చూపబడింది.',
      rules: 'తేదీలు సూర్యోదయ సమయంలో ఉన్న తిథి ఆధారంగా ఇవ్వబడ్డాయి (ప్రదోషం: సూర్యాస్తమయం తర్వాత మొదటి 96 నిమిషాల్లో). పంచాంగాలు, సంప్రదాయాలను బట్టి ఒక రోజు తేడా ఉండవచ్చు; వ్రతాలు, పండుగల తేదీలకు మీ సంప్రదాయ పంచాంగాన్ని అనుసరించండి.',
    },
  },
  kn: {
    paksha: ['ಶುಕ್ಲ', 'ಕೃಷ್ಣ'], bases: ['ಪಾಡ್ಯ', 'ಬಿದಿಗೆ', 'ತದಿಗೆ', 'ಚೌತಿ', 'ಪಂಚಮಿ', 'ಷಷ್ಠಿ', 'ಸಪ್ತಮಿ', 'ಅಷ್ಟಮಿ', 'ನವಮಿ', 'ದಶಮಿ', 'ಏಕಾದಶಿ', 'ದ್ವಾದಶಿ', 'ತ್ರಯೋದಶಿ', 'ಚತುರ್ದಶಿ'], purnima: 'ಹುಣ್ಣಿಮೆ', amavasya: 'ಅಮಾವಾಸ್ಯೆ',
    nak: ['ಅಶ್ವಿನಿ', 'ಭರಣಿ', 'ಕೃತ್ತಿಕೆ', 'ರೋಹಿಣಿ', 'ಮೃಗಶಿರ', 'ಆರ್ದ್ರಾ', 'ಪುನರ್ವಸು', 'ಪುಷ್ಯ', 'ಆಶ್ಲೇಷ', 'ಮಘ', 'ಪೂರ್ವ ಫಲ್ಗುಣಿ', 'ಉತ್ತರ ಫಲ್ಗುಣಿ', 'ಹಸ್ತ', 'ಚಿತ್ರಾ', 'ಸ್ವಾತಿ', 'ವಿಶಾಖ', 'ಅನುರಾಧ', 'ಜ್ಯೇಷ್ಠ', 'ಮೂಲ', 'ಪೂರ್ವಾಷಾಢ', 'ಉತ್ತರಾಷಾಢ', 'ಶ್ರವಣ', 'ಧನಿಷ್ಠ', 'ಶತಭಿಷ', 'ಪೂರ್ವಾಭಾದ್ರಪದ', 'ಉತ್ತರಾಭಾದ್ರಪದ', 'ರೇವತಿ'],
    ui: {
      title: 'ತಿಥಿ, ನಕ್ಷತ್ರ ಮತ್ತು ಚಂದ್ರನ ಕಲೆ', sunriseUsed: 'ಲೆಕ್ಕಕ್ಕೆ ಬಳಸಿದ ಸೂರ್ಯೋದಯ: {{time}} · {{place}}', tithiLabel: 'ತಿಥಿ', nakshatraLabel: 'ನಕ್ಷತ್ರ', pada: 'ಪಾದ {{n}}',
      until: '{{time}} ವರೆಗೆ', untilNextDay: '{{time}} ವರೆಗೆ (ಮರುದಿನ)', then: 'ನಂತರ', waxing: 'ಬೆಳೆಯುತ್ತಿರುವ', waning: 'ಕ್ಷೀಣಿಸುತ್ತಿರುವ', lit: '{{percent}}% ಪ್ರಕಾಶಿತ',
      moonAlt: 'ಚಂದ್ರ, {{phase}}, ಶೇಕಡಾ {{percent}} ಪ್ರಕಾಶಿತ',
      method: 'ಆಯ್ದ ಸ್ಥಳಕ್ಕೆ ಸೂರ್ಯ ಮತ್ತು ಚಂದ್ರರ ಸ್ಥಾನಗಳಿಂದ ಲಾಹಿರಿ ಅಯನಾಂಶದೊಂದಿಗೆ ಲೆಕ್ಕಹಾಕಲಾಗಿದೆ. ಸೂರ್ಯೋದಯದ ಸಮಯದಲ್ಲಿ ನಡೆಯುತ್ತಿರುವ ತಿಥಿ ಅಥವಾ ನಕ್ಷತ್ರವನ್ನೇ ಆ ದಿನದ್ದೆಂದು ಪರಿಗಣಿಸಲಾಗುತ್ತದೆ.',
      comingUp: 'ಮುಂಬರುವವು', comingUpFor: '{{date}} ರಿಂದ ಮುಂದಿನ 60 ದಿನಗಳು · {{place}}',
      purnima: 'ಹುಣ್ಣಿಮೆ', amavasya: 'ಅಮಾವಾಸ್ಯೆ', ekadashi: 'ಏಕಾದಶಿ', chaturthi: 'ಚತುರ್ಥಿ (ಸೂರ್ಯೋದಯದ ತಿಥಿ)', pradosham: 'ಪ್ರದೋಷ', none: 'ಈ ಅವಧಿಯಲ್ಲಿ ಇಲ್ಲ',
      kshayaNote: '* ಈ ತಿಥಿ ಒಂದು ಸೂರ್ಯೋದಯದ ನಂತರ ಆರಂಭವಾಗಿ ಮುಂದಿನ ಸೂರ್ಯೋದಯದ ಮೊದಲೇ ಮುಗಿಯುತ್ತದೆ, ಆದ್ದರಿಂದ ಯಾವ ಸೂರ್ಯೋದಯದಲ್ಲೂ ಇರುವುದಿಲ್ಲ. ಅದು ಬರುವ ದಿನದಲ್ಲೇ ತೋರಿಸಲಾಗಿದೆ.',
      rules: 'ದಿನಾಂಕಗಳು ಸೂರ್ಯೋದಯದಲ್ಲಿ ನಡೆಯುತ್ತಿರುವ ತಿಥಿಯನ್ನು ಆಧರಿಸಿವೆ (ಪ್ರದೋಷ: ಸೂರ್ಯಾಸ್ತದ ನಂತರದ ಮೊದಲ 96 ನಿಮಿಷಗಳಲ್ಲಿ). ಪಂಚಾಂಗಗಳು ಮತ್ತು ಸಂಪ್ರದಾಯಗಳಲ್ಲಿ ಒಂದು ದಿನದ ವ್ಯತ್ಯಾಸ ಇರಬಹುದು; ವ್ರತ ಮತ್ತು ಹಬ್ಬದ ದಿನಾಂಕಗಳಿಗೆ ನಿಮ್ಮ ಸಂಪ್ರದಾಯದ ಪಂಚಾಂಗವನ್ನು ಅನುಸರಿಸಿ.',
    },
  },
  ml: {
    paksha: ['ശുക്ല', 'കൃഷ്ണ'], bases: ['പ്രതിപദം', 'ദ്വിതീയ', 'തൃതീയ', 'ചതുർത്ഥി', 'പഞ്ചമി', 'ഷഷ്ഠി', 'സപ്തമി', 'അഷ്ടമി', 'നവമി', 'ദശമി', 'ഏകാദശി', 'ദ്വാദശി', 'ത്രയോദശി', 'ചതുർദശി'], purnima: 'പൗർണ്ണമി', amavasya: 'അമാവാസി',
    nak: ['അശ്വതി', 'ഭരണി', 'കാർത്തിക', 'രോഹിണി', 'മകയിരം', 'തിരുവാതിര', 'പുണർതം', 'പൂയം', 'ആയില്യം', 'മകം', 'പൂരം', 'ഉത്രം', 'അത്തം', 'ചിത്തിര', 'ചോതി', 'വിശാഖം', 'അനിഴം', 'തൃക്കേട്ട', 'മൂലം', 'പൂരാടം', 'ഉത്രാടം', 'തിരുവോണം', 'അവിട്ടം', 'ചതയം', 'പൂരുരുട്ടാതി', 'ഉത്രട്ടാതി', 'രേവതി'],
    ui: {
      title: 'തിഥി, നക്ഷത്രം, ചന്ദ്രകല', sunriseUsed: 'കണക്കിന് ഉപയോഗിച്ച സൂര്യോദയം: {{time}} · {{place}}', tithiLabel: 'തിഥി', nakshatraLabel: 'നക്ഷത്രം', pada: 'പാദം {{n}}',
      until: '{{time}} വരെ', untilNextDay: '{{time}} വരെ (അടുത്ത ദിവസം)', then: 'പിന്നെ', waxing: 'വളരുന്ന', waning: 'തേയുന്ന', lit: '{{percent}}% പ്രകാശിതം',
      moonAlt: 'ചന്ദ്രൻ, {{phase}}, {{percent}} ശതമാനം പ്രകാശിതം',
      method: 'തിരഞ്ഞെടുത്ത സ്ഥലത്തിനായി സൂര്യന്റെയും ചന്ദ്രന്റെയും സ്ഥാനങ്ങളിൽ നിന്ന് ലാഹിരി അയനാംശം ഉപയോഗിച്ച് കണക്കാക്കിയത്. സൂര്യോദയ സമയത്ത് നടക്കുന്ന തിഥിയോ നക്ഷത്രമോ ആണ് ആ ദിവസത്തേതായി കണക്കാക്കുന്നത്.',
      comingUp: 'വരാനിരിക്കുന്നവ', comingUpFor: '{{date}} മുതൽ അടുത്ത 60 ദിവസം · {{place}}',
      purnima: 'പൗർണ്ണമി', amavasya: 'അമാവാസി', ekadashi: 'ഏകാദശി', chaturthi: 'ചതുർത്ഥി (സൂര്യോദയത്തിലെ തിഥി)', pradosham: 'പ്രദോഷം', none: 'ഈ കാലയളവിൽ ഇല്ല',
      kshayaNote: '* ഈ തിഥി ഒരു സൂര്യോദയത്തിനു ശേഷം തുടങ്ങി അടുത്ത സൂര്യോദയത്തിനു മുമ്പ് അവസാനിക്കുന്നതിനാൽ ഒരു സൂര്യോദയത്തിലും വരുന്നില്ല. അത് വരുന്ന ദിവസത്തിൽ തന്നെ കാണിച്ചിരിക്കുന്നു.',
      rules: 'തീയതികൾ സൂര്യോദയത്തിൽ നടക്കുന്ന തിഥിയെ അടിസ്ഥാനമാക്കിയുള്ളതാണ് (പ്രദോഷം: സൂര്യാസ്തമയത്തിനു ശേഷമുള്ള ആദ്യ 96 മിനിറ്റിൽ). പഞ്ചാംഗങ്ങളിലും പാരമ്പര്യങ്ങളിലും ഒരു ദിവസത്തെ വ്യത്യാസം വരാം; വ്രതങ്ങൾക്കും ഉത്സവങ്ങൾക്കും നിങ്ങളുടെ പാരമ്പര്യത്തിലെ പഞ്ചാംഗം പിന്തുടരുക.',
    },
  },
};

for (const [code, d] of Object.entries(L)) {
  if (d.bases.length !== 14 || d.nak.length !== 27 || d.paksha.length !== 2) throw new Error(code + ': wrong list length');
  const tithi = {};
  for (let n = 1; n <= 30; n++) {
    const inPaksha = ((n - 1) % 15) + 1;
    tithi[n] = inPaksha === 15 ? (n === 15 ? d.purnima : d.amavasya) : `${d.paksha[n <= 15 ? 0 : 1]} ${d.bases[inPaksha - 1]}`;
  }
  const nakshatra = {}; d.nak.forEach((x, i) => { nakshatra[i + 1] = x; });
  const file = new URL(`../src/locales/${code}.json`, import.meta.url);
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  json.lunar = { ...d.ui, tithi, nakshatra };
  fs.writeFileSync(file, JSON.stringify(json, null, 2).replace(/\n/g, '\r\n') + '\r\n');
  console.log('wrote lunar block to', code, Object.keys(json.lunar).length, 'keys');
}
