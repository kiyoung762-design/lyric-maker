/* 리릭메이커 — 메타 데이터 (장르 16 · 섹션 10 · 무드 12 · 주제 20 · 이미지 20 · 라임 패턴 10) */
window.LM = window.LM || {};

/* ── 4분 풀곡 구조 (섹션 시작 시각 · 목표 길이 · 라인 역할) ── */
LM.SECTIONS = [
  { id: 'intro',   t: 0,   target: 18, pad: 13,  role: 'intro'  },
  { id: 'verse1',  t: 20,  target: 34, pad: 0.8, role: 'verse'  },
  { id: 'pre1',    t: 55,  target: 20, pad: 0.8, role: 'pre'    },
  { id: 'chorus1', t: 75,  target: 28, pad: 0.8, role: 'chorus' },
  { id: 'verse2',  t: 110, target: 34, pad: 0.8, role: 'verse'  },
  { id: 'pre2',    t: 145, target: 20, pad: 0.8, role: 'pre'    },
  { id: 'chorus2', t: 165, target: 28, pad: 0.8, role: 'chorus' },
  { id: 'bridge',  t: 195, target: 20, pad: 0.8, role: 'bridge' },
  { id: 'final',   t: 215, target: 28, pad: 0.8, role: 'chorus' },
  { id: 'outro',   t: 235, target: 8,  pad: 1.5, role: 'outro'  }
];

LM.SECTION_NAMES = {
  intro:   { ko: '인트로',       en: 'Intro',         ja: 'イントロ' },
  verse1:  { ko: 'Verse 1',      en: 'Verse 1',       ja: 'Verse 1' },
  pre1:    { ko: 'Pre-Chorus',   en: 'Pre-Chorus',    ja: 'Pre-Chorus' },
  chorus1: { ko: 'Chorus',       en: 'Chorus',        ja: 'Chorus' },
  verse2:  { ko: 'Verse 2',      en: 'Verse 2',       ja: 'Verse 2' },
  pre2:    { ko: 'Pre-Chorus 2', en: 'Pre-Chorus 2',  ja: 'Pre-Chorus 2' },
  chorus2: { ko: 'Chorus 2',     en: 'Chorus 2',      ja: 'Chorus 2' },
  bridge:  { ko: 'Bridge',       en: 'Bridge',        ja: 'Bridge' },
  final:   { ko: 'Final Chorus', en: 'Final Chorus',  ja: 'Final Chorus' },
  outro:   { ko: 'Outro',        en: 'Outro',         ja: 'Outro' }
};

/* 섹션별 짧은 안내 (에디터 placeholder) */
LM.SECTION_HINTS = {
  intro:   { ko: '인트로 — 짧은 벌스/허밍/연주 (비워도 좋아요)', en: 'Intro — short hum, ad-lib or leave empty (instrumental)', ja: 'イントロ — ハミングやアドリブ（空欄でもOK）' },
  verse1:  { ko: 'Verse 1 — 이야기의 시작, 장면을 그려보세요', en: 'Verse 1 — set the scene and start the story', ja: 'Verse 1 — 物語の始まり、情景を描こう' },
  pre1:    { ko: 'Pre-Chorus — 코러스로 달려가는 긴장감', en: 'Pre-Chorus — build the tension into the chorus', ja: 'Pre-Chorus — サビへ向かう高まり' },
  chorus1: { ko: 'Chorus — 한 번만 들어도 기억날 후렴', en: 'Chorus — the hook that sticks after one listen', ja: 'Chorus — 一度で覚えられるサビ' },
  verse2:  { ko: 'Verse 2 — 한 단계 깊어진 이야기', en: 'Verse 2 — take the story one step deeper', ja: 'Verse 2 — 一歩深まった物語' },
  pre2:    { ko: 'Pre-Chorus 2 — Pre-Chorus 반복 또는 변형', en: 'Pre-Chorus 2 — repeat or vary the first pre-chorus', ja: 'Pre-Chorus 2 — 繰り返し、または変化' },
  chorus2: { ko: 'Chorus 2 — 후렴 반복', en: 'Chorus 2 — chorus repeat', ja: 'Chorus 2 — サビ繰り返し' },
  bridge:  { ko: 'Bridge — 분위기를 뒤집는 반전 한 소절', en: 'Bridge — the turn that flips the mood', ja: 'Bridge — 流れを変える転換の一節' },
  final:   { ko: 'Final Chorus — 마지막 후렴 (감정 최고조)', en: 'Final Chorus — the last chorus at full emotion', ja: 'Final Chorus — 感情のピーク、最後のサビ' },
  outro:   { ko: 'Outro — 여운을 남기는 마무리', en: 'Outro — leave a lingering aftertaste', ja: 'Outro — 余韻を残すエンディング' }
};

