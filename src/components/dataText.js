// Turkish versions of the English sentences produced by the service layer (reasons, alert
// explanations, impact summaries, assumptions). The service is not changed: the UI passes the
// text through translateData() and anything that is not recognised is shown as it came.
// Text written by the optional local AI model (Ollama) stays in English.

const EXACT = {
  'North Hall': 'Kuzey Salonu',
  'Central Atrium': 'Merkez Atriyum',
  'East Annex': 'Doğu Ek Bina',
  classroom: 'derslik',
  'study room': 'çalışma odası',
  'door counter (Wi-Fi cross-checked)': 'kapı sayacı (Wi-Fi ile çapraz kontrol)',
  'Facilities notified (simulated)': 'Tesis ekibi bilgilendirildi (simüle)',
  'Not notified': 'Bildirilmedi',
  'Only staff can acknowledge an anomaly alert.': 'Uyarıyı yalnızca personel onaylayabilir.',
  'Staged control delays': 'Kademeli kontrol gecikmeleri',
  'Wi-Fi occupancy cross-check': 'Wi-Fi doluluk çapraz kontrolü',
  'Student Finder walking rule': 'Oda bulucu yürüme kuralı',
  'Grid emission factor (estimate)': 'Şebeke emisyon faktörü (tahmin)',
  'Local AI server power': 'Yerel yapay zekâ sunucusu gücü',
  'Smart switches and sockets': 'Akıllı anahtarlar ve prizler',
  'One-way walking time must be at most half the break length.': 'Tek yön yürüme süresi en fazla mola süresinin yarısı olmalı.',
  'Assumed already installed; all switch states, sensors, and readings are simulated':
    'Zaten kurulu varsayılır; tüm anahtar durumları, sensörler ve okumalar simülasyondur',
  'Assumed to run on campus renewable energy (unverified assumption).': 'Kampüsün yenilenebilir enerjisiyle çalıştığı varsayılır (doğrulanmamış varsayım).',
  'Counted against standard grid electricity.': 'Standart şebeke elektriği olarak hesaplanır.',
  // Crisis demo
  'Air conditioning stuck ON in an empty room': 'Boş odada klima açık takıldı',
  'High power draw in an empty classroom': 'Boş derslikte yüksek güç çekimi',
  'Door counter and Wi-Fi count disagree': 'Kapı sayacı ile Wi-Fi sayımı uyuşmuyor',
  'Empty-room HVAC stuck ON': 'Boş odada klima açık takıldı',
  'Unattended full-load plug surge': 'Başıboş prizde tam yük artışı',
  'Severe door vs Wi-Fi sensor mismatch': 'Ciddi kapı / Wi-Fi sensör uyuşmazlığı',
  'Send staff to check why the smart switch stayed on, or confirm no one is inside before cutting power manually.':
    'Akıllı anahtarın neden açık kaldığını kontrol etmesi için personel gönderin ya da gücü elle kesmeden önce içeride kimse olmadığını doğrulayın.',
  'Inspect the classroom for unattended equipment or a missed shutoff command. The projector will not be cut until it reaches standby.':
    'Derslikte başıboş bırakılmış cihaz ya da kaçırılmış bir kapatma komutu olup olmadığına bakın. Projeksiyon, beklemeye geçene kadar kesilmez.',
  'Do not turn off the room yet. The door counter may have missed entries — verify occupancy in person first.':
    'Odayı henüz kapatmayın. Kapı sayacı girişleri kaçırmış olabilir; önce doluluğu yerinde doğrulayın.',
  'Bench Smart Plugs': 'Tezgâh akıllı prizleri',
  'Board Task Lights': 'Tahta aydınlatması',
  'Ceiling Projector': 'Tavan projeksiyonu',
  'Classroom AC': 'Derslik kliması',
  'Classroom Lights': 'Derslik aydınlatması',
  'Classroom Projector': 'Derslik projeksiyonu',
  'HVAC Unit': 'Klima ünitesi',
  'Lecture AC': 'Amfi kliması',
  'Lecture Projector': 'Amfi projeksiyonu',
  'Main Lights': 'Ana aydınlatma',
  'Quiet Study AC': 'Sessiz çalışma kliması',
  'Quiet Study Lights': 'Sessiz çalışma aydınlatması',
  'Reading AC': 'Okuma salonu kliması',
  'Reading Lights': 'Okuma salonu aydınlatması',
  'Split AC Unit': 'Split klima',
  'Study AC': 'Çalışma odası kliması',
  'Study Hall AC': 'Çalışma salonu kliması',
  'Study Hall Lights': 'Çalışma salonu aydınlatması',
  'Study Lights': 'Çalışma odası aydınlatması',

  // Ask AI
  'Local AI (Ollama)': 'Yerel yapay zekâ (Ollama)',
  'Template fallback': 'Şablon (yedek)',
  'Campus total now': 'Şu anki kampüs toplamı',
  'Estimated daily savings': 'Tahmini günlük tasarruf',
  'Unusual reading': 'Olağandışı ölçüm',
  'Detailed room alerts are visible only to facilities staff. As a student, you can ask me to find the best open study room or check a specific room.':
    'Ayrıntılı oda uyarılarını yalnızca tesis personeli görebilir. Öğrenci olarak benden en iyi açık çalışma odasını bulmamı ya da belirli bir odayı kontrol etmemi isteyebilirsiniz.',
  'No personal data, names, accounts, or MAC addresses are collected — the door counter is a number and Wi-Fi is an anonymous device count per room. The language model runs locally on a campus machine, so no data is sent to an outside service.':
    'Kişisel veri, isim, hesap ya da MAC adresi toplanmaz: kapı sayacı bir sayıdır, Wi-Fi ise oda başına anonim bir cihaz sayısıdır. Dil modeli kampüsteki bir makinede yerel çalışır, bu yüzden dışarıdaki hiçbir servise veri gönderilmez.',
  'Scenario A (15-min break, estimate): no open, comfortable room with a free seat within 7 min walk.':
    'Senaryo A (15 dk mola, tahmin): 7 dk yürüyüş içinde boş yerli, açık ve rahat oda yok.',
  'Scenario B (5-min break, estimate): no open, comfortable room reachable within 2 min walk.':
    'Senaryo B (5 dk mola, tahmin): 2 dk yürüyüş içinde ulaşılabilir açık ve rahat oda yok.',
}


