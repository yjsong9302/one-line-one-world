/*
 * ONE LINE, ONE WORLD — curated opening notes
 * -------------------------------------------
 * These 50 multilingual notes (EN/KO/JA/ES/FR/DE) are the "starter wall":
 * warm, human one-liners written to open the conversation before visitors arrive.
 * They are always marked as starter notes in the UI and are never counted as
 * real visitor submissions. In live Supabase mode they sit alongside real notes.
 */
(function () {
  'use strict';
  window.OLOW = window.OLOW || {};

  var ANCHOR = Date.parse('2026-12-23T11:20:00Z');

  // [id, theme, lang, country, nickname, color, hearts, agoMin, text]
  var RAW = [
    // 1 — If you could leave one sentence to the world
    ['s01', 1, 'en', 'US', '',        'ivory',    94, 320,  'Be a little gentler than you think you need to be — someone nearby is carrying more than they show.'],
    ['s02', 1, 'ko', 'KR', '',        'sage',     71, 980,  '오늘도 무사히 하루를 건너온 당신에게, 내일은 조금 더 따뜻한 바람이 불기를.'],
    ['s03', 1, 'ja', 'JP', 'haru',    'sky',      58, 1620, '知らない誰かの一日が、少しだけ軽くなりますように。'],
    ['s04', 1, 'es', 'MX', '',        'peach',    63, 2600, 'Si nadie te lo ha dicho hoy: hiciste lo suficiente, y estar aquí ya es mucho.'],
    ['s05', 1, 'fr', 'FR', 'camille', 'lavender', 41, 4300, 'Ne mesure pas ta vie aux jours où tu brilles, mais à ceux où tu restes tendre.'],
    ['s06', 1, 'de', 'DE', 'L.',      'butter',   37, 6100, 'Wir hetzen zu sehr — die Welt ist auch dann noch da, wenn du kurz stehen bleibst.'],
    ['s07', 1, 'en', 'GB', 'june',    'ivory',    88, 120,  'Leave every room a little kinder than you found it.'],
    ['s50', 1, 'ko', 'KR', '',        'ivory',   118, 430,  '세상에 단 한마디를 남길 수 있다면, 나는 천천히 “괜찮아”라고 쓰고 싶어.'],

    // 2 — An unsent letter
    ['s08', 2, 'en', 'CA', 'M.',      'butter',   66, 240,  "I kept the ticket stub from that last night, and I still don't know why I never called."],
    ['s09', 2, 'ko', 'KR', '',        'peach',   102, 740,  '그때는 화가 나서 아무 말도 안 했는데, 사실은 그냥 많이 보고 싶었어.'],
    ['s10', 2, 'ja', 'JP', 'sora',    'sky',      79, 1480, '元気ですか、と打っては消した夜が、まだいくつか残っています。'],
    ['s11', 2, 'es', 'ES', '',        'ivory',    52, 2150, 'Te escribí que te perdonaba, y nunca lo envié porque aún no era verdad.'],
    ['s12', 2, 'fr', 'CA', 'Élise',   'sage',     44, 3700, "J'ai gardé tes lettres dans une boîte que je n'ouvre plus, mais que je n'ai jamais pu jeter."],
    ['s13', 2, 'de', 'AT', '',        'lavender', 49, 5200, 'Ich habe dir so oft geschrieben, doch jeder Entwurf endete mit: Wieso hast du nie gefragt?'],
    ['s14', 2, 'ko', 'KR', 'anon',    'ivory',    84, 55,   "그 마지막 '잘 지내'는 사실 '보고 싶어'였어."],

    // 3 — A lifelong wish
    ['s15', 3, 'en', 'AU', 'wren',    'sky',      57, 410,  'I wish to see the ocean at least once with someone who laughs at my bad jokes.'],
    ['s16', 3, 'ko', 'KR', '',        'sage',     48, 1150, '평생 한 번쯤은, 계획 없이 기차를 타고 이른 봄 바다까지 가 보고 싶어.'],
    ['s17', 3, 'ja', 'JP', 'nao',     'butter',   67, 1900, '父と母が元気なうちに、ゆっくり南の島へ連れていってあげたい。'],
    ['s18', 3, 'es', 'AR', '',        'peach',    46, 2900, 'Quiero aprender a tocar la guitarra y cantarle a mi abuela una canción que aún no conoce.'],
    ['s19', 3, 'fr', 'FR', 'P.',      'lavender', 39, 4600, 'Écrire un livre que ma mère comprendra sans avoir besoin de faire semblant.'],
    ['s20', 3, 'de', 'CH', '',        'ivory',    34, 6400, 'Einmal mit dem Zug bis ans Meer und dort sitzen bleiben, bis es dunkel wird.'],
    ['s21', 3, 'en', 'IN', 'Aarav',   'peach',    61, 330,  'I wish to build my parents a quiet house with a garden, and be there when they wake up.'],

    // 4 — My biggest regret
    ['s22', 4, 'en', 'US', '',        'ivory',   121, 165,  "I regret not answering the last call — I was busy with something I can't even remember now."],
    ['s23', 4, 'ko', 'KR', 'y.',      'lavender', 97, 620,  "그날 '나중에'라고 말한 게, 정말 나중이 없을 줄은 몰랐어."],
    ['s24', 4, 'ja', 'JP', '',        'peach',    88, 1320, 'ありがとうと言えなかったこと。それだけを、今でも思い出す。'],
    ['s25', 4, 'es', 'ES', 'Rocío',   'sage',     54, 2250, 'Me arrepiento de haber tenido miedo justo el día en que debí quedarme.'],
    ['s26', 4, 'fr', 'FR', '',        'sky',      42, 3900, "J'ai choisi la sécurité et perdu ce qui m'animait ; je recommence seulement maintenant."],
    ['s27', 4, 'de', 'DE', 'Tobias',  'butter',   58, 5500, 'Ich hätte öfter zuhören sollen, statt recht haben zu wollen.'],
    ['s28', 4, 'ko', 'KR', '',        'sky',      73, 860,  "친구가 힘들다고 했을 때 '힘내' 말고, 같이 바깥으로 걸어 나갈 걸 그랬어."],

    // 5 — Words for a first love
    ['s29', 5, 'en', 'GB', 'S.',      'peach',    90, 300,  "You taught me what warmth felt like; I hope you're somewhere warm now."],
    ['s30', 5, 'ko', 'KR', '',        'ivory',   110, 1050, '그때 그 모르는 척, 사실은 다 좋아서 그랬어.'],
    ['s31', 5, 'ja', 'JP', 'mio',     'sage',     76, 1700, '苦手だったあの頃も、今ではいちばんやさしい記憶です。'],
    ['s32', 5, 'es', 'MX', '',        'butter',   65, 2700, 'Nunca te dije que eras mi persona favorita, y todavía me pregunto si lo sabías.'],
    ['s33', 5, 'fr', 'FR', 'Noé',     'lavender', 47, 4200, "Tu ne sauras jamais que c'est toi que je cherchais dans chaque adulte que j'ai aimé."],
    ['s34', 5, 'de', 'DE', '',        'sky',      51, 5900, 'Ich wünsche dir ein Leben, in dem du dich genauso sicher fühlst, wie ich mich damals bei dir.'],
    ['s35', 5, 'en', 'US', 'k',       'lavender', 82, 230,  'You had the laugh I still hear when a room gets quiet.'],

    // 6 — Comfort for a stranger
    ['s36', 6, 'en', 'US', '',        'sky',     132, 95,   "If you're reading this at 3 a.m., you don't have to fix everything tonight — just breathe once."],
    ['s37', 6, 'ko', 'KR', '온',      'ivory',   141, 520,  '지금 이 문장을 보고 있다면, 당신은 아직 살아 있고, 그걸로 오늘은 충분해요.'],
    ['s38', 6, 'ja', 'JP', '',        'sage',     96, 1400, '眠れない夜は、無理に前を向かなくていい。ここにあなたの言葉を置いていってください。'],
    ['s39', 6, 'es', 'ES', 'Nuria',   'peach',    78, 2350, 'No tienes que demostrar que estás bien para merecer un rato de calma.'],
    ['s40', 6, 'fr', 'CA', '',        'butter',   69, 3550, "Si aujourd'hui tu n'as rien fait, ça va : respirer, c'était déjà travailler."],
    ['s41', 6, 'de', 'DE', 'Mara',    'lavender', 62, 5050, 'Du musst heute nichts beweisen. Es reicht, wenn du den Tag überstehst.'],
    ['s42', 6, 'en', 'PH', 'joy',     'peach',   105, 600,  "Whatever you're carrying, someone else has carried it too — and you're not too much for it."],

    // 7 — Before I die
    ['s43', 7, 'en', 'CA', '',        'sage',     63, 380,  "Before I die, I want to apologize in person and find out if I'm still welcome."],
    ['s44', 7, 'ko', 'KR', '하',      'peach',    87, 900,  '죽기 전에 꼭, 엄마랑 아무 계획 없이 이틀만 여행 가고 싶어.'],
    ['s45', 7, 'ja', 'JP', '',        'ivory',    74, 1550, '死ぬ前に、ずっと恥ずかしくて言えなかった「ありがとう」を全員に伝えたい。'],
    ['s46', 7, 'es', 'AR', 'Lucía',   'sky',      55, 2500, 'Antes de morir quiero ver a mi hermana caminar por primera vez, aunque sea en un video.'],
    ['s47', 7, 'fr', 'FR', '',        'lavender', 59, 4050, "Voir une aurore boréale avec quelqu'un que je n'ai pas encore rencontré."],
    ['s48', 7, 'de', 'AT', 'H.',      'butter',   41, 5700, 'Beim ersten Schnee in einem Jahr, in dem ich nicht allein bin, einen Kakao trinken.'],
    ['s49', 7, 'en', 'NZ', '',        'sky',      68, 700,  "Before I die, I want to send the letter I've rewritten for ten years."]
  ];

  window.OLOW.SEED_NOTES = RAW.map(function (r) {
    return {
      id: r[0],
      theme: r[1],
      lang: r[2],
      country: r[3],
      nickname: r[4],
      color: r[5],
      hearts: r[6],
      created_at: new Date(ANCHOR - r[7] * 60000).toISOString(),
      text: r[8],
      seed: true
    };
  });

  window.OLOW.PAPER_COLORS = ['ivory', 'sage', 'peach', 'sky', 'butter', 'lavender'];
})();
