'use client';

import Link from 'next/link';
import {
  useCreateEducator,
  useCreateTeam,
  useDeleteEducator,
  useDeleteTeam,
  useEducatorTeams,
  useEducators,
  useUpdateEducator,
  useUpdateTeam,
} from '@/features/people/queries/educators';
import QueryState from '@/shared/ui/QueryState';
import PersonCell from '@/shared/data-table/PersonCell';
import type { Column } from '@/shared/data-table/CollectionTable';
import CrudCollection from '@/shared/data-table/CrudCollection';
import type { FieldSchema, FormValues } from '@/shared/data-table/RecordDrawer';
import { optionsFrom } from '@/shared/data-table/FilterBar';
import { assets } from '@/assets/assets';
import { useImageUpload } from '@/features/media';
import type { Educator, EducatorInput, EducatorTeam, EducatorTeamInput } from '@/features/people/types';
import styles from './EducatorsView.module.css';
import { useUndoDelete } from '@/features/bin';

const fieldsFor = (upload: (file: File) => Promise<string>): FieldSchema[] => [
  { key: 'name', label: 'Name', type: 'text', required: true },
  { key: 'imageUrl', label: 'Photo', type: 'image', upload },
  { key: 'bio', label: 'Bio', type: 'textarea' },
  // Their Google account; they then sign in to the educator panel as this profile. Empty: no sign-in.
  { key: 'signInEmail', label: 'Sign-in email (their Google account, for the educator panel; leave empty for none)', type: 'email' },
];

const COLUMNS: Column<Educator>[] = [
  { key: 'name', label: 'Educator', render: (row) => <PersonCell imageUrl={row.imageUrl || assets.default_avatar} name={row.name} /> },
  { key: 'bio', label: 'Bio', render: (row) => row.bio || '—' },
  { key: 'courses', label: 'Courses', render: (row) => row.courseCount },
  { key: 'team', label: 'Team', render: (row) => row.team?.name ?? '—' },
  {
    key: 'account',
    label: 'Panel sign-in',
    render: (row) => (row.account ? `${row.account.email}${row.account.hasSignedIn ? '' : ' (not signed in yet)'}` : 'None'),
  },
  // Their panel as they see it, read only (links in a row don't open the edit drawer).
  { key: 'panel', label: 'Panel', render: (row) => <Link href={`/admin/educators/${row._id}`}>View panel</Link> },
];

// No photo is saved as empty; the generic avatar is shown instead.
const toInput = (values: FormValues): EducatorInput => ({
  name: String(values.name),
  imageUrl: values.imageUrl && values.imageUrl !== assets.default_avatar ? String(values.imageUrl) : '',
  bio: String(values.bio ?? ''),
  signInEmail: String(values.signInEmail ?? '').trim().toLowerCase(),
});

// Teams share their members' uploaded videos and PDFs; an educator is in one team at most.
const teamFieldsFor = (educators: Educator[]): FieldSchema[] => [
  { key: 'name', label: 'Team name (e.g. "Economics team")', type: 'text', required: true },
  {
    key: 'educatorIds',
    label: 'Members (they use each other’s uploads in their courses; someone in another team moves here)',
    type: 'checklist',
    options: educators.map((e) => ({ value: e._id, label: e.team ? `${e.name} (now in ${e.team.name})` : e.name })),
  },
];

const TEAM_COLUMNS: Column<EducatorTeam>[] = [
  { key: 'name', label: 'Team' },
  { key: 'members', label: 'Members', render: (row) => (row.members.length ? row.members.map((m) => m.name).join(', ') : 'No members yet') },
];

const toTeamInput = (values: FormValues): EducatorTeamInput => ({
  name: String(values.name).trim(),
  educatorIds: String(values.educatorIds ?? '').split(',').filter(Boolean),
});

