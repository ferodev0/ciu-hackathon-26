import { useSyncExternalStore } from 'react'
import { TAB_EN, TAB_TR } from './messagesTabs.js'
import { translateData } from './dataText.js'

// TR/EN language. Default follows the browser language; the button stores an explicit choice.
// Usage: const { t, lang } = useLang();  t('key')  (arrays/objects are returned as-is)
const KEY = 'ceg-lang'
const listeners = new Set()

const MESSAGES = {
  en: {
    ...TAB_EN,
    'common.simulated': 'SIMULATED',
    'lang.switch': 'Switch to Turkish',
    'doc.title': 'Campus Energy Guard – Smart campus energy (simulated prototype)',
    'theme.toLight': 'Switch to light theme',
    'theme.toDark': 'Switch to dark theme',
    'brand.back': 'Back to landing page',

    // Stages
    'stage.Normal': 'Normal',
    'stage.Warning': 'Warning',
    'stage.Reduced': 'Reduced',
    'stage.Off': 'Off',

    // Nav / roles
    'tab.dashboard': 'Dashboard',
    'tab.alerts': 'Alerts',
    'tab.impact': 'Impact',
    'tab.room': 'Room panel',
    'tab.finder': 'Student finder',
    'role.student': 'student',
    'role.staff': 'staff',
    'nav.switchRole': 'Switch role',

    // Role gate
    'gate.track': 'Sustainable Campus 2030 · Track 02',
    'gate.intro':
      'Cut electricity waste in study spaces with staged smart-plug control and local AI alerts — without ever sacrificing comfort or access.',
    'gate.choose': 'Choose how to enter',
    'gate.badge': 'SIMULATED SIGN-IN',
    'gate.studentTitle': 'I am a student',
    'gate.studentText': 'Find an open, comfortable study room or extend your Stay',
    'gate.staffTitle': 'I am facilities staff',
    'gate.staffText': 'Monitor all 8 rooms, review AI alerts, and compare impact',
    'gate.demoNote':
      'Demo sign-in with no password and no personal data. A real campus deployment would use university single sign-on.',
    'gate.pill1': 'Warn → Eco → Off',
    'gate.pill1b': 'Never cuts abruptly',
    'gate.pill2': 'Local AI',
    'gate.pill2b': 'Runs on campus PC',
    'gate.pill3': 'Privacy-first',
    'gate.pill3b': 'Anonymous counts',

    // Landing
    'land.signIn': 'Sign in',
    'land.eyebrow': 'CAMPUS ENERGY · SIMULATED PROTOTYPE',
    'land.h1a': 'Save energy on campus.',
    'land.h1b': 'Never lock a student out.',
    'land.lead':
      'Empty rooms step down in stages, students find a free room in seconds, and staff see what the savings mean. Everything you will see here runs on simulated data.',
    'land.open': 'Open the prototype',
    'land.how': 'How it works →',
    'land.previewTitle': 'Operator dashboard (preview)',
    'land.previewNote': 'Looping illustration with made-up example rooms. Not live data.',
    'land.room': 'Room',
    'land.people': 'people (example)',
    'land.watch': 'WATCH IT HAPPEN',
    'land.floorTitle': 'One floor at a time',
    'land.floorText':
      'When people leave, a floor does not just go dark. It warns first, then reduces, and only then switches off. Anyone still working can press Stay.',
    'land.illustration': 'Illustration only, not a real building.',
    'land.buildingAria': 'Illustration of a four-floor building whose floors dim and switch off one by one',
    'land.hoverIdle': 'Hover over the building to leave it empty',
    'land.hoverActive': 'Nobody inside: floors power down one by one…',
    'land.choose': 'CHOOSE YOUR VIEW',
    'land.threeScreens': 'Three screens, one system',
    'land.howTag': 'HOW IT WORKS',
    'land.howTitle': 'Sense, decide, explain',
    'land.timing': 'Stage timing is configurable. Defaults: Warning after 10, Reduced after 15, Off after 20 empty minutes.',
    'land.faqTag': 'GOT QUESTIONS?',
    'land.faqTitle': 'Frequently asked questions',
    'land.ctaTitle': 'See it with a simulated campus',
    'land.ctaText': 'Pick a role, press play and watch rooms empty out.',
    'land.footer': 'Campus Energy Guard · CIU Inter-University Hackathon 2026 · Simulated prototype, no real building data.',
    'land.features': [
      {
        title: 'Staged control',
        tag: 'OPERATORS',
        text: 'When a room empties, devices step down in stages: Warning, Reduced, then Off. No one is cut off without notice.',
      },
      {
        title: 'Student finder',
        tag: 'STUDENTS',
        text: 'Tell us how long you have. We list reachable rooms with free seats and say why each one was picked.',
      },
      {
        title: 'Impact view',
        tag: 'STAFF',
        text: 'Compare a day with and without the system. Every figure is an estimate and the assumptions are listed.',
      },
    ],
    'land.steps': [
      { title: 'Sense', text: 'Simulated occupancy and Wi-Fi signals estimate who is in each room.' },
      { title: 'Decide', text: 'Empty rooms move through Warning, Reduced and Off. A Stay button holds a room for people still working.' },
      { title: 'Explain', text: 'Unusual energy use raises an alert with a plain-language reason for staff to acknowledge.' },
    ],
    'land.faq': [
      {
        q: 'Is this connected to real buildings?',
        a: 'No. Campus Energy Guard is a hackathon prototype. The clock, rooms, occupancy, devices and alerts are all simulated, and every screen that shows them says so.',
      },
      {
        q: 'Where does the data live?',
        a: 'In your browser (localStorage). There is no server and no account. Sign-in only picks a simulated role: student or staff.',
      },
      {
        q: 'Are the savings numbers real?',
        a: 'They are estimates computed from listed assumptions, such as the emission factor and the AI server power. They are not measurements.',
      },
      {
        q: 'What does the AI part do?',
        a: 'It explains alerts in plain language. If a local model is running it is used, otherwise a built-in template writes the text. The source is shown next to each explanation.',
      },
      {
        q: 'What if someone is still in a room?',
        a: 'Anyone can press Stay for 15 to 120 minutes. The room keeps its devices on until that time passes.',
      },
    ],
  },

  tr: {
    ...TAB_TR,
    'common.simulated': 'SİMÜLASYON',
    'lang.switch': 'İngilizceye geç',
    'doc.title': 'Campus Energy Guard – Akıllı kampüs enerjisi (simüle prototip)',
    'theme.toLight': 'Açık temaya geç',
    'theme.toDark': 'Koyu temaya geç',
    'brand.back': 'Açılış sayfasına dön',

    'stage.Normal': 'Normal',
    'stage.Warning': 'Uyarı',
    'stage.Reduced': 'Azaltıldı',
    'stage.Off': 'Kapalı',

    'tab.dashboard': 'Panel',
    'tab.alerts': 'Uyarılar',
    'tab.impact': 'Etki',
    'tab.room': 'Oda paneli',
    'tab.finder': 'Oda bulucu',
    'role.student': 'öğrenci',
    'role.staff': 'personel',
    'nav.switchRole': 'Rol değiştir',

    'gate.track': 'Sürdürülebilir Kampüs 2030 · Kategori 02',
    'gate.intro':
      'Çalışma alanlarındaki elektrik israfını kademeli akıllı priz kontrolü ve yerel yapay zekâ uyarılarıyla azaltın; konfordan ve erişimden ödün vermeden.',
    'gate.choose': 'Nasıl gireceğinizi seçin',
    'gate.badge': 'SİMÜLE GİRİŞ',
    'gate.studentTitle': 'Öğrenciyim',
    'gate.studentText': 'Açık, rahat bir çalışma odası bulun ya da Kal süresini uzatın',
    'gate.staffTitle': 'Tesis personeliyim',
    'gate.staffText': '8 odanın hepsini izleyin, yapay zekâ uyarılarını inceleyin, etkiyi karşılaştırın',
    'gate.demoNote':
      'Şifresiz ve kişisel veri toplamayan demo girişi. Gerçek bir kampüste üniversitenin tek oturum açma sistemi kullanılırdı.',
    'gate.pill1': 'Uyarı → Eko → Kapalı',
    'gate.pill1b': 'Ani kesinti yok',
    'gate.pill2': 'Yerel yapay zekâ',
    'gate.pill2b': 'Kampüs bilgisayarında çalışır',
    'gate.pill3': 'Gizlilik öncelikli',
    'gate.pill3b': 'Anonim sayımlar',

    'land.signIn': 'Giriş yap',
    'land.eyebrow': 'KAMPÜS ENERJİSİ · SİMÜLE PROTOTİP',
    'land.h1a': 'Kampüste enerji tasarrufu yapın.',
    'land.h1b': 'Kimseyi dışarıda bırakmayın.',
    'land.lead':
      'Boş odalar kademeli olarak kapanır, öğrenciler saniyeler içinde boş oda bulur, personel tasarrufun ne anlama geldiğini görür. Burada gördüğünüz her şey simüle veriyle çalışır.',
    'land.open': 'Prototipi aç',
    'land.how': 'Nasıl çalışır →',
    'land.previewTitle': 'Operatör paneli (önizleme)',
    'land.previewNote': 'Uydurma örnek odalarla döngüsel çizim. Canlı veri değildir.',
    'land.room': 'Oda',
    'land.people': 'kişi (örnek)',
    'land.watch': 'OLUŞUNU İZLEYİN',
    'land.floorTitle': 'Her seferinde bir kat',
    'land.floorText':
      'İnsanlar ayrılınca kat birden kararmaz. Önce uyarır, sonra azaltır, en sonunda kapatır. Hâlâ çalışan biri Kal tuşuna basabilir.',
    'land.illustration': 'Yalnızca çizim, gerçek bir bina değil.',
    'land.buildingAria': 'Katları tek tek kararıp kapanan dört katlı bir binanın çizimi',
    'land.hoverIdle': 'Binayı boşaltmak için üzerine gelin',
    'land.hoverActive': 'İçeride kimse yok: katlar tek tek kapanıyor…',
    'land.choose': 'GÖRÜNÜMÜNÜZÜ SEÇİN',
    'land.threeScreens': 'Üç ekran, tek sistem',
    'land.howTag': 'NASIL ÇALIŞIR',
    'land.howTitle': 'Algıla, karar ver, açıkla',
    'land.timing': 'Kademe süreleri ayarlanabilir. Varsayılan: 10 boş dakikadan sonra Uyarı, 15’ten sonra Azaltıldı, 20’den sonra Kapalı.',
    'land.faqTag': 'SORUNUZ MU VAR?',
    'land.faqTitle': 'Sık sorulan sorular',
    'land.ctaTitle': 'Simüle bir kampüsle deneyin',
    'land.ctaText': 'Bir rol seçin, başlat’a basın ve odaların boşalışını izleyin.',
    'land.footer': 'Campus Energy Guard · CIU Üniversiteler Arası Hackathon 2026 · Simüle prototip, gerçek bina verisi yok.',
    'land.features': [
      {
        title: 'Kademeli kontrol',
        tag: 'OPERATÖRLER',
        text: 'Bir oda boşalınca cihazlar kademe kademe kapanır: Uyarı, Azaltıldı, sonra Kapalı. Kimse haber verilmeden yarı yolda bırakılmaz.',
      },
      {
        title: 'Oda bulucu',
        tag: 'ÖĞRENCİLER',
        text: 'Ne kadar süreniz olduğunu söyleyin. Ulaşılabilir, boş yerli odaları listeler ve her birinin neden seçildiğini açıklarız.',
      },
      {
        title: 'Etki görünümü',
        tag: 'PERSONEL',
        text: 'Sistemli ve sistemsiz bir günü karşılaştırın. Tüm rakamlar tahmindir ve varsayımlar listelenir.',
      },
    ],
    'land.steps': [
      { title: 'Algıla', text: 'Simüle doluluk ve Wi-Fi sinyalleri her odada kimlerin olduğunu tahmin eder.' },
      { title: 'Karar ver', text: 'Boş odalar Uyarı, Azaltıldı ve Kapalı kademelerinden geçer. Kal tuşu, hâlâ çalışanlar için odayı açık tutar.' },
      { title: 'Açıkla', text: 'Olağandışı enerji kullanımı, personelin onaylaması için sade bir nedenle birlikte uyarı üretir.' },
    ],
    'land.faq': [
      {
        q: 'Bu gerçek binalara bağlı mı?',
        a: 'Hayır. Campus Energy Guard bir hackathon prototipidir. Saat, odalar, doluluk, cihazlar ve uyarıların hepsi simüledir ve bunları gösteren her ekran bunu belirtir.',
      },
      {
        q: 'Veriler nerede duruyor?',
        a: 'Tarayıcınızda (localStorage). Sunucu ve hesap yok. Giriş yalnızca simüle bir rol seçer: öğrenci ya da personel.',
      },
      {
        q: 'Tasarruf rakamları gerçek mi?',
        a: 'Hayır, emisyon faktörü ve yapay zekâ sunucusunun gücü gibi listelenen varsayımlardan hesaplanan tahminlerdir. Ölçüm değildir.',
      },
      {
        q: 'Yapay zekâ kısmı ne yapıyor?',
        a: 'Uyarıları sade bir dille açıklar. Yerel bir model çalışıyorsa o kullanılır, yoksa yerleşik bir şablon metni yazar. Kaynak her açıklamanın yanında gösterilir.',
      },
      {
        q: 'Odada hâlâ biri varsa?',
        a: 'Herkes 15 ile 120 dakika arası Kal’a basabilir. Süre dolana kadar oda cihazlarını açık tutar.',
      },
    ],
  },
}

