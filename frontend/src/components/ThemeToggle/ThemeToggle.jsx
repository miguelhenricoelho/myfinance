import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from '../../contexts/theme/useTheme';
import styles from './ThemeToggle.module.css';

const OPTIONS = [
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'dark', label: 'Escuro', icon: Moon },
  { value: 'auto', label: 'Automático', icon: Monitor },
];

/** Três opções lado a lado; "tone" muda as cores para o menu verde ou para o papel. */
export default function ThemeToggle({ tone = 'paper', showLabels = false }) {
  const { mode, setMode } = useTheme();

  return (
    <div className={`${styles.toggle} ${styles[tone]}`} role="radiogroup" aria-label="Tema">
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={mode === value}
          title={label}
          className={`${styles.option} ${mode === value ? styles.on : ''}`}
          onClick={() => setMode(value)}
        >
          <Icon size={showLabels ? 16 : 15} strokeWidth={1.8} aria-hidden="true" />
          {showLabels ? <span>{label}</span> : <span className="sr-only">{label}</span>}
        </button>
      ))}
    </div>
  );
}