/* ── 장르 16종 ── */
LM.GENRES = [
  { id: 'ballad',  ko: '발라드',        en: 'Ballad',           ja: 'バラード',        emoji: '🌙', voice: 'ballad',
    bpm: 72,  sylPerSec: 3.0, gap: 0.55, grad: ['#3b2a5e', '#8a5a9e'], accent: '#c79bff',
    tags: ['K-pop ballad', 'emotional piano', 'lush strings', 'slow build', 'heartfelt vocal', '72 BPM'],
    vibe: { ko: '눈물 저린 피아노와 현악기, 새벽 2시의 발라드', en: 'Tear-stung piano and strings, a 2 a.m. ballad', ja: '涙にじむピアノと弦、深夜2時のバラード' } },
  { id: 'hiphop',  ko: '힙합·랩',       en: 'Hip-Hop · Rap',    ja: 'ヒップホップ',    emoji: '🎤', voice: 'street',
    bpm: 92,  sylPerSec: 4.9, gap: 0.15, grad: ['#1b1b1f', '#5a3b2a'], accent: '#ffb05e',
    tags: ['boom-bap hip-hop', 'hard 808 drums', 'vinyl crackle', 'confident rap flow', '92 BPM'],
    vibe: { ko: '묵직한 808 비트 위로 터지는 라임', en: 'Heavy 808 beats with punchline bars', ja: '重い808ビートに乗る韻' } },
  { id: 'kpop',    ko: 'K-POP 댄스',    en: 'K-Pop Dance',      ja: 'K-POPダンス',     emoji: '💜', voice: 'street',
    bpm: 118, sylPerSec: 4.0, gap: 0.2, grad: ['#4a1d6e', '#ff4f9a'], accent: '#ff7ac2',
    tags: ['K-pop dance', 'punchy synth bass', 'bright hook', 'girl crush vocal', '118 BPM'],
    vibe: { ko: '중독성 있는 후렴, 반짝이는 신스 댄스팝', en: 'Addictive hook, glittering synth dance-pop', ja: '中毒性のあるサビ、きらめくシンセダンスポップ' } },
  { id: 'rock',    ko: '록·메탈',       en: 'Rock · Metal',     ja: 'ロック・メタル',  emoji: '🎸', voice: 'street',
    bpm: 138, sylPerSec: 4.0, gap: 0.2, grad: ['#3a0d0d', '#c0392b'], accent: '#ff6b5e',
    tags: ['arena rock', 'distorted guitars', 'driving drums', 'belting rock vocal', 'guitar solo', '138 BPM'],
    vibe: { ko: '찢어지는 기타와 심장을 울리는 함성', en: 'Shredding guitars and fist-in-the-air choruses', ja: '裂けるギターと心を揺らす叫び' } },
  { id: 'trot',    ko: '트로트',        en: 'Trot',             ja: 'トロット',        emoji: '🎺', voice: 'trot',
    bpm: 112, sylPerSec: 4.3, gap: 0.3, grad: ['#7a1f2b', '#e0892b'], accent: '#ffb347',
    tags: ['Korean trot', 'swing brass', 'exciting accordion', 'powerful vibrato vocal', '112 BPM'],
    vibe: { ko: '흥과 한이 섞인 꺾기 창법, 인생 한잔', en: 'Korean trot swing with heartbreak and swagger', ja: '韓国のトロット、哀愁とゲンキのスウィング' } },
  { id: 'rnb',     ko: 'R&B·소울',      en: 'R&B · Soul',       ja: 'R&B・ソウル',     emoji: '🥃', voice: 'groove',
    bpm: 84,  sylPerSec: 3.5, gap: 0.4, grad: ['#2b1420', '#a1416d'], accent: '#ff8fb1',
    tags: ['smooth R&B', 'neo-soul chords', 'finger snaps', 'silky falsetto', '84 BPM'],
    vibe: { ko: '부드러운 그루브, 늦은 밤의 달콤한 목소리', en: 'Silky late-night groove and falsetto runs', ja: 'なめらかな深夜のグルーヴとファルセット' } },
  { id: 'citypop', ko: '시티팝',        en: 'City Pop',         ja: 'シティポップ',    emoji: '🌆', voice: 'groove',
    bpm: 104, sylPerSec: 3.6, gap: 0.3, grad: ['#12224a', '#e0567a'], accent: '#ff9ec4',
    tags: ['Japanese city pop', 'slap bass', 'rhodes electric piano', 'chorus guitar', 'neon night', '104 BPM'],
    vibe: { ko: '네온 바다를 달리는 슬랩 베이스와 마린 블루', en: 'Slap bass cruising past neon oceans at dusk', ja: 'ネオンの海を走るスラップベースと夕暮れ' } },
  { id: 'indie',   ko: '인디·어쿠스틱', en: 'Indie · Acoustic', ja: 'インディー・アコースティック', emoji: '🪕', voice: 'bright',
    bpm: 96,  sylPerSec: 3.6, gap: 0.35, grad: ['#2f3b23', '#b98a45'], accent: '#e3c07a',
    tags: ['indie folk', 'acoustic guitar strum', 'warm room sound', 'honest soft vocal', '96 BPM'],
    vibe: { ko: '햇살 드는 방에서 통기타 한 대', en: 'One acoustic guitar in a sunlit room', ja: '陽だまりの部屋でアコギ一本' } },
  { id: 'ost',     ko: 'OST·웅장',      en: 'OST · Epic',       ja: 'OST・壮大',       emoji: '🎬', voice: 'ballad',
    bpm: 78,  sylPerSec: 3.0, gap: 0.6, grad: ['#0e1a33', '#3c6ea5'], accent: '#8ec5ff',
    tags: ['cinematic orchestral ballad', 'epic strings', 'choir swell', 'soaring vocal', 'movie OST', '78 BPM'],
    vibe: { ko: '영화 엔딩 크레딧에 흐를 웅장한 오케스트라', en: 'A sweeping orchestral finale for the end credits', ja: '映画のエンドロールに流れる壮大なオーケストラ' } },
  { id: 'edm',     ko: 'EDM·하우스',    en: 'EDM · House',      ja: 'EDM・ハウス',      emoji: '🎛️', voice: 'street',
    bpm: 126, sylPerSec: 4.2, gap: 0.2, grad: ['#06212e', '#00b3c6'], accent: '#4de8ff',
    tags: ['future house EDM', 'pumping four-on-the-floor', 'festival drop', 'bright synth lead', '126 BPM'],
    vibe: { ko: '새벽 페스티벌을 밝히는 드롭과 신스', en: 'Festival drops with bright synth leads', ja: 'フェスを照らすドロップとシンセリード' } },
  { id: 'jazz',    ko: '재즈·보사노바', en: 'Jazz · Bossa Nova', ja: 'ジャズ・ボサノバ', emoji: '🎷', voice: 'groove',
    bpm: 96,  sylPerSec: 3.3, gap: 0.5, grad: ['#1c1a2e', '#7c5c2e'], accent: '#e9c46a',
    tags: ['bossa nova jazz', 'nylon guitar comping', 'walking upright bass', 'brushed drums', 'smoky vocal', '96 BPM'],
    vibe: { ko: '커피 향 가득한 재즈 바의 나일론 기타', en: 'Nylon guitar in a coffee-scented jazz bar', ja: 'コーヒーの香るジャズバーのナイロンギター' } },
  { id: 'latin',   ko: '레게·라틴',     en: 'Reggae · Latin',   ja: 'レゲエ・ラテン',  emoji: '🪇', voice: 'bright',
    bpm: 98,  sylPerSec: 3.8, gap: 0.3, grad: ['#14361f', '#f2c230'], accent: '#ffe066',
    tags: ['reggae latin fusion', 'offbeat skank guitar', 'congas and shaker', 'sunny relaxed vocal', '98 BPM'],
    vibe: { ko: '햇살 아래 흔들리는 오프비트 기타와 콩가', en: 'Offbeat skank guitar and congas under the sun', ja: '太陽の下で揺れるオフビートギターとコンガ' } },
  { id: 'funk',    ko: '펑크',          en: 'Funk',             ja: 'ファンク',        emoji: '🕺', voice: 'groove',
    bpm: 108, sylPerSec: 4.0, gap: 0.25, grad: ['#2a1245', '#c94f9b'], accent: '#ff7ad9',
    tags: ['disco funk', 'slapping bass groove', 'wah guitar', 'horn stabs', 'sassy vocal', '108 BPM'],
    vibe: { ko: '몸이 먼저 움직이는 베이스와 호른 브레이크', en: 'Basslines that move your feet before your mind', ja: '体が先に動くベースとホーンの刻み' } },
  { id: 'country', ko: '컨트리',        en: 'Country',          ja: 'カントリー',      emoji: '🤠', voice: 'bright',
    bpm: 100, sylPerSec: 3.6, gap: 0.35, grad: ['#3d2a1a', '#b5651d'], accent: '#e8a25c',
    tags: ['country folk', 'twangy acoustic guitar', 'banjo and fiddle', 'warm storytelling vocal', '100 BPM'],
    vibe: { ko: '오래된 기타와 먼지 쌓인 길 위의 이야기', en: 'Old guitars and stories on a dusty road', ja: '古いギターと埃の道の物語' } },
  { id: 'kids',    ko: '동요·키즈',     en: 'Kids Song',        ja: '童謡・キッズ',     emoji: '🧸', voice: 'bright',
    bpm: 116, sylPerSec: 3.2, gap: 0.4, grad: ['#2f5fa8', '#ffd23f'], accent: '#ffe27a',
    tags: ['cheerful kids song', 'ukulele and xylophone', 'hand claps', 'cute bright child vocal', '116 BPM'],
    vibe: { ko: '손뼉 치며 따라 부르는 귀여운 동요', en: 'Clap-along singable songs for little ones', ja: '手拍子で歌えるかわいい童謡' } },
  { id: 'gugak',   ko: '국악 퓨전·힐링', en: 'Gugak Fusion · Healing', ja: '国楽フュージョン', emoji: '🪷', voice: 'ballad',
    bpm: 80,  sylPerSec: 2.72, gap: 0.72, grad: ['#1d2b26', '#6b8f71'], accent: '#a8d5ba',
    tags: ['Korean gugak fusion', 'gayageum arpeggio', 'daegeum flute', 'healing meditation', 'soft pansori vocal', '80 BPM'],
    vibe: { ko: '가야금과 대금이 감싸는 고요한 힐링', en: 'Gayageum and daegeum wrapping you in calm', ja: 'カヤグムとテグムが包む静かな癒し' } }
];

