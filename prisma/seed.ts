import 'dotenv/config'
import { db } from '../lib/db'
import { names, roles, paths } from '../lib/registry'
const pages = {
  home: [
    'BUILD.\nCONNECT.\nEVOLVE.',
    'A student-led tech community bringing together developers, founders and curious minds across India.',
  ],
  about: [
    'Built in Delhi. Open to India.',
    'AlGloryThM began in Delhi NCR to bring students, developers, professionals, researchers and founders into the same room. We learn by building together, sharing our work and helping each other take the next step.',
  ],
  events: ['Events', 'Find a workshop, join a hackathon or meet the people building in your city.'],
  community: [
    'Our community',
    'We want anyone in India with an idea to be able to find collaborators. Bring a question, a project or a skill you want to share.',
  ],
  chapters: ['Local chapters', 'Find your city and meet the people who bring the community together.'],
  ecosystem: [
    'Ecosystem',
    'Students and developers build prototypes. Researchers and professionals test ideas with them. Founders, sponsors and community partners can offer problems, mentorship, tools and space.',
  ],
  projects: ['Projects', 'Explore what members are building and find a place to contribute.'],
  team: ['Our team', 'Meet the people behind AlGloryThM.'],
  partners: [
    'Partners',
    'We welcome technology companies, educational institutions, startups, media teams and fellow communities. Offer a venue, support a buildathon or bring an industry challenge to our developers.',
  ],
  media: ['Media', 'Photos, films, interviews and field notes from the community.'],
  contact: ['Contact', 'Have a question or a proposal? Write to the team.'],
  careers: ['Open roles', 'Volunteer at events, join the technical or media team, or help lead a chapter.'],
  verify: ['Verify a certificate', 'Enter the certificate ID exactly as printed to check its status.'],
  join: ['Join community', 'Tell us about yourself. Our team will review your request.'],
  why: [
    'Why AlGloryThM?',
    'Learn technical skills in workshops and AI sessions.\nFind teammates for hackathons and open-source projects.\nConnect with professionals and learn how teams work in industry.\nExplore research ideas and startup collaborations.\nVolunteer, share what you know and grow into leadership.',
  ],
  values: [
    'How we work',
    'Stay curious. Ask questions and share what you learn.\nMake room for newcomers. Give credit and respect different perspectives.\nBuild in the open. Share code, test ideas and document your work.',
  ],
  closing: ['Build what comes next.', ''],
  figures: ['Community in numbers', ''],
  ticker: ['Hackathons\nWorkshops\nMeetups\nOpen source\nAI sessions\nBuildathons', ''],
}
async function seed() {
  for (const name of names) await db.permission.upsert({ where: { name }, create: { name }, update: {} })
  for (const [name, perms] of Object.entries(roles))
    await db.role.upsert({
      where: { name },
      create: { name, permissions: { connect: perms.map((name) => ({ name })) } },
      update: {},
    })
  const chapter = await db.chapter.upsert({
    where: { slug: 'delhi-ncr' },
    create: {
      name: 'Delhi NCR',
      slug: 'delhi-ncr',
      city: 'Delhi NCR',
      state: 'Delhi',
      description:
        'The originating chapter of AlGloryThM, connecting students and technology professionals across the National Capital Region.',
      status: 'Active',
    },
    update: {},
  })
  for (const name of [
    'Hackathon',
    'Buildathon',
    'Workshop',
    'Corporate Meetup',
    'Developer Meetup',
    'Networking Event',
    'Conference',
    'AI Session',
    'Community Activity',
    'Technology Retreat',
  ])
    await db.eventCategory.upsert({ where: { name }, create: { name }, update: {} })
  for (const [slug, name, dateNote] of [
    ['prompt-wars', 'Prompt Wars', '12 December 2026'],
    ['corporate-meetup', 'The Corporate Meetup', '9 January 2027'],
    ['algo-of-delhi', 'The Algo of Delhi', '6 February 2027'],
    ['fishpossible', 'Fishpossible Hackathon', 'Proposed for 27 February 2027'],
    ['merge', 'AlGloryThM MERGE', '13 March 2027'],
    ['midnight-compile-lucknow', 'The Midnight Compile: Lucknow Edition', 'Planned for 27 March 2027'],
  ])
    await db.event.upsert({ where: { slug }, create: { slug, name, dateNote }, update: {} })
  await db.initiative.upsert({
    where: { id: 'ai-with-alglorythm' },
    create: {
      id: 'ai-with-alglorythm',
      name: 'AI with AlGloryThM',
      category: 'AI education',
      description: 'Community learning around artificial intelligence.',
    },
    update: {},
  })
  for (const [id, name, designation, priority] of [
    ['krish', 'Krish Gaur', 'Founder', 0],
    ['vagisha', 'Vagisha Garg', 'Co-Founder', 1],
  ] as const)
    await db.teamMember.upsert({ where: { id }, create: { id, name, designation, priority }, update: {} })
  for (const [name, [heading, description]] of Object.entries(pages))
    await db.pageContent.upsert({
      where: { name },
      create: { name, heading, description, status: 'Published' },
      update: {},
    })
  for (const [name, value] of Object.entries({
    Brand: 'AlGloryThM',
    Tagline: 'Build what comes next.',
    Origin: 'Delhi NCR, India',
    Footer: 'Student-led technology community • India',
    Assistant: 'AlGlory AI',
    JoinFields: 'phone, city, organization, profession, linkedin, github, interests, reason',
    Social: ' ',
    Contact: ' ',
    Logo: ' ',
  }))
    await db.siteSetting.upsert({
      where: { name },
      create: { name, value, enabled: !!value.trim() },
      update: {},
    })
  for (const [priority, path] of paths.slice(0, 13).entries()) {
    const label = path.slice(1) || 'home'
    const name = label === 'verify' ? 'Verify certificate' : label[0].toUpperCase() + label.slice(1)
    await db.navigation.upsert({
      where: { path },
      create: { name, path, priority, primary: priority < 5, status: 'Published' },
      update: {},
    })
  }
  for (const [id, name, answer] of [
    [
      'membership',
      'How do I join?',
      'Open Join Community, choose your chapter if you have one and submit your details for review.',
    ],
    [
      'registration',
      'How do I register?',
      'Select a published event and use its registration button while registration is open. Some events use an external registration platform.',
    ],
    [
      'partner',
      'How can we partner?',
      'Use the inquiry form on Partners to share your organization, interest and proposal.',
    ],
    ['volunteer', 'Can I volunteer?', 'Check Careers for roles accepting applications.'],
  ])
    await db.fAQ.upsert({ where: { id }, create: { id, name, answer, status: 'Published' }, update: {} })
  console.log('Initialized', chapter.name)
}
seed().finally(() => db.$disconnect())
