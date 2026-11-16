import Image from 'next/image';
import Link from 'next/link';
import { LoopVideo, clip } from '@/features/home';
import CardLinks from '@/features/legal/components/CardLinks';
import ShareCard from '@/features/legal/components/ShareCard';
import PersonCard from '@/features/legal/components/PersonCard';
import SocialLinks from '@/features/legal/components/SocialLinks';
import { anchorMaker } from '@/features/legal/lib/cardLinks';
import { COMPANY, whatsappLink } from '@/features/legal/lib/company';
import type { AboutPageContent } from '@/features/legal/types';
import cx from '@/shared/lib/cx';
import { IconWhatsApp } from '@/shared/ui/brandIcons';
import styles from './AboutView.module.css';

// What studying here is like: fixed, because it describes the site itself and must stay true. Each
// row plays a real screen recording of the site (the home page's "How it works" clips).
const SHOWCASE = [
  {
    clip: clip('learn'),
    label: 'A lesson playing in the catolearning course player, with the course content beside it',
    title: 'Classes you can pause, rewind and come back to',
    text: [
      'Every course is recorded by the teacher who teaches it, one topic at a time, in the order of the syllabus.',
      'Stop halfway through a lesson and it opens right there the next time, on your phone or your laptop.',
    ],
    href: '/course-list',
    cta: 'Browse the courses',
  },
  {
    clip: clip('practise'),
    label: 'The mock tests page and a test running on the exam screen',
    title: 'Mock tests that look like the real exam',
    text: [
      'We copied the NTA exam screen down to its buttons: Save & Next, Mark for Review, the question palette and the clock. On exam day, nothing on the screen will be new to you.',
      'Once you submit, every answer comes with its explanation.',
    ],
    href: '/mock-tests',
    cta: 'Try a free mock test',
  },
];

// Small things that are true of the site, said plainly.
const DETAILS = [
  { lead: 'Your answers are saved as you go.', text: 'If the power or the network goes in the middle of a test, you carry on from where you were.' },
  { lead: 'Wrong answers don’t disappear.', text: 'They wait for you in My mistakes, so you can try them again a week later.' },
  { lead: 'Live tests run at one time for everyone.', text: 'Ranks come out when the test ends, the way they would in the real exam.' },
  { lead: 'Questions go to real people.', text: 'Message us on WhatsApp and someone from the team answers.' },
];

const EXAMS = ['UGC NET', 'Kerala SET', 'PSC'];

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /^[a-z]/i.test(w))
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