LM.GENRE_BY_ID = {};
LM.GENRES.forEach(function (g) { LM.GENRE_BY_ID[g.id] = g; });

/* ── 무드 12 ── */
LM.MOODS = [
  { id: 'flutter', ko: '설렘',   en: 'Flutter',  ja: 'ときめき', adj: '설레는',   adv: '설레게',     noun: '설렘',   enAdj: 'fluttering', jaAdj: 'ときめく',   tag: 'fluttering, excited',   color: '#ff8fb1' },
  { id: 'tender',  ko: '애틋함', en: 'Tender',   ja: '切なさ',   adj: '애틋한',   adv: '애틋하게',   noun: '애틋함', enAdj: 'tender',     jaAdj: '切ない',     tag: 'tender, bittersweet',   color: '#f7a072' },
  { id: 'sad',     ko: '슬픔',   en: 'Sad',      ja: '悲しみ',   adj: '슬픈',     adv: '슬프게',     noun: '슬픔',   enAdj: 'sorrowful',  jaAdj: '悲しい',     tag: 'sad, heartbreaking',   color: '#7aa7ff' },
  { id: 'lonely',  ko: '쓸쓸함', en: 'Lonely',   ja: '寂しさ',   adj: '쓸쓸한',   adv: '쓸쓸하게',   noun: '쓸쓸함', enAdj: 'lonely',     jaAdj: '寂しい',     tag: 'lonely, empty night',   color: '#8c9bb5' },
  { id: 'passion', ko: '열정',   en: 'Passion',  ja: '情熱',     adj: '뜨거운',   adv: '뜨겁게',     noun: '열정',   enAdj: 'burning',    jaAdj: '熱い',       tag: 'passionate, fiery',     color: '#ff6b4a' },
  { id: 'hope',    ko: '희망',   en: 'Hope',     ja: '希望',     adj: '환한',     adv: '환하게',     noun: '희망',   enAdj: 'radiant',    jaAdj: '明るい',     tag: 'hopeful, uplifting',    color: '#ffd166' },
  { id: 'playful', ko: '유쾌',   en: 'Playful',  ja: '愉快',     adj: '즐거운',   adv: '즐겁게',     noun: '즐거움', enAdj: 'joyful',     jaAdj: '楽しい',     tag: 'playful, fun',          color: '#7ae582' },
  { id: 'dreamy',  ko: '몽환',   en: 'Dreamy',   ja: '夢幻',     adj: '몽환적인', adv: '몽환적으로', noun: '몽환',   enAdj: 'dreamlike',  jaAdj: '夢のような', tag: 'dreamy, ethereal',      color: '#b48cff' },
  { id: 'longing', ko: '그리움', en: 'Longing',  ja: '恋しさ',   adj: '그리운',   adv: '애타게',     noun: '그리움', enAdj: 'longing',    jaAdj: '恋しい',     tag: 'longing, nostalgic',    color: '#e0aaff' },
  { id: 'awed',    ko: '벅참',   en: 'Overwhelmed', ja: '感動',  adj: '벅찬',     adv: '벅차게',     noun: '벅참',   enAdj: 'overwhelming', jaAdj: '感動の',   tag: 'overwhelming, epic',    color: '#66d9e8' },
  { id: 'comfort', ko: '위로',   en: 'Comfort',  ja: '慰め',     adj: '따뜻한',   adv: '따뜻하게',   noun: '위로',   enAdj: 'warm',       jaAdj: '温かい',     tag: 'warm, comforting',      color: '#f4a261' },
  { id: 'rebel',   ko: '반항',   en: 'Rebel',    ja: '反骨',     adj: '거친',     adv: '거칠게',     noun: '반항',   enAdj: 'wild',       jaAdj: '荒々しい',   tag: 'rebellious, gritty',    color: '#ff4d6d' }
];

