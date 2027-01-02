import { Label } from '~/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import { zBoreSchema, type Bore, type HasStateHook } from '~/lib/types/common';

const BORE_OPTIONS: Bore[] = [
  '8mm',
  '1.125" Round',
  '1/4" Round',
  '1/2" Hex',
  '3/8" Hex',
  'SplineXS',
  'SplineXL',
  'MAXSpline',
  'Falcon',
  'RS775',
  'RS550',
  'BAG',
  'Vortex',
  '5mm Hex',
  'HXL',
  'Custom',
];

export default function BoreInput({
  stateHook,
  label = 'Bore',
  testId,
  labelAbove,
}: HasStateHook<Bore> & {
  label?: string;
  testId?: string;
  labelAbove?: boolean;
}) {
  const [value, setValue] = stateHook;

  return (
    <div className={labelAbove ? 'flex flex-col' : 'flex flex-row'}>
      <Label
        className={
          labelAbove ? 'mb-1 text-xs text-muted-foreground' : 'mr-2 text-nowrap'
        }
      >
        {label}
      </Label>
      <Select
        value={value}
        onValueChange={(val) => {
          const parsed = zBoreSchema.safeParse(val);
          if (parsed.success) setValue(parsed.data);
        }}
      >
        <SelectTrigger
          aria-label={label}
          className={labelAbove ? 'w-full' : 'w-45'}
          data-testid={testId}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {BORE_OPTIONS.map((bore) => (
            <SelectItem key={bore} value={bore}>
              {bore}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
