/**
 * Marketing copy in one place. Every capability carries a status, and the
 * pages label it from that status, so the site can never present a planned
 * feature as available. Change a status here when the feature really ships.
 *
 * Do not add customer numbers, testimonials, reviews, partner logos,
 * processing times, prices or performance figures unless they are real.
 */

export type FeatureStatus = 'available' | 'planned';

export type IconName =
  | 'scissors'
  | 'captions'
  | 'smartphone'
  | 'crop'
  | 'type'
  | 'image'
  | 'badge'
  | 'music'
  | 'download'
  | 'user'
  | 'mail'
  | 'shield'
  | 'upload'
  | 'palette'
  | 'film'
  | 'clock'
  | 'layers'
  | 'store'
  | 'bag'
  | 'rocket'
  | 'mic'
  | 'package'
  | 'megaphone'
  | 'building';

export type Feature = {
  icon: IconName;
  title: string;
  description: string;
  status: FeatureStatus;
};

/** The video capabilities. None is built yet: the processing engine is in development. */
export const VIDEO_FEATURES: Feature[] = [
  {
    icon: 'scissors',
    title: 'Silence and pause removal',
    description:
      'Dead air, long pauses and false starts are cut out, so your message gets to the point.',
    status: 'planned',
  },
  {
    icon: 'captions',
    title: 'Animated captions',
    description:
      'Speech becomes on-screen captions that follow along word by word, for viewers watching without sound.',
    status: 'planned',
  },
  {
    icon: 'smartphone',
    title: 'Vertical 9:16 format',
    description:
      'Videos are prepared in the vertical shape that phone feeds use, ready for Reels, TikTok and Shorts.',
    status: 'planned',
  },
  {
    icon: 'crop',
    title: 'Speaker reframing',
    description:
      'When a landscape clip becomes vertical, the frame follows the person speaking instead of cutting them off.',
    status: 'planned',
  },
  {
    icon: 'type',
    title: 'Headlines and promo graphics',
    description:
      'A clear headline and short promotional text on screen, so viewers know the offer in the first seconds.',
    status: 'planned',
  },
  {
    icon: 'image',
    title: 'Product image overlays',
    description:
      'Show the product you are talking about, using your own product photos, at the right moment.',
    status: 'planned',
  },
  {
    icon: 'badge',
    title: 'Logo branding',
    description:
      'Your logo appears on every video, so each post builds recognition for your business.',
    status: 'planned',
  },
  {
    icon: 'music',
    title: 'Background music',
    description: 'A soundtrack that sits under your voice instead of competing with it.',
    status: 'planned',
  },
  {
    icon: 'download',
    title: 'Preview and download',
    description:
      'Watch the result before you download it, then post it wherever your customers are.',
    status: 'planned',
  },
];

/** What a visitor can actually use today. */
export const ACCOUNT_FEATURES: Feature[] = [
  {
    icon: 'user',
    title: 'Create your account',
    description: 'Register now, so your account is ready when video creation opens.',
    status: 'available',
  },
  {
    icon: 'mail',
    title: 'Email verification',
    description: 'Your address is confirmed with a one-time link before the account can be used.',
    status: 'available',
  },
  {
    icon: 'shield',
    title: 'Secure sign-in',
    description:
      'Passwords are stored only as strong one-way hashes, sessions use secure cookies, and repeated guessing is blocked.',
    status: 'available',
  },
];

export const STEPS = [
  {
    icon: 'upload' as IconName,
    title: 'Upload your raw video',
    description:
      'Add a clip straight from your phone: a product demo, a shop tour or you talking to camera. No editing beforehand.',
    detail:
      'You will also be able to add your logo and product photos once, and reuse them on every video.',
  },
  {
    icon: 'palette' as IconName,
    title: 'Choose your video style',
    description:
      'Pick a style made for your goal, such as showing your shop, telling your story or presenting a product.',
    detail: 'The style decides how captions, headlines, music and your branding look and move.',
  },
  {
    icon: 'film' as IconName,
    title: 'Receive your marketing video',
    description:
      'Postframe edits the video in the background. Preview it, download it and post it to your social channels.',
    detail:
      'Processing will run on our servers, so you can close the page while your video is prepared.',
  },
];

export const PROBLEMS = [
  {
    title: 'Editing takes hours',
    description:
      'Cutting pauses, adding captions and resizing for every platform turns a one-minute clip into an afternoon of work.',
  },
  {
    title: 'Professional tools are hard to learn',
    description:
      'Timelines, keyframes and export settings are built for editors, not for people running a business.',
  },
  {
    title: 'Hiring an editor is expensive',
    description:
      'Paying for every short video is hard to justify when you need fresh content every week.',
  },
];

export const SOLUTION_POINTS = [
  'No timeline and no editing skills needed',
  'Made for the vertical videos social feeds show',
  'Your branding on every video, automatically',
  'Designed for regular posting, not one-off projects',
];

export type Template = {
  key: 'shop' | 'founder' | 'product';
  name: string;
  description: string;
  goodFor: string[];
  headline: string;
  caption: string;
};

export const TEMPLATES: Template[] = [
  {
    key: 'shop',
    name: 'Shop',
    description:
      'Bright and welcoming. For showing your store, your stock and what is new this week.',
    goodFor: ['Retail shops', 'New arrivals', 'Store tours'],
    headline: 'New in store',
    caption: 'Come see what just arrived',
  },
  {
    key: 'founder',
    name: 'Founder',
    description:
      'Clean and personal. For speaking to camera about your business, your story and your offer.',
    goodFor: ['Entrepreneurs', 'Service businesses', 'Announcements'],
    headline: 'Why we started',
    caption: 'We built this for people like you',
  },
  {
    key: 'product',
    name: 'Product',
    description: 'Focused and bold. For presenting one product, its benefits and where to buy it.',
    goodFor: ['Product brands', 'Launches', 'Online shops'],
    headline: 'Meet the new bottle',
    caption: 'Keeps drinks cold for the whole day',
  },
];

