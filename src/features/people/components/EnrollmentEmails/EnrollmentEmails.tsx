'use client';

import { useState } from 'react';
import { useCourses } from '@/features/courses';
import { useEnrollmentAlerts, useSetEnrollmentAlert } from '@/features/people/queries/admins';
import type { EnrollmentAlert } from '@/features/people/types';
import CollectionTable, { type Column } from '@/shared/data-table/CollectionTable';
import PersonCell from '@/shared/data-table/PersonCell';
import RecordDrawer, { type FormValues } from '@/shared/data-table/RecordDrawer';
import QueryState from '@/shared/ui/QueryState';
import { useToast } from '@/shared/ui/Toast';
import styles from './EnrollmentEmails.module.css';

const MODES = [
  { value: 'off', label: 'Off' },
  { value: 'instant', label: 'Instantly (one email per enrollment)' },
  { value: 'daily', label: 'Daily summary (around 8 pm India time)' },
];
const MODE_SHORT = { off: 'Off', instant: 'Instantly', daily: 'Daily summary' } as const;

// Staff & roles → Enrollment emails: which admins hear about new enrollments (courses, bundles, test and
// live series; online or added by an admin), at once or in an evening summary, for every purchase or
// chosen courses. Educators never do: they don't see enrollment numbers.
export default function EnrollmentEmails() {
  const toast = useToast();
  const alertsQuery = useEnrollmentAlerts();
  const coursesQuery = useCourses();
  const save = useSetEnrollmentAlert();
  const [editing, setEditing] = useState<EnrollmentAlert | null>(null);

  return (
    <section aria-labelledby="enrollment-emails">
      <h2 id="enrollment-emails" className={styles.title}>
        Enrollment emails
      </h2>
      <p className={styles.intro}>
        Choose who gets an email when a student enrolls (a course, bundle or series, bought online or added on Enrollments or Payments): one email each
        time, or a daily summary in the evening. Click a person to change theirs.
      </p>
      <QueryState queries={[alertsQuery, coursesQuery]}>
        {(alerts, courses) => {
          const titleOf = new Map(courses.map((c) => [c._id, c.courseTitle]));
          const columns: Column<EnrollmentAlert>[] = [
            { key: 'person', label: 'Person', render: (row) => <PersonCell imageUrl={row.imageUrl} name={row.name || row.email} /> },
            { key: 'mode', label: 'Emails', render: (row) => MODE_SHORT[row.mode] },
            {
              key: 'courses',
              label: 'About',
              render: (row) =>
                row.mode === 'off'
                  ? '—'
                  : row.courseIds.length
                    ? row.courseIds.map((id) => titleOf.get(id) ?? 'A deleted course').join(', ')
                    : 'Every purchase',
            },
          ];
          const submit = (values: FormValues) => {
            if (!editing) return;
            const mode = String(values.mode) as EnrollmentAlert['mode'];
            const courseIds = String(values.courseIds ?? '').split(',').filter(Boolean);
            save.mutate(
              { userId: editing._id, input: { mode, courseIds } },
              { onSuccess: () => (toast.success('Saved'), setEditing(null)), onError: (error) => toast.error(error.message) }
            );
          };
          return (
            <>
              <CollectionTable
                // Its own page in the address, apart from People with access above.
                pageKey="alertsPage"
                noun="admins"
                columns={columns}
                rows={alerts}
                searchKeys={['name', 'email']}
                filters={[
                  {
                    id: 'mode',
                    label: 'Any setting',
                    options: [
                      { value: 'on', label: 'Getting emails' },
                      { value: 'instant', label: 'Instantly' },
                      { value: 'daily', label: 'Daily summary' },
                      { value: 'off', label: 'Off' },
                    ],
                    test: (row, v) => (v === 'on' ? row.mode !== 'off' : row.mode === v),
                  },
                ]}
                searchPlaceholder="Search name or email…"
                onEdit={setEditing}
                emptyLabel="No admins."
              />
              {editing && (
                <RecordDrawer
                  title={`Enrollment emails for ${editing.name || editing.email}`}
                  fields={[
                    { key: 'mode', label: 'Emails', type: 'select', options: MODES },
                    {
                      key: 'courseIds',
                      label: 'Only these courses (tick none for every purchase, test and live series included; a bundle counts through its courses)',
                      type: 'checklist',
                      options: courses.map((c) => ({ value: c._id, label: c.courseTitle })),
                    },
                  ]}
                  initialValues={{ mode: editing.mode, courseIds: editing.courseIds.join(',') }}
                  onSubmit={submit}
                  onClose={() => setEditing(null)}
                  isSaving={save.isPending}
                />
              )}
            </>
          );
        }}
      </QueryState>
    </section>
  );
}
