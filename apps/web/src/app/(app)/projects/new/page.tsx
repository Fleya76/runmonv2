import type { Metadata } from 'next';
import { NewProject } from '@/features/projects';

export const metadata: Metadata = { title: 'Nouveau projet' };

export default function NewProjectPage() {
  return <NewProject />;
}
