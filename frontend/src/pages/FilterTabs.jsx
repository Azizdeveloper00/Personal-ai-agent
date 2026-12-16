import { Button } from '../components/ui/index.js';

export default function FilterTabs({ label, onChange, options, value }) {
  return (
    <div className="filter-tabs" role="group" aria-label={label}>
      {options.map((option) => (
        <Button
          key={option}
          className={`filter-tabs__button${value === option ? ' filter-tabs__button--active' : ''}`}
          variant="ghost"
          size="sm"
          aria-pressed={value === option}
          onClick={() => onChange(option)}
        >
          {option}
        </Button>
      ))}
    </div>
  );
}
