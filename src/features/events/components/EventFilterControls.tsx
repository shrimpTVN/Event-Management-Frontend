import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { SlidersHorizontal, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip } from '@/components/ui/tooltip'
import { EventFilterModal, type EventFilterFormValues } from './EventFilterModal'
import {
  eventFilterOptionsService,
  type EventFilterOptions,
} from '../services/eventFilterOptionsService'
import { eventFilterChipItems, filterIds, removeEventFilter } from '../utils/eventFilters'
import { useFanpageFilterOptions } from '../hooks/useFanpageFilterOptions'

interface FilterProps {
  values: EventFilterFormValues
  onChange: (values: EventFilterFormValues) => void
  options?: EventFilterOptions
}

export function EventFilterButton({
  values,
  onChange,
  options,
  hideFanpageFilter = false,
  hideStatusFilter = false,
  hideTermFilter = false,
  showStudentQuickFilters = false,
  canFilterMySchool = false,
  mySchoolLabel,
  showLabelOnMobile = false,
  className = '',
}: FilterProps & {
  hideFanpageFilter?: boolean
  hideStatusFilter?: boolean
  hideTermFilter?: boolean
  showStudentQuickFilters?: boolean
  canFilterMySchool?: boolean
  mySchoolLabel?: string
  showLabelOnMobile?: boolean
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const queryClient = useQueryClient()
  const count = eventFilterChipItems(values, options).length

  const prefetchOptions = () => {
    if (options) return
    void queryClient.prefetchQuery({
      queryKey: ['event-filter-options'],
      queryFn: () => eventFilterOptionsService.getFilterOptions(),
      staleTime: 5 * 60 * 1000,
    })
  }

  return (
    <>
      <Tooltip content="Bộ lọc sự kiện">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setOpen(true)}
          onMouseEnter={prefetchOptions}
          onFocus={prefetchOptions}
          aria-label="Bộ lọc sự kiện"
          aria-expanded={open}
          aria-haspopup="dialog"
          className={`h-9 shrink-0 gap-1.5 px-2.5 text-xs ${count ? 'border-brand-subtle-foreground/30 bg-brand-subtle text-brand-subtle-foreground hover:bg-brand-subtle/80' : 'border-border/70 text-muted-foreground'} ${className}`}
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          <span className={showLabelOnMobile ? '' : 'hidden sm:inline'}>Bộ lọc</span>
          {count > 0 && (
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-subtle text-brand-subtle-foreground px-1 text-[10px] font-bold">
              {count}
            </span>
          )}
        </Button>
      </Tooltip>
      <EventFilterModal
        isOpen={open}
        onClose={() => setOpen(false)}
        initialValues={values}
        onApply={onChange}
        hideFanpageFilter={hideFanpageFilter}
        hideStatusFilter={hideStatusFilter}
        hideTermFilter={hideTermFilter}
        showStudentQuickFilters={showStudentQuickFilters}
        canFilterMySchool={canFilterMySchool}
        mySchoolLabel={mySchoolLabel}
        options={options}
      />
    </>
  )
}

export function EventFilterChips({
  values,
  onChange,
  options,
  touchFriendly = false,
}: FilterProps & { touchFriendly?: boolean }) {
  const fanpages = useFanpageFilterOptions(
    values.fanpageIds?.length ? values.fanpageIds : filterIds(values.fanpageId),
    options?.fanpages
  )
  const chips = eventFilterChipItems(values, options, fanpages)
  if (!chips.length) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5 px-1" aria-label="Bộ lọc đang áp dụng">
      {chips.map((chip) => (
        <Tooltip content={chip.label} key={chip.id}>
          <Button
            type="button"
            variant="chip"
            size="sm"
            className={`${touchFriendly ? 'h-11' : 'h-8'} max-w-[240px] gap-1.5 rounded-lg border border-brand-subtle-foreground/30 bg-brand-subtle text-brand-subtle-foreground px-2 text-xs font-medium`}
            aria-label={`Bỏ lọc: ${chip.label}`}
            onClick={() => onChange(removeEventFilter(values, chip.key, chip.itemValue, options))}
          >
            <span className="truncate">{chip.label}</span>
            <X className="h-3 w-3 shrink-0" aria-hidden="true" />
          </Button>
        </Tooltip>
      ))}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className={`${touchFriendly ? 'h-11' : 'h-8'} px-2 text-xs font-normal text-muted-foreground`}
        onClick={() => onChange({})}
      >
        {touchFriendly ? 'Xóa lọc' : 'Xóa tất cả'}
      </Button>
    </div>
  )
}