export const AUDIENCES = [
  {
    icon: 'building' as IconName,
    title: 'Small businesses',
    description: 'Post regular video without hiring a video team or learning editing software.',
  },
  {
    icon: 'store' as IconName,
    title: 'Retail shops',
    description: 'Turn quick clips of new stock and store moments into posts that bring people in.',
  },
  {
    icon: 'rocket' as IconName,
    title: 'Entrepreneurs',
    description:
      'Explain your offer in your own voice, with captions and branding that look professional.',
  },
  {
    icon: 'mic' as IconName,
    title: 'Content creators',
    description: 'Spend your time recording, not cutting pauses and placing captions by hand.',
  },
  {
    icon: 'package' as IconName,
    title: 'Product brands',
    description: 'Show products in use with your photos on screen and a clear call to action.',
  },
  {
    icon: 'megaphone' as IconName,
    title: 'Marketing agencies',
    description: 'Prepare consistent short videos for several clients, each in their own branding.',
  },
];

export const FAQ: { question: string; answer: string }[] = [
  {
    question: 'Can I create videos with Postframe today?',
    answer:
      'Not yet. Postframe is in development and video creation is not available. You can create your account now, and it will be ready when video creation opens.',
  },
  {
    question: 'How will video creation work?',
    answer:
      'You upload a raw clip, choose a style, and Postframe edits it in the background: removing pauses, adding captions, formatting it vertically and applying your branding. You then preview and download the finished video.',
  },
  {
    question: 'Which video formats will be supported?',
    answer:
      'We plan to support the formats phones record in, such as MP4 and MOV. The final list of supported formats and file sizes will be published before video creation opens.',
  },
  {
    question: 'How long will processing take?',
    answer:
      'We will only publish processing times once we have measured them on the finished system. Videos will be processed in the background, so you will not need to keep the page open.',
  },
  {
    question: 'What quality will the finished videos have?',
    answer:
      'Finished videos are planned in the vertical 9:16 format at a quality suitable for social media. Exact resolution and export settings will be confirmed before launch.',
  },
  {
    question: 'Will the videos work on Instagram, TikTok and YouTube Shorts?',
    answer:
      'They are being designed in the vertical 9:16 shape that Instagram Reels, TikTok and YouTube Shorts use. You download the video and post it yourself; Postframe does not post to your accounts.',
  },
  {
    question: 'Can I use my own logo and branding?',
    answer:
      'Yes, that is planned: your logo, product photos and brand colours will be applied to every video, so your posts look consistent.',
  },
  {
    question: 'How much will Postframe cost?',
    answer:
      'Pricing has not been decided yet. Creating an account is free, and there is no payment system yet, so nothing can be charged. Plans will be announced before video creation opens.',
  },
  {
    question: 'How is my account protected?',
    answer:
      'Passwords are never stored in readable form: only a strong one-way hash is kept. Email addresses are verified before an account can be used, sessions use secure cookies that page scripts cannot read, and repeated sign-in attempts are limited to stop password guessing.',
  },
];

/**
 * Shown where customer proof will go, until real proof exists. Facts about
 * the product only, each stated elsewhere on the site: never customer
 * numbers, ratings or quotes.
 */
export const HIGHLIGHTS: { value: string; label: string }[] = [
  { value: '3 steps', label: 'From raw clip to finished post' },
  { value: '9:16', label: 'Vertical video for Reels, TikTok and Shorts (planned)' },
  { value: '0', label: 'Timelines or editing skills needed' },
  { value: 'Free', label: 'To create your account during early access' },
];

/**
 * Example videos for the landing page: illustrations of the kind of video
 * Postframe is being built to make, one per kind of creator. They are not
 * customers and carry no names, handles, views or results. The page labels
 * them as examples.
 */
export type StoryScene = 'bakery' | 'coach' | 'skincare' | 'property' | 'cafe';

export const CREATOR_STORIES: {
  scene: StoryScene;
  creator: string;
  initial: string;
  headline: string;
  tag: string;
  style: string;
  length: string;
}[] = [
  {
    scene: 'bakery',
    creator: 'Bakery owner',
    initial: 'B',
    headline: 'Fresh batch, every single morning',
    tag: 'New today',
    style: 'Shop',
    length: '0:15',
  },
  {
    scene: 'coach',
    creator: 'Fitness coach',
    initial: 'F',
    headline: '3 moves for busy mornings',
    tag: 'Quick tip',
    style: 'Founder',
    length: '0:30',
  },
  {
    scene: 'skincare',
    creator: 'Skincare brand',
    initial: 'S',
    headline: 'One drop. All-day glow.',
    tag: 'Launch',
    style: 'Product',
    length: '0:12',
  },
  {
    scene: 'property',
    creator: 'Estate agent',
    initial: 'E',
    headline: 'Inside a sunny two-bed flat',
    tag: 'Just listed',
    style: 'Shop',
    length: '0:45',
  },
  {
    scene: 'cafe',
    creator: 'Café owner',
    initial: 'C',
    headline: 'Meet your new favourite iced latte',
    tag: 'This week',
    style: 'Product',
    length: '0:20',
  },
];

/**
 * Real customer proof, empty until it exists. The social proof section shows
 * these as soon as entries are added, and HIGHLIGHTS until then.
 */
export const SOCIAL_PROOF: {
  logos: { name: string; src: string }[];
  testimonials: { quote: string; name: string; role: string }[];
  stats: { value: string; label: string }[];
} = { logos: [], testimonials: [], stats: [] };
