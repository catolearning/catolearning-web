import HelpArticleView from '@/features/help/views/HelpArticleView';

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <HelpArticleView slug={slug} />;
}
