
// Every TanStack Query cache key in one place, shared by all features so a
// mutation in one feature can refresh another's data. The first segment is the
// resource, so invalidating e.g. ['courses'] refreshes every course query.
// "mine" keys include the user id, so switching accounts never shows the
// previous user's cached data.
export const keys = {
  courses: {
    all: ['courses'] as const,
    list: (filters: object = {}) => ['courses', 'list', filters] as const,
    detail: (id: string) => ['courses', 'detail', id] as const,
    platformStats: ['courses', 'platformStats'] as const,
    /** Admins: each lesson's views, retention and completions. */
    analytics: (id: string) => ['courses', 'analytics', id] as const,
    /** What the Duplicate window shows: the title and the series the course comes with. */
    duplicateInfo: (id: string) => ['courses', 'duplicateInfo', id] as const,
  },
  educators: {
    all: ['educators'] as const,
    list: ['educators', 'list'] as const,
  },
  // The signed-in educator's own panel (their profile and courses).
  educatorPanel: {
    all: ['educatorPanel'] as const,
    overview: (userId?: string) => ['educatorPanel', 'overview', userId] as const,
    course: (id: string) => ['educatorPanel', 'course', id] as const,
    media: (userId?: string) => ['educatorPanel', 'media', userId] as const,
  },
  students: {
    all: ['students'] as const,
    list: ['students', 'list'] as const,
    page: (params: object) => ['students', 'page', params] as const,
  },
  colleges: {
    all: ['colleges'] as const,
    list: ['colleges', 'list'] as const,
    detail: (id: string) => ['colleges', 'detail', id] as const,
    students: (id: string) => ['colleges', 'students', id] as const,
    /** What a join link shows (public). */
    invite: (code: string) => ['colleges', 'invite', code] as const,
    /** The signed-in student's own college. */
    mine: (userId: string | undefined) => ['colleges', 'mine', userId] as const,
  },
  admins: {
    all: ['admins'] as const,
    list: ['admins', 'list'] as const,
    roles: ['admins', 'roles'] as const,
    /** Who gets enrollment emails, and how. */
    alerts: ['admins', 'alerts'] as const,
  },
  enrollments: {
    all: ['enrollments'] as const,
    list: ['enrollments', 'list'] as const,
    page: (params: object) => ['enrollments', 'page', params] as const,
    mine: (userId: string | undefined) => ['enrollments', 'mine', userId] as const,
    /** The student's own courses with their lessons (GET /api/me/courses). Under enrollments, so buying,
     * refunds and course edits (which refresh enrollments too) refresh it. */
    myCourses: (userId: string | undefined) => ['enrollments', 'myCourses', userId] as const,
  },
  payments: {
    all: ['payments'] as const,
    list: ['payments', 'list'] as const,
    /** One page of the admin list, by its search, filters and page. */
    page: (params: object) => ['payments', 'page', params] as const,
  },
  dashboard: {
    all: ['dashboard'] as const,
    admin: ['dashboard', 'admin'] as const,
  },
  libraries: {
    all: ['libraries'] as const,
    list: ['libraries', 'list'] as const,
    detail: (id: string) => ['libraries', 'detail', id] as const,
    /** Which educators a video collection is shared with. */
    grants: (id: string) => ['libraries', 'grants', id] as const,
    /** Educators' uploads (videos and PDFs) waiting for approval. */
    pending: ['libraries', 'pending'] as const,
  },
  videos: {
    all: ['videos'] as const,
    list: (filters: object = {}) => ['videos', 'list', filters] as const,
    analytics: (videoId: string) => ['videos', 'analytics', videoId] as const,
  },
  progress: {
    all: ['progress'] as const,
    mine: (userId: string | undefined) => ['progress', 'mine', userId] as const,
  },
  fileCollections: {
    all: ['fileCollections'] as const,
    library: ['fileCollections', 'library'] as const,
    list: ['fileCollections', 'list'] as const,
    detail: (id: string) => ['fileCollections', 'detail', id] as const,
    grants: (id: string) => ['fileCollections', 'grants', id] as const,
  },
  files: {
    all: ['files'] as const,
    /** One collection's files, or every file (the lesson picker) when no id. */
    list: (collectionId?: string) => ['files', 'list', collectionId ?? 'all'] as const,
  },
  mockTests: {
    all: ['mockTests'] as const,
    list: ['mockTests', 'list'] as const,
    detail: (idOrSlug: string) => ['mockTests', 'detail', idOrSlug] as const,
    admin: (id: string) => ['mockTests', 'admin', id] as const,
    /** The Duplicate window: the test's title. */
    duplicateInfo: (id: string) => ['mockTests', 'duplicateInfo', id] as const,
    leaderboard: (id: string, userId: string | undefined) => ['mockTests', 'leaderboard', id, userId] as const,
    /** Admin: everyone's attempts at one test. */
    attempts: (id: string) => ['mockTests', 'attempts', id] as const,
    /** The paid tests and series the signed-in student can take. */
    access: (userId: string | undefined) => ['mockTests', 'access', userId] as const,
    /** An educator's own tests, and how students do on one. */
    mine: (userId: string | undefined) => ['mockTests', 'mine', userId] as const,
    stats: (id: string) => ['mockTests', 'stats', id] as const,
  },
  liveTests: {
    all: ['liveTests'] as const,
    /** Admins see drafts and counts, so the role is in the key. */
    list: (role: string | null | undefined) => ['liveTests', 'list', role] as const,
    detail: (id: string, role: string | null | undefined) => ['liveTests', 'detail', id, role] as const,
    /** Live tests the signed-in student asked to be reminded about. */
    mine: (userId: string | undefined) => ['liveTests', 'mine', userId] as const,
    leaderboard: (id: string, userId: string | undefined) => ['liveTests', 'leaderboard', id, userId] as const,
    /** A live test series' overall live rank (its live tests' scores added up). */
    seriesRank: (seriesId: string, userId: string | undefined) => ['liveTests', 'seriesRank', seriesId, userId] as const,
  },
  liveSeries: {
    all: ['liveSeries'] as const,
    /** Admins see drafts and buyer counts, so the role is in the key. */
    list: (role: string | null | undefined) => ['liveSeries', 'list', role] as const,
    detail: (idOrSlug: string, role: string | null | undefined) => ['liveSeries', 'detail', idOrSlug, role] as const,
  },
  studyMaterials: {
    all: ['studyMaterials'] as const,
    /** Admins see drafts and files that are gone, so the role is in the key. */
    list: (role: string | null | undefined) => ['studyMaterials', 'list', role] as const,
    detail: (idOrSlug: string, role: string | null | undefined) => ['studyMaterials', 'detail', idOrSlug, role] as const,
    /** The ones the signed-in student has. */
    mine: (userId: string | undefined) => ['studyMaterials', 'mine', userId] as const,
    /** The Duplicate window: its title and the courses it comes with. */
    duplicateInfo: (id: string) => ['studyMaterials', 'duplicateInfo', id] as const,
  },
  testSeries: {
    all: ['testSeries'] as const,
    list: ['testSeries', 'list'] as const,
    detail: (idOrSlug: string) => ['testSeries', 'detail', idOrSlug] as const,
  },
  attempts: {
    all: ['attempts'] as const,
    mine: (userId: string | undefined) => ['attempts', 'mine', userId] as const,
    detail: (id: string) => ['attempts', 'detail', id] as const,
    /** Questions the student last answered wrong (a submit changes them). */
    mistakes: (userId: string | undefined) => ['attempts', 'mistakes', userId] as const,
  },
  testimonials: ['testimonials'] as const,
  /** The public About page's content (admins read it uncached, keyed apart). */
  aboutPage: {
    all: ['aboutPage'] as const,
    view: (role: string | null) => ['aboutPage', role ?? 'visitor'] as const,
  },
  /** The home hero's announcement line; admins and visitors see different shapes, keyed by role. */
  announcement: {
    all: ['announcement'] as const,
    view: (role: string | null) => ['announcement', role ?? 'visitor'] as const,
  },
  coupons: {
    all: ['coupons'] as const,
    list: (type: string) => ['coupons', 'list', type] as const,
    mine: (userId: string | undefined) => ['coupons', 'mine', userId] as const,
  },
  marketing: {
    all: ['marketing'] as const,
    report: (days: string) => ['marketing', 'report', days] as const,
  },
  bundles: {
    all: ['bundles'] as const,
    list: ['bundles', 'list'] as const,
    /** Bundles that include a course, for its page. */
    withCourse: (courseId: string) => ['bundles', 'withCourse', courseId] as const,
    detail: (idOrSlug: string) => ['bundles', 'detail', idOrSlug] as const,
  },
  campaigns: {
    all: ['campaigns'] as const,
    list: ['campaigns', 'list'] as const,
    detail: (id: string) => ['campaigns', 'detail', id] as const,
  },
  contact: {
    all: ['contact'] as const,
    mine: (userId: string | undefined) => ['contact', 'mine', userId] as const,
  },
  followUps: {
    all: ['followUps'] as const,
    list: (days: string) => ['followUps', 'list', days] as const,
  },
  /** An admin's "View as student" (the admin's own id). */
  viewAs: (adminId: string | undefined) => ['viewAs', adminId] as const,
  system: {
    all: ['system'] as const,
    health: ['system', 'health'] as const,
    history: (range: string) => ['system', 'history', range] as const,
    bunny: (range: string) => ['system', 'bunny', range] as const,
    billing: ['system', 'billing'] as const,
    alerts: ['system', 'alerts'] as const,
    uptime: ['system', 'uptime'] as const,
  },
  expenses: {
    all: ['expenses'] as const,
    list: ['expenses', 'list'] as const,
    summary: ['expenses', 'summary'] as const,
  },
  messages: {
    all: ['messages'] as const,
    overview: ['messages', 'overview'] as const,
    /** One page of the messages sent. */
    sent: (params: object) => ['messages', 'sent', params] as const,
    /** One sent email's content. */
    email: (id: string) => ['messages', 'email', id] as const,
    templates: ['messages', 'templates'] as const,
  },
  /** The admin Tickets board. */
  tickets: {
    all: ['tickets'] as const,
    board: ['tickets', 'board'] as const,
    /** One ticket with its comments and history. */
    detail: (id: string) => ['tickets', 'detail', id] as const,
  },
  /** The Claude assistant: this admin's proposals and connections. */
  assistant: {
    all: ['assistant'] as const,
    overview: ['assistant', 'overview'] as const,
    change: (id: string) => ['assistant', 'change', id] as const,
    connect: (request: string) => ['assistant', 'connect', request] as const,
  },
  bin: {
    all: ['bin'] as const,
    list: ['bin', 'list'] as const,
  },
  homeVideos: ['home-videos'] as const,
  /** Who changed what in the admin panel. */
  activity: {
    all: ['activity'] as const,
    list: (filters: object) => ['activity', 'list', filters] as const,
  },
  /** Who's in the admin panel now (this tab's heartbeat). */
  presence: (path: string, editing: boolean) => ['presence', path, editing] as const,
  logs: {
    all: ['logs'] as const,
    list: (filters: object) => ['logs', 'list', filters] as const,
    stats: (filters: object) => ['logs', 'stats', filters] as const,
  },
};

