import type { StatKey } from '../../../lib/types'

/**
 * The question bank: three questions per stat, five for Logic (32 in total).
 *
 * Self-report questions list their four options from weakest to strongest; the option's position
 * decides the score (see SCALE in logic/scoring.ts). Logic puzzles instead name the one `correct`
 * option (its position in `options`, counting from 0). Options are shuffled when shown.
 *
 * Edit freely: add, remove or reword questions here and the test adapts.
 */
export interface QuestionDef {
  text: string
  options: readonly [string, string, string, string]
  /** logic puzzles only: index of the right answer */
  correct?: number
}

export const QUESTION_BANK: Record<StatKey, readonly QuestionDef[]> = {
  cre: [
    {
      text: 'When you need an idea (a video, a gift, a fix), what usually happens?',
      options: [
        'I copy what I’ve seen others do',
        'I get one okay idea after a while',
        'I come up with a few options fairly fast',
        'Ideas come fast; my problem is picking one',
      ],
    },
    {
      text: 'Things you made from scratch in the last 3 months (videos, drawings, songs, projects, recipes)?',
      options: ['None', '1–2', '3–9', '10 or more'],
    },
    {
      text: 'Has anyone said “how did you think of that?” about something you made or said?',
      options: ['Never', 'Once or twice', 'Sometimes', 'Often'],
    },
  ],
  com: [
    {
      text: 'You have 60 seconds to explain something you know well to a stranger.',
      options: ['I’d freeze or ramble', 'They’d get the rough idea', 'It’d be clear', 'Clear, and they’d enjoy listening'],
    },
    {
      text: 'How often do people misunderstand your messages?',
      options: ['Often', 'Sometimes', 'Rarely', 'Almost never, people even ask me to write things for them'],
    },
    {
      text: 'Talking on camera or in front of a group:',
      options: ['I avoid it', 'I can, but it’s painful', 'Fine after a few tries', 'Comfortable, I barely need retakes'],
    },
  ],
  cha: [
    {
      text: 'When you suggest a plan to a group of friends…',
      options: ['It usually gets ignored', 'Sometimes they go with it', 'They often go with it', 'They usually end up doing what I said'],
    },
    {
      text: 'Have you sold something (an item, a service, an idea) to someone outside your family?',
      options: ['Never', 'Once', 'A few times', 'Regularly'],
    },
    {
      text: 'Starting a conversation with a stranger:',
      options: ['Very uncomfortable, I avoid it', 'Only if I have to', 'Easy enough', 'I enjoy it and do it often'],
    },
  ],
  log: [
    {
      text: 'Next number: 2, 6, 12, 20, 30, ?',
      options: ['36', '40', '42', '44'],
      correct: 2,
    },
    {
      text: 'A bat and a ball cost €1.10 together. The bat costs €1.00 more than the ball. What does the ball cost?',
      options: ['10 cents', '5 cents', '1 cent', '15 cents'],
      correct: 1,
    },
    {
      text: 'All bloops are razzies. Some razzies are lazzies. What must be true?',
      options: ['All bloops are lazzies', 'Some bloops are lazzies', 'No bloops are lazzies', 'None of these must be true'],
      correct: 3,
    },
    {
      text: 'A €50 shirt is cut by 20%, then the new price is raised by 20%. Final price?',
      options: ['€50', '€48', '€52', '€45'],
      correct: 1,
    },
    {
      text: '5 machines make 5 parts in 5 minutes. How long do 100 machines take to make 100 parts?',
      options: ['100 minutes', '20 minutes', '5 minutes', '1 minute'],
      correct: 2,
    },
  ],
  tec: [
    {
      text: 'An app or your computer does something weird. You…',
      options: ['Ask someone else', 'Restart and hope', 'Search it and usually fix it', 'Usually know why it happened'],
    },
    {
      text: 'The most technical thing you’ve actually done:',
      options: [
        'Nothing beyond using apps',
        'Edited video or photos in a proper editor',
        'Built a website, automation or formula-heavy spreadsheet',
        'Written code that worked',
      ],
    },
    {
      text: 'How fast do you get comfortable with new software?',
      options: ['Weeks, and I need help', 'A few days', 'An afternoon', 'Under an hour, I just explore'],
    },
  ],
  vis: [
    {
      text: 'Can you tell why one thumbnail, poster or outfit looks better than another?',
      options: [
        'Not really',
        'I feel it but can’t say why',
        'Usually, I can name it (colour, spacing, contrast)',
        'Yes, and I could fix the worse one',
      ],
    },
    {
      text: 'Do people ask you to pick photos, edit, design or judge how things look?',
      options: ['Never', 'Rarely', 'Sometimes', 'Often'],
    },
    {
      text: 'Your own visual work (edits, thumbnails, designs, photos):',
      options: ['I don’t make any', 'Looks amateur', 'Looks decent', 'Looks professional'],
    },
  ],
  dis: [
    {
      text: 'In the last 30 days, how often did you do what you planned for the day?',
      options: ['Rarely', 'About half the days', 'Most days', 'Almost every day'],
    },
    {
      text: 'Your longest-running habit (gym, posting, studying) has lasted:',
      options: ['Under 2 weeks', 'A month or two', 'Several months', 'A year or more'],
    },
    {
      text: 'A task is boring but important. You…',
      options: ['Put it off until it’s urgent', 'Do it late and rushed', 'Do it, with a bit of procrastination', 'Just do it'],
    },
  ],
  lrn: [
    {
      text: 'The last time you picked up a new skill or game, compared to friends you got decent…',
      options: ['Slower', 'About the same', 'Faster', 'Much faster'],
    },
    {
      text: 'How do you usually learn something new?',
      options: [
        'I wait to be taught',
        'I watch videos and hope it sticks',
        'I watch, then practise',
        'I start doing it right away and look things up as I go',
      ],
    },
    {
      text: 'Hours a week you spend learning something on your own (outside school)?',
      options: ['0', '1–2', '3–6', '7 or more'],
    },
  ],
  grt: [
    {
      text: 'Something you made flopped (no views, bad grade, rejected). You…',
      options: ['Quit that thing', 'Took a long break', 'Felt bad, then tried again', 'Worked out why and went again quickly'],
    },
    {
      text: 'Criticism of your work:',
      options: ['Ruins my day', 'Hurts, so I ignore it', 'I take what’s useful', 'I go looking for it'],
    },
    {
      text: 'The longest you’ve kept working on something with no reward yet:',
      options: ['Days', 'Weeks', 'Months', 'Over a year'],
    },
  ],
  biz: [
    {
      text: 'Money you’ve made on your own (not from a job someone gave you):',
      options: ['None', 'Under €100 total', '€100–1,000', 'More than €1,000'],
    },
    {
      text: 'When a product or channel is doing well, do you think about how it makes money?',
      options: ['Never', 'Sometimes', 'Usually', 'Always, and I can usually break it down'],
    },
    {
      text: 'If you offered a service tomorrow, would you know what to charge?',
      options: ['No idea', 'I’d guess', 'I’d check what others charge', 'I’d price on the value I deliver and test it'],
    },
  ],
}