function Teams({ educators }: { educators: Educator[] }) {
  const teamsQuery = useEducatorTeams();
  const createTeam = useCreateTeam();
  const updateTeam = useUpdateTeam();
  const deleteTeam = useDeleteTeam();
  return (
    <section className={styles.teams} aria-labelledby="teams">
      <h2 id="teams" className={styles.heading}>
        Teams
      </h2>
      <p className={styles.lead}>
        Educators in a team can use each other’s uploaded videos and PDFs in their own courses. Only the person who uploaded one can rename or delete it.
      </p>
      <QueryState queries={[teamsQuery]}>
        {(teams) => (
          <CrudCollection
            noun="Team"
            rows={teams}
            columns={TEAM_COLUMNS}
            fields={teamFieldsFor(educators)}
            searchKeys={['name']}
            searchText={(row) => row.members.map((m) => m.name).join(' ')}
            formValues={(row) => (row ? { name: row.name, educatorIds: row.members.map((m) => m._id).join(',') } : { educatorIds: '' })}
            searchPlaceholder="Search team or member…"
            emptyLabel="No teams yet."
            onCreate={(values) => createTeam.mutateAsync(toTeamInput(values))}
            onUpdate={(id, values) => updateTeam.mutateAsync({ id, input: toTeamInput(values) })}
            onDelete={(id) => deleteTeam.mutateAsync(id)}
            deleteText={{
              label: 'Delete',
              title: 'Delete this team?',
              message: 'Its members stop sharing uploads. Every video and PDF stays with the person who uploaded it, and lessons already using a teammate’s video keep it.',
              confirm: 'Delete',
            }}
          />
        )}
      </QueryState>
    </section>
  );
}

export default function EducatorsView() {
  const educatorsQuery = useEducators();
  const createEducator = useCreateEducator();
  const updateEducator = useUpdateEducator();
  const deleteEducator = useDeleteEducator();
  const undoDelete = useUndoDelete();
  const imageUpload = useImageUpload();
  const upload = async (file: File) => (await imageUpload.mutateAsync(file)).url;

  return (
    <QueryState queries={[educatorsQuery]}>
      {(educators) => (
        <>
          <CrudCollection
            noun="Educator"
            rows={educators}
            columns={COLUMNS}
            fields={fieldsFor(upload)}
            searchKeys={['name', 'bio']}
            searchText={(row) => row.account?.email ?? ''}
            formValues={(row) => (row ? { name: row.name, imageUrl: row.imageUrl, bio: row.bio ?? '', signInEmail: row.account?.email ?? '' } : {})}
            filters={[
              {
                id: 'signin',
                label: 'Any sign-in',
                options: [
                  { value: 'yes', label: 'Can sign in' },
                  { value: 'no', label: 'No sign-in' },
                ],
                test: (row, v) => (v === 'yes' ? Boolean(row.account) : !row.account),
              },
              {
                id: 'team',
                label: 'Any team',
                options: [{ value: 'none', label: 'No team' }, ...optionsFrom(educators, (row) => (row.team ? { value: row.team._id, label: row.team.name } : null))],
                test: (row, v) => (v === 'none' ? !row.team : row.team?._id === v),
              },
              {
                id: 'courses',
                label: 'All educators',
                options: [
                  { value: 'yes', label: 'Teaching a course' },
                  { value: 'no', label: 'No courses' },
                ],
                test: (row, v) => (v === 'yes' ? row.courseCount > 0 : row.courseCount === 0),
              },
            ]}
            searchPlaceholder="Search name or bio…"
            emptyLabel="No educators yet."
            onCreate={(values) => createEducator.mutateAsync(toInput(values))}
            onUpdate={(id, values) => updateEducator.mutateAsync({ id, input: toInput(values) })}
            onDelete={(id) => deleteEducator.mutateAsync(id)}
            onDeleted={undoDelete}
            deleteText={{ label: 'Delete', title: 'Delete this educator?', message: 'It moves to the Bin, where you can restore it for 7 days.', confirm: 'Delete' }}
          />
          <Teams educators={educators} />
        </>
      )}
    </QueryState>
  );
}
