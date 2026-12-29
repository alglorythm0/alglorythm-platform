export const partnerTypes = [
  'Title Sponsor',
  'Platinum Sponsor',
  'Gold Sponsor',
  'Silver Sponsor',
  'Bronze Sponsor',
  'Technology Partner',
  'Venue Partner',
  'Community Partner',
  'Media Partner',
  'Knowledge Partner',
  'In-kind Partner',
  'Ecosystem Partner',
]
export const choices: Record<string, string[]> = {
  publish: ['Draft', 'Published', 'Archived'],
  schedule: ['Draft', 'Published', 'Postponed', 'Cancelled', 'Archived'],
  review: ['Pending', 'Approved', 'Rejected'],
  progress: ['Pending', 'In progress', 'Resolved'],
  registration: ['Closed', 'Internal', 'External'],
  chapterState: ['Upcoming', 'Active', 'Inactive', 'Archived'],
  kind: ['Speaker', 'Mentor', 'Judge'],
  tier: partnerTypes,
  scope: ['Community', 'Event'],
  verification: ['Unconfirmed', 'Confirmed', 'Archived'],
}
export const labels: Record<string, string> = {
  name: 'Name',
  roleId: 'Role',
  chapterId: 'Chapter',
  categoryId: 'Category',
  eventId: 'Event',
  mediaId: 'Media asset',
  partnerId: 'Partner',
  openingId: 'Opening',
  website: 'Website or external link',
  image: 'Image',
  images: 'Additional image URLs, one per line',
  linkedin: 'LinkedIn',
  github: 'GitHub',
  lead: 'Chapter lead',
  priority: 'Display order',
  organization: 'College or organization',
  profession: 'Professional status',
  reason: 'Why would you like to join?',
  phone: 'Phone number',
  interests: 'Areas of interest',
  email: 'Email address',
  interest: 'Partnership interest',
  registerUrl: 'External registration URL',
  dateNote: 'Private planning note',
  code: 'Certificate ID (leave blank to generate)',
  password: 'New password (16+ characters)',
  primary: 'Show in top bar',
  slug: 'URL slug',
  social: 'Social URLs, one per line',
  path: 'Site path',
  notes: 'Private staff notes',
}
const review = 'status:review notes:area?',
  progress = 'status:progress notes:area?',
  published = 'status:publish',
  chapter = 'chapterId:@chapter?',
  image = 'image:image?',
  url = 'website:url?',
  profile = 'linkedin:url? github:url?'
