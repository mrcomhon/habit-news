"use client";

import { useState } from "react";
import { FiActivity, FiCheckCircle, FiRss } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { onboardingToggled } from "@/store/uiSlice";
import styles from "./Onboarding.module.scss";

const STEPS = [
  {
    icon: <FiCheckCircle />,
    title: "Отмечайте привычки",
    text: "Жмите «Сделал» или «Пропустил». Система считает серию и процент за 14 дней, ищет время дня, когда у вас получается чаще, и предлагает поменять цель. Применяется только по вашей кнопке.",
  },
  {
    icon: <FiRss />,
    title: "Реагируйте на новости",
    text: "«Открыть» и «Сохранить» повышают вес категории, источника и слов из заголовка, «Не интересно» понижает и скрывает новость. Лента сортируется по весам и свежести, а под каждой карточкой написано, почему она здесь.",
  },
  {
    icon: <FiActivity />,
    title: "Смотрите, что изменилось",
    text: "В панели «Адаптация» видны текущие веса и журнал: какое действие какой вес изменило и насколько. Адаптацию можно сбросить, а всё состояние — выгрузить в JSON и загрузить обратно.",
  },
];

export function Onboarding() {
  const dispatch = useAppDispatch();
  const open = useAppSelector((s) => s.ui.onboardingOpen);
  const [step, setStep] = useState(0);

  const close = () => {
    dispatch(onboardingToggled(false));
    setStep(0);
  };
  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  return (
    <Modal
      open={open}
      onClose={close}
      title="Как это работает"
      subtitle={`Шаг ${step + 1} из ${STEPS.length}`}
      footer={
        <>
          {step > 0 && (
            <Button variant="ghost" onClick={() => setStep(step - 1)}>
              Назад
            </Button>
          )}
          <Button variant="primary" onClick={isLast ? close : () => setStep(step + 1)}>
            {isLast ? "Понятно" : "Далее"}
          </Button>
        </>
      }
    >
      <div className={styles.step}>
        <div className={styles.icon} aria-hidden="true">
          {current.icon}
        </div>
        <h3 className={styles.title}>{current.title}</h3>
        <p className={styles.text}>{current.text}</p>
        <div className={styles.dots} aria-hidden="true">
          {STEPS.map((s, i) => (
            <span key={s.title} className={i === step ? styles.dotActive : styles.dot} />
          ))}
        </div>
      </div>
    </Modal>
  );
}
