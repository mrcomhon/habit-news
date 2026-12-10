import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Field, fieldClasses } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { SLOT_LABELS, SLOT_ORDER } from "@/lib/labels";
import { habitAdded, habitUpdated, type HabitDraft } from "@/store/habitsSlice";
import { useAppDispatch } from "@/store/hooks";
import { toastShown } from "@/store/uiSlice";
import type { Habit, TimeSlot } from "@/types";
import styles from "./HabitForm.module.scss";
import { formatGoal } from "./habitText";

const ICON_CHOICES = ["🏃", "🤸", "📚", "💧", "🚶", "🧘", "🍎", "😴", "✍️", "🎸", "💻", "🧹", "💊", "🕌", "🌿", "☕"];
const GOAL_CHOICES = [1, 2, 3, 4, 5, 6, 7];
const NAME_MAX = 40;

interface FormErrors {
  name?: string;
  icon?: string;
}

interface HabitFormProps {
  /** Habit to edit, or null to add a new one. */
  habit: Habit | null;
  onClose: () => void;
}

function validate(name: string, icon: string): FormErrors {
  const errors: FormErrors = {};
  if (name === "") errors.name = "Введите название привычки";
  else if (name.length > NAME_MAX) errors.name = `Не длиннее ${NAME_MAX} символов`;
  if (icon === "") errors.icon = "Выберите значок или введите свой";
  return errors;
}

/**
 * Add / edit form in a modal. The parent mounts it only while it is open, so
 * the fields start from the habit's values every time without any effect.
 */
export function HabitForm({ habit, onClose }: HabitFormProps) {
  const dispatch = useAppDispatch();
  const id = useId();
  const nameRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(habit?.name ?? "");
  const [icon, setIcon] = useState(habit?.icon ?? ICON_CHOICES[0]);
  const [targetPerWeek, setTargetPerWeek] = useState(habit?.targetPerWeek ?? 3);
  const [preferredSlot, setPreferredSlot] = useState<TimeSlot>(habit?.preferredSlot ?? "morning");
  const [errors, setErrors] = useState<FormErrors>({});

  // The modal opens in its own effect (children run first), then we move focus to the name.
  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = name.trim();
    const cleanIcon = icon.trim();
    const found = validate(cleanName, cleanIcon);
    setErrors(found);
    if (found.name || found.icon) return;

    const draft: HabitDraft = { name: cleanName, icon: cleanIcon, targetPerWeek, preferredSlot };
    if (habit) {
      dispatch(habitUpdated({ id: habit.id, ...draft }));
      dispatch(toastShown(`Привычка «${cleanName}» обновлена`, "success"));
    } else {
      dispatch(habitAdded(draft));
      dispatch(toastShown(`Привычка «${cleanName}» добавлена`, "success"));
    }
    onClose();
  }

  const formId = `${id}-form`;
  const customIcon = ICON_CHOICES.includes(icon) ? "" : icon;

  return (
    <Modal
      open
      onClose={onClose}
      title={habit ? "Изменить привычку" : "Новая привычка"}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button variant="primary" type="submit" form={formId}>
            {habit ? "Сохранить" : "Добавить"}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate>
        <Field label="Название" htmlFor={`${id}-name`} hint={`${name.trim().length} / ${NAME_MAX}`}>
          <input
            ref={nameRef}
            id={`${id}-name`}
            className={fieldClasses.input}
            value={name}
            maxLength={NAME_MAX}
            placeholder="Например, Бег 3 км"
            autoComplete="off"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? `${id}-name-error` : undefined}
            onChange={(e) => {
              setName(e.target.value);
              setErrors({ ...errors, name: undefined });
            }}
          />
          {errors.name && (
            <p id={`${id}-name-error`} className={styles.error} role="alert">
              {errors.name}
            </p>
          )}
        </Field>

        <fieldset className={styles.group}>
          <legend className={styles.legend}>Значок</legend>
          <div className={styles.icons}>
            {ICON_CHOICES.map((choice) => (
              <Chip
                key={choice}
                active={icon === choice}
                className={styles.iconChip}
                onClick={() => {
                  setIcon(choice);
                  setErrors({ ...errors, icon: undefined });
                }}
              >
                {choice}
              </Chip>
            ))}
          </div>
          <label className={styles.customIcon} htmlFor={`${id}-icon`}>
            <span>Или свой:</span>
            <input
              id={`${id}-icon`}
              className={`${fieldClasses.input} ${styles.customIconInput}`}
              value={customIcon}
              maxLength={8}
              placeholder="🙂"
              autoComplete="off"
              aria-invalid={Boolean(errors.icon)}
              aria-describedby={errors.icon ? `${id}-icon-error` : undefined}
              onChange={(e) => {
                setIcon(e.target.value);
                setErrors({ ...errors, icon: undefined });
              }}
            />
          </label>
          {errors.icon && (
            <p id={`${id}-icon-error`} className={styles.error} role="alert">
              {errors.icon}
            </p>
          )}
        </fieldset>

        <Field label="Цель" htmlFor={`${id}-goal`}>
          <select
            id={`${id}-goal`}
            className={fieldClasses.select}
            value={targetPerWeek}
            onChange={(e) => setTargetPerWeek(Number(e.target.value))}
          >
            {GOAL_CHOICES.map((n) => (
              <option key={n} value={n}>
                {formatGoal(n)}
              </option>
            ))}
          </select>
        </Field>

        <fieldset className={styles.group}>
          <legend className={styles.legend}>Удобное время</legend>
          <div className={styles.slots}>
            {SLOT_ORDER.map((slot) => (
              <Chip key={slot} active={preferredSlot === slot} onClick={() => setPreferredSlot(slot)}>
                {SLOT_LABELS[slot]}
              </Chip>
            ))}
          </div>
          <p className={styles.hint}>
            Если по отметкам окажется, что получается в другое время, появится подсказка.
          </p>
        </fieldset>
      </form>
    </Modal>
  );
}