/* ── 주제 20 ── */
LM.TOPICS = [
  { id: 'firstlove',  ko: '첫사랑',     en: 'First Love',       ja: '初恋',       koNoun: '첫사랑', enNoun: 'first love',  jaNoun: '初恋' },
  { id: 'breakup',    ko: '이별',       en: 'Breakup',          ja: '別れ',       koNoun: '이별',   enNoun: 'breakup',     jaNoun: '別れ' },
  { id: 'longing',    ko: '그리움',     en: 'Longing',          ja: '恋しさ',     koNoun: '그리움', enNoun: 'longing',     jaNoun: '恋しさ' },
  { id: 'hometown',   ko: '고향',       en: 'Hometown',         ja: '故郷',       koNoun: '고향',   enNoun: 'hometown',    jaNoun: '故郷' },
  { id: 'dream',      ko: '꿈과 도전',  en: 'Dreams',           ja: '夢と挑戦',   koNoun: '꿈',     enNoun: 'dream',       jaNoun: '夢' },
  { id: 'youth',      ko: '청춘',       en: 'Youth',            ja: '青春',       koNoun: '청춘',   enNoun: 'youth',       jaNoun: '青春' },
  { id: 'family',     ko: '가족',       en: 'Family',           ja: '家族',       koNoun: '가족',   enNoun: 'family',      jaNoun: '家族' },
  { id: 'mother',     ko: '어머니',     en: 'Mother',           ja: 'お母さん',   koNoun: '어머니', enNoun: 'mother',      jaNoun: '母' },
  { id: 'friendship', ko: '우정',       en: 'Friendship',       ja: '友情',       koNoun: '우정',   enNoun: 'friendship',  jaNoun: '友情' },
  { id: 'citynight',  ko: '밤거리',     en: 'City Night',       ja: '夜の街',     koNoun: '밤거리', enNoun: 'city night',  jaNoun: '夜の街' },
  { id: 'autumn',     ko: '가을',       en: 'Autumn',           ja: '秋',         koNoun: '가을',   enNoun: 'autumn',      jaNoun: '秋' },
  { id: 'sea',        ko: '바다',       en: 'The Sea',          ja: '海',         koNoun: '바다',   enNoun: 'the sea',     jaNoun: '海' },
  { id: 'travel',     ko: '여행',       en: 'Travel',           ja: '旅',         koNoun: '여행',   enNoun: 'journey',     jaNoun: '旅' },
  { id: 'comfort',    ko: '한잔 위로',  en: 'A Drink of Comfort', ja: '一杯の慰め', koNoun: '한잔', enNoun: 'one more drink', jaNoun: '一杯' },
  { id: 'comeback',   ko: '역전',       en: 'Comeback',         ja: '逆転',       koNoun: '역전',   enNoun: 'comeback',    jaNoun: '逆転' },
  { id: 'confession', ko: '고백',       en: 'Confession',       ja: '告白',       koNoun: '고백',   enNoun: 'confession',  jaNoun: '告白' },
  { id: 'regret',     ko: '미련',       en: 'Regret',           ja: '未練',       koNoun: '미련',   enNoun: 'regret',      jaNoun: '未練' },
  { id: 'hope',       ko: '희망',       en: 'Hope',             ja: '希望',       koNoun: '희망',   enNoun: 'hope',        jaNoun: '希望' },
  { id: 'life',       ko: '인생',       en: 'Life',             ja: '人生',       koNoun: '인생',   enNoun: 'life',        jaNoun: '人生' },
  { id: 'freedom',    ko: '자유',       en: 'Freedom',          ja: '自由',       koNoun: '자유',   enNoun: 'freedom',     jaNoun: '自由' }
];

