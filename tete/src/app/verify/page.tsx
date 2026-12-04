import { VerifyDocView } from './VerifyDocView';

export const dynamic = 'force-dynamic';

export default async function VerifyQueryPage({
  searchParams,
}: {
  searchParams: Promise<{ docId?: string }>;
}) {
  const params = await searchParams;
  return <VerifyDocView docId={params.docId} />;
}
