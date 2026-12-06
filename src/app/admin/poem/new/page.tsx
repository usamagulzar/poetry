import PoemForm from '../PoemForm';

export default function NewPoemPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">New Poem</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Add a new poem to the collection</p>
      </div>
      <PoemForm />
    </div>
  );
}