/* ── 이미지/비유 20 ── */
LM.IMAGES = [
  { id: 'star',    ko: '별',   en: 'stars',   ja: '星',     tags: ['shine', 'sky', 'pour'] },
  { id: 'moon',    ko: '달',   en: 'moon',    ja: '月',     tags: ['shine', 'sky'] },
  { id: 'rain',    ko: '비',   en: 'rain',    ja: '雨',     tags: ['fall', 'sky', 'water', 'pour'] },
  { id: 'snow',    ko: '눈꽃', en: 'snow',    ja: '雪',     tags: ['fall', 'sky', 'white', 'pour'] },
  { id: 'wind',    ko: '바람', en: 'wind',    ja: '風',     tags: ['blow', 'air'] },
  { id: 'wave',    ko: '파도', en: 'waves',   ja: '波',     tags: ['flow', 'sea', 'water'] },
  { id: 'flower',  ko: '꽃',   en: 'flowers', ja: '花',     tags: ['bloom', 'land', 'pour'] },
  { id: 'tree',    ko: '나무', en: 'trees',   ja: '木',     tags: ['stand', 'land'] },
  { id: 'road',    ko: '길',   en: 'road',    ja: '道',     tags: ['road', 'land', 'path'] },
  { id: 'train',   ko: '기차', en: 'train',   ja: '汽車',   tags: ['move', 'road'] },
  { id: 'lantern', ko: '등불', en: 'lantern', ja: '灯',     tags: ['shine', 'warm'] },
  { id: 'dawn',    ko: '새벽', en: 'dawn',    ja: '夜明け', tags: ['time', 'sky'] },
  { id: 'sunset',  ko: '노을', en: 'sunset',  ja: '夕焼け', tags: ['shine', 'sky', 'time'] },
  { id: 'shadow',  ko: '그림자', en: 'shadow', ja: '影',    tags: ['shadow', 'land'] },
  { id: 'letter',  ko: '편지', en: 'letter',  ja: '手紙',   tags: ['object', 'warm'] },
  { id: 'sparks',  ko: '불꽃', en: 'sparks',  ja: '火花',   tags: ['shine', 'fire', 'pour'] },
  { id: 'river',   ko: '강물', en: 'river',   ja: '川',     tags: ['flow', 'water'] },
  { id: 'cloud',   ko: '구름', en: 'clouds',  ja: '雲',     tags: ['sky', 'blow'] },
  { id: 'window',  ko: '창문', en: 'window',  ja: '窓',     tags: ['stand', 'warm'] },
  { id: 'leaf',    ko: '낙엽', en: 'falling leaves', ja: '落ち葉', tags: ['fall', 'land', 'pour'] }
];

