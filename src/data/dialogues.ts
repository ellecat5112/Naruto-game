import type { DialogueDef } from './types';

const HAS_SCROLL = { item: 'forbidden_scroll' } as const;
const RUTHLESS = { karma: '<=', value: -15 } as const;
const HONORABLE = { karma: '>=', value: 15 } as const;

export const DIALOGUES: Record<string, DialogueDef> = {
  elder: {
    id: 'elder',
    entries: [
      { when: { all: [{ quest: 'missing_scroll', status: 'inactive' }, HAS_SCROLL] }, start: 'found_early' },
      { when: { quest: 'missing_scroll', status: 'inactive' }, start: 'intro' },
      { when: { quest: 'missing_scroll', stage: 'report' }, start: 'remind' },
      { when: { all: [{ quest: 'missing_scroll', stage: 'decide' }, HAS_SCROLL] }, start: 'has_scroll' },
      {
        when: { all: [{ rank: 'chunin' }, { level: 6 }, { rep: 'leaf', op: '>=', value: 50 }, { not: { quest: 'missing_scroll', stage: ['sold', 'rogue'] } }] },
        start: 'jonin',
      },
      { when: { quest: 'missing_scroll', stage: 'returned' }, start: 'thanks' },
      { when: { quest: 'missing_scroll', stage: ['sold', 'rogue'] }, start: 'betrayed' },
      { start: 'idle' },
    ],
    nodes: {
      intro: {
        text: "Ah, a young shinobi. Forgive an old man's worry... Last night the rogue Kazan broke into the archive and stole the Forbidden Scroll.",
        next: 'intro2',
      },
      intro2: {
        text: 'It holds a technique too dangerous for any one person. He fled northeast, toward the Forgotten Shrine. Will you bring it back?',
        choices: [
          { text: "I'll bring it back. Believe it!", effects: [{ startQuest: 'missing_scroll' }, { karma: 2 }], next: 'accept' },
          { text: "What's in it for me?", next: 'pay' },
          { text: 'Why not send your own jonin?', next: 'why' },
          { text: 'Not my problem.' },
        ],
      },
      pay: {
        text: 'Hmph. The village will reward you with ryo... and perhaps a technique of your own.',
        choices: [
          { text: "Fine. I'll do it.", effects: [{ startQuest: 'missing_scroll' }], next: 'accept' },
          { text: "I'll think about it." },
        ],
      },
      why: {
        text: 'Our jonin guard the border with the Sand. And Kazan... was once one of us. Some here would rather not face him.',
        next: 'intro2',
      },
      accept: { text: 'Be careful. If you can, bring him to reason. But the scroll comes first.' },
      remind: {
        text: 'The Forgotten Shrine lies northeast, past the forest. Kazan will be there.',
        choices: [{ text: 'On my way.' }, { text: 'Tell me about Kazan.', next: 'lore' }],
      },
      lore: {
        text: 'A gifted chunin. When his clan was blamed for the archive fire, the council exiled them all. He never forgave us. Perhaps he had reason.',
      },
      found_early: {
        text: 'Wait... is that the Forbidden Scroll?! It was stolen only last night. How did you...?',
        effects: [{ startQuest: 'missing_scroll' }],
        next: 'has_scroll',
      },
      has_scroll: {
        text: 'You have the scroll! Will you return it to the village?',
        choices: [
          {
            text: "[Truth] The scroll proves Kazan's clan was innocent.",
            when: { flag: 'knows_truth' },
            effects: [
              { take: 'forbidden_scroll' }, { setFlag: 'scroll_returned' }, { setFlag: 'clan_pardon' },
              { addRep: 'leaf', value: 25 }, { addRep: 'rogue', value: 15 }, { karma: 15 },
              { learn: 'fireball' }, { give: 'ryo', count: 300 },
            ],
            next: 'pardon',
          },
          {
            text: 'Here. It belongs to the Leaf.',
            when: { not: { flag: 'scroll_studied' } },
            effects: [
              { take: 'forbidden_scroll' }, { setFlag: 'scroll_returned' },
              { addRep: 'leaf', value: 30 }, { karma: 10 }, { learn: 'fireball' }, { give: 'ryo', count: 300 },
            ],
            next: 'returned',
          },
          {
            text: 'Here. ...I may have read some of it.',
            when: { flag: 'scroll_studied' },
            effects: [
              { take: 'forbidden_scroll' }, { setFlag: 'scroll_returned' },
              { addRep: 'leaf', value: 10 }, { karma: 5 }, { give: 'ryo', count: 150 },
            ],
            next: 'returned_studied',
          },
          { text: "I'm keeping it for now." },
        ],
      },
      returned: { text: 'The Will of Fire burns in you. Take this reward, and let me teach you the Fireball technique. [Tab to select, K to cast]' },
      returned_studied: { text: 'I can feel forbidden chakra on you... You were honest, at least. Use what you learned wisely.' },
      pardon: {
        text: 'Councillor Daizen... I feared as much. The council will hear this. Perhaps Kazan can finally come home. Take the Fireball technique, with my gratitude.',
      },
      thanks: { text: 'The village owes you a great debt, {title}.' },
      jonin: {
        text: 'You have grown strong, and the people trust you. The council has agreed: you are ready to stand among our Jonin.',
        choices: [
          { text: 'I accept. I will protect the Leaf.', effects: [{ rank: 'jonin' }, { xp: 200 }, { addRep: 'leaf', value: 10 }, { karma: 3 }], next: 'jonin_done' },
          { text: "I'm not ready for that.", next: 'jonin_wait' },
        ],
      },
      jonin_done: { text: 'Then wear the flak jacket with pride, Jonin.' },
      jonin_wait: { text: 'Humility suits a shinobi. The offer stands.' },
      betrayed: { text: "You sold the Leaf's secrets. Leave my sight before the guards remember your face." },
      idle: { text: 'The Leaf endures because its people look after one another.' },
    },
  },

  shop: {
    id: 'shop',
    entries: [{ when: { rep: 'leaf', op: '<=', value: -30 }, start: 'refuse' }, { start: 'menu' }],
    nodes: {
      menu: {
        text: 'Welcome! Med packs, 50 ryo each. You have {ryo} ryo.',
        choices: [
          { text: 'Buy a med pack (50)', when: { item: 'ryo', count: 50 }, locked: 'not enough ryo', effects: [{ take: 'ryo', count: 50 }, { give: 'med_pack' }], next: 'menu' },
          { text: 'Buy 3 med packs (130)', when: { item: 'ryo', count: 130 }, locked: 'not enough ryo', effects: [{ take: 'ryo', count: 130 }, { give: 'med_pack', count: 3 }], next: 'menu' },
          { text: 'Any news?', next: 'news' },
          { text: 'Goodbye.' },
        ],
      },
      news: {
        text: 'Bandits rob travelers near the tea house to the south. And a masked peddler haunts the east gate at night...',
        next: 'menu',
      },
      refuse: { text: "I... I don't sell to people like you. Please leave." },
    },
  },

  kid: {
    id: 'kid',
    entries: [
      { when: { rep: 'leaf', op: '<=', value: -30 }, start: 'scared' },
      { when: { all: [{ jutsu: 'fireball' }, { not: { flag: 'ren_shown' } }] }, start: 'ask' },
      { when: { quest: 'missing_scroll', stage: 'sold' }, start: 'sad' },
      { start: 'hi' },
    ],
    nodes: {
      hi: {
        text: "I'm gonna be the greatest ninja ever! Hey, do you know any cool jutsu?",
        choices: [
          { text: 'Keep training, kid.', effects: [{ karma: 1 }] },
          { text: 'Get lost.', effects: [{ karma: -1 }] },
        ],
      },
      ask: {
        text: 'Whoa, is it true you know the Fireball jutsu?! Show me, show me!',
        choices: [
          { text: 'Watch closely!', effects: [{ setFlag: 'ren_shown' }, { karma: 3 }, { notify: 'Ren is inspired.' }], next: 'wow' },
          { text: 'Not now.' },
        ],
      },
      wow: { text: "WHOAAA! Someday I'll be just like you!" },
      sad: {
        text: 'My dad says you sold the village out... Is that true?',
        choices: [{ text: "It's complicated." }, { text: 'Yeah. And?', effects: [{ karma: -2 }] }],
      },
      scared: { text: 'M-mom! MOOOM!' },
    },
  },

  villager: {
    id: 'villager',
    // Same NPC, different lines: the world remembers what you did.
    entries: [
      { when: { rep: 'leaf', op: '<=', value: -30 }, start: 'fear' },
      { when: { flag: 'kazan_home' }, start: 'pardon' },
      { when: { quest: 'missing_scroll', stage: 'returned' }, start: 'hero' },
      { when: { quest: 'missing_scroll', stage: ['sold', 'rogue'] }, start: 'cold' },
      { when: { dead: 'kazan' }, start: 'kazan_dead' },
      { when: { time: 'night' }, start: 'night' },
      { start: 'day' },
    ],
    nodes: {
      fear: { text: 'S-stay away from me!' },
      pardon: { text: "Kazan's clan was innocent all along? And you uncovered it... The whole village is talking about you." },
      hero: { text: "You're the one who brought back the scroll! Thank you!" },
      cold: { text: 'Hmph. Traitor.' },
      kazan_dead: { text: "They say Kazan is dead. Hard to feel happy about it... he grew up on this street." },
      night: { text: "It's late. Bandits roam the roads after dark, you know." },
      day: { text: 'Lovely day in the Leaf, isn\'t it?' },
    },
  },

  leaf_guard: {
    id: 'leaf_guard',
    entries: [{ when: { rep: 'leaf', op: '<=', value: -30 }, start: 'warn' }, { start: 'hi' }],
    nodes: {
      hi: {
        text: "Halt— oh, it's you. Stay out of trouble.",
        choices: [{ text: 'Any trouble lately?', next: 'trouble' }, { text: 'Bye.' }],
      },
      trouble: { text: 'Kazan the rogue broke into the archive last night. Elder Hoshiro is in the plaza if you want to help.' },
      warn: { text: "One more step out of line and we'll drag you to the cells." },
    },
  },

  peddler: {
    id: 'peddler',
    entries: [{ start: 'hi' }],
    nodes: {
      hi: {
        text: 'Heh. A night owl. I sell secrets, not trinkets.',
        choices: [
          { text: 'What secrets?', next: 'secret' },
          { text: '[Shadow] I want to meet the rogues.', when: RUTHLESS, locked: 'needs a ruthless reputation', effects: [{ addRep: 'rogue', value: 15 }], next: 'rogue' },
          { text: 'Leave.' },
        ],
      },
      secret: { text: "Water holds you only while your chakra lasts. Run dry out there and you sink. And Kazan... doesn't want to kill anyone. Remember that." },
      rogue: { text: 'The brotherhood is watching. Bring Kazan what he wants, and doors will open.' },
    },
  },

  kazan: {
    id: 'kazan',
    entries: [
      { when: { flag: 'yielded:kazan' }, start: 'beaten' },
      { when: { all: [{ flag: 'clan_pardon' }, { not: { flag: 'kazan_home' } }] }, start: 'pardoned' },
      { when: { all: [{ flag: 'kazan_gave_scroll' }, HAS_SCROLL, { quest: 'missing_scroll', stage: 'decide' }] }, start: 'waiting' },
      { when: { quest: 'missing_scroll', stage: 'rogue' }, start: 'brother' },
      { when: { quest: 'missing_scroll', stage: ['returned', 'sold'] }, start: 'bitter' },
      { when: { quest: 'missing_scroll', stage: 'report' }, start: 'confront' },
      { start: 'stranger' },
    ],
    nodes: {
      stranger: {
        text: 'Walk away, kid. Whatever you heard about this place, forget it.',
        choices: [
          { text: 'What are you hiding?', next: 'stranger2' },
          { text: '[Attack him]', effects: [{ hostile: 'kazan' }] },
          { text: 'Leaving.' },
        ],
      },
      stranger2: { text: 'Something that was never theirs to lock away. Now go.' },
      confront: { text: 'So the old man sent a genin after me. Figures.', next: 'options' },
      options: {
        text: 'Well? What will it be?',
        choices: [
          { text: 'Why did you steal it?', next: 'why' },
          { text: "[Will of Fire] This isn't the way. Come home.", when: HONORABLE, locked: 'needs an honorable reputation', next: 'persuaded' },
          { text: "I'll pay 300 ryo for it.", when: { item: 'ryo', count: 300 }, locked: 'need 300 ryo', effects: [{ take: 'ryo', count: 300 }], next: 'bought' },
          { text: "[Shadow] Forget the Leaf. Let me see it.", when: RUTHLESS, locked: 'needs a ruthless reputation', next: 'shadow' },
          { text: 'Hand it over, or I take it.', effects: [{ hostile: 'kazan' }], next: 'fight' },
        ],
      },
      why: {
        text: 'My clan was blamed for the archive fire and exiled. The proof of who really did it is sealed in that scroll, beside a technique they feared.',
        next: 'options',
      },
      persuaded: {
        text: '...Home. You sound like my sister. Fine. Take it. Read the sealed record before you hand it over. The truth is in there.',
        effects: [{ setFlag: 'kazan_gave_scroll' }, { give: 'forbidden_scroll' }, { karma: 5 }],
      },
      bought: {
        text: "Ryo talks. Take it. But read the sealed record first, if you have the guts.",
        effects: [{ setFlag: 'kazan_gave_scroll' }, { give: 'forbidden_scroll' }],
      },
      shadow: {
        text: 'Ha. Not a village dog after all. Study it. Then decide who you are. If you want in, bring it back to me.',
        effects: [{ setFlag: 'kazan_gave_scroll' }, { give: 'forbidden_scroll' }, { addRep: 'rogue', value: 10 }],
      },
      fight: { text: 'Then come!' },
      beaten: {
        text: "Enough! ...You're stronger than you look. Fine. Take the scroll. But read the sealed record before you hand it to anyone.",
        effects: [{ if: { not: { flag: 'kazan_gave_scroll' } }, then: [{ setFlag: 'kazan_gave_scroll' }, { give: 'forbidden_scroll' }] }],
        choices: [
          { text: "Go. I won't stop you.", effects: [{ speaker: 'spare' }, { karma: 5 }, { setFlag: 'kazan_spared' }] },
          { text: 'No more running, Kazan.', effects: [{ speaker: 'execute' }] },
        ],
      },
      waiting: {
        text: 'You still carry it. Have you decided who you are?',
        choices: [
          {
            text: "Take the scroll. I'm with you.",
            effects: [
              { take: 'forbidden_scroll' }, { setFlag: 'scroll_to_rogues' }, { addRep: 'rogue', value: 60 },
              { addRep: 'leaf', value: -40 }, { karma: -20 }, { give: 'rogue_band' }, { give: 'ryo', count: 200 },
            ],
            next: 'joined',
          },
          { text: 'Not yet.' },
        ],
      },
      joined: { text: "Welcome, brother. My people on the roads won't touch you now." },
      brother: { text: 'Brother. The Leaf will come for us one day. Be ready.' },
      bitter: { text: 'You made your choice. Get out of my sight.' },
      pardoned: {
        text: "They... pardoned my clan? After ten years? I— thank you. Tell the old man I'm coming home.",
        effects: [{ setFlag: 'kazan_home' }, { remove: 'kazan' }, { karma: 5 }],
      },
    },
  },

  kazan_home: {
    id: 'kazan_home',
    entries: [{ start: 'hi' }],
    nodes: { hi: { text: 'Home. It still smells like rain and cedar. I owe you everything.' } },
  },

  tama: {
    id: 'tama',
    entries: [
      { when: { quest: 'bandit_trouble', stage: 'report_back' }, start: 'reward' },
      { when: { quest: 'bandit_trouble', stage: 'betrayed' }, start: 'betrayed' },
      { start: 'hi' },
    ],
    nodes: {
      hi: {
        text: "Welcome, traveler! Tea is 20 ryo. It'll put the life back in you.",
        choices: [
          { text: 'Tea, please. (20)', when: { item: 'ryo', count: 20 }, locked: 'not enough ryo', effects: [{ take: 'ryo', count: 20 }, { heal: 999 }], next: 'tea' },
          { text: 'Heard any rumors?', next: 'rumor' },
          { text: 'You look worried.', when: { quest: 'bandit_trouble', status: 'inactive' }, next: 'bandits' },
          { text: 'Goodbye.' },
        ],
      },
      tea: { text: 'Ahh, nothing like it. Rest easy.' },
      rumor: { text: 'A red-haired rogue passed by heading northeast, toward the old shrine. Held a scroll like a newborn.', next: 'hi' },
      bandits: {
        text: 'Bandits from the camp to the west rob anyone on the road. Could you deal with them? However you see fit.',
        choices: [
          { text: "I'll handle it.", effects: [{ startQuest: 'bandit_trouble' }] },
          { text: 'Not my concern.' },
        ],
      },
      reward: {
        text: "The road is quiet again! You have my thanks. Take this, it's all I've saved.",
        effects: [{ setFlag: 'tama_rewarded' }, { give: 'ryo', count: 150 }, { give: 'med_pack', count: 2 }, { addRep: 'leaf', value: 10 }, { karma: 5 }],
      },
      betrayed: { text: "You... you're one of them now. Take what you want and go." },
    },
  },

  gonzo: {
    id: 'gonzo',
    entries: [
      { when: { flag: 'yielded:boss_gonzo' }, start: 'beaten' },
      { when: { flag: 'joined_bandits' }, start: 'ally' },
      { when: { flag: 'gonzo_fight' }, start: 'fight' },
      { start: 'hi' },
    ],
    nodes: {
      hi: {
        text: 'This road belongs to Gonzo. Travelers pay, or they bleed. Which are you?',
        choices: [
          { text: 'Leave the road alone. Here, 200 ryo.', when: { item: 'ryo', count: 200 }, locked: 'need 200 ryo', effects: [{ take: 'ryo', count: 200 }], next: 'bribe' },
          { text: '[Fireball] Leave. Or burn.', when: { jutsu: 'fireball' }, locked: 'needs a fearsome jutsu', next: 'scared' },
          { text: '[Shadow] I want in.', when: { karma: '<=', value: -10 }, locked: 'needs a ruthless reputation', next: 'join' },
          { text: 'Your reign ends now.', effects: [{ setFlag: 'gonzo_fight' }], next: 'fight' },
        ],
      },
      fight: { text: "Boys! Get 'em!" },
      bribe: { text: "...Easy money. Fine, we'll find another road.", effects: [{ setFlag: 'bandits_gone' }] },
      scared: { text: "W-whoa! Okay, okay! We're leaving! Pack it up, boys!", effects: [{ setFlag: 'bandits_gone' }, { karma: 2 }] },
      join: {
        text: "Ha! I like you. Here's your cut. Every bandit on these roads is your friend now.",
        effects: [{ setFlag: 'joined_bandits' }, { addRep: 'bandits', value: 120 }, { karma: -10 }, { give: 'ryo', count: 100 }],
      },
      ally: { text: 'Partner! Business is good.' },
      beaten: {
        text: "Ugh... alright, ALRIGHT! You win! We'll clear out, I swear!",
        choices: [
          { text: "Go, and don't come back.", effects: [{ setFlag: 'bandits_gone' }, { karma: 3 }] },
          { text: 'Your stash. All of it. Then go.', effects: [{ give: 'ryo', count: 250 }, { setFlag: 'bandits_gone' }, { karma: -2 }] },
          { text: "You've robbed your last traveler.", effects: [{ speaker: 'execute' }] },
        ],
      },
    },
  },

  envoy: {
    id: 'envoy',
    entries: [
      { when: { all: [{ quest: 'missing_scroll', stage: 'decide' }, HAS_SCROLL] }, start: 'offer' },
      { when: { quest: 'missing_scroll', stage: 'sold' }, start: 'partner' },
      { start: 'hi' },
    ],
    nodes: {
      hi: {
        text: 'The Sand and the Leaf keep an uneasy peace. I keep it uneasy.',
        choices: [{ text: 'Any work?', next: 'work' }, { text: 'Goodbye.' }],
      },
      work: { text: 'Bring me something worth my time. Leaf secrets, for instance. The Sand pays well.' },
      offer: {
        text: "Is that the Leaf's Forbidden Scroll? The Sand would pay 600 ryo for it. No questions asked.",
        choices: [
          {
            text: 'Deal.',
            effects: [
              { take: 'forbidden_scroll' }, { setFlag: 'scroll_sold' }, { give: 'ryo', count: 600 },
              { addRep: 'sand', value: 30 }, { addRep: 'leaf', value: -40 }, { karma: -15 },
            ],
            next: 'deal',
          },
          { text: 'Not for sale.', effects: [{ karma: 2 }] },
        ],
      },
      deal: { text: "A pleasure. You'll always be welcome in the Sand." },
      partner: { text: 'Our friend from the Leaf! Our scholars are still unraveling that scroll.' },
    },
  },

  sand_guard: {
    id: 'sand_guard',
    entries: [{ when: { rep: 'sand', op: '<=', value: -30 }, start: 'warn' }, { start: 'hi' }],
    nodes: {
      hi: { text: 'Welcome to the Hidden Sand. Mind the heat, and mind your manners.' },
      warn: { text: 'You are not welcome here. Turn back.' },
    },
  },

  scroll_read: {
    id: 'scroll_read',
    entries: [{ start: 'read' }],
    nodes: {
      read: {
        speaker: 'Forbidden Scroll',
        text: 'The seals hum under your fingers. The first technique is marked SHADOW CLONE. Below it, a sealed record about an archive fire...',
        choices: [
          { text: 'Study the Shadow Clone technique.', when: { not: { flag: 'scroll_studied' } }, effects: [{ learn: 'shadow_clone' }, { setFlag: 'scroll_studied' }, { karma: -5 }], next: 'learned' },
          { text: 'Read the sealed record.', next: 'record' },
          { text: 'Roll it back up.' },
        ],
      },
      learned: { speaker: 'Forbidden Scroll', text: 'Chakra floods your body. You learned SHADOW CLONE! [Tab to select, K to cast]' },
      record: {
        speaker: 'Forbidden Scroll',
        text: "The record names Councillor Daizen, not Kazan's clan, as the one who set the archive fire. The Leaf exiled innocents to protect him.",
        effects: [{ setFlag: 'knows_truth' }],
        next: 'read',
      },
    },
  },

  surrender: {
    id: 'surrender',
    entries: [{ start: 'beg' }],
    nodes: {
      beg: {
        text: 'I yield! I yield! Please... spare me!',
        choices: [
          { text: 'Get out of here. Change your ways.', effects: [{ speaker: 'spare' }, { karma: 3 }] },
          { text: 'Empty your pockets first.', effects: [{ speaker: 'rob' }, { karma: -2 }] },
          { text: 'No mercy.', effects: [{ speaker: 'execute' }] },
        ],
      },
    },
  },

  proctor: {
    id: 'proctor',
    entries: [
      { when: { quest: 'chunin_exam', stage: 'passed' }, start: 'passed' },
      { when: { rank: 'missing_nin' }, start: 'traitor' },
      { when: { rank: ['chunin', 'jonin'] }, start: 'colleague' },
      { when: { quest: 'chunin_exam', stage: 'ready' }, start: 'rules' },
      { when: { quest: 'chunin_exam', status: 'inactive' }, start: 'intro' },
      { start: 'colleague' },
    ],
    nodes: {
      intro: {
        text: "Proctor Rinko. I run the Chunin Exam. Most genin who stand where you're standing aren't ready. Are you?",
        choices: [
          { text: 'I want to take the exam.', when: { level: 3 }, locked: 'reach level 3', effects: [{ startQuest: 'chunin_exam' }], next: 'rules' },
          { text: 'What does a Chunin do?', next: 'what' },
          { text: 'Not today.' },
        ],
      },
      what: { text: 'Leads squads. Makes the hard calls when no one else is there to make them. Every Chunin also picks a specialty.', next: 'intro' },
      rules: {
        text: "The final trial is a duel. Me. Beat me down until I yield. Don't kill me; I'd take that personally.",
        choices: [
          { text: "Let's go!", effects: [{ setFlag: 'exam_duel' }], next: 'begin' },
          { text: 'Give me some time.' },
        ],
      },
      begin: { text: 'Show me what you have!' },
      passed: {
        text: 'Hah... you got me. Congratulations, Chunin. Now choose your specialty. Choose carefully: you only get one.',
        choices: [
          { text: 'Medical ninjutsu (learn Healing Palm)', effects: [{ learn: 'healing_palm' }, { rank: 'chunin' }, { setFlag: 'exam_passed' }, { speaker: 'spare' }], next: 'grats' },
          { text: 'Wind style (learn Wind Blade)', effects: [{ learn: 'wind_blade' }, { rank: 'chunin' }, { setFlag: 'exam_passed' }, { speaker: 'spare' }], next: 'grats' },
          { text: 'Taijutsu (+50% melee damage, +2 stat points)', effects: [{ setFlag: 'style_taijutsu' }, { statPoints: 2 }, { rank: 'chunin' }, { setFlag: 'exam_passed' }, { speaker: 'spare' }], next: 'grats' },
        ],
      },
      grats: { text: 'Wear that vest with pride.' },
      colleague: { text: 'Keep your edge sharp. Squads live and die by their Chunin.' },
      traitor: { text: "I passed you. I vouched for you. And you threw it away. Get out of my sight." },
    },
  },
};
