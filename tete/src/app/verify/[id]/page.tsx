import { VerifyDocView } from '../VerifyDocView';

export const dynamic = 'force-dynamic';

export default async function VerifyByIdPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <VerifyDocView docId={id} />;
}
