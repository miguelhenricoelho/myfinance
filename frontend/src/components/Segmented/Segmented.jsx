import styles from './Segmented.module.css';

/** Botões de escolha única lado a lado (ex.: Todos · Receitas · Despesas). */
export default function Segmented({ options, value, onChange, label, size = 'md' }) {
  return (
    <div className={`${styles.group} ${styles[size]}`} role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          className={`${styles.item} ${value === option.value ? styles.on : ''} ${option.tone ? styles[option.tone] : ''}`}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
