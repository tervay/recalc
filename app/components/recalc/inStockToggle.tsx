import { Label } from '~/components/ui/label';
import { Switch } from '~/components/ui/switch';
import { useT } from '~/i18n/react';

export function InStockToggle({
  checked,
  onCheckedChange,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  const t = useT();

  return (
    <Label className="cursor-pointer justify-self-end text-xs font-normal text-muted-foreground">
      <Switch size="sm" checked={checked} onCheckedChange={onCheckedChange} />
      {t('In stock only')}
    </Label>
  );
}
