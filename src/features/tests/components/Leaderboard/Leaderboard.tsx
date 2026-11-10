'use client';

import Image from 'next/image';
import { useLeaderboard } from '@/features/tests/queries/mockTests';
import { formatTimeTaken } from '@/features/tests/lib/examState';
import type { LeaderboardEntry } from '@/features/tests/types';
import cx from '@/shared/lib/cx';
import QueryState from '@/shared/ui/QueryState';
import styles from './Leaderboard.module.css';

function Row({ entry, isMe }: { entry: LeaderboardEntry; isMe: boolean }) {
  return (
    <tr className={cx(isMe && styles.me)}>
      <td className={styles.rank}>#{entry.rank}</td>
      <td>
        <span className={styles.person}>
          <Image src={entry.student.imageUrl} alt="" width={28} height={28} className={styles.avatar} />
          {entry.student.name}
          {isMe && <span className={styles.you}>(you)</span>}
        </span>
      </td>
      <td className={styles.num}>{entry.score}</td>
      <td className={styles.num}>{formatTimeTaken(entry.timeTakenSeconds)}</td>
    </tr>
  );
}

// Top 10 by first attempt (score, then speed), with the student's own row
// added below when they're further down.
export default function Leaderboard({ testId, headingLevel = 2 }: { testId: string; headingLevel?: 2 | 3 }) {
  const query = useLeaderboard(testId);
  const Heading = `h${headingLevel}` as const;
  return (
    <section className={styles.wrap}>
      <Heading className={styles.heading}>Leaderboard</Heading>
      <QueryState queries={[query]} spinnerSize="sm">
        {(board) =>
          board.top.length ? (
            <>
              <p className={styles.note}>
                {`${board.rankedCount} ${board.rankedCount === 1 ? 'student' : 'students'} ranked. Only each student's first attempt counts.`}
                {board.me && ` You're #${board.me.rank}, ahead of or level with ${board.me.percentile}% of them.`}
              </p>
              <div className={styles.scroll}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Rank</th>
                      <th scope="col">Student</th>
                      <th scope="col" className={styles.num}>
                        Score /{board.totalMarks}
                      </th>
                      <th scope="col" className={styles.num}>
                        Time
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {board.top.map((entry) => (
                      <Row key={entry.student._id} entry={entry} isMe={entry.student._id === board.me?.student._id} />
                    ))}
                    {board.me && !board.top.some((e) => e.student._id === board.me!.student._id) && <Row entry={board.me} isMe />}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className={styles.note}>Nobody has finished this test yet. Be the first on the board.</p>
          )
        }
      </QueryState>
    </section>
  );
}
