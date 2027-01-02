import { cn } from 'cn';
import { useId } from 'react';
import ChevronDownIcon from '~icons/lucide/chevron-down';

import { buttonVariants } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { Label } from '~/components/ui/label';
import { zBoreSchema, type Bore, type HasStateHook } from '~/lib/types/common';

export default function BoreMultiInput({
  stateHook,
  label = 'Bores',
  testId,
  labelAbove,
}: HasStateHook<Bore[]> & {
  label?: string;
  testId?: string;
  labelAbove?: boolean;
}) {
  const [value, setValue] = stateHook;
  const labelId = useId();
  const valueId = useId();

  // Functional update so rapid successive toggles compose on the latest
  // selection. At least one bore always stays selected: an empty list would
  // match no first-stage parts and leave the user with a blank result.
  const toggle = (bore: Bore, checked: boolean) => {
    setValue((prev) => {
      if (checked) return prev.includes(bore) ? prev : [...prev, bore];
      return prev.length > 1 ? prev.filter((b) => b !== bore) : prev;
    });
  };

  return (
    <div className={labelAbove ? 'flex flex-col' : 'flex flex-row'}>
      <Label
        id={labelId}
        className={
          labelAbove ? 'mb-1 text-xs text-muted-foreground' : 'mr-2 text-nowrap'
        }
      >
        {label}
      </Label>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-labelledby={`${labelId} ${valueId}`}
          data-testid={testId}
          className={cn(
            buttonVariants({ variant: 'outline' }),
            'justify-between font-normal',
            labelAbove ? 'w-full' : 'w-45',
          )}
        >
          <span id={valueId} className="truncate">
            {zBoreSchema.options.filter((b) => value.includes(b)).join(', ')}
          </span>
          <ChevronDownIcon className="size-4 shrink-0 opacity-50" />
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          {zBoreSchema.options.map((bore) => (
            <DropdownMenuCheckboxItem
              key={bore}
              checked={value.includes(bore)}
              onCheckedChange={(checked) => toggle(bore, checked)}
            >
              {bore}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
