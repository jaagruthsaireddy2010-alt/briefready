// Fixed 13 topics in order. Code uses this list so "missing" items stay consistent every run.

export const TOPICS = [
    {
      id: 'goal',
      label: 'Goal',
      briefHeading: 'Goal',
      defaultQuestion: 'What is the main goal you want this project to achieve?',
      defaultBlocks: 'scope',
    },
    {
      id: 'audience',
      label: 'Audience',
      briefHeading: 'Audience',
      defaultQuestion: 'Who is the main target audience or user for this project?',
      defaultBlocks: 'scope',
    },
    {
      id: 'deliverables',
      label: 'Deliverables',
      briefHeading: 'Deliverables',
      defaultQuestion: 'What exact final deliverables do you expect us to hand over?',
      defaultBlocks: 'scope',
    },
    {
      id: 'pages',
      label: 'Pages',
      briefHeading: 'Pages',
      defaultQuestion: 'Which exact pages or screens need to be included?',
      defaultBlocks: 'scope',
    },
    {
      id: 'features',
      label: 'Features',
      briefHeading: 'Features',
      defaultQuestion: 'What must-have features or actions should users be able to do?',
      defaultBlocks: 'scope',
    },
    {
      id: 'content_assets',
      label: 'Content and assets',
      briefHeading: 'Content and assets',
      defaultQuestion: 'Who will provide the text, images, logo, and other assets, and when?',
      defaultBlocks: 'delivery',
    },
    {
      id: 'design',
      label: 'Design',
      briefHeading: 'Design',
      defaultQuestion: 'Do you have brand colours, fonts, or reference examples we should follow?',
      defaultBlocks: 'delivery',
    },
    {
      id: 'timeline',
      label: 'Timeline',
      briefHeading: 'Timeline',
      defaultQuestion: 'What is your exact target launch date or deadline?',
      defaultBlocks: 'deadline',
    },
    {
      id: 'budget',
      label: 'Budget',
      briefHeading: 'Budget',
      defaultQuestion: 'What budget range have you set aside for this project?',
      defaultBlocks: 'scope',
    },
    {
      id: 'platform_hosting',
      label: 'Platform and hosting',
      briefHeading: 'Platform',
      defaultQuestion: 'Where should this be built and hosted, and do you already have a domain?',
      defaultBlocks: 'delivery',
    },
    {
      id: 'responsibilities',
      label: 'Responsibilities',
      briefHeading: 'Responsibilities',
      defaultQuestion: 'Who will handle approvals, content uploads, and ongoing updates?',
      defaultBlocks: 'delivery',
    },
    {
      id: 'definition_of_done',
      label: 'Definition of done',
      briefHeading: 'Definition of done',
      defaultQuestion: 'How will we both agree that the project is complete and ready to sign off?',
      defaultBlocks: 'delivery',
    },
    {
      id: 'exclusions_support',
      label: 'Exclusions and support',
      briefHeading: 'Out of scope',
      defaultQuestion: 'Is anything explicitly out of scope, and do you need support after launch?',
      defaultBlocks: 'none',
    },
  ];
  
  export const TOPIC_IDS = TOPICS.map((t) => t.id);
  
  export const TOPIC_MAP = Object.fromEntries(TOPICS.map((t) => [t.id, t]));
  
  export const POINT_KINDS = [
    'goal',
    'deliverable',
    'feature',
    'constraint',
    'date',
    'responsibility',
    'exclusion',
    'other',
  ];
  
  export const AI_POINT_STATUSES = ['confirmed', 'unclear'];
  
  export const ALL_POINT_STATUSES = [
    'confirmed',
    'unclear',
    'missing',
    'not_applicable',
  ];
  
  export const BLOCKS_VALUES = ['scope', 'deadline', 'delivery', 'none'];