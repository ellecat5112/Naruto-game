import type { QuestDef } from './types';

export const QUESTS: Record<string, QuestDef> = {
  missing_scroll: {
    id: 'missing_scroll',
    title: 'The Forbidden Scroll',
    start: 'report',
    stages: {
      report: {
        objective: 'Find Kazan at the Forgotten Shrine (northeast).',
        log: 'Elder Hoshiro asked me to recover the Forbidden Scroll stolen by the rogue Kazan.',
        marker: 'old_shrine',
        // State-based: however the scroll ends up in your hands (talk, pay,
        // kill, or before even taking the quest) the story moves on.
        transitions: [{ when: { item: 'forbidden_scroll' }, to: 'decide' }],
      },
      decide: {
        objective: "Decide the scroll's fate: the Leaf, the Sand, or the rogues.",
        log: 'I have the Forbidden Scroll. The Elder wants it back... but others would pay, or kill, for it.',
        marker: 'leaf_village',
        transitions: [
          { when: { flag: 'scroll_returned' }, to: 'returned' },
          { when: { flag: 'scroll_sold' }, to: 'sold' },
          { when: { flag: 'scroll_to_rogues' }, to: 'rogue' },
        ],
      },
      returned: {
        objective: 'Outcome: returned the scroll to the Hidden Leaf.',
        log: 'I returned the scroll to Elder Hoshiro.',
        end: 'success',
      },
      sold: {
        objective: 'Outcome: sold the scroll to the Hidden Sand.',
        log: 'I sold the Leaf\'s secrets to the Sand. The Leaf will not forget.',
        end: 'success',
      },
      rogue: {
        objective: 'Outcome: joined Kazan and the rogue brotherhood.',
        log: 'I gave the scroll to Kazan and took the slashed headband.',
        end: 'success',
      },
    },
  },
  bandit_trouble: {
    id: 'bandit_trouble',
    title: 'Highway Robbery',
    start: 'start',
    stages: {
      start: {
        objective: 'Deal with the bandits at the camp west of the tea house.',
        log: 'Old Man Tama asked me to deal with the bandits robbing travelers, however I see fit.',
        marker: 'bandit_camp',
        transitions: [
          { when: { flag: 'joined_bandits' }, to: 'betrayed' },
          { when: { any: [{ dead: 'boss_gonzo' }, { flag: 'bandits_gone' }] }, to: 'report_back' },
        ],
      },
      report_back: {
        objective: 'Return to Old Man Tama at the tea house.',
        log: 'The bandit camp is no longer a threat.',
        marker: 'tea_house',
        transitions: [
          { when: { flag: 'tama_rewarded' }, to: 'done' },
          { when: { flag: 'joined_bandits' }, to: 'betrayed' },
        ],
      },
      done: { objective: 'Outcome: the road is safe again.', log: 'Tama rewarded me. Travelers can use the road again.', end: 'success' },
      betrayed: { objective: 'Outcome: you joined the bandits.', log: 'I sided with Boss Gonzo. Tama will get no help from me.', end: 'failure' },
    },
  },
};