const modules = {
  event: [
    'Events',
    `name slug ${chapter} categoryId:@eventCategory? ${image} description:area? start:time? end:time? dateNote:area? venue? city? prize? eligibility:area? rules:area? problems:area? contact? registration:registration registerUrl:url? deadline:time? capacity:positive? featured:bool status:schedule`,
  ],
  eventCategory: ['Event categories', 'name'],
  eventAgenda: ['Agenda', 'eventId:@event name time:time description:area?'],
  eventSpeaker: ['Speakers, mentors & judges', `eventId:@event name kind:kind ${image} bio:area? ${url}`],
  eventRegistration: ['Registrations', 'eventId:@event name email:email phone? organization? ' + review],
  chapter: [
    'Chapters',
    `name slug city state ${image} description:area activities:area? social:links? contact? status:chapterState`,
  ],
  teamMember: [
    'Team',
    `name designation department? ${chapter} ${image} bio:area? ${profile} ${url} priority:int lead:bool active:bool`,
  ],
  communityApplication: [
    'Membership',
    `name email:email ${chapter} phone? city? organization? profession? ${profile} interests:area? reason:area? ${review}`,
  ],
  recruitmentOpening: [
    'Open roles',
    `name ${chapter} description:area requirements:area responsibilities:area location deadline:time open:bool ${published}`,
  ],
  recruitmentApplication: [
    'Role applications',
    'openingId:@recruitmentOpening name email:email website:url? reason:area ' + review,
  ],
  partner: [
    'Partners',
    `name ${image} ${url} description:area? category:tier scope:scope priority:int status:verification`,
  ],
  eventPartner: ['Event partners', 'eventId:@event partnerId:@partner category:tier'],
  package: ['Sponsorship packages', 'name description:area brochure:url? ' + published],
  sponsorshipInquiry: [
    'Partnership inbox',
    'organization name email:email designation interest:tier eventInterest? message:area ' + progress,
  ],
  contactInquiry: ['Contact inbox', 'name email:email subject message:area ' + progress],
  project: [
    'Projects',
    `name ${chapter} description:area contributors stack github:url? ${url} ${image} images:links? category stage ${published}`,
  ],
  initiative: ['Initiatives', `name category description:area ${image} ${url} ${published}`],
  mediaAsset: ['Media', `name ${chapter} category ${image} ${url} description:area? ${published}`],
  gallery: ['Event galleries', 'eventId:@event mediaId:@mediaAsset'],
  certificate: ['Certificates', 'name eventId:@event category issued:time code:code? revoked:bool'],
  pageContent: [
    'Pages & homepage',
    `name heading description:area? ${image} ${url} seoTitle? seoDescription:area? ${published}`,
  ],
  statistic: ['Verified figures', 'name value:int priority:int ' + published],
  announcement: ['Announcements', 'name description:area? website:url? ' + published],
  navigation: ['Navigation', 'name path:path priority:int primary:bool ' + published],
  fAQ: ['FAQs', 'name answer:area eventId:@event? ' + published],
  siteSetting: ['Settings & assistant', 'name value:area enabled:bool'],
  user: ['Staff access', 'name email:email roleId:@role ' + chapter + ' password:password? active:bool'],
  auditLog: ['Activity log', 'action resource record? userId?'],
}
export const inbox = [
  'communityApplication',
  'recruitmentApplication',
  'sponsorshipInquiry',
  'contactInquiry',
  'eventRegistration',
]
export const fixed = ['pageContent', 'siteSetting']
export const registry: Record<string, string[]> = modules
export const names = Object.keys(registry)
export function fields(m: string) {
  return registry[m][1].split(' ').map((token) => {
    const [name, type = 'text'] = token.replace(/\?$/, '').split(':')
    const title =
      (
        {
          sponsorshipInquiry: {
            name: 'Contact person',
            organization: 'Organization name',
            email: 'Official email',
          },
          fAQ: { name: 'Question' },
          certificate: { name: 'Recipient name' },
          project: { website: 'Live demo' },
          recruitmentApplication: { website: 'Portfolio or profile' },
          pageContent: { name: 'Section' },
          communityApplication: { name: 'Full name' },
        } as Record<string, Record<string, string>>
      )[m]?.[name] ??
      labels[name] ??
      name.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())
    return { name, type, title, optional: token.endsWith('?') }
  })
}
export type Field = ReturnType<typeof fields>[number]
export type Options = Record<string, { id: string; name: string }[]>
export function formFields(m: string, joinFields: string) {
  return fields(m).filter(
    (f) =>
      !['status', 'notes'].includes(f.name) &&
      (m !== 'communityApplication' ||
        !f.optional ||
        f.name === 'chapterId' ||
        joinFields.split(/[,\s]+/).includes(f.name)),
  )
}
export const paths = [
  '/',
  '/about',
  '/events',
  '/community',
  '/chapters',
  '/ecosystem',
  '/projects',
  '/team',
  '/partners',
  '/media',
  '/contact',
  '/careers',
  '/verify',
  '/join',
  '/partners#inquire',
  '/community#join',
]
export const roles: Record<string, string[]> = {
  'Super Admin': names,
  Admin: names.filter((m) => m !== 'user'),
  'Chapter Admin':
    'chapter event eventAgenda eventSpeaker eventRegistration teamMember mediaAsset gallery project recruitmentOpening recruitmentApplication communityApplication certificate fAQ'.split(
      ' ',
    ),
  'Event Manager':
    'event eventCategory eventAgenda eventSpeaker eventPartner eventRegistration gallery certificate'.split(
      ' ',
    ),
  'Content Manager':
    'teamMember project initiative mediaAsset announcement pageContent statistic navigation fAQ'.split(' '),
  Reviewer: inbox,
}
export const pub = ['Published', 'Postponed', 'Cancelled']
export function eventState(e: { status: string; start: Date | null; end: Date | null }, now = new Date()) {
  if (e.status !== 'Published') return e.status
  if (e.end && e.end <= now) return 'Completed'
  return e.start && e.start <= now ? 'Ongoing' : 'Upcoming'
}
export function available(
  e: {
    status: string
    end: Date | null
    deadline: Date | null
    registration: string
    capacity: number | null
  },
  count: number,
  now = new Date(),
) {
  return !!(
    e.status === 'Published' &&
    e.registration !== 'Closed' &&
    e.end &&
    e.end > now &&
    (!e.deadline || e.deadline > now) &&
    (!e.capacity || count < e.capacity)
  )
}
export const ist = (d: Date, withTime = true) =>
  new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    ...(withTime ? { timeStyle: 'short' } : {}),
    timeZone: 'Asia/Kolkata',
  }).format(d)
export const localInput = (date: Date) => new Date(+date + 19800000).toISOString().slice(0, 16)
