import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export function ListPagination({
  page,
  size,
  total,
  sizes,
  noun,
  label,
  disabled,
  onPageChange,
  onSizeChange,
}: {
  page: number
  size: number
  total: number
  sizes: number[]
  noun: string
  label: string
  disabled?: boolean
  onPageChange: (page: number) => void
  onSizeChange: (size: number) => void
}) {
  const pages = Math.max(1, Math.ceil(total / size))
  const first = total ? (page - 1) * size + 1 : 0
  const last = Math.min(page * size, total)
  const numbers = [...new Set([1, page - 1, page, page + 1, pages])]
    .filter((n) => n > 0 && n <= pages)
    .sort((a, b) => a - b)
  return (
    <nav
      aria-label={label}
      className="flex flex-col gap-3 border-t border-border/60 pt-3 text-xs text-muted-foreground sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
    >
      <span aria-live="polite">
        Hiển thị {first}–{last} trong {total} {noun}
      </span>
      <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
        <Select
          value={String(size)}
          onValueChange={(value) => onSizeChange(Number(value))}
          disabled={disabled}
        >
          <SelectTrigger aria-label={`Số ${noun} mỗi trang`} className="h-10 w-32 sm:h-8">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {sizes.map((value) => (
              <SelectItem key={value} value={String(value)}>
                {value} / trang
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {pages > 1 && (
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled || page <= 1}
              onClick={() => onPageChange(page - 1)}
              className="h-10 sm:h-8"
            >
              Trước
            </Button>
            <span className="px-2 sm:hidden">
              Trang {page}/{pages}
            </span>
            <div className="hidden items-center gap-1 sm:flex">
              {numbers.map((number, index) => (
                <span key={number} className="inline-flex items-center gap-1">
                  {index > 0 && number > numbers[index - 1] + 1 && (
                    <span aria-hidden="true" className="px-1">
                      …
                    </span>
                  )}
                  <Button
                    type="button"
                    variant={number === page ? 'default' : 'outline'}
                    size="sm"
                    aria-label={`Trang ${number}`}
                    aria-current={number === page ? 'page' : undefined}
                    disabled={disabled}
                    onClick={() => onPageChange(number)}
                    className="h-8 min-w-8 px-2"
                  >
                    {number}
                  </Button>
                </span>
              ))}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled || page >= pages}
              onClick={() => onPageChange(page + 1)}
              className="h-10 sm:h-8"
            >
              Sau
            </Button>
          </div>
        )}
      </div>
    </nav>
  )
}