/* ── 라임(끝운) 패턴 10 ── */
LM.RHYMES = [
  { id: 'AABB', sig: ['A', 'A', 'B', 'B'], ko: 'AABB · 한 쌍씩',      en: 'AABB · couplets',     ja: 'AABB・二行ずつ' },
  { id: 'ABAB', sig: ['A', 'B', 'A', 'B'], ko: 'ABAB · 엇갈림',      en: 'ABAB · alternating',  ja: 'ABAB・交互' },
  { id: 'ABBA', sig: ['A', 'B', 'B', 'A'], ko: 'ABBA · 감싸기',      en: 'ABBA · envelope',     ja: 'ABBA・抱き込み' },
  { id: 'AAAA', sig: ['A', 'A', 'A', 'A'], ko: 'AAAA · 하나로',      en: 'AAAA · mono rhyme',   ja: 'AAAA・統一' },
  { id: 'ABCB', sig: ['A', 'B', 'C', 'B'], ko: 'ABCB · 2·4운',       en: 'ABCB · ballad quatrain', ja: 'ABCB・2・4行韻' },
  { id: 'AABC', sig: ['A', 'A', 'B', 'C'], ko: 'AABC · 1·2운',       en: 'AABC · opening rhyme', ja: 'AABC・1・2行韻' },
  { id: 'ABCC', sig: ['A', 'B', 'C', 'C'], ko: 'ABCC · 3·4운',       en: 'ABCC · closing rhyme', ja: 'ABCC・3・4行韻' },
  { id: 'ABAC', sig: ['A', 'B', 'A', 'C'], ko: 'ABAC · 1·3운',       en: 'ABAC · odd-line rhyme', ja: 'ABAC・1・3行韻' },
  { id: 'ABBC', sig: ['A', 'B', 'B', 'C'], ko: 'ABBC · 2·3운',       en: 'ABBC · inner rhyme',  ja: 'ABBC・2・3行韻' },
  { id: 'AABA', sig: ['A', 'A', 'B', 'A'], ko: 'AABA · 1·2·4운',     en: 'AABA · triple rhyme', ja: 'AABA・1・2・4行韻' }
];

