import ConnectView from '@/features/assistant/views/ConnectView';

// Claude's sign-in request arrives in the address; it's checked on the server before anything shows.
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const request = Object.fromEntries(Object.entries(await searchParams).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
  return <ConnectView request={request} />;
}
