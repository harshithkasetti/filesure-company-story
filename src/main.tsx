import { createRoot } from 'react-dom/client';
import raw from './data/filings.json?raw';
import { loadStory } from './domain/pipeline';
import App from './ui/App';
import './index.css';
const root = document.getElementById('root');
if (root) createRoot(root).render(<App result={loadStory(raw)} />);