function Avatar({ src, name, size, className }: { src: string; name: string; size: number; className?: string }) {
  return src ? (
    <Image src={src} alt="" width={size} height={size} sizes={`${size}px`} className={cx(styles.photo, className)} />
  ) : (
    <span className={cx(styles.initials, className)} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

// The public About page. Its wording, founder, teachers and platform team are edited at
// /admin/about-page; what the platform offers and how to reach us come from the site itself.
export default function AboutView({ content }: { content: AboutPageContent | null }) {
  const heading = content?.heading || `About ${COMPANY.brand}`;
  const teachers = content?.teachers ?? [];
  const team = content?.team ?? [];
  const founder = content?.founderName ? content : null;
  const founderParagraphs = founder?.founderMessage.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean) ?? [];
  const anchorFor = anchorMaker();

  return (
    <article className={styles.page}>
      <header className={cx(styles.hero, founder && styles.heroWithFounder)}>
        <div className={styles.glow} aria-hidden="true" />
        <div className={cx(styles.inner, styles.heroInner)}>
          <p className={styles.eyebrow}>About us</p>
          <h1 className={styles.title}>{heading}</h1>
          {content?.intro && <p className={styles.intro}>{content.intro}</p>}
          <ul className={styles.exams} aria-label="Exams we prepare you for">
            {EXAMS.map((exam) => (
              <li key={exam}>{exam}</li>
            ))}
            <li>and more</li>
          </ul>
        </div>
      </header>

      {founder && (
        <section className={styles.founderWrap} aria-labelledby="about-founder">
          <div className={styles.inner}>
            <div id="founder" className={styles.founder}>
              <div className={styles.founderPhotoWrap}>
                <Avatar src={founder.founderImage} name={founder.founderName} size={280} className={styles.founderPhoto} />
              </div>
              <div className={styles.founderText}>
                <p className={styles.kicker} id="about-founder">
                  Meet our founder
                </p>
                {founderParagraphs.length > 0 && (
                  <blockquote className={styles.letter}>
                    {founderParagraphs.map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                  </blockquote>
                )}
                <p className={styles.founderName}>{founder.founderName}</p>
                {founder.founderTitle && <p className={styles.founderTitle}>{founder.founderTitle}</p>}
                <div className={styles.founderFoot}>
                  <CardLinks links={founder.founderLinks} name={founder.founderName} />
                  <ShareCard anchor="founder" name={founder.founderName} />
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {content?.story && (
        <section className={styles.section} aria-labelledby="about-story">
          <div className={cx(styles.inner, styles.storyGrid)}>
            <div>
              <p className={styles.kicker}>How it started</p>
              <h2 id="about-story" className={styles.sectionTitle}>
                Our story
              </h2>
            </div>
            <div className={cx('rich-text', styles.story)} dangerouslySetInnerHTML={{ __html: content.story }} />
          </div>
        </section>
      )}

      {content?.mission && (
        <section className={styles.missionBand} aria-labelledby="about-mission">
          <div className={styles.inner}>
            <h2 id="about-mission" className={styles.missionLabel}>
              Our mission
            </h2>
            <p className={styles.missionText}>{content.mission}</p>
          </div>
        </section>
      )}

      <section className={styles.section} aria-labelledby="about-offers">
        <div className={styles.inner}>
          <p className={styles.kicker}>On catolearning</p>
          <h2 id="about-offers" className={styles.sectionTitle}>
            What studying here looks like
          </h2>
          <p className={styles.sectionLead}>These are recordings of the site itself, not mock-ups.</p>
          <div className={styles.showcase}>
            {SHOWCASE.map((row) => (
              <div key={row.title} className={styles.showRow}>
                <div className={styles.screen}>
                  <span className={styles.screenBar} aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                  <LoopVideo src={row.clip.video} poster={row.clip.poster} label={row.label} width={1280} height={720} className={styles.screenVideo} />
                </div>
                <div className={styles.showText}>
                  <h3 className={styles.showTitle}>{row.title}</h3>
                  {row.text.map((t) => (
                    <p key={t}>{t}</p>
                  ))}
                  <Link href={row.href} className={styles.showLink}>
                    {row.cta} →
                  </Link>
                </div>
              </div>
            ))}
          </div>
          <div className={styles.details}>
            <h3 className={styles.detailsTitle}>A few small things we care about</h3>
            <ul className={styles.detailList}>
              {DETAILS.map((d) => (
                <li key={d.lead}>
                  <strong>{d.lead}</strong> {d.text}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {teachers.length > 0 && (
        <section className={cx(styles.section, styles.tinted)} aria-labelledby="about-teachers">
          <div className={cx(styles.inner, styles.centered)}>
            <p className={styles.kicker}>Who teaches you</p>
            <h2 id="about-teachers" className={styles.sectionTitle}>
              Our teachers
            </h2>
            <ul className={styles.people}>
              {teachers.map((t) => (
                <PersonCard key={t._id} anchor={anchorFor('teacher', t.name)} name={t.name} imageUrl={t.imageUrl} role="Teacher" bio={t.bio} links={t.links} since={t.since} />
              ))}
            </ul>
          </div>
        </section>
      )}

      {team.length > 0 && (
        <section className={styles.section} aria-labelledby="about-team">
          <div className={cx(styles.inner, styles.centered)}>
            <p className={styles.kicker}>Behind the scenes</p>
            <h2 id="about-team" className={styles.sectionTitle}>
              {content?.teamHeading || 'The team behind the platform'}
            </h2>
            <ul className={styles.people}>
              {team.map((m) => (
                <PersonCard key={m.id} anchor={anchorFor('team', m.name)} name={m.name} imageUrl={m.imageUrl} role={m.role} bio={m.bio} links={m.links} since={m.since} />
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className={styles.ctaWrap} aria-labelledby="about-contact">
        <div className={styles.inner}>
          <div className={styles.cta}>
            <div>
              <h2 id="about-contact" className={styles.ctaTitle}>
                Questions? Talk to us
              </h2>
              <p className={styles.ctaText}>
                Write to{' '}
                <a href={`mailto:${COMPANY.email}`} className={styles.ctaLink}>
                  {COMPANY.email}
                </a>
                , call {COMPANY.phone}, or see more ways on the{' '}
                <Link href="/contact" className={styles.ctaLink}>
                  contact page
                </Link>
                .
              </p>
              <SocialLinks className={styles.social} />
            </div>
            <div className={styles.ctaActions}>
              <a href={whatsappLink('Hi catolearning, I have a question.')} target="_blank" rel="noopener noreferrer" className={styles.ctaPrimary}>
                <IconWhatsApp className={styles.wa} /> Chat on WhatsApp
              </a>
              <Link href="/course-list" className={styles.ctaSecondary}>
                Explore courses
              </Link>
            </div>
          </div>
        </div>
      </section>
    </article>
  );
}