const STAGE_TR = { normal: 'normal', warning: 'uyarı', reduced: 'azaltıldı', off: 'kapalı' }

// Sentences that the assistant appends after its main fact.
function translateTail(t) {
  return t
    .replace(/ It has an active Stay override with (\d+) min left\./, (_, n) => ` Etkin bir Kal süresi var, ${n} dk kaldı.`)
    .replace(
      / Note: door counter \((\d+)\) and Wi-Fi estimate \(~(\d+)\) disagree\./,
      (_, a, b) => ` Not: kapı sayacı (${a}) ile Wi-Fi tahmini (~${b}) uyuşmuyor.`,
    )
    .replace(
      / \((\d+) reachable rooms total, ranked by already-occupied first to save energy, then shortest walk\.\)/,
      (_, n) => ` (toplam ${n} ulaşılabilir oda; enerji tasarrufu için önce zaten dolu olanlar, sonra en kısa yürüyüş sıralanır.)`,
    )
}

// Turkish questions for the Ask AI box. The grounding service only understands English
// keywords, so a Turkish question is turned into ONE canonical English question that keeps
// the facts that matter (room name, break length, starting building). This is rule based:
// no model and no network, so it behaves the same on the live site. The user still sees
// only what they typed.
const fold = (s) =>
  s
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[’'`]/g, ' ')

const NUMBER_WORDS = [
  [/\bkirk bes\b/, 45],
  [/\bon bes\b/, 15],
  [/\byirmi bes\b/, 25],
  [/\bbir bucuk saat\b/, 60],
  [/\byarim saat\b/, 30],
  [/\bbir saat\b/, 60],
  [/\bbes\b/, 5],
  [/\bon\b/, 10],
  [/\byirmi\b/, 20],
  [/\botuz\b/, 30],
  [/\bkirk\b/, 40],
  [/\baltmis\b/, 60],
]

function breakMinutes(f) {
  const digits = f.match(/\b(\d{1,3})\s*(dk\w*|dak\w*|min\w*|saat\w*|sa)\b/)
  if (digits) {
    const n = Number(digits[1])
    const mins = /^(saat|sa$)/.test(digits[2]) ? n * 60 : n
    return Math.min(60, Math.max(1, mins))
  }
  if (/\b(saat|dakika|dk|mola)\b/.test(f)) {
    for (const [re, n] of NUMBER_WORDS) if (re.test(f)) return n
  }
  if (/\b(kisa|hizli|azicik|biraz)\b/.test(f)) return 5
  return 15
}

function startBuilding(f) {
  if (/\b(dogu|ek bina|pine)/.test(f)) return 'East Annex'
  if (/\b(merkez|atriyum|olive)/.test(f)) return 'Central Atrium'
  if (/\b(kuzey|cedar)/.test(f)) return 'North Hall'
  return null
}

export function questionForService(q, lang = 'tr') {
  if (lang !== 'tr') return q
  const f = fold(q)
  const room = q.match(/\b([A-Za-zÇĞİÖŞÜçğıöşü]{3,})\s*(\d{3})\b/)

  // 1. A named room ("Olive 201 durumu"); asking for alternatives falls through to the finder.
  if (room && !/\b(alternatif|baska|en iyi|bul|oner|yakin)/.test(f)) {
    return `What is the status of ${room[1]} ${room[2]}?`
  }
  // 2. Privacy and personal data
  if (/gizlilik|mahremiyet|kisisel|\bveri\b|mac adres|takip|anonim|izleniyor/.test(f)) {
    return 'How is student privacy protected?'
  }
  // 3. Alerts and faults
  if (/\buyari|alarm|sorun|ariza|anomali|kriz|hata|tutarsiz|uyusmuyor|acik kal|takil/.test(f)) {
    return 'Which rooms have open alerts right now?'
  }
  // 4. Power, energy, savings
  if (/\bguc|enerji|elektrik|tasarruf|kwh|karbon|co2|tuketim|israf|maliyet|etki/.test(f)) {
    return /tasarruf|karbon|co2|israf|etki/.test(f)
      ? 'How much energy can the campus save?'
      : 'How much power is the campus using?'
  }
  // 5. How the Stay button works
  if (/\bkal\b|\bkal tus|uzat|\bsure\b.*\b(uzat|ekle)|\bkapanmasin/.test(f)) {
    return 'How does the Stay button work?'
  }
  // 6. How staged control works
  if (/kademe|asama|nasil (calis|kapa)|kapatma|kapan(ir|iyor)|kural|projeksiyon|arizada|fail/.test(f)) {
    return 'How does staged shutoff work?'
  }
  // 7. Study room / break
  if (/\b(oda|odalar|calisma|koltuk|masa|yer|mola|bosluk|bos|sessiz|ders)/.test(f)) {
    const from = startBuilding(f)
    return `Best study room for a ${breakMinutes(f)}-min break${from ? ` from ${from}` : ''}?`
  }
  // Unknown: let the service handle it (students get the room finder, staff the overview).
  return q.replace(/(\d+)\s*(dk|dakika)/gi, '$1 min')
}

// [pattern, replacement function]. Order matters: the first match wins.
const RULES = [
  // Alert factor chips
  [/^Unexpected power after shutoff window \((.+) kW\)$/, (m) => `Kapanma süresinden sonra beklenmeyen güç (${m[1]} kW)`],
  [/^Air conditioning running in an empty room \((.+) kW\)$/, (m) => `Boş odada çalışan klima (${m[1]} kW)`],
  [/^Door counter vs Wi-Fi count mismatch \((.+) people\)$/, (m) => `Kapı sayacı ile Wi-Fi sayımı uyuşmuyor (${m[1]} kişi)`],
  [/^Power draw higher than expected for room state \((.+)\)$/, (m) => `Oda durumuna göre beklenenden yüksek güç (${m[1]})`],

  // Template alert explanations
  [
    /^(.+) appears empty past the (\d+)-minute shutoff delay, yet the air conditioning is still drawing ([\d.]+) kW\. Please check whether the smart switch missed a shutoff command or a person is still inside\. \(Template explanation\)$/,
    (m) =>
      `${m[1]} ${m[2]} dakikalık kapanma gecikmesini aşmış ve boş görünüyor, ancak klima hâlâ ${m[3]} kW çekiyor. Akıllı anahtarın kapatma komutunu kaçırıp kaçırmadığını ya da içeride birinin olup olmadığını kontrol edin. (Şablon açıklama)`,
  ],
  [
    /^The door counter shows (.+) is empty, but smart-plug power remains high at ([\d.]+) kW past the shutoff window\. Please inspect the room for stuck-on equipment or a missed exit count\. \(Template explanation\)$/,
    (m) =>
      `Kapı sayacı ${m[1]} odasının boş olduğunu gösteriyor, ancak akıllı priz gücü kapanma süresinden sonra ${m[2]} kW ile yüksek kalıyor. Lütfen odada açık kalmış bir cihaz ya da kaçırılmış bir çıkış sayımı olup olmadığına bakın. (Şablon açıklama)`,
  ],
  [
    /^Occupancy sensors disagree in (.+): the door counter reads (\S+), while (\S+) anonymous Wi-Fi devices suggest about (\S+) people\. No automatic switch-off was triggered; check the room before cutting power\. \(Template explanation\)$/,
    (m) =>
      `${m[1]} odasında doluluk sensörleri çelişiyor: kapı sayacı ${m[2]} gösteriyor, ${m[3]} anonim Wi-Fi cihazı ise yaklaşık ${m[4]} kişiyi işaret ediyor. Otomatik kapatma tetiklenmedi; gücü kesmeden önce odayı kontrol edin. (Şablon açıklama)`,
  ],
  [
    /^(.+?) showed unusual simulated energy behavior \((.+)\)\. Facilities have been flagged to review the room before any manual shutdown\. \(Template explanation\)$/,
    (m) =>
      `${m[1]} olağandışı simüle enerji davranışı gösterdi (${m[2].split('; ').map(translateData).join('; ')}). Elle kapatmadan önce odayı incelemesi için tesis ekibi işaretlendi. (Şablon açıklama)`,
  ],

  // Student Finder
  [
    /^(\d+) min walk \(within (\d+) min limit for a (\d+)-min break\), (\d+) free seats?, (.+)$/,
    (m) => `${m[1]} dk yürüyüş (${m[3]} dakikalık mola için ${m[2]} dk sınırı içinde), ${m[4]} boş yer, ${translateData(m[5])}`,
  ],
  [/^already occupied \((\d+)\/(\d+)\) so sharing saves energy$/, (m) => `zaten dolu (${m[1]}/${m[2]}), paylaşmak enerji tasarrufu sağlar`],
  [
    /^currently empty \((\d+) free seats; ranked below occupied rooms\)$/,
    (m) => `şu an boş (${m[1]} boş yer; dolu odaların altında sıralanır)`,
  ],
  [
    /^Closest open room is (\d+) min away \((\d+) min over your (\d+)-min limit\)\. You would need at least (\d+) min of break time under the half-break rule\.$/,
    (m) =>
      `En yakın açık oda ${m[1]} dk uzakta (${m[3]} dk’lık sınırınızı ${m[2]} dk aşıyor). Yarım mola kuralına göre en az ${m[4]} dk molaya ihtiyacınız olur.`,
  ],
  [/^Closest open room is (\d+) min away\.$/, (m) => `En yakın açık oda ${m[1]} dk uzakta.`],

  // Impact summaries
  [
    /^Scenario A \(15-min break, estimate\): recommended (.+?) \((\d+) min walk, (\d+) free seats\) — (.+)\.$/,
    (m) => `Senaryo A (15 dk mola, tahmin): ${m[1]} önerildi (${m[2]} dk yürüyüş, ${m[3]} boş yer) — ${translateData(m[4])}.`,
  ],
  [
    /^Scenario B \(5-min break, estimate\): narrowed to (.+?) \((\d+) min walk, (\d+) free seats\) because only rooms within 2 min walk qualify\.$/,
    (m) => `Senaryo B (5 dk mola, tahmin): yalnızca 2 dk yürüyüş içindeki odalar uygun olduğundan ${m[1]} kaldı (${m[2]} dk yürüyüş, ${m[3]} boş yer).`,
  ],
  [
    /^Student benefit \(estimate\): (\S+) min saved finding a seat \((\S+) min with Finder vs (\S+) min checking rooms in order\)\.$/,
    (m) => `Öğrenci faydası (tahmin): yer bulmada ${m[1]} dk kazanç (Oda bulucu ile ${m[2]} dk, odaları sırayla gezerek ${m[3]} dk).`,
  ],
  [
    /^Student benefit \(estimate\): avoids walking (\S+) min only to find no suitable room\.$/,
    (m) => `Öğrenci faydası (tahmin): uygun oda bulamayacağı bir yere ${m[1]} dk yürümekten kurtarır.`,
  ],
  [
    /^Environmental benefit \(estimate\): (\S+) kWh\/day saved \((\S+)% reduction, net of (\S+) kWh local AI server\), ~(\S+) kg CO2e\/day avoided\.$/,
    (m) =>
      `Çevresel fayda (tahmin): günde ${m[1]} kWh tasarruf (%${m[2]} azalma, ${m[3]} kWh yerel yapay zekâ sunucusu düşüldükten sonra), günde ~${m[4]} kg CO2e önlenir.`,
  ],

  // Assumption values
  [
    /^Warn at (\d+) min, reduce at (\d+) min, switch off at (\d+) min empty$/,
    (m) => `Boş kalınca ${m[1]}. dakikada uyarı, ${m[2]}. dakikada azaltma, ${m[3]}. dakikada kapatma`,
  ],
  [
    /^(\S+) anonymous devices per person; mismatch flagged if diff > (\S+) people$/,
    (m) => `Kişi başına ${m[1]} anonim cihaz; fark ${m[2]} kişiden büyükse uyuşmazlık işaretlenir`,
  ],
  [/^(\S+) kg CO2e per kWh \(assumed\)$/, (m) => `kWh başına ${m[1]} kg CO2e (varsayım)`],
  [
    /^(\S+) kW continuous \(assumed to run on campus renewable energy; unverified assumption\)$/,
    (m) => `Sürekli ${m[1]} kW (kampüsün yenilenebilir enerjisiyle çalıştığı varsayılır; doğrulanmamış varsayım)`,
  ],


  // Ask AI answers
  [
    /^Room (.+?) \((.+?), floor (\d+)\) is currently in the (\w+) stage with (\d+)\/(\d+) people \((\d+) free seats\) and drawing ([\d.]+) kW\.(.*)$/,
    (m) =>
      `${m[1]} odası (${m[2]}, ${m[3]}. kat) şu anda ${STAGE_TR[m[4]] ?? m[4]} kademesinde; ${m[5]}/${m[6]} kişi var (${m[7]} boş yer) ve ${m[8]} kW çekiyor.${translateTail(m[9])}`,
  ],
  [/^Room (.+)$/, (m) => `Oda ${m[1]}`],
  [/^★ Room (.+)$/, (m) => `★ Oda ${m[1]}`],
  [/^(.+) · (normal|warning|reduced|off)$/, (m) => `${m[1]} · ${STAGE_TR[m[2]]}`],
  [/^(\d+) free · ([\d.]+) kW$/, (m) => `${m[1]} boş · ${m[2]} kW`],
  [/^(.+), floor (\d+)$/, (m) => `${m[1]}, ${m[2]}. kat`],
  [/^(\d+) min · (\d+) free$/, (m) => `${m[1]} dk · ${m[2]} boş`],
  [/^(\d+)% · open$/, (m) => `%${m[1]} · açık`],
  [/^Highest: (.+) \(([\d.]+) kW\)$/, (m) => `En yüksek: ${m[1]} (${m[2]} kW)`],
  [/^≈ (\S+) kg CO2e\/day avoided$/, (m) => `≈ günde ${m[1]} kg CO2e önlenir`],
  [
    /^There are currently 0 open alerts at (\S+) \((\d+) acknowledged\)\. All rooms are operating normally or already reviewed\.$/,
    (m) => `Saat ${m[1]} itibarıyla açık uyarı yok (${m[2]} uyarı onaylandı). Tüm odalar normal çalışıyor ya da zaten incelendi.`,
  ],
  [
    /^There are (\d+) open simulated alerts at (\S+): (.+)\. The highest-priority alert is (.+?) \(confidence (\d+)%\) — (.+)\.$/,
    (m) =>
      `Saat ${m[2]} itibarıyla ${m[1]} açık simüle uyarı var: ${m[3]}. En öncelikli uyarı ${m[4]} (güven %${m[5]}): ${translateData(m[6])}.`,
  ],
  [
    /^At (\S+), all (\d+) simulated rooms are drawing ([\d.]+) kW total, with (.+?) using the most at ([\d.]+) kW\. Estimated savings are (\S+) kWh\/day \((\S+)%, about (\S+) kg CO2e\/day\)\.$/,
    (m) =>
      `Saat ${m[1]} itibarıyla ${m[2]} simüle odanın toplamı ${m[3]} kW çekiyor; en çok ${m[4]} odası (${m[5]} kW) kullanıyor. Tahmini tasarruf günde ${m[6]} kWh (%${m[7]}, günde yaklaşık ${m[8]} kg CO2e).`,
  ],
  [
    /^The system never cuts power instantly: an empty room warns at (\d+) min, reduces at (\d+) min, and switches off at (\d+) min \(projectors cool to standby first\)\. Anyone inside can press Stay for 15, 30, 60, or 120 minutes, and if the controller errors, devices stay on\.$/,
    (m) =>
      `Sistem gücü asla aniden kesmez: boş bir oda ${m[1]}. dakikada uyarır, ${m[2]}. dakikada azaltır, ${m[3]}. dakikada kapatır (projeksiyonlar önce beklemeye soğur). İçerideki herkes 15, 30, 60 ya da 120 dakika Kal’a basabilir; denetleyici hata verirse cihazlar açık kalır.`,
  ],
  [
    /^No open, comfortable study room with a free seat is within a (\d+)-minute walk of (.+) for a (\d+)-minute break\. Try a longer break or start from North Hall or Central Atrium\.$/,
    (m) =>
      `${m[3]} dakikalık bir mola için ${m[2]} binasından ${m[1]} dakikalık yürüyüş içinde boş yerli, açık ve rahat bir çalışma odası yok. Daha uzun bir mola deneyin ya da Kuzey Salonu veya Merkez Atriyum’dan başlayın.`,
  ],
  [
    /^For a (\d+)-minute break from (.+) \(up to (\d+) min walk\), the best option is (.+?) in (.+?) — (\d+) min walk with (\d+) free seats \((\d+)\/(\d+) occupied\)\.(.*)$/,
    (m) =>
      `${m[1]} dakikalık bir mola için (${m[2]} binasından en fazla ${m[3]} dk yürüyüş) en iyi seçenek ${m[5]} binasındaki ${m[4]}: ${m[6]} dk yürüyüş, ${m[7]} boş yer (${m[8]}/${m[9]} dolu).${m[10] ? translateTail(m[10]) : ''}`,
  ],
  [
    /^At (\S+), (\d+) people are inside (\d+) simulated rooms drawing ([\d.]+) kW total, with (\d+) open alerts\. Ask me about alerts, power usage, a specific room, or the best study room\.$/,
    (m) =>
      `Saat ${m[1]} itibarıyla ${m[3]} simüle odada ${m[2]} kişi var, toplam ${m[4]} kW çekiliyor ve ${m[5]} açık uyarı var. Bana uyarıları, güç kullanımını, belirli bir odayı ya da en iyi çalışma odasını sorabilirsiniz.`,
  ],

  // Errors shown from the service
  [/^Stay duration must be one of: (.+) minutes\.$/, (m) => `Kal süresi şunlardan biri olmalı: ${m[1]} dakika.`],
  [/^Unknown room: (.+)$/, (m) => `Bilinmeyen oda: ${m[1]}`],
]

export function translateData(text) {
  if (typeof text !== 'string') return text
  if (EXACT[text]) return EXACT[text]
  for (const [re, fn] of RULES) {
    const m = re.exec(text)
    if (m) return fn(m).replace(/North Hall|Central Atrium|East Annex/g, (n) => EXACT[n])
  }
  return text
}
