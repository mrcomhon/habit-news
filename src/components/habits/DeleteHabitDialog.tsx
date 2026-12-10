import { FiTrash2 } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { plural } from "@/lib/format";
import { habitDeleted } from "@/store/habitsSlice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { selectCheckins } from "@/store/selectors";
import { toastShown } from "@/store/uiSlice";
import type { Habit } from "@/types";

interface DeleteHabitDialogProps {
  habit: Habit;
  onClose: () => void;
}

/** Confirmation in our own modal: window.confirm would block the page and the e2e tests. */
export function DeleteHabitDialog({ habit, onClose }: DeleteHabitDialogProps) {
  const dispatch = useAppDispatch();
  const marks = useAppSelector(selectCheckins).filter((c) => c.habitId === habit.id).length;

  function confirmDelete() {
    dispatch(habitDeleted(habit.id));
    dispatch(toastShown(`Привычка «${habit.name}» удалена`, "info"));
    onClose();
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Удалить привычку?"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button variant="danger" icon={<FiTrash2 />} onClick={confirmDelete}>
            Удалить
          </Button>
        </>
      }
    >
      <p>
        {habit.icon} «{habit.name}»
        {marks > 0
          ? ` и ${marks} ${plural(marks, ["отметка", "отметки", "отметок"])} будут удалены.`
          : " будет удалена."}{" "}
        Это нельзя отменить.
      </p>
    </Modal>
  );
}
