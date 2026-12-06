import { notFound } from 'next/navigation';
import { getPoemById } from '@/lib/d1';
import PoemForm from '../PoemForm';

interface Props {
  params: Promise<{ id: string }>;
}

export default async function EditPoemPage({ params }: Props) {
  const { id } = await params;
  const poem = await getPoemById(id);

  if (!poem) notFound();

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Edit Poem</h1>
        <p
          dir="rtl"
          className="text-base text-gray-500 dark:text-gray-400 mt-1"
          style={{ fontFamily: 'var(--font-mehr-nastaliq), serif' }}
        >
          {poem.title}
        </p>
      </div>
      <PoemForm poem={poem} />
    </div>
  );
}