function stored() {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'tr' || v === 'en' ? v : null
  } catch {
    return null
  }
}

function detect() {
  if (typeof navigator === 'undefined') return 'en'
  return (navigator.language || '').toLowerCase().startsWith('tr') ? 'tr' : 'en'
}

function current() {
  return stored() ?? detect()
}

function apply() {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = current()
    document.title = MESSAGES[current()]['doc.title']
  }
}

export function setLang(lang) {
  try {
    localStorage.setItem(KEY, lang)
  } catch {
    // storage unavailable: the choice only lasts for this page load
  }
  apply()
  listeners.forEach((l) => l())
}

function subscribe(cb) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

apply()

// Missing Turkish keys fall back to English so a half-translated screen never shows a raw key.
export function translate(lang, key, vars) {
  const raw = MESSAGES[lang]?.[key] ?? MESSAGES.en[key] ?? key
  if (!vars || typeof raw !== 'string') return raw
  return raw.replace(/\{(\w+)\}/g, (_, name) => (name in vars ? String(vars[name]) : `{${name}}`))
}

export function useLang() {
  const lang = useSyncExternalStore(subscribe, current, () => 'en')
  return {
    lang,
    setLang,
    toggle: () => setLang(lang === 'tr' ? 'en' : 'tr'),
    t: (key, vars) => translate(lang, key, vars),
    // Turkish version of an English sentence made by the service layer (unchanged in English).
    d: (text) => (lang === 'tr' ? translateData(text) : text),
  }
}
