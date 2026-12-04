import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Modal } from '@presentation/components/ui/Modal';
import { Input } from '@presentation/components/ui/Input';
import { Button } from '@presentation/components/ui/Button';

interface Props {
  open: boolean;
  quizTitle: string;
  defaultCount?: number;
  maxCount?: number | null;
  submitting?: boolean;
  onClose: () => void;
  onConfirm: (count: number) => Promise<void> | void;
}

export function GenerateQuestionsModal({
  open,
  quizTitle,
  defaultCount = 5,
  maxCount,
  submitting,
  onClose,
  onConfirm,
}: Props) {
  const ceiling = typeof maxCount === 'number' && maxCount > 0 ? Math.min(20, maxCount) : 20;
  const [count, setCount] = useState(Math.min(defaultCount, ceiling));

  useEffect(() => {
    if (!open) return;
    setCount(Math.min(Math.max(1, defaultCount), ceiling));
  }, [open, defaultCount, ceiling]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Générer avec OpenAI"
      description={`Crée des questions pour « ${quizTitle} » à partir du titre, de la catégorie et du thème.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Annuler
          </Button>
          <Button
            variant="gradient"
            leftIcon={<Sparkles className="h-4 w-4" />}
            loading={submitting}
            onClick={() => void onConfirm(count)}
          >
            {`Générer ${count} question${count > 1 ? 's' : ''}`}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Input
          label="Nombre de questions"
          type="number"
          min={1}
          max={ceiling}
          value={count}
          onChange={(event) => {
            const next = Number(event.target.value);
            if (!Number.isFinite(next)) return;
            setCount(Math.min(ceiling, Math.max(1, Math.floor(next))));
          }}
          hint={
            typeof maxCount === 'number'
              ? `Maximum restant pour ce niveau : ${maxCount} (plafond IA : ${ceiling}).`
              : 'Entre 1 et 20 questions par génération.'
          }
        />
        <p className="rounded-[14px] bg-surfaceMuted px-3 py-2 text-xs text-muted">
          Les questions générées sont ajoutées au quiz. Relis-les avant publication : l’IA peut se tromper.
        </p>
      </div>
    </Modal>
  );
}
