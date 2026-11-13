// Écrit le thème Tailwind CSS v4 du web à partir des tokens compilés.
import { writeFileSync } from 'node:fs';
import { toTailwindCss } from '../dist/index.js';

writeFileSync(new URL('../dist/theme.css', import.meta.url), toTailwindCss());
