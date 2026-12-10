import { FiZap } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { useAppDispatch } from "@/store/hooks";
import { resolveSuggestion } from "@/store/thunks";
import type { HabitSuggestion } from "@/types";
import styles from "./HabitCard.module.scss";

/**
 * Adaptation inside the habit card: what the system noticed, the numbers
 * behind it, and two buttons. Nothing changes until the user presses «Применить».
 */
export function HabitSuggestionItem({ suggestion }: { suggestion: HabitSuggestion }) {
  const dispatch = useAppDispatch();

  return (
    <div
      className={styles.suggestion}
      data-testid="habit-suggestion"
      data-suggestion-type={suggestion.type}
    >
      <span className={styles.suggestionIcon} aria-hidden="true">
        <FiZap />
      </span>
      <div className={styles.suggestionBody}>
        <p className={styles.suggestionText}>{suggestion.text}</p>
        <p className={styles.suggestionReason}>{suggestion.reason}</p>
        <div className={styles.suggestionActions}>
          <Button
            size="sm"
            variant="primary"
            onClick={() => dispatch(resolveSuggestion(suggestion, true))}
          >
            Применить
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => dispatch(resolveSuggestion(suggestion, false))}
          >
            Не сейчас
          </Button>
        </div>
      </div>
    </div>
  );
}
