'use client';

import { useState } from 'react';
import { useScopedEducatorId, type PanelScope } from '@/features/auth/useScopedEducator';
import { useEducators } from '@/features/people/queries/educators';
import QueryState from '@/shared/ui/QueryState';
import VideoLibrary from '@/features/library/components/VideoLibrary';

// Video Library list for either panel: an instructor sees only their own
// libraries; the admin picks whose to view.
export default function LibraryView({ scope }: { scope: PanelScope }) {
  const educatorId = useScopedEducatorId(scope);
  return educatorId ? <VideoLibrary educatorId={educatorId} /> : <AdminLibraryView />;
}

function AdminLibraryView() {
  const educatorsQuery = useEducators();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  return (
    <QueryState queries={[educatorsQuery]}>
      {(educators) => (
        <VideoLibrary educatorId={selectedId ?? educators[0]?._id ?? ''} educators={educators} onEducatorChange={setSelectedId} />
      )}
    </QueryState>
  );
}
