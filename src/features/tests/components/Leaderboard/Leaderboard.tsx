'use client';

import Image from 'next/image';
import { useLeaderboard, useLiveLeaderboard } from '@/features/tests/queries/mockTests';
import { formatTimeTaken } from '@/features/tests/lib/examState';
import type { LeaderboardEntry } from '@/features/tests/types';
import cx from '@/shared/lib/cx';
import QueryState from '@/shared/ui/QueryState';
import styles from './Leaderboard.module.css';

function Row({ entry, isMe, totalMarks }: { entry: LeaderboardEntry; isMe: boolean; totalMarks: number }) {
  return (
    <li className={cx(styles.row, isMe && styles.me)}>
      <span className={cx(styles.rank, entry.rank <= 3 && styles.podium)}>#{entry.rank}</span>
      <Image src={entry.student.imageUrl} alt="" width={32} height={32} className={styles.avatar} />
      <span className={styles.name}>
        {entry.student.name}
        {isMe && <span className={styles.you}>You</span>}
      </span>
      <span className={styles.result}>
        <strong>
          {entry.score}
          <span className={styles.of}>/{totalMarks}</span>
        </strong>
        <span className={styles.time}>{formatTimeTaken(entry.timeTakenSeconds)}</span>
      </span>
    </li>
  );
}

// Top 10 by first attempt (score, then speed), with the student's own row added below when they're
// further down. A list rather than a table, so it fits a phone without scrolling sideways.
// With `liveTestId` it's that live mock test's rank list instead (one attempt each).
export default function Leaderboard({ testId, liveTestId, headingLevel = 2 }: { testId: string; liveTestId?: string; headingLevel?: 2 | 3 }) {
  const testQuery = useLeaderboard(liveTestId ? undefined : testId);
  const liveQuery = useLiveLeaderboard(liveTestId ?? '', Boolean(liveTestId));
  const query = liveTestId ? liveQuery : testQuery;
  const Heading = `h${headingLevel}` as const;
  return (
    <section className={styles.wrap}>
      <Heading className={styles.heading}>{liveTestId ? 'Live rank list' : 'Leaderboard'}</Heading>
      <QueryState queries={[query]} spinnerSize="sm">
        {(board) =>
          board.top.length ? (
            <>
              <p className={styles.note}>
                {liveTestId
                  ? `${board.rankedCount} ${board.rankedCount === 1 ? 'student' : 'students'} took the live test.`
                  : `${board.rankedCount} ${board.rankedCount === 1 ? 'student' : 'students'} ranked. Only each student's first attempt counts.`}
                {board.me && ` You're #${board.me.rank}, ahead of or level with ${board.me.percentile}% of them.`}
              </p>
              <ol className={styles.list}>
                {board.top.map((entry) => (
                  <Row key={entry.student._id} entry={entry} isMe={entry.student._id === board.me?.student._id} totalMarks={board.totalMarks} />
                ))}
                {board.me && !board.top.some((e) => e.student._id === board.me!.student._id) && (
                  <Row entry={board.me} isMe totalMarks={board.totalMarks} />
                )}
              </ol>
            </>
          ) : (
            <p className={styles.note}>{liveTestId ? 'Nobody took this live test.' : 'Nobody has finished this test yet. Be the first on the board.'}</p>
          )
        }
      </QueryState>
    </section>
  );
}
