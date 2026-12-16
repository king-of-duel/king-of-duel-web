/* =========================================================================
   King of Duel — the opponents (batch 1 of 4).
   Each foe owns: name, title, world, arena, difficulty stars, its deck theme,
   its art (five poses cut from one portrait) and what it says.
   The visible level is NOT stored here: it is computed from the deck the foe
   actually plays plus its stars, so tuning a deck moves the number with it.
   ========================================================================= */
window.FOES = [
  {
    id: 'mirit-amun',
    name: { ar: 'ميريت آمون', en: 'Merit-Amun' },
    title: { ar: 'تلميذة المعبد', en: 'Temple Apprentice' },
    world: 'egypt', arena: 'egypt', stars: 1, balance: 0,
    mood: { ar: 'متحمسة، بتحب تتعلم وبتتكلم عن الآثار في أي فرصة', en: 'Eager, loves to learn, talks about relics at any chance' },
    deckTheme: { ar: 'كهنة وحراس معبد وتعاويذ نور', en: 'Temple priests, guards and light spells' },
    art: 'img/foes/mirit-amun',
    lines: {
      intro: [
        { ar: 'واقف قصادي في المعبد؟ ده يوم جميل! أنا ميريت آمون وبذاكر كل حجر هنا.', en: 'Standing in my temple? What a day! I am Merit-Amun and I study every stone here.' },
        { ar: 'هحاول أطبّق اللي اتعلمته. لو غلطت، صحّحني.', en: 'I will try what I learned. If I slip, correct me.' }
      ],
      taunt: [
        { ar: 'شوفت النقشة دي؟ دي من الدولة الحديثة!', en: 'See this carving? New Kingdom, that one.' },
        { ar: 'الكاهن ده بيرد على اللي بيغلط. خلي بالك.', en: 'The priest answers mistakes. Careful.' }
      ],
      hurt: [
        { ar: 'آه! طب ده كان درس قاسي…', en: 'Ah! That was a hard lesson...' }
      ],
      big: [
        { ar: 'الحرّاس دول منقوشين على الباب نفسه!', en: 'These guards are carved on the door itself!' }
      ],
      win: [
        { ar: 'كسبت؟! لازم أكتب ده في الكرّاسة.', en: 'I won?! I must write this down.' }
      ],
      lose: [
        { ar: 'خسرت… بس اتعلمت حاجة جديدة، وده مش هيضيع.', en: 'I lost... but I learned something new, and that stays.' }
      ]
    }
  },
  {
    id: 'takouma',
    name: { ar: 'تاكوما', en: 'Takouma' },
    title: { ar: 'صيّاد الغابة', en: 'Forest Hunter' },
    world: 'forest', arena: 'egypt', stars: 1, balance: 0,
    mood: { ar: 'هادي وبيتكلم قليل، بيصطاد بالصبر مش بالسرعة', en: 'Quiet, says little, hunts with patience not speed' },
    deckTheme: { ar: 'حراب وفخاخ غابة ووحوش سريعة', en: 'Spears, forest traps, fast beasts' },
    art: 'img/foes/takouma',
    lines: {
      intro: [
        { ar: 'الغابة مبتتكلمش. أنا كمان.', en: 'The forest does not talk. Neither do I.' },
        { ar: 'افتح بقك على قد ما تقدر. مش هيغير حاجة.', en: 'Talk as much as you like. It changes nothing.' }
      ],
      taunt: [
        { ar: 'صبر… الصيد محتاج صبر.', en: 'Patience. The hunt needs patience.' }
      ],
      hurt: [
        { ar: '…حسّيت.', en: '...felt that.' }
      ],
      big: [
        { ar: 'الفخ اتحضّر.', en: 'The trap is set.' }
      ],
      win: [
        { ar: 'خلص.', en: 'Done.' }
      ],
      lose: [
        { ar: '…خدتني من غير ما أشوفك.', en: '...took me without me seeing you.' }
      ]
    }
  },
  {
    id: 'rust',
    name: { ar: 'راست', en: 'Rust' },
    title: { ar: 'فتى الحديد', en: 'Iron Boy' },
    world: 'mecha', arena: 'space', stars: 1, balance: 0,
    mood: { ar: 'مغرور وبيفتخر بمعداته أكتر من مهارته', en: 'Smug, brags about his gear more than his skill' },
    deckTheme: { ar: 'روبوتات خفيفة وتعاويذ تفكيك', en: 'Light robots and dismantle spells' },
    art: 'img/foes/rust',
    lines: {
      intro: [
        { ar: 'شوفت الدروع دي؟ مفيش حاجة في المدينة تقدر تخدشها.', en: 'See this plating? Nothing in this city can scratch it.' },
        { ar: 'أنا مش محتاج ألعب كويس. معداتي هتلعب عني.', en: 'I do not need to play well. My gear plays for me.' }
      ],
      taunt: [
        { ar: 'ده كل اللي عندك؟', en: 'That all you have?' }
      ],
      hurt: [
        { ar: 'إيه ده… الدرع اتشرخ؟!', en: 'What... the plating cracked?!' }
      ],
      big: [
        { ar: 'شوف الحديد وهو بيتحرك!', en: 'Watch the iron move!' }
      ],
      win: [
        { ar: 'أكيد. أنا قلتلكم.', en: 'Obviously. Told you.' }
      ],
      lose: [
        { ar: 'المعدات خانتني… مش أنا.', en: 'The gear failed me... not me.' }
      ]
    }
  },
  {
    id: 'shahrazad',
    name: { ar: 'شهرزاد', en: 'Shahrazad' },
    title: { ar: 'راوية الحكايات', en: 'The Storyteller' },
    world: 'hekayat', arena: 'egypt', stars: 2, balance: -4,
    mood: { ar: 'لعوبة وبتحكي حكاية في كل جملة، بتلعب بالكلام قبل الكروت', en: 'Playful, tells a tale in every sentence, plays with words before cards' },
    deckTheme: { ar: 'كائنات الحكايات وتعاويذ خداع وفخاخ', en: 'Tale creatures, trick spells and traps' },
    art: 'img/foes/shahrazad',
    lines: {
      intro: [
        { ar: 'تعرف حكاية اللي دخل على حكاية وطلع منها خسران؟', en: 'Know the tale of the one who walked into a story and walked out beaten?' },
        { ar: 'اقعد. أنا هحكيلك واحدة جديدة، وبطلك فيها أنت.', en: 'Sit. I will tell a new one, and you are its hero.' }
      ],
      taunt: [
        { ar: 'استنى… الحكاية لسه محصلتش.', en: 'Wait... the tale has not happened yet.' }
      ],
      hurt: [
        { ar: 'آه! مش ده اللي كان مكتوب في السيناريو.', en: 'Ah! That was not in the script.' }
      ],
      big: [
        { ar: 'ودخلت الشخصية اللي محدش كان متوقعها.', en: 'And in walks the character nobody expected.' }
      ],
      win: [
        { ar: 'وخلّصت الحكاية، واللي سمعها عاشها.', en: 'The tale ended, and whoever heard it lived it.' }
      ],
      lose: [
        { ar: 'الحكاية اتقلبت… وده أحلى جزء فيها.', en: 'The tale turned... that is the best part.' }
      ]
    }
  },
  {
    id: 'hideki',
    name: { ar: 'هيديكي', en: 'Hideki' },
    title: { ar: 'قائد الساموراي', en: 'Samurai Commander' },
    world: 'samurai', arena: 'egypt', stars: 3, balance: -8,
    mood: { ar: 'محترم وعنده شرف، بيحترم الخصم وبيكره الغدر', en: 'Respectful and honorable, honors the opponent, hates trickery' },
    deckTheme: { ar: 'ساموراي وضربات سيف وتعاويذ انضباط', en: 'Samurai, sword strikes and discipline spells' },
    art: 'img/foes/hideki',
    lines: {
      intro: [
        { ar: 'أنا هيديكي. مش بحب الغدر ولا بحب الأعذار.', en: 'I am Hideki. I like neither trickery nor excuses.' },
        { ar: 'اتفضل. وريني سيفك، وأنا هوريك سيفي.', en: 'Come. Show me your blade, and I will show you mine.' }
      ],
      taunt: [
        { ar: 'وضعك محترم. لسه ناقصك الصبر.', en: 'Your stance is decent. You still lack patience.' }
      ],
      hurt: [
        { ar: 'ضربة شريفة. سجّلتها.', en: 'An honest strike. Noted.' }
      ],
      big: [
        { ar: 'الساموراي مش بيسيب مكانه.', en: 'A samurai does not leave his ground.' }
      ],
      win: [
        { ar: 'ماتش شريف. أنا مش هنساه.', en: 'An honorable match. I will not forget it.' }
      ],
      lose: [
        { ar: 'اتعلمت منك حاجة النهاردة. شكراً.', en: 'I learned something from you today. Thank you.' }
      ]
    }
  }
  ,
  {
    id: 'inanna',
    name: { ar: 'إنانا', en: 'Inanna' },
    title: { ar: 'كاهنة البرونز', en: 'Bronze Priestess' },
    world: 'bronze', arena: 'egypt', stars: 2, balance: 0,
    mood: { ar: 'منضبطة، صوتها هادي وكلامها قليل زي قائدة جيش', en: 'Disciplined, quiet voice, few words, like an army commander' },
    deckTheme: { ar: 'جيش برونزي ودروع وتعاويذ معبد', en: 'Bronze army, shields and temple spells' },
    art: 'img/foes/inanna',
    lines: {
      intro: [
        { ar: 'الجيش البرونزي مابيتراجعش. ولا أنا.', en: 'The bronze army does not fall back. Neither do I.' },
        { ar: 'اتفضل. كل حركة عندك محسوبة عندي من قبل ما تلعبها.', en: 'Go on. I counted your moves before you made them.' }
      ],
      taunt: [{ ar: 'الدرع مش للزينة.', en: 'A shield is not decoration.' }],
      hurt: [{ ar: 'كسر صف واحد. لسه فيه تلاتة.', en: 'One rank broken. Three remain.' }],
      big: [{ ar: 'الصف الأول، قدّم.', en: 'First rank, advance.' }],
      win: [{ ar: 'المعركة خلصت قبل ما تبدأ.', en: 'The battle ended before it began.' }],
      lose: [{ ar: 'انهزمت… بس الجيش اتعلم.', en: 'I fell... but the army learned.' }]
    }
  },
  {
    id: 'gareth',
    name: { ar: 'غاريث', en: 'Gareth' },
    title: { ar: 'فارس الحصن', en: 'Knight of the Keep' },
    world: 'knights', arena: 'city', stars: 2, balance: 0,
    mood: { ar: 'شهم وبيحترم خصمه، بيحارب بأدب حتى لو بيخسر', en: 'Honorable, respects his opponent, fights politely even when losing' },
    deckTheme: { ar: 'فرسان ودروع وتضحية', en: 'Knights, shields and sacrifice' },
    art: 'img/foes/gareth',
    lines: {
      intro: [
        { ar: 'أنا غاريث من حصن الفرسان. تحيتي لك قبل الضربة.', en: 'I am Gareth of the Keep. My greeting before my blow.' },
        { ar: 'هحاربك بكل قوتي، وده احترامي ليك.', en: 'I will fight you with everything, and that is my respect for you.' }
      ],
      taunt: [{ ar: 'دفاعك كويس. بس مش كفاية.', en: 'Your guard is good. Not enough.' }],
      hurt: [{ ar: 'ضربة نضيفة. تحياتي.', en: 'A clean strike. My compliments.' }],
      big: [{ ar: 'الفرسان، معايا!', en: 'Knights, with me!' }],
      win: [{ ar: 'ماتش يشرّف. سلامك عليّ.', en: 'An honorable match. Peace be upon you.' }],
      lose: [{ ar: 'انت أقوى مني النهاردة. الفوز ليك عن جدارة.', en: 'You were stronger today. The win is yours, deservedly.' }]
    }
  },
  {
    id: 'thalassa',
    name: { ar: 'ثالاسا', en: 'Thalassa' },
    title: { ar: 'ساحرة الأعماق', en: 'Deep Witch' },
    world: 'deepsea', arena: 'space', stars: 2, balance: -1,
    mood: { ar: 'غامضة وبتهمس، بتحس إنها بتتكلم من تحت الماية', en: 'Mysterious, whispers, as if speaking from under water' },
    deckTheme: { ar: 'وحوش بحرية وتعاويذ ماء', en: 'Sea beasts and water spells' },
    art: 'img/foes/thalassa',
    lines: {
      intro: [
        { ar: 'انزل معايا… الماية بتسمع أحسن من اللي فوق.', en: 'Come down with me... the water listens better than the surface.' },
        { ar: 'كل كارت عندي عاش في الضلمة سنين.', en: 'Every card of mine lived in the dark for years.' }
      ],
      taunt: [{ ar: 'خد نفسك الأخير.', en: 'Take your last breath.' }],
      hurt: [{ ar: 'همم… الموج اتعكّر.', en: 'Hmm... the tide turned.' }],
      big: [{ ar: 'طلع من العمق.', en: 'It rose from the deep.' }],
      win: [{ ar: 'العمق مابيرجّعش حاجة.', en: 'The deep never gives anything back.' }],
      lose: [{ ar: 'طلعت للهوا… وده كان غلطتي.', en: 'I came up for air... that was my mistake.' }]
    }
  },
  {
    id: 'skadi',
    name: { ar: 'سكادي', en: 'Skadi' },
    title: { ar: 'صيّادة الصقيع', en: 'Frost Huntress' },
    world: 'frost', arena: 'space', stars: 3, balance: -2,
    mood: { ar: 'باردة وقليلة الكلام، بتحكم بالصمت قبل الضربة', en: 'Cold, speaks little, rules with silence before the strike' },
    deckTheme: { ar: 'وحوش صقيع وفخاخ تجميد', en: 'Frost beasts and freezing traps' },
    art: 'img/foes/skadi',
    lines: {
      intro: [
        { ar: 'البرد مش بيسأل. ولا أنا.', en: 'The cold does not ask. Neither do I.' },
        { ar: 'الصقيع بيمسك اللي بيتحرك كتير.', en: 'The frost takes whoever moves too much.' }
      ],
      taunt: [{ ar: 'إيدك بتترعش.', en: 'Your hand is shaking.' }],
      hurt: [{ ar: 'دفء… مش متوقع.', en: 'Warmth... unexpected.' }],
      big: [{ ar: 'اتجمد مكانك.', en: 'Freeze where you stand.' }],
      win: [{ ar: 'الجبل بيفضل. أنت لأ.', en: 'The mountain stays. You do not.' }],
      lose: [{ ar: 'الصقيع كسر… لأول مرة.', en: 'The frost broke... for the first time.' }]
    }
  },
  {
    id: 'penthesilea',
    name: { ar: 'بينثيسيليا', en: 'Penthesilea' },
    title: { ar: 'ابنة الأمازون', en: 'Amazon Daughter' },
    world: 'amazons', arena: 'egypt', stars: 3, balance: -3,
    mood: { ar: 'شرسة ومندفعة، بتهجم قبل ما تفكر', en: 'Fierce and reckless, attacks before she thinks' },
    deckTheme: { ar: 'أمازونيات وهجمات سريعة', en: 'Amazons and fast strikes' },
    art: 'img/foes/penthesilea',
    lines: {
      intro: [
        { ar: 'أنا بينثيسيليا. مش بحب الكلام، بحب الدم اللي بيغلي.', en: 'I am Penthesilea. I do not like talk. I like blood running hot.' },
        { ar: 'كل ما تستنى أكتر، كل ما أضعف. فخلّينا نبدأ حالاً.', en: 'The more you wait, the weaker I get. So let us start now.' }
      ],
      taunt: [{ ar: 'بطيء! بطيء أوي!', en: 'Slow! Far too slow!' }],
      hurt: [{ ar: 'ها! ده اللي كنت مستنياه!', en: 'Ha! That is what I was waiting for!' }],
      big: [{ ar: 'الأمازونيات مابيعرفوش يتراجعوا!', en: 'Amazons do not know how to retreat!' }],
      win: [{ ar: 'قلتلك. مفيش حد بيقف قصادي.', en: 'Told you. Nobody stands in front of me.' }],
      lose: [{ ar: 'هه… استمتعت. المرة الجاية هكون أسرع.', en: 'Heh... I enjoyed that. Next time I will be faster.' }]
    }
  }
  ,
  {
    id: 'sinuhe',
    name: { ar: 'سينوحي', en: 'Sinuhe' },
    title: { ar: 'كاتب المقبرة', en: 'Tomb Scribe' },
    world: 'egypt', arena: 'egypt', stars: 1, balance: 0,
    mood: { ar: 'خجول وبيعتذر وهو بيضرب، بيدافع عن نفسه بالحكمة', en: 'Shy, apologizes while attacking, defends himself with wit' },
    deckTheme: { ar: 'لفائف وتعاويذ وحرس بسيط', en: 'Scrolls, spells and simple guards' },
    art: 'img/foes/sinuhe',
    lines: {
      intro: [
        { ar: 'أنا… أنا سينوحي. بكتب أكتر مما بحارب، فمعلش لو بطّأت.', en: 'I... I am Sinuhe. I write more than I fight, so forgive me if I am slow.' },
        { ar: 'اللفائف دي كلها ليها فايدة، صدقني.', en: 'All these scrolls have a use, trust me.' }
      ],
      taunt: [{ ar: 'معلش، هضطر أستخدم اللي كتبته.', en: 'Sorry, I will have to use what I wrote.' }],
      hurt: [{ ar: 'آه! ده… ده مش مكتوب في خطتي.', en: 'Ah! That... that was not in my plan.' }],
      big: [{ ar: 'الحرّاس دول من اللي رسمتهم بنفسي.', en: 'These guards are ones I drew myself.' }],
      win: [{ ar: 'كسبت؟ معلش… أقصد، الحمد لله.', en: 'I won? Sorry... I mean, thank goodness.' }],
      lose: [{ ar: 'معلش. هكتب الدرس ده وأحاول تاني.', en: 'Sorry. I will write this lesson down and try again.' }]
    }
  },
  {
    id: 'orion',
    name: { ar: 'أوريون', en: 'Orion' },
    title: { ar: 'قنّاص الأفلاك', en: 'Star Sniper' },
    world: 'space', arena: 'space', stars: 3, balance: -2,
    mood: { ar: 'بارد ومتعالي، بيحسب كل ضربة قبل ما يضرب', en: 'Cold and aloof, calculates every shot before firing' },
    deckTheme: { ar: 'وحوش الأفلاك وتعاويذ طاقة', en: 'Void beasts and energy spells' },
    art: 'img/foes/orion',
    lines: {
      intro: [
        { ar: 'أنا حسبت الماتش ده من ساعة ما دخلت. النتيجة معروفة.', en: 'I calculated this match the moment you walked in. The result is known.' },
        { ar: 'متتحركش كتير. بتخلّي الحساب أسهل.', en: 'Do not move much. It makes the math easier.' }
      ],
      taunt: [{ ar: 'زاوية واحدة كفاية.', en: 'One angle is enough.' }],
      hurt: [{ ar: 'خطأ في الحساب… مش في التصويب.', en: 'An error in the math... not the aim.' }],
      big: [{ ar: 'ده كان في حسباني.', en: 'That was in my count.' }],
      win: [{ ar: 'زي ما قلت. النتيجة كانت معروفة.', en: 'As I said. The result was known.' }],
      lose: [{ ar: 'حسبت غلط. مش هتتكرر.', en: 'I counted wrong. It will not happen again.' }]
    }
  },
  {
    id: 'fafhrin',
    name: { ar: 'فاهرين', en: 'Fafhrin' },
    title: { ar: 'سيّد التنانين', en: 'Dragon Lord' },
    world: 'dragons', arena: 'space', stars: 4, balance: -5,
    mood: { ar: 'متكبر وبيستخف بخصمه، بيعتبر الماتش تسلية', en: 'Arrogant, dismisses his opponent, treats the duel as amusement' },
    deckTheme: { ar: 'تنانين قوية وتعاويذ لهب', en: 'Powerful dragons and flame spells' },
    art: 'img/foes/fafhrin',
    lines: {
      intro: [
        { ar: 'عشرين سنة محدش عدّى من هنا. متوقع تكون أنت الاستثناء؟', en: 'Twenty years and nobody passed here. You expect to be the exception?' },
        { ar: 'خد وقتك. أنا مش مستعجل على تسليتي.', en: 'Take your time. I am in no hurry for my amusement.' }
      ],
      taunt: [{ ar: 'ده كل اللي عند البشر؟', en: 'Is this all humans have?' }],
      hurt: [{ ar: 'ها… عندك ناب بعد.', en: 'Huh... you have a fang after all.' }],
      big: [{ ar: 'استيقظ. العشّ بتاعي.', en: 'Wake. This nest is mine.' }],
      win: [{ ar: 'زي كل مرة. التراب بيرجع للتراب.', en: 'Like every time. Dust returns to dust.' }],
      lose: [{ ar: 'مستحيل… أنا سيّد التنانين!', en: 'Impossible... I am the dragon lord!' }]
    }
  },
  {
    id: 'saith',
    name: { ar: 'سايث', en: 'Saith' },
    title: { ar: 'كاهن الأرواح', en: 'Spirit Priest' },
    world: 'undead', arena: 'egypt', stars: 4, balance: -1,
    mood: { ar: 'مرعب وبيتكلم بصوت واطي، بيعد أنفاس الخصم', en: 'Creepy, speaks low, counts the opponent breaths' },
    deckTheme: { ar: 'أرواح وفخاخ موت', en: 'Spirits and death traps' },
    art: 'img/foes/saith',
    lines: {
      intro: [
        { ar: 'بتنفس بسرعة. أنا بعدّ.', en: 'You breathe fast. I am counting.' },
        { ar: 'اللي بيموت هنا بيفضل هنا. اختار كروتك وإنت فاهم.', en: 'Whoever dies here stays here. Choose your cards knowing that.' }
      ],
      taunt: [{ ar: 'نفس واحد أقل.', en: 'One breath fewer.' }],
      hurt: [{ ar: 'وجع… أنا فاكره من زمان.', en: 'Pain... I remember it from long ago.' }],
      big: [{ ar: 'قوموا. أنا فتحت الباب.', en: 'Rise. I opened the door.' }],
      win: [{ ar: 'خلص العدّ.', en: 'The count is done.' }],
      lose: [{ ar: 'رجعت للتراب… زي ما كنت متوقع.', en: 'Back to dust... as I expected.' }]
    }
  },
  {
    id: 'orestes',
    name: { ar: 'أورستس', en: 'Orestes' },
    title: { ar: 'محارب الأوديسة', en: 'Odyssey Warrior' },
    world: 'odyssey', arena: 'space', stars: 4, balance: -3,
    mood: { ar: 'حكيم ومحارب، بيحكي عن رحلته وهو بيقاتل', en: 'Wise and battle-hardened, tells of his voyage while he fights' },
    deckTheme: { ar: 'أبطال أوديسة وتعاويذ بحر', en: 'Odyssey heroes and sea spells' },
    art: 'img/foes/orestes',
    lines: {
      intro: [
        { ar: 'أنا رجعت من رحلة عشر سنين. الماتش ده مش هيطول كده.', en: 'I came back from a ten year voyage. This match will not take that long.' },
        { ar: 'كل كارت معايا شاف حاجة في البحر.', en: 'Every card I hold has seen something at sea.' }
      ],
      taunt: [{ ar: 'الصبر يا صاحبي. البحر بياخد وقت.', en: 'Patience, friend. The sea takes its time.' }],
      hurt: [{ ar: 'ضربة محترمة. البحر علّمني أسامح.', en: 'A worthy hit. The sea taught me to forgive.' }],
      big: [{ ar: 'زمان كان فيه أبطال زي ده.', en: 'There were heroes like this once.' }],
      win: [{ ar: 'وصلنا للساحل. شكراً على الرحلة.', en: 'We reached the shore. Thank you for the voyage.' }],
      lose: [{ ar: 'رحلة تانية انتهت. هحكيها في المرة الجاية.', en: 'Another voyage ended. I will tell it next time.' }]
    }
  }
  ,
  {
    id: 'zyx',
    name: { ar: 'زيكس', en: 'Zyx' },
    title: { ar: 'ملك الحشرات', en: 'Hive King' },
    world: 'insects', arena: 'egypt', stars: 4, balance: -4,
    mood: { ar: 'مجنون وبيضحك، بيعتبر الخصم وجبة', en: 'Mad, laughs, treats the opponent as a meal' },
    deckTheme: { ar: 'حشرات وأسراب وفخاخ', en: 'Insects, swarms and traps' },
    art: 'img/foes/zyx',
    lines: {
      intro: [
        { ar: 'هههه… ريحتك حلوة. الخليّة بتحب الحاجة الطازة.', en: 'Hehehe... you smell sweet. The hive likes fresh things.' },
        { ar: 'كل واحد بيدخل هنا بيطلع وجبة. أنت رقم كام؟ نسيت.', en: 'Everyone who comes in leaves as a meal. Which number are you? I forgot.' }
      ],
      taunt: [{ ar: 'الجوع بيكبر…', en: 'The hunger grows...' }],
      hurt: [{ ar: 'هاهاها! ده بيحرّك الأكل!', en: 'Hahaha! That moves the food!' }],
      big: [{ ar: 'السرب كله طلع!', en: 'The whole swarm is out!' }],
      win: [{ ar: 'شكراً على الوجبة.', en: 'Thanks for the meal.' }],
      lose: [{ ar: 'لا لا لا… الخليّة هتفضل جعانة!', en: 'No no no... the hive will stay hungry!' }]
    }
  },
  {
    id: 'artemis',
    name: { ar: 'أرتميس', en: 'Artemis' },
    title: { ar: 'إلهة الصيد', en: 'Goddess of the Hunt' },
    world: 'olympians', arena: 'space', stars: 5, balance: -2,
    mood: { ar: 'متعجرفة وبتحس إن البشر لعبة عندها', en: 'Haughty, sees mortals as her playthings' },
    deckTheme: { ar: 'أولمب ووحوش مقدسة', en: 'Olympians and sacred beasts' },
    art: 'img/foes/artemis',
    lines: {
      intro: [
        { ar: 'البشر بيتسلّوا بالصيد. أنا بتسلّى بيك.', en: 'Mortals amuse themselves with the hunt. I amuse myself with you.' },
        { ar: 'خد وضعك. خلّي المطاردة تبقى مسلية شوية.', en: 'Take your stance. Make the chase a little interesting.' }
      ],
      taunt: [{ ar: 'بتجري زي الحيوانات. ده بيعجبني.', en: 'You run like the animals. I like that.' }],
      hurt: [{ ar: 'جرحت الإلهة… جرأة.', en: 'You wounded a goddess... bold.' }],
      big: [{ ar: 'الجبل بيقف معايا.', en: 'The mountain stands with me.' }],
      win: [{ ar: 'الصيد خلص. متضايقش، ده شرف.', en: 'The hunt is done. Do not sulk, it is an honor.' }],
      lose: [{ ar: 'بشري غلبني… مش هقولها لحد.', en: 'A mortal beat me... I will tell no one.' }]
    }
  },
  {
    id: 'oxide',
    name: { ar: 'أكسيد', en: 'Oxide' },
    title: { ar: 'إمبراطور الحديد', en: 'Iron Emperor' },
    world: 'mecha', arena: 'space', stars: 5, balance: -2,
    mood: { ar: 'طاغية بارد، بيحسب الخصم رقم في آلة', en: 'Cold tyrant, counts the opponent as a number in a machine' },
    deckTheme: { ar: 'آلات ثقيلة وتعاويذ تدمير', en: 'Heavy machines and destruction spells' },
    art: 'img/foes/oxide',
    lines: {
      intro: [
        { ar: 'دخلت المصنع. المصنع مابيرجّعش حد زي ما دخل.', en: 'You entered the foundry. The foundry returns nobody as they came.' },
        { ar: 'اسمك مش مهم. رقمك هو اللي مهم.', en: 'Your name does not matter. Your number does.' }
      ],
      taunt: [{ ar: 'الآلة مابتتعبش.', en: 'The machine does not tire.' }],
      hurt: [{ ar: 'خدش في الطلاء. هيتصلّح.', en: 'A scratch in the paint. It will be repaired.' }],
      big: [{ ar: 'الفرن اتفتح.', en: 'The furnace is open.' }],
      win: [{ ar: 'اتسجل في السجل. رقم جديد.', en: 'Logged in the ledger. A new number.' }],
      lose: [{ ar: 'الآلة… اتكسرت؟ مستحيل.', en: 'The machine... broke? Impossible.' }]
    }
  }
,
  {
    "id": "sika",
    "name": {
      "ar": "سيكا",
      "en": "Sika"
    },
    "title": {
      "ar": "شبح الغابة",
      "en": "Forest Ghost"
    },
    "world": "forest",
    "arena": "egypt",
    "stars": 5,
    "balance": 5,
    "mood": {
      "ar": "مرعبة وبتختفي، بتحارب من الضهر ومبتتكلمش",
      "en": "Terrifying, vanishes, strikes from behind, never speaks"
    },
    "deckTheme": {
      "ar": "فخاخ ووحوش كامنة وهجمات من الضهر",
      "en": "Traps, lurking beasts and ambush strikes"
    },
    "art": "img/foes/sika",
    "lines": {
      "intro": [
        {
          "ar": "…",
          "en": "..."
        },
        {
          "ar": "الغابة سمعت خطوتك قبل ما تدخل.",
          "en": "The forest heard your steps before you entered."
        }
      ],
      "taunt": [
        {
          "ar": "ورايا.",
          "en": "Behind you."
        }
      ],
      "hurt": [
        {
          "ar": "…جرحتني. مش هتلمسني تاني.",
          "en": "...you cut me. You will not touch me again."
        }
      ],
      "big": [
        {
          "ar": "طلعوا من الضلمة.",
          "en": "They came out of the dark."
        }
      ],
      "win": [
        {
          "ar": "الغابة خدت حقها.",
          "en": "The forest took its due."
        }
      ],
      "lose": [
        {
          "ar": "…اختفت. بس مش بعيدة.",
          "en": "...vanished. But not far."
        }
      ]
    }
  },
  {
    "id": "ramses",
    "name": {
      "ar": "رمسيس الخالد",
      "en": "Ramses the Undying"
    },
    "title": {
      "ar": "الفرعون الأخير",
      "en": "The Last Pharaoh"
    },
    "world": "egypt",
    "arena": "egypt",
    "stars": 5,
    "balance": 6,
    "mood": {
      "ar": "صامت ورهيب، مش بيتكلم غير في آخر الماتش",
      "en": "Silent and terrifying, only speaks at the end of the duel"
    },
    "deckTheme": {
      "ar": "الفرعون الأعظم ووحوش مقدسة وتعاويذ ملكية",
      "en": "The great pharaoh, sacred beasts and royal spells"
    },
    "art": "img/foes/ramses",
    "lines": {
      "intro": [
        {
          "ar": "…",
          "en": "..."
        },
        {
          "ar": "أنا اللي بنيت الحجر اللي إنت واقف عليه.",
          "en": "I built the stone you are standing on."
        }
      ],
      "taunt": [
        {
          "ar": "…",
          "en": "..."
        }
      ],
      "hurt": [
        {
          "ar": "الموت جربني قبلك بألف سنة.",
          "en": "Death tried me a thousand years before you."
        }
      ],
      "big": [
        {
          "ar": "قوموا لسيّدكم.",
          "en": "Rise for your king."
        }
      ],
      "win": [
        {
          "ar": "العرش بيفضل لعيلته. مهما طال الزمن.",
          "en": "The throne stays in its line. However long it takes."
        }
      ],
      "lose": [
        {
          "ar": "أخيراً… حد يستحق يقف هنا.",
          "en": "At last... someone worth standing here."
        }
      ]
    }
  }
];