/* ── 기타 코드 생성기: 분위기 5종 ── */
LM.CHORD_MOODS = [
  { id: 'bright', ko: '밝은',   en: 'Bright',   ja: '明るい', bpm: 104, pattern: 'D-DU-UDU', style: 'strum' },
  { id: 'tender', ko: '아련한', en: 'Tender',   ja: '切ない', bpm: 76,  pattern: 'arpeggio', style: 'arp' },
  { id: 'epic',   ko: '웅장한', en: 'Epic',     ja: '壮大',   bpm: 84,  pattern: 'D---D-DU', style: 'strum' },
  { id: 'jazz',   ko: '재즈풍', en: 'Jazz',     ja: 'ジャズ風', bpm: 92, pattern: 'swing', style: 'arp7' },
  { id: 'trot',   ko: '트로트풍', en: 'Trot',   ja: 'トロット風', bpm: 112, pattern: 'D-UD-UDU', style: 'strum' }
];

/* ── 기타 키 14종 (7 메이저 + 7 마이너) ── */
LM.KEYS = [
  { id: 'C',  root: 0,  minor: false }, { id: 'D',  root: 2,  minor: false }, { id: 'E',  root: 4,  minor: false },
  { id: 'F',  root: 5,  minor: false }, { id: 'G',  root: 7,  minor: false }, { id: 'A',  root: 9,  minor: false },
  { id: 'B',  root: 11, minor: false },
  { id: 'Am', root: 9,  minor: true  }, { id: 'Bm', root: 11, minor: true  }, { id: 'Cm', root: 0,  minor: true  },
  { id: 'Dm', root: 2,  minor: true  }, { id: 'Em', root: 4,  minor: true  }, { id: 'Fm', root: 5,  minor: true  },
  { id: 'Gm', root: 7,  minor: true  }
];

LM.KEY_BY_ID = {};
LM.KEYS.forEach(function (k) { LM.KEY_BY_ID[k.id] = k; });
