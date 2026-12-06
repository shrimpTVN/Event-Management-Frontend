import React, { useState, useRef, useMemo, useEffect } from 'react'
import { educationCatalogService } from '@/shared/services/educationCatalogService'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { Switch } from '@/components/ui/switch'
import { MobileDisclosure } from './MobileDisclosure'
import { EventFormDialog } from './EventFormDialog'
import { EventFeedCard } from '@/features/events/components/EventFeedCard'
import type { Event } from '@/features/events/types/event.types'
import './FanpageCreateEventView.css'
import { useAuthStore } from '@/features/auth/store/authStore'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowLeft,
  MapPin,
  Upload,
  Image as ImageIcon,
  Check,
  Plus,
  Trash2,
  Loader2,
  Eye,
} from 'lucide-react'
import { mediaService } from '@/shared'
import { trainingPointsService } from '@/features/training-points/services/trainingPointsService'
import { cn } from '@/shared/utils/cn'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'
import { TimeSelect } from '@/components/ui/time-select'
import {
  SelectPointCategoriesModal,
  type SelectedPointCategory,
} from './SelectPointCategoriesModal'
import {
  SelectSv5tCriteriaModal,
  flattenCriteriaSelection,
  SCOPE_LABELS,
  type SelectedSv5tCriteria,
} from './SelectSv5tCriteriaModal'
import type {
  AdminEvent,
  EventWriteRequest,
  FanpageSummary,
  PointCategoryItem,
  Sv5tCriteriaItem,
} from '../types/fanpageAdmin.types'
import { MOCK_EVENT_TYPES, fanpageAdminService } from '../services/fanpageAdminService'
import {
  validateEventForm,
  localDateTime,
  eventApiErrors,
  type EventFormErrors,
} from '../utils/eventFormValidation'

const EMPTY_CRITERIAS: Sv5tCriteriaItem[] = []

interface FanpageCreateEventViewProps {
  currentFanpage: FanpageSummary
  onBack: () => void
  onSaveEvent: (newEvent: Partial<AdminEvent>, isPublished: boolean) => void
  initialEvent?: AdminEvent | null
}

// Converts an ISO string or any date string to local YYYY-MM-DD
function parseIsoToLocalDate(dateStr?: string | null): string {
  if (!dateStr) return ''
  const trimmed = dateStr.trim()
  if (trimmed.includes('/')) {
    const parts = trimmed.split('/')
    if (parts.length === 3) {
      if (parts[2].length === 4) {
        return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`
      }
      if (parts[0].length === 4) {
        return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`
      }
    }
  }
  const d = new Date(trimmed)
  if (!isNaN(d.getTime())) {
    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }
  return trimmed.split('T')[0] || ''
}

// Converts an ISO string or time string to local HH:mm
function parseIsoToLocalTime(dateStr?: string | null, defaultTime = '08:00'): string {
  if (!dateStr) return defaultTime
  const trimmed = dateStr.trim()
  if (/^\d{2}:\d{2}$/.test(trimmed)) return trimmed
  const d = new Date(trimmed)
  if (!isNaN(d.getTime())) {
    const hours = String(d.getHours()).padStart(2, '0')
    const minutes = String(d.getMinutes()).padStart(2, '0')
    return `${hours}:${minutes}`
  }
  return defaultTime
}

const CAPACITY_PRESETS = [50, 100, 200, 300, 500] as const

function shiftLocalDate(ymd: string, deltaDays: number): string {
  const parts = ymd.split('-').map(Number)
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return ''
  const [year, month, day] = parts
  const d = new Date(year, month - 1, day + deltaDays)
  if (isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function suggestRegistrationClose(
  dateHappenStr: string,
  timeStartStr: string,
  minOpenMs: number
): { date: string; time: string } | null {
  const eventStartMs = localDateTime(dateHappenStr, timeStartStr || '08:00')
  if (!Number.isFinite(eventStartMs)) return null

  const prevDay = shiftLocalDate(dateHappenStr, -1)
  if (prevDay) {
    const prevDayMs = localDateTime(prevDay, '23:59')
    if (Number.isFinite(prevDayMs) && prevDayMs >= minOpenMs && prevDayMs <= eventStartMs) {
      return { date: prevDay, time: '23:59' }
    }
  }

  const twoHoursBeforeMs = eventStartMs - 2 * 60 * 60_000
  const targetMs = twoHoursBeforeMs >= minOpenMs ? twoHoursBeforeMs : eventStartMs
  if (targetMs >= minOpenMs && targetMs <= eventStartMs) {
    const iso = new Date(targetMs).toISOString()
    return { date: parseIsoToLocalDate(iso), time: parseIsoToLocalTime(iso) }
  }
  return null
}

function resolveCurrentPeriod(
  academicYears: Array<{
    id: number
    code: string
    startDate?: string
    endDate?: string
    isActive?: boolean
  }>,
  semesters: Array<{
    id: number
    number: number
    academicYear?: string
    academicYearId?: number
    startDate?: string
    endDate?: string
    status?: string
  }>,
  now = Date.now()
): { academicYearId: number; semesterId: number } | null {
  const today = parseIsoToLocalDate(new Date(now).toISOString())
  const inRange = (start?: string, end?: string) =>
    Boolean(start && end && parseIsoToLocalDate(start) <= today && today <= parseIsoToLocalDate(end))
  const yearIdFor = (s: (typeof semesters)[number]) =>
    s.academicYearId ?? academicYears.find((y) => y.code === s.academicYear)?.id

  const activeSemester =
    semesters.find((s) => s.status === 'ONGOING' || s.status === 'ACTIVE') ??
    semesters.find((s) => inRange(s.startDate, s.endDate))
  if (activeSemester) {
    const yId = yearIdFor(activeSemester)
    if (yId && academicYears.some((y) => y.id === yId)) {
      return { academicYearId: yId, semesterId: activeSemester.id }
    }
  }

  const d = new Date(now)
  const startYear = d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1
  const currentCode = `${startYear}-${startYear + 1}`
  const activeYear =
    academicYears.find((y) => y.isActive) ??
    academicYears.find((y) => inRange(y.startDate, y.endDate)) ??
    academicYears.find((y) => y.code.replace(/\s+/g, '') === currentCode)
  if (!activeYear) return null

  const yearSemesters = semesters
    .filter((s) => yearIdFor(s) === activeYear.id)
    .sort((a, b) => a.number - b.number)
  const pickedSemester =
    yearSemesters.find((s) => s.status === 'ONGOING' || s.status === 'ACTIVE') ??
    yearSemesters.find((s) => inRange(s.startDate, s.endDate)) ??
    yearSemesters[0]

  return { academicYearId: activeYear.id, semesterId: pickedSemester?.id ?? 0 }
}

export const FanpageCreateEventView: React.FC<FanpageCreateEventViewProps> = ({
  currentFanpage,
  onBack,
  onSaveEvent,
  initialEvent,
}) => {
  const isMobile = useMediaQuery('(max-width: 767px)')
  const isEditMode = Boolean(initialEvent)
  const userId = useAuthStore((state) => state.user?.id)
  const openingModeKey = `event-opening-mode:v1:${userId ?? 'anonymous'}:${currentFanpage.id}:`
  const [hasChanges, setHasChanges] = useState(false)
  const [leaveOpen, setLeaveOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [pendingPeriod, setPendingPeriod] = useState<{ year?: number; semester?: number } | null>(
    null
  )
  const initializedEvent = useRef<string | null>(null)
  const criteriaEdited = useRef(false)
  const defaultPeriodApplied = useRef(Boolean(initialEvent))
  const closeEditedManually = useRef(Boolean(initialEvent?.dateClose))
  const formRef = useRef<HTMLDivElement>(null)
  const [showValidation, setShowValidation] = useState(false)
  const [serverErrors, setServerErrors] = useState<EventFormErrors>({})
  const [submitError, setSubmitError] = useState('')
  const [submitAttempt, setSubmitAttempt] = useState(0)
  const [savedEventId, setSavedEventId] = useState<string | null>(initialEvent?.id || null)
  const persistedStatus = useRef(initialEvent?.status || 'DRAFT')
  const persistedDateOpen = useRef(initialEvent?.dateOpen)

  // 1. Thông tin cơ bản & Học kỳ (Schema: name, eventTypeId, semesterId, fanpageId, location)
  const [name, setName] = useState(initialEvent?.name || '')
  const [eventTypeId, setEventTypeId] = useState<number>(initialEvent?.eventTypeId || 1)
  const [semesterId, setSemesterId] = useState<number>(initialEvent?.semesterId || 0)
  const [academicYearId, setAcademicYearId] = useState(0)
  const restoredYear = useRef('')
  const { data: academicYears = [] } = useQuery({
    queryKey: ['academic-years'],
    queryFn: () => trainingPointsService.getAcademicYears(),
  })
  const { data: semesters = [] } = useQuery({
    queryKey: ['semesters'],
    queryFn: () => trainingPointsService.getSemesters(),
  })
  const yearIdForSemester = (semester: (typeof semesters)[number]) =>
    semester.academicYearId ?? academicYears.find((year) => year.code === semester.academicYear)?.id
  const availableSemesters = semesters
    .filter((semester) => yearIdForSemester(semester) === academicYearId)
    .sort((a, b) => a.number - b.number)
  const selectedAcademicYear = academicYears.find((year) => year.id === academicYearId)
  useEffect(() => {
    if (!initialEvent) {
      restoredYear.current = ''
      return
    }
    const key = `${initialEvent.id}:${initialEvent.semesterId}`
    if (restoredYear.current === key) return
    const semester = semesters.find((item) => item.id === initialEvent.semesterId)
    const yearId =
      semester &&
      (semester.academicYearId ??
        academicYears.find((year) => year.code === semester.academicYear)?.id)
    if (yearId && academicYears.some((year) => year.id === yearId)) {
      setAcademicYearId(yearId)
      restoredYear.current = key
    }
  }, [initialEvent, semesters, academicYears])
  useEffect(() => {
    if (
      initialEvent ||
      defaultPeriodApplied.current ||
      academicYearId !== 0 ||
      semesterId !== 0 ||
      academicYears.length === 0
    ) {
      return
    }
    const resolved = resolveCurrentPeriod(academicYears, semesters)
    if (!resolved) return
    defaultPeriodApplied.current = true
    setAcademicYearId(resolved.academicYearId)
    if (resolved.semesterId) setSemesterId(resolved.semesterId)
  }, [initialEvent, academicYears, semesters, academicYearId, semesterId])
  const [location, setLocation] = useState(initialEvent?.location || '')

  // 2. Thời gian tổ chức & Thời gian mở/đóng đăng ký (Schema: dateHappen, dateOpen, dateClose)
  const [dateHappen, setDateHappen] = useState(
    parseIsoToLocalDate(initialEvent?.dateStart || initialEvent?.dateHappen)
  )
  const [timeStart, setTimeStart] = useState(
    parseIsoToLocalTime(initialEvent?.timeStart || initialEvent?.dateHappen, '08:00')
  )
  const [dateOpen, setDateOpen] = useState(() =>
    parseIsoToLocalDate(initialEvent?.dateOpen || new Date(Date.now() + 5 * 60_000).toISOString())
  )
  const [timeOpen, setTimeOpen] = useState(() =>
    parseIsoToLocalTime(initialEvent?.dateOpen || new Date(Date.now() + 5 * 60_000).toISOString())
  )
  const [dateClose, setDateClose] = useState(parseIsoToLocalDate(initialEvent?.dateClose))
  const [timeClose, setTimeClose] = useState(parseIsoToLocalTime(initialEvent?.dateClose, '23:59'))
  const [relativeOpen, setRelativeOpen] = useState(!initialEvent)
  const openingValues = (now = Date.now()) => {
    const automaticTime = now + 5 * 60_000
    const next = new Date(automaticTime).toISOString()
    return relativeOpen
      ? { date: parseIsoToLocalDate(next), time: parseIsoToLocalTime(next), automaticTime }
      : { date: dateOpen, time: timeOpen }
  }

  // 3. Quy mô & Hình thức đăng ký (Schema: capacity, maleQuantity, femaleQuantity, genderConstraint)
  const [capacity, setCapacity] = useState<number | ''>(
    initialEvent && initialEvent.capacity ? initialEvent.capacity : ''
  )
  const [maleQuantity, setMaleQuantity] = useState<number | ''>(
    initialEvent && initialEvent.maleQuantity !== undefined ? initialEvent.maleQuantity : ''
  )
  const [femaleQuantity, setFemaleQuantity] = useState<number | ''>(
    initialEvent && initialEvent.femaleQuantity !== undefined ? initialEvent.femaleQuantity : ''
  )
  const [genderConstraint, setGenderConstraint] = useState(initialEvent?.genderConstraint ?? false)
  const [schoolId, setSchoolId] = useState<number | null>(initialEvent?.schoolId ?? null)
  const { data: schools = [], isError: schoolsError } = useQuery({
    queryKey: ['education-schools'],
    queryFn: () => educationCatalogService.getSchools(),
  })
  const [attendanceMethod, setAttendanceMethod] = useState<'MANUAL' | 'STUDENT_PROOF'>(
    initialEvent?.allowSelfCheck === false ? 'MANUAL' : 'STUDENT_PROOF'
  )

  // 5. Quyền lợi sinh viên - Phân cấp Điểm rèn luyện & Tiêu chí SV5T
  const { data: pointCategories = [] } = useQuery<PointCategoryItem[]>({
    queryKey: ['pointCategories', semesterId],
    queryFn: () => fanpageAdminService.getPointCategories(semesterId),
    enabled: semesterId > 0,
  })

  const { data: sv5tCriterias = EMPTY_CRITERIAS } = useQuery<Sv5tCriteriaItem[]>({
    queryKey: ['sv5tCriterias'],
    queryFn: () => fanpageAdminService.getSv5tCriterias(),
  })

  // Lấy danh sách loại sự kiện thực tế từ Backend API
  const {
    data: eventTypeList = [],
    isLoading: isLoadingEventTypes,
    isError: isEventTypesError,
  } = useQuery({
    queryKey: ['admin-event-types'],
    queryFn: () => fanpageAdminService.getEventTypes(),
  })
  const EVENT_TYPE_COLLAPSED_LIMIT = 12
  const [showAllEventTypes, setShowAllEventTypes] = useState(false)

  const selectedEventTypeObj = useMemo(() => {
    return eventTypeList.find((t) => t.id === eventTypeId)
  }, [eventTypeList, eventTypeId])

  const hasMoreEventTypes = eventTypeList.length > EVENT_TYPE_COLLAPSED_LIMIT

  const visibleEventTypes = useMemo(() => {
    if (showAllEventTypes || !hasMoreEventTypes) return eventTypeList
    const initial = eventTypeList.slice(0, EVENT_TYPE_COLLAPSED_LIMIT)
    if (selectedEventTypeObj && !initial.some((t) => t.id === selectedEventTypeObj.id)) {
      return [...initial, selectedEventTypeObj]
    }
    return initial
  }, [eventTypeList, showAllEventTypes, hasMoreEventTypes, selectedEventTypeObj])

  const hiddenEventTypeCount = Math.max(0, eventTypeList.length - visibleEventTypes.length)

  // Modal và danh sách mục Điểm rèn luyện đã chọn (hỗ trợ chọn nhiều mục)
  const [isPointModalOpen, setIsPointModalOpen] = useState(false)
  const [selectedPointCategories, setSelectedPointCategories] = useState<SelectedPointCategory[]>(
    () => {
      if (initialEvent?.eventPoints && initialEvent.eventPoints.length > 0) {
        return initialEvent.eventPoints
      }
      if (initialEvent?.trainingPointCategoryId) {
        return [
          {
            pointCategoryId: initialEvent.trainingPointCategoryId,
            pointCategoryName: initialEvent.trainingPointCategoryName || 'Điểm rèn luyện',
            pointCategoryCode: initialEvent.trainingPointCategoryCode,
            point: initialEvent.trainingPoints || 5,
          },
        ]
      }
      return []
    }
  )

  const totalTrainingPoints = useMemo(() => {
    return selectedPointCategories.reduce((sum, item) => sum + (item.point || 0), 0)
  }, [selectedPointCategories])

  // Tiêu chuẩn & Tiêu chí Sinh viên 5 Tốt
  const [selectedSv5tCriteria, setSelectedSv5tCriteria] = useState<SelectedSv5tCriteria[]>([])
  const [isSv5tModalOpen, setIsSv5tModalOpen] = useState(false)
  // 6. Nội dung & Poster (Schema: description, bannerUrl)
  const [description, setDescription] = useState(initialEvent?.description || '')
  const [isExpandedDesc, setIsExpandedDesc] = useState(false)
  const [bannerPreview, setBannerPreview] = useState(initialEvent?.bannerUrl || '')
  const [bannerFile, setBannerFile] = useState<File | null>(null)
  const [isUploadingImage, setIsUploadingImage] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  useEffect(
    () => () => {
      if (bannerPreview.startsWith('blob:')) URL.revokeObjectURL(bannerPreview)
    },
    [bannerPreview]
  )

  useEffect(() => {
    if (!hasChanges && !isSubmitting) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [hasChanges, isSubmitting])

  const requestBack = () => {
    if (isSubmitting || isUploadingImage) return
    if (hasChanges) setLeaveOpen(true)
    else onBack()
  }
  const changePeriod = (next: { year?: number; semester?: number }) => {
    if (selectedPointCategories.length) {
      setPendingPeriod(next)
      return
    }
    applyPeriod(next)
  }
  const applyPeriod = (next: { year?: number; semester?: number }) => {
    setHasChanges(true)
    defaultPeriodApplied.current = true
    if (next.year !== undefined) {
      setAcademicYearId(next.year)
      setSemesterId(0)
      if (initialEvent) restoredYear.current = `${initialEvent.id}:${initialEvent.semesterId}`
    } else if (next.semester !== undefined) setSemesterId(next.semester)
    setSelectedPointCategories([])
    setPendingPeriod(null)
  }

  const validateCurrentForm = (now = Date.now()) => {
    const opening = openingValues(now)
    const result = validateEventForm(
      {
        name,
        description,
        location,
        semesterId,
        eventTypeId,
        capacity,
        genderConstraint,
        maleQuantity,
        femaleQuantity,
        dateHappen,
        timeStart,
        dateOpen: opening.date,
        timeOpen: opening.time,
        dateClose,
        timeClose,
        hasBanner: Boolean(bannerPreview || bannerFile),
      },
      availableSemesters.map((item) => item.id),
      eventTypeList.map((item) => item.id),
      { previousDateOpen: persistedDateOpen.current, now, automaticOpenTime: opening.automaticTime }
    )
    if (!selectedAcademicYear) result.academicYearId = 'Vui lòng chọn năm học.'
    return result
  }
  const validationErrors = validateCurrentForm()
  const errors: EventFormErrors = {
    ...(showValidation ? validationErrors : {}),
    ...(dateClose && validationErrors.dateClose ? { dateClose: validationErrors.dateClose } : {}),
    ...serverErrors,
  }
  const errorProps = (field: string) => ({
    'aria-invalid': Boolean(errors[field]),
    'aria-describedby': errors[field] ? `event-error-${field}` : undefined,
  })
  const fieldError = (field: string) =>
    errors[field] ? (
      <p id={`event-error-${field}`} role="alert" className="text-xs text-destructive">
        {errors[field]}
      </p>
    ) : null
  const opening = openingValues()
  const earliestClose = localDateTime(opening.date, opening.time)
  const minCloseDate = Number.isFinite(earliestClose)
    ? parseIsoToLocalDate(new Date(earliestClose).toISOString())
    : undefined
  const minCloseTime =
    dateClose === minCloseDate && Number.isFinite(earliestClose)
      ? parseIsoToLocalTime(new Date(earliestClose).toISOString())
      : undefined

  useEffect(() => {
    setServerErrors({})
    setSubmitError('')
  }, [
    name,
    description,
    location,
    semesterId,
    academicYearId,
    eventTypeId,
    capacity,
    maleQuantity,
    femaleQuantity,
    dateHappen,
    timeStart,
    dateOpen,
    timeOpen,
    dateClose,
    timeClose,
    attendanceMethod,
    relativeOpen,
    genderConstraint,
    schoolId,
    selectedPointCategories,
    selectedSv5tCriteria,
  ])
  useEffect(() => {
    if (!submitAttempt) return
    formRef.current?.querySelectorAll('[aria-invalid="true"]').forEach((field) => {
      let disclosure = field.closest('details')
      while (disclosure) {
        disclosure.open = true
        disclosure = disclosure.parentElement?.closest('details') ?? null
      }
    })
    const firstInvalid = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')
    const target =
      firstInvalid || formRef.current?.querySelector<HTMLElement>('[data-submit-error]')
    target?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
    firstInvalid?.focus()
  }, [submitAttempt])

  // Đồng bộ lại toàn bộ Form khi initialEvent thay đổi (chuyển đổi giữa Tạo mới và Chỉnh sửa)
  useEffect(() => {
    const identity = initialEvent?.id ?? 'new'
    if (initializedEvent.current === identity) return
    initializedEvent.current = identity
    setHasChanges(false)
    let automaticDraft = false
    if (initialEvent?.status === 'DRAFT') {
      try {
        automaticDraft = localStorage.getItem(openingModeKey + initialEvent.id) === 'automatic'
      } catch {
        // The saved timestamp is still available when browser storage is unavailable.
      }
    }
    setRelativeOpen(!initialEvent || automaticDraft)
    setShowValidation(false)
    setServerErrors({})
    setSubmitError('')
    setSavedEventId(initialEvent?.id || null)
    persistedStatus.current = initialEvent?.status || 'DRAFT'
    persistedDateOpen.current = initialEvent?.dateOpen
    defaultPeriodApplied.current = Boolean(initialEvent)
    closeEditedManually.current = Boolean(initialEvent?.dateClose)
    if (initialEvent) {
      setName(initialEvent.name || '')
      setEventTypeId(initialEvent.eventTypeId || 1)
      setSemesterId(initialEvent.semesterId || 0)
      setLocation(initialEvent.location || '')
      setDateHappen(parseIsoToLocalDate(initialEvent.dateStart || initialEvent.dateHappen))
      setTimeStart(parseIsoToLocalTime(initialEvent.timeStart || initialEvent.dateHappen, '08:00'))
      setDateOpen(parseIsoToLocalDate(initialEvent.dateOpen))
      setTimeOpen(parseIsoToLocalTime(initialEvent.dateOpen, '07:00'))
      setDateClose(parseIsoToLocalDate(initialEvent.dateClose))
      setTimeClose(parseIsoToLocalTime(initialEvent.dateClose, '23:59'))
      setCapacity(initialEvent.capacity || '')
      setMaleQuantity(initialEvent.maleQuantity !== undefined ? initialEvent.maleQuantity : '')
      setFemaleQuantity(
        initialEvent.femaleQuantity !== undefined ? initialEvent.femaleQuantity : ''
      )
      setAttendanceMethod(initialEvent.allowSelfCheck === false ? 'MANUAL' : 'STUDENT_PROOF')
      setGenderConstraint(initialEvent.genderConstraint ?? false)
      setSchoolId(initialEvent.schoolId ?? null)
      if (initialEvent.eventPoints && initialEvent.eventPoints.length > 0) {
        setSelectedPointCategories(initialEvent.eventPoints)
      } else if (initialEvent.trainingPointCategoryId) {
        setSelectedPointCategories([
          {
            pointCategoryId: initialEvent.trainingPointCategoryId,
            pointCategoryName: initialEvent.trainingPointCategoryName || 'Điểm rèn luyện',
            pointCategoryCode: initialEvent.trainingPointCategoryCode,
            point: initialEvent.trainingPoints || 5,
          },
        ])
      } else {
        setSelectedPointCategories([])
      }
      setDescription(initialEvent.description || '')
      setBannerPreview(initialEvent.bannerUrl || '')
      setBannerFile(null)
    } else {
      // Khởi tạo trạng thái trống khi Tạo sự kiện mới
      setName('')
      setEventTypeId(1)
      setSemesterId(0)
      setAcademicYearId(0)
      setLocation('')
      setDateHappen('')
      setTimeStart('08:00')
      const now = new Date(Date.now() + 5 * 60_000).toISOString()
      setDateOpen(parseIsoToLocalDate(now))
      setTimeOpen(parseIsoToLocalTime(now))
      setDateClose('')
      setTimeClose('23:59')
      setCapacity('')
      setMaleQuantity('')
      setFemaleQuantity('')
      setAttendanceMethod('STUDENT_PROOF')
      setGenderConstraint(false)
      setSchoolId(null)
      setSelectedPointCategories([])
      setSelectedSv5tCriteria([])
      setDescription('')
      setBannerPreview('')
      setBannerFile(null)
    }
  }, [initialEvent, openingModeKey])

  // Tự động khôi phục Tiêu chí SV5T khi chỉnh sửa
  useEffect(() => {
    if (!initialEvent || criteriaEdited.current) return
    const id = initialEvent.sv5tCriteriaId ?? initialEvent.sv5tCriteriaIds?.[0]
    const ids = id ? [id] : []
    const leaves = flattenCriteriaSelection(sv5tCriterias)
    setSelectedSv5tCriteria(
      ids.map(
        (id) =>
          leaves.find((leaf) => leaf.id === id) || {
            id,
            name: initialEvent.sv5tCriteriaName || `Tiêu chí #${id}`,
          }
      )
    )
  }, [initialEvent, sv5tCriterias])

  // Xử lý tải ảnh poster thật từ thiết bị kèm Live Preview trực tiếp
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) {
      if (
        !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
        !/\.(png|jpe?g|webp)$/i.test(file.name)
      ) {
        setServerErrors((current) => ({ ...current, bannerUrl: 'Chọn ảnh PNG, JPG hoặc WEBP.' }))
        return
      }
      if (file.size === 0 || file.size > 10 * 1024 * 1024) {
        setServerErrors((current) => ({
          ...current,
          bannerUrl: 'Chọn ảnh có dung lượng lớn hơn 0 và tối đa 10 MB.',
        }))
        return
      }
      setHasChanges(true)
      setServerErrors({})
      setSubmitError('')
      setBannerFile(file)
      const previewUrl = URL.createObjectURL(file)
      setBannerPreview(previewUrl)
    }
  }

  // Xử lý submit form
  const handleSubmit = async (isPublished: boolean) => {
    if (isSubmitting) return
    setShowValidation(true)
    setServerErrors({})
    setSubmitError('')
    setSubmitAttempt((current) => current + 1)
    // Validate at submission time, including when the form was left open.
    const currentErrors = validateCurrentForm()
    if (Object.keys(currentErrors).length) {
      setServerErrors(currentErrors)
      if (!isPublished)
        setSubmitError(
          'Bản nháp trên hệ thống cần đầy đủ thông tin. Vui lòng bổ sung các trường còn thiếu.'
        )
      return
    }
    const safeCapacity = Number(capacity)
    const safeMaleQuantity = genderConstraint ? Number(maleQuantity) : 0
    const safeFemaleQuantity = genderConstraint ? Number(femaleQuantity) : 0
    const formatToInstantIso = (date: string, time: string) =>
      new Date(localDateTime(date, time)).toISOString()

    setIsSubmitting(true)

    let finalBannerUrl = bannerPreview
    if (bannerFile) {
      setIsUploadingImage(true)
      try {
        finalBannerUrl = await mediaService.uploadImage(bannerFile, 'EVENT')
        setBannerPreview(finalBannerUrl)
        setBannerFile(null)
      } catch (uploadErr: any) {
        console.error('Lỗi upload ảnh poster lên Cloudinary:', uploadErr)
        setServerErrors({
          bannerUrl: uploadErr?.message || 'Không thể tải ảnh bìa. Vui lòng thử lại.',
        })
        setSubmitAttempt((current) => current + 1)
        setIsSubmitting(false)
        setIsUploadingImage(false)
        return
      } finally {
        setIsUploadingImage(false)
      }
    }

    // Compute the relative opening after the image upload, so a long upload cannot expire it.
    const submitTime = Date.now()
    const opening = openingValues(submitTime)
    const dateOpenIso =
      opening.automaticTime !== undefined
        ? new Date(opening.automaticTime).toISOString()
        : formatToInstantIso(opening.date, opening.time)
    const dateCloseIso = formatToInstantIso(dateClose, timeClose)
    const dateHappenIso = formatToInstantIso(dateHappen, timeStart)
    const activeSv5tId = selectedSv5tCriteria[0]?.id
    const activeSv5tName = selectedSv5tCriteria.map((item) => item.name).join('; ')
    const selectedEventType =
      selectedEventTypeObj || MOCK_EVENT_TYPES.find((t) => t.id === eventTypeId)
    const selectedSemester = semesters.find((s) => s.id === semesterId)

    const effectiveDescription = description.trim()

    const eventPayload: Partial<AdminEvent> = {
      id: savedEventId || `evt-${Date.now()}`,
      code: initialEvent ? initialEvent.code : `EVT-${Math.floor(1000 + Math.random() * 9000)}`,
      name: name.trim(),
      description: effectiveDescription,
      eventTypeId: Number(eventTypeId || 1),
      eventTypeName: selectedEventType?.name || 'Học thuật · Công nghệ',
      semesterId: Number(semesterId || 1),
      semesterName: selectedSemester
        ? `Học kỳ ${selectedSemester.number} · ${selectedSemester.academicYear || selectedAcademicYear?.code || ''}`
        : undefined,
      fanpageId: currentFanpage?.id || '1',
      organizerName: currentFanpage?.name || 'Đoàn Trường CNTT & TT',
      dateStart: dateHappen,
      dateHappen: dateHappenIso,
      timeStart,
      dateOpen: dateOpenIso,
      dateClose: dateCloseIso,
      location: location.trim(),
      capacity: safeCapacity,
      maleQuantity: safeMaleQuantity,
      femaleQuantity: safeFemaleQuantity,
      genderConstraint,
      schoolId,
      registeredCount: initialEvent ? initialEvent.registeredCount : 0,
      checkedInCount: initialEvent ? initialEvent.checkedInCount : 0,
      status: isPublished ? 'PUBLISHED' : 'DRAFT',
      bannerUrl: finalBannerUrl,
      allowSelfCheck: attendanceMethod === 'STUDENT_PROOF',
      attendanceMethod,
      trainingPointCategoryId: selectedPointCategories[0]?.pointCategoryId,
      trainingPointCategoryName: selectedPointCategories.map((c) => c.pointCategoryName).join('; '),
      trainingPointCategoryCode: selectedPointCategories
        .map((c) => c.pointCategoryCode)
        .filter(Boolean)
        .join(', '),
      trainingPoints: totalTrainingPoints,
      eventPoints: selectedPointCategories,
      sv5tCriteriaId: activeSv5tId,
      sv5tCriteriaIds: selectedSv5tCriteria.map((item) => item.id),
      sv5tCriteriaName: activeSv5tName,
      createdAt: initialEvent ? initialEvent.createdAt : new Date().toISOString(),
    }

    const requestPayload: EventWriteRequest = {
      name: name.trim(),
      description: description.trim(),
      location: location.trim(),
      dateHappen: dateHappenIso,
      dateOpen: dateOpenIso,
      dateClose: dateCloseIso,
      capacity: safeCapacity,
      maleQuantity: safeMaleQuantity,
      femaleQuantity: safeFemaleQuantity,
      genderConstraint,
      schoolId,
      bannerUrl: finalBannerUrl,
      allowSelfCheck: attendanceMethod === 'STUDENT_PROOF',
      eventTypeId: Number(eventTypeId),
      semesterId: Number(semesterId),
      criteriaId: activeSv5tId ?? null,
      eventPoints: selectedPointCategories.map((item) => ({
        pointCategoryId: Number(item.pointCategoryId),
        point: Number(item.point),
      })),
    }
    let eventId = savedEventId
    let publishing = false
    try {
      const latestErrors = validateCurrentForm(submitTime)
      if (latestErrors.dateOpen || latestErrors.dateClose) {
        setServerErrors({
          ...(latestErrors.dateOpen ? { dateOpen: latestErrors.dateOpen } : {}),
          ...(latestErrors.dateClose ? { dateClose: latestErrors.dateClose } : {}),
        })
        setSubmitAttempt((current) => current + 1)
        return
      }
      if (eventId) await fanpageAdminService.updateAdminEvent(eventId, requestPayload)
      else {
        const created = await fanpageAdminService.createAdminEvent({
          ...requestPayload,
          fanpageId: Number(currentFanpage.id),
        })
        const createdId = typeof created === 'object' ? created?.id : created
        if (!createdId) throw new Error('Máy chủ chưa trả về mã sự kiện vừa tạo.')
        eventId = String(createdId)
        setSavedEventId(eventId)
        persistedStatus.current = 'DRAFT'
      }
      persistedDateOpen.current = dateOpenIso
      const targetStatus = isPublished ? 'PUBLISHED' : 'DRAFT'
      if (persistedStatus.current !== targetStatus) {
        publishing = true
        await fanpageAdminService.changeEventStatus(eventId, targetStatus)
        persistedStatus.current = targetStatus
      }
      try {
        if (!isPublished && relativeOpen)
          localStorage.setItem(openingModeKey + eventId, 'automatic')
        else localStorage.removeItem(openingModeKey + eventId)
      } catch {
        // The event itself was already saved on the server.
      }
      setHasChanges(false)
      onSaveEvent({ ...eventPayload, id: eventId, status: targetStatus }, isPublished)
    } catch (error) {
      const result = eventApiErrors(error)
      setServerErrors(result.fields)
      if (!Object.keys(result.fields).length) {
        setSubmitError(
          publishing
            ? `Đã lưu sự kiện nhưng chưa ${isPublished ? 'xuất bản' : 'chuyển về bản nháp'} được. ${result.message}`
            : result.message
        )
      }
      setSubmitAttempt((current) => current + 1)
    } finally {
      setIsSubmitting(false)
    }
  }

  const schoolField = (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="event-school">Đối tượng đăng ký</Label>
      <Select
        value={schoolId == null ? 'ALL' : String(schoolId)}
        onValueChange={(value) => {
          setHasChanges(true)
          setSchoolId(value === 'ALL' ? null : Number(value))
        }}
      >
        <SelectTrigger id="event-school" {...errorProps('schoolId')}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">Tất cả khoa/trường</SelectItem>
          {schoolId != null && !schools.some((school) => school.id === schoolId) && (
            <SelectItem value={String(schoolId)}>
              {initialEvent?.schoolName || 'Khoa/trường đã lưu'}
            </SelectItem>
          )}
          {schools.map((school) => (
            <SelectItem key={school.id} value={String(school.id)}>
              {school.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {schoolsError && (
        <p role="status" className="text-xs text-destructive">
          Không tải được danh sách khoa/trường.
        </p>
      )}
      {fieldError('schoolId')}
    </div>
  )

  const previewStart = localDateTime(dateHappen, timeStart)
  const previewClose = localDateTime(dateClose, timeClose)
  const previewEvent: Event = {
    id: 'event-preview',
    organizerId: currentFanpage.id,
    organizerName: currentFanpage.name,
    organizerFullName: currentFanpage.fullName,
    organizerAvatarUrl: currentFanpage.avatarUrl,
    timeAgo: 'Vừa xong',
    title: name.trim() || 'Chưa nhập tên sự kiện',
    description: description.trim(),
    bannerUrl: bannerPreview || currentFanpage.avatarUrl || undefined,
    startTime: Number.isFinite(previewStart) ? new Date(previewStart).toISOString() : '',
    endTime: '',
    dateClose: Number.isFinite(previewClose) ? new Date(previewClose).toISOString() : undefined,
    location: { type: 'OFFLINE', address: location.trim() || 'Chưa nhập địa điểm' },
    capacity: Number(capacity) || 0,
    registeredCount: initialEvent?.registeredCount ?? 0,
    registeredMaleCount: initialEvent?.registeredMaleCount,
    registeredFemaleCount: initialEvent?.registeredFemaleCount,
    genderConstraint,
    maleQuantity: maleQuantity === '' ? undefined : Number(maleQuantity),
    femaleQuantity: femaleQuantity === '' ? undefined : Number(femaleQuantity),
    quotaText: 'Chưa đặt số chỗ',
    category: 'OTHER',
    status: 'PUBLISHED',
    eventTypeName: selectedEventTypeObj?.name || initialEvent?.eventTypeName,
    eventPoints: selectedPointCategories,
    criteriaId: selectedSv5tCriteria[0]?.id,
    criteriaName: selectedSv5tCriteria[0]?.name,
    price: 0,
    isModerationRequired: false,
    createdAt: '',
    updatedAt: '',
  }

  const preventPreviewAction = (event: React.MouseEvent) => {
    if ((event.target as HTMLElement | null)?.closest('[data-preview-upload-control]')) {
      return
    }
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <div
      ref={formRef}
      onChangeCapture={(event) => {
        const target = event.target as HTMLElement
        if (target.id.startsWith('event-')) setHasChanges(true)
      }}
      className="event-create w-full flex flex-col gap-4 text-left animate-in fade-in duration-200 [&_[aria-invalid=true]]:border-destructive"
    >
      {/* 1. Header & Actions Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-border">
        <div>
          <p className="hidden md:flex text-xs font-semibold text-muted-foreground items-center gap-1.5">
            <button
              type="button"
              onClick={requestBack}
              className="hover:text-primary transition-colors cursor-pointer"
            >
              Quản trị fanpage
            </button>
            <span>/</span>
            <button
              type="button"
              onClick={requestBack}
              className="hover:text-primary transition-colors cursor-pointer"
            >
              Sự kiện
            </button>
            <span>/</span>
            <span className="text-primary font-bold">
              {isEditMode ? 'Chỉnh sửa sự kiện' : 'Tạo sự kiện mới'}
            </span>
          </p>
          <div className="flex items-center gap-2 mt-1.5">
            <Button
              type="button"
              onClick={requestBack}
              variant="ghost"
              size="icon"
              aria-label="Quay lại danh sách sự kiện"
              className="h-11 w-11 shrink-0 md:hidden"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h1 className="font-k2d font-bold text-2xl text-foreground">
              {isEditMode ? 'Chỉnh sửa sự kiện' : 'Tạo sự kiện mới'}
            </h1>
          </div>
          <p className="hidden md:block text-xs text-muted-foreground mt-0.5">
            {isEditMode
              ? `Cập nhật thông tin chi tiết và quyền lợi sinh viên tham gia sự kiện (${initialEvent?.name}).`
              : 'Thiết lập đầy đủ thông tin tổ chức, thời gian đăng ký và quyền lợi rèn luyện cho sinh viên.'}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          className="event-create-preview-trigger h-10 shrink-0 self-start gap-2"
          onClick={() => setPreviewOpen(true)}
          disabled={isSubmitting}
        >
          <Eye className="h-4 w-4" />
          Xem trước
        </Button>
      </div>

      {submitError && (
        <p
          role="alert"
          data-submit-error
          className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
        >
          {submitError}
        </p>
      )}
      {fieldError('fanpageId')}
      {/* 2. Form Fields Container (Lưới 2 cột cân xứng chuẩn AGENTS.md) */}
      <fieldset
        disabled={isSubmitting || isUploadingImage}
        className="event-create-fields min-w-0 flex flex-col gap-6"
      >
        <div className="p-5 sm:p-6 rounded-xl bg-white dark:bg-card border border-border flex flex-col gap-4 shadow-2xs">
          <div className="border-b border-border pb-3">
            <h3 className="font-semibold text-base text-foreground font-heading">
              Thông tin sự kiện
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Tên sự kiện (chiếm 2 cột) */}
            <div className="md:col-span-2 flex flex-col gap-1.5">
              <Label htmlFor="event-name">
                Tên sự kiện <span className="text-destructive">*</span>
              </Label>
              <Input
                id="event-name"
                {...errorProps('name')}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ví dụ: Ngày hội việc làm CNTT 2026..."
              />
              {fieldError('name')}
            </div>

            {/* Loại sự kiện (Chip / Pill chọn 1 chạm, đồng bộ CSDL thật) */}
            <div className="md:col-span-2 flex flex-col gap-2">
              <Label id="event-type-label">
                Loại sự kiện <span className="text-destructive">*</span>
              </Label>

              {isLoadingEventTypes && eventTypeList.length === 0 ? (
                <div className="flex flex-wrap gap-2" aria-busy="true">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <div key={idx} className="h-9 w-24 rounded-full bg-muted/70 animate-pulse" />
                  ))}
                </div>
              ) : eventTypeList.length === 0 ? (
                <div
                  id="event-type"
                  tabIndex={-1}
                  {...errorProps('eventTypeId')}
                  className="rounded-xl border border-dashed border-border px-3.5 py-2.5 text-xs text-muted-foreground"
                >
                  {isEventTypesError
                    ? 'Không thể tải danh sách loại sự kiện.'
                    : 'Chưa có loại sự kiện nào.'}
                </div>
              ) : (
                <div
                  id="event-type"
                  role="radiogroup"
                  aria-labelledby="event-type-label"
                  tabIndex={-1}
                  {...errorProps('eventTypeId')}
                  className={`flex flex-wrap items-center gap-2 rounded-xl border p-1 -m-1 transition-colors ${
                    errors.eventTypeId
                      ? 'border-destructive/60 bg-destructive/5'
                      : 'border-transparent'
                  }`}
                >
                  {visibleEventTypes.map((t) => {
                    const isSelected = eventTypeId === t.id
                    return (
                      <button
                        key={t.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        disabled={isSubmitting}
                        onClick={() => {
                          setHasChanges(true)
                          setEventTypeId(t.id)
                        }}
                        className={`inline-flex h-9 items-center justify-center rounded-full border px-3.5 text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
                          isSelected
                            ? 'border-brand-subtle-foreground/30 bg-brand-subtle text-brand-subtle-foreground font-semibold'
                            : 'border-border bg-background text-muted-foreground hover:border-brand-subtle-foreground/30 hover:bg-muted/60 hover:text-foreground font-medium'
                        }`}
                      >
                        <span>{t.name}</span>
                      </button>
                    )
                  })}

                  {hasMoreEventTypes && (
                    <button
                      type="button"
                      onClick={() => setShowAllEventTypes((prev) => !prev)}
                      className="inline-flex h-9 items-center rounded-full border border-dashed border-border bg-muted/40 px-3.5 text-xs font-medium text-muted-foreground hover:border-brand-subtle-foreground/30 hover:text-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      {showAllEventTypes ? 'Thu gọn' : `Xem thêm (+${hiddenEventTypeCount})`}
                    </button>
                  )}
                </div>
              )}
              {fieldError('eventTypeId')}
            </div>

            {/* Địa điểm tổ chức (chiếm 2 cột) */}
            <div className="md:col-span-2 flex flex-col gap-1.5">
              <Label htmlFor="event-location">
                Địa điểm tổ chức <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="event-location"
                  {...errorProps('location')}
                  className="pl-9"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Ví dụ: Hội trường Rùa, Khu II, Đại học Cần Thơ..."
                />
              </div>
              {fieldError('location')}
            </div>
            {/* Nội dung dài chiếm toàn bộ chiều ngang. */}
            <div className="md:col-span-2 flex flex-col gap-2">
              <div className="flex items-center justify-between h-5">
                <Label htmlFor="event-description">
                  Nội dung chi tiết <span className="text-destructive">*</span>
                </Label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setIsExpandedDesc(!isExpandedDesc)}
                    className="text-xs font-medium text-primary hover:underline cursor-pointer flex items-center gap-1"
                  >
                    {isExpandedDesc ? 'Thu nhỏ khung' : 'Mở rộng khung nhập'}
                  </button>
                  <span className="text-xs text-muted-foreground">{description.length} ký tự</span>
                </div>
              </div>

              <Textarea
                id="event-description"
                {...errorProps('description')}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Nhập nội dung, lộ trình, diễn giả và quyền lợi cụ thể của sự kiện... (Hỗ trợ định dạng xuống dòng, dán bài viết dài)"
                className={cn(
                  'leading-relaxed font-sans text-sm resize-y whitespace-pre-wrap transition-all shadow-2xs',
                  isExpandedDesc ? 'min-h-[420px]' : 'min-h-[220px]'
                )}
              />
              {fieldError('description')}
            </div>
          </div>
        </div>

        <aside className="event-create-preview min-w-0">
          <div className="event-create-preview-card min-w-0 rounded-xl border border-border bg-white p-4 shadow-2xs dark:bg-card">
            <div className="event-create-preview-summary mb-3 items-center justify-between gap-2 border-b border-border pb-3">
              <h2 className="font-heading text-base font-semibold">Xem trước sự kiện</h2>
              <Button type="button" variant="ghost" size="sm" onClick={() => setPreviewOpen(true)}>
                Xem đầy đủ
              </Button>
            </div>

            <Input
              ref={fileInputRef}
              type="file"
              accept="image/png, image/jpeg, image/webp"
              className="hidden"
              onChange={handleFileChange}
              disabled={isSubmitting || isUploadingImage}
            />

            {errors.bannerUrl && (
              <div className="mb-3 flex flex-col gap-1.5">{fieldError('bannerUrl')}</div>
            )}

            <div
              className="event-create-preview-summary"
              onClickCapture={preventPreviewAction}
              onAuxClickCapture={preventPreviewAction}
              onContextMenuCapture={preventPreviewAction}
            >
              <EventFeedCard
                event={previewEvent}
                compactPreview
                dimPoster={!bannerPreview}
                posterOverlay={
                  isUploadingImage ? (
                    <div className="pointer-events-auto flex h-full w-full flex-col items-center justify-center gap-2 bg-black/50 text-white backdrop-blur-xs">
                      <Loader2 className="h-7 w-7 animate-spin text-white" />
                      <span className="text-xs font-semibold">Đang tải ảnh bìa...</span>
                    </div>
                  ) : !bannerPreview ? (
                    <div className="pointer-events-auto flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center">
                      <Button
                        type="button"
                        data-preview-upload-control
                        variant="secondary"
                        size="sm"
                        {...errorProps('bannerUrl')}
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isSubmitting || isUploadingImage}
                        className="h-10 gap-2 rounded-lg bg-white/95 px-4 text-sm font-semibold text-foreground shadow-md hover:bg-white cursor-pointer"
                      >
                        <Upload className="h-4 w-4" />
                        <span>Tải ảnh bìa từ thiết bị</span>
                      </Button>
                      <span className="rounded-md bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white/90">
                        PNG, JPG, WEBP · tối đa 10 MB · khuyến nghị 1200 × 675 px
                      </span>
                    </div>
                  ) : (
                    <div className="pointer-events-auto absolute right-3 top-3 flex items-center gap-1.5">
                      <Button
                        type="button"
                        data-preview-upload-control
                        variant="secondary"
                        size="sm"
                        {...errorProps('bannerUrl')}
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isSubmitting || isUploadingImage}
                        className="h-8 gap-1.5 rounded-lg bg-black/70 px-2.5 text-xs font-medium text-white backdrop-blur-md hover:bg-black/85 cursor-pointer border border-white/20"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>Đổi ảnh</span>
                      </Button>
                      <Button
                        type="button"
                        data-preview-upload-control
                        variant="secondary"
                        size="icon"
                        className="h-8 w-8 rounded-lg bg-black/70 text-white backdrop-blur-md hover:bg-destructive hover:text-white cursor-pointer border border-white/20"
                        aria-label="Xóa ảnh"
                        disabled={isSubmitting || isUploadingImage}
                        onClick={() => {
                          setHasChanges(true)
                          setBannerFile(null)
                          setBannerPreview('')
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )
                }
              />
            </div>

            {/* Ảnh bìa và thao tác tải ảnh (hiển thị trên màn hình nhỏ / tablet khi cột preview tách riêng ẩn). */}
            <div className="event-create-upload-mobile flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <Label>
                  Ảnh bìa sự kiện <span className="text-destructive">*</span>
                </Label>
              </div>

              {/* Khung Live Preview 16:9 vừa vặn toàn bộ cột */}
              <div className="event-create-cover w-full aspect-video rounded-xl overflow-hidden border border-border bg-muted relative shadow-2xs group">
                {isUploadingImage && (
                  <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex flex-col items-center justify-center gap-2 text-white z-20">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    <span className="text-xs font-semibold">Đang tải ảnh bìa...</span>
                  </div>
                )}
                {bannerPreview ? (
                  <img
                    src={bannerPreview}
                    alt="Banner Preview"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-muted-foreground">
                    <ImageIcon className="h-10 w-10 opacity-40" />
                    <span className="text-xs">Chưa có ảnh bìa poster</span>
                  </div>
                )}
              </div>

              {/* Upload controls */}
              <div className="flex flex-col gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    {...errorProps('bannerUrl')}
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isSubmitting || isUploadingImage}
                    className="h-10 px-3 text-sm font-medium gap-1.5 cursor-pointer flex-1"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Tải ảnh từ thiết bị</span>
                  </Button>
                  {bannerPreview && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-10 w-10 shrink-0"
                      aria-label="Xóa ảnh bìa"
                      disabled={isSubmitting || isUploadingImage}
                      onClick={() => {
                        setHasChanges(true)
                        setBannerFile(null)
                        setBannerPreview('')
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Định dạng hỗ trợ: PNG, JPG, WEBP, tối đa 10 MB. Kích thước khuyến nghị: 1200 × 675
                  px.
                </p>
              </div>
            </div>
          </div>
        </aside>

        <section
          className="min-w-0 rounded-xl border border-border bg-white shadow-2xs dark:bg-card"
          aria-labelledby="event-schedule-heading"
        >
          <div className="flex min-w-0 flex-col gap-5 p-5 sm:p-6">
            <div className="border-b border-border pb-3">
              <h3 id="event-schedule-heading" className="font-heading text-base font-semibold">
                Lịch & đăng ký
              </h3>
            </div>

            <div
              className={
                isMobile
                  ? 'grid grid-cols-5 gap-x-3 gap-y-5 [&_.lucide-clock]:hidden [&_.w-56]:left-auto [&_.w-56]:right-0 [&_.w-72]:w-[min(18rem,calc(100vw-4rem))]'
                  : 'grid grid-cols-1 md:grid-cols-2 gap-5'
              }
            >
              <div
                className={
                  isMobile ? 'col-span-3 flex min-w-0 flex-col gap-1.5' : 'flex flex-col gap-1.5'
                }
              >
                <Label htmlFor="date-happen">
                  {isMobile ? 'Ngày diễn ra' : 'Ngày diễn ra sự kiện'}{' '}
                  <span className="text-destructive">*</span>
                </Label>
                <DatePicker
                  id="date-happen"
                  value={dateHappen}
                  onChange={(value) => {
                    setHasChanges(true)
                    setDateHappen(value)
                    if (!closeEditedManually.current && value) {
                      const opening = openingValues()
                      const minOpenMs = localDateTime(opening.date, opening.time)
                      const suggested = suggestRegistrationClose(
                        value,
                        timeStart,
                        Number.isFinite(minOpenMs) ? minOpenMs : Date.now()
                      )
                      if (suggested) {
                        setDateClose(suggested.date)
                        setTimeClose(suggested.time)
                      }
                    }
                  }}
                  placeholder="Chọn ngày diễn ra..."
                  {...errorProps('dateHappen')}
                />
                {fieldError('dateHappen')}
              </div>
              <div
                className={
                  isMobile ? 'col-span-2 flex min-w-0 flex-col gap-1.5' : 'flex flex-col gap-1.5'
                }
              >
                <Label htmlFor="event-time-start">
                  {isMobile ? 'Giờ' : 'Giờ bắt đầu'} <span className="text-destructive">*</span>
                </Label>
                <TimeSelect
                  id="event-time-start"
                  className={isMobile ? 'pl-2 pr-7' : undefined}
                  value={timeStart}
                  onChange={(value) => {
                    setHasChanges(true)
                    setTimeStart(value)
                  }}
                  placeholder="Giờ bắt đầu"
                  {...errorProps('timeStart')}
                />
                {fieldError('timeStart')}
              </div>
              <div
                className={
                  isMobile
                    ? 'col-span-5 flex flex-col gap-1.5'
                    : 'md:col-span-2 flex flex-col gap-1.5'
                }
              >
                <Label id="registration-open-mode-label">Thời điểm mở đăng ký</Label>
                <div
                  id="registration-open-mode"
                  role="radiogroup"
                  aria-labelledby="registration-open-mode-label"
                  tabIndex={-1}
                  {...(relativeOpen ? errorProps('dateOpen') : {})}
                  className="flex flex-wrap items-center gap-2"
                >
                  {[
                    { value: true, label: 'Tự động (5 phút sau khi đăng bài)' },
                    { value: false, label: 'Hẹn ngày giờ cụ thể' },
                  ].map((option) => {
                    const isSelected = relativeOpen === option.value
                    return (
                      <button
                        key={option.label}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        disabled={isSubmitting}
                        onClick={() => {
                          setHasChanges(true)
                          setRelativeOpen(option.value)
                        }}
                        className={`inline-flex h-9 items-center justify-center rounded-full border px-3.5 text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
                          isSelected
                            ? 'border-brand-subtle-foreground/30 bg-brand-subtle text-brand-subtle-foreground font-semibold'
                            : 'border-border bg-background text-muted-foreground hover:border-brand-subtle-foreground/30 hover:bg-muted/60 hover:text-foreground font-medium'
                        }`}
                      >
                        <span>{option.label}</span>
                      </button>
                    )
                  })}
                </div>
                {relativeOpen && (
                  <p className="text-xs text-muted-foreground">
                    Giờ mở được tính khi bạn xuất bản sự kiện.
                  </p>
                )}
                {fieldError('dateOpen')}
              </div>
              {!relativeOpen && (
                <div
                  className={
                    isMobile
                      ? 'col-span-5 flex flex-col gap-1.5'
                      : 'md:col-span-2 flex min-w-0 flex-col gap-1.5'
                  }
                >
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="registration-open-date">
                      {isMobile ? 'Mở đăng ký' : 'Mở cổng đăng ký'}{' '}
                      <span className="text-destructive">*</span>
                    </Label>
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    <div className="col-span-3">
                      <DatePicker
                        id="registration-open-date"
                        value={dateOpen}
                        onChange={(value) => {
                          setHasChanges(true)
                          setDateOpen(value)
                        }}
                        placeholder="Ngày mở cổng..."
                        {...errorProps('dateOpen')}
                      />
                    </div>
                    <div className="col-span-2">
                      <TimeSelect
                        id="registration-open-time"
                        className={isMobile ? 'pl-2 pr-7' : undefined}
                        value={timeOpen}
                        onChange={(value) => {
                          setHasChanges(true)
                          setTimeOpen(value)
                        }}
                        placeholder="Giờ mở"
                        {...errorProps('dateOpen')}
                      />
                    </div>
                  </div>
                </div>
              )}
              <div
                className={
                  isMobile
                    ? 'col-span-5 flex flex-col gap-1.5'
                    : 'md:col-span-2 flex min-w-0 flex-col gap-1.5'
                }
              >
                <Label htmlFor="registration-close-date" className="flex h-8 items-center gap-1">
                  {isMobile ? 'Đóng đăng ký' : 'Đóng cổng đăng ký'}{' '}
                  <span className="text-destructive">*</span>
                </Label>
                <div className="grid grid-cols-5 gap-2">
                  <div className="col-span-3">
                    <DatePicker
                      id="registration-close-date"
                      value={dateClose}
                      onChange={(value) => {
                        setHasChanges(true)
                        closeEditedManually.current = true
                        setDateClose(value)
                      }}
                      minDate={minCloseDate}
                      maxDate={dateHappen || undefined}
                      placeholder="Ngày đóng cổng..."
                      {...errorProps('dateClose')}
                    />
                  </div>
                  <div className="col-span-2">
                    <TimeSelect
                      id="registration-close-time"
                      className={isMobile ? 'pl-2 pr-7' : undefined}
                      value={timeClose}
                      onChange={(value) => {
                        setHasChanges(true)
                        closeEditedManually.current = true
                        setTimeClose(value)
                      }}
                      minTime={minCloseTime}
                      maxTime={dateClose === dateHappen ? timeStart : undefined}
                      placeholder="Giờ đóng"
                      {...errorProps('dateClose')}
                    />
                  </div>
                </div>
                {fieldError('dateClose')}
              </div>
            </div>
          </div>

          <section
            aria-labelledby="registration-heading"
            className="grid min-w-0 grid-cols-1 gap-5 border-t border-border p-5 md:grid-cols-2 sm:p-6"
          >
            <h3
              id="registration-heading"
              className="md:col-span-2 border-b border-border pb-3 font-heading text-base font-semibold"
            >
              Đăng ký tham gia
            </h3>
            {schoolField}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="event-capacity">
                Tổng số người tham gia <span className="text-destructive">*</span>
              </Label>
              <Input
                id="event-capacity"
                type="number"
                inputMode="numeric"
                min={1}
                value={capacity}
                onChange={(event) =>
                  setCapacity(event.target.value === '' ? '' : Number(event.target.value))
                }
                placeholder="300"
                {...errorProps('capacity')}
              />
              <div
                className="flex flex-wrap items-center gap-1.5 pt-0.5"
                role="group"
                aria-label="Gợi ý số lượng tham gia"
              >
                {CAPACITY_PRESETS.map((preset) => {
                  const isSelected = capacity === preset
                  return (
                    <button
                      key={preset}
                      type="button"
                      disabled={isSubmitting}
                      aria-pressed={isSelected}
                      onClick={() => {
                        setHasChanges(true)
                        setCapacity(preset)
                      }}
                      className={`inline-flex h-7 items-center justify-center rounded-full border px-2.5 text-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 ${
                        isSelected
                          ? 'border-brand-subtle-foreground/30 bg-brand-subtle text-brand-subtle-foreground font-semibold'
                          : 'border-border bg-background text-muted-foreground hover:border-brand-subtle-foreground/30 hover:bg-muted/60 hover:text-foreground font-medium'
                      }`}
                    >
                      {preset}
                    </button>
                  )
                })}
              </div>
              {fieldError('capacity')}
            </div>
            <div className="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-muted/40 p-4 md:col-span-2">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="gender-constraint" className="leading-relaxed">
                  Giới hạn số lượng nam/nữ
                </Label>
                <Switch
                  id="gender-constraint"
                  checked={genderConstraint}
                  onCheckedChange={(checked) => {
                    setHasChanges(true)
                    setGenderConstraint(checked)
                    if (
                      checked &&
                      typeof capacity === 'number' &&
                      capacity > 0 &&
                      maleQuantity === '' &&
                      femaleQuantity === ''
                    ) {
                      const male = Math.floor(capacity / 2)
                      setMaleQuantity(male)
                      setFemaleQuantity(capacity - male)
                    }
                  }}
                  disabled={isSubmitting}
                  {...errorProps('genderConstraint')}
                />
              </div>
              {fieldError('genderConstraint')}
              {(genderConstraint || errors.maleQuantity || errors.femaleQuantity) && (
                <div className="grid grid-cols-2 gap-4 border-t border-border pt-4">
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <Label htmlFor="male-quantity">Nam</Label>
                    <Input
                      id="male-quantity"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={maleQuantity}
                      onChange={(event) =>
                        setMaleQuantity(event.target.value === '' ? '' : Number(event.target.value))
                      }
                      placeholder="0"
                      {...errorProps('maleQuantity')}
                    />
                    {fieldError('maleQuantity')}
                  </div>
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <Label htmlFor="female-quantity">Nữ</Label>
                    <Input
                      id="female-quantity"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={femaleQuantity}
                      onChange={(event) =>
                        setFemaleQuantity(
                          event.target.value === '' ? '' : Number(event.target.value)
                        )
                      }
                      placeholder="0"
                      {...errorProps('femaleQuantity')}
                    />
                    {fieldError('femaleQuantity')}
                  </div>
                </div>
              )}
            </div>
          </section>
        </section>

        <section
          className="rounded-xl border border-border bg-white p-5 shadow-2xs dark:bg-card sm:p-6"
          aria-labelledby="event-benefits-heading"
        >
          <h3
            id="event-benefits-heading"
            className="border-b border-border pb-3 font-heading text-base font-semibold"
          >
            Học kỳ & quyền lợi
          </h3>
          <div className="my-4 grid min-w-0 grid-cols-1 gap-5 md:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="event-academic-year">
                Năm học áp dụng <span className="text-destructive">*</span>
              </Label>
              <Select
                value={academicYearId ? String(academicYearId) : ''}
                onValueChange={(value) => changePeriod({ year: Number(value) })}
              >
                <SelectTrigger id="event-academic-year" {...errorProps('academicYearId')}>
                  <SelectValue placeholder="Chọn năm học" />
                </SelectTrigger>
                <SelectContent>
                  {academicYears.map((year) => (
                    <SelectItem key={year.id} value={String(year.id)}>
                      {year.code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldError('academicYearId')}
            </div>
            {/* Học kỳ áp dụng (Bắt buộc theo CSDL schema.sql) */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="event-semester">
                Học kỳ áp dụng <span className="text-destructive">*</span>
              </Label>
              <Select
                value={semesterId ? String(semesterId) : ''}
                onValueChange={(value) => changePeriod({ semester: Number(value) })}
              >
                <SelectTrigger
                  id="event-semester"
                  disabled={!selectedAcademicYear}
                  {...errorProps('semesterId')}
                >
                  <SelectValue
                    placeholder={
                      selectedAcademicYear ? 'Chọn học kỳ áp dụng' : 'Chọn năm học trước'
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {availableSemesters.map((s) => (
                    <SelectItem key={s.id} value={String(s.id)}>
                      {`Học kỳ ${s.number}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldError('semesterId')}
            </div>
          </div>
          <MobileDisclosure
            title="Quyền lợi"
            summary={
              isMobile
                ? `${selectedPointCategories.length} mục ĐRL · ${selectedSv5tCriteria.length} tiêu chí SV5T`
                : undefined
            }
          >
            <div className="flex min-w-0 flex-col gap-5">
              {!isMobile && (
                <div className="border-b border-border pb-3">
                  <h3 className="font-semibold text-base text-foreground font-heading">
                    Quyền lợi
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {selectedPointCategories.length} mục ĐRL · {selectedSv5tCriteria.length} tiêu
                    chí SV5T
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="flex flex-col gap-4">
                  <div className="border-b border-border/60 pb-2">
                    <h4 className="text-sm font-semibold text-foreground">Điểm rèn luyện</h4>
                  </div>
                  {fieldError('eventPoints')}
                  <div className="flex flex-col gap-3">
                    {selectedPointCategories.map((item) => (
                      <div
                        key={item.pointCategoryId}
                        className="flex items-start justify-between gap-3 rounded-lg border border-border bg-brand-subtle p-3"
                      >
                        <div className="flex min-w-0 flex-col gap-1">
                          <p className="text-xs font-medium text-primary">
                            {item.pointCategoryCode && `${item.pointCategoryCode} · `}+{item.point}{' '}
                            điểm rèn luyện
                          </p>
                          <p className="text-sm text-foreground">{item.pointCategoryName}</p>
                          {item.maximum != null && (
                            <p className="text-xs text-muted-foreground">
                              Tối đa {item.maximum} điểm
                            </p>
                          )}
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Bỏ chọn ${item.pointCategoryName}`}
                          onClick={() => {
                            setHasChanges(true)
                            setSelectedPointCategories((current) =>
                              current.filter(
                                (category) => category.pointCategoryId !== item.pointCategoryId
                              )
                            )
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      className="h-10 justify-start gap-2"
                      {...errorProps('eventPoints')}
                      disabled={!semesterId}
                      aria-describedby={
                        !semesterId
                          ? 'event-points-semester-hint'
                          : errorProps('eventPoints')['aria-describedby']
                      }
                      onClick={() => setIsPointModalOpen(true)}
                    >
                      <Plus className="h-4 w-4" />
                      {selectedPointCategories.length
                        ? 'Thay đổi / Chọn thêm mục ĐRL'
                        : 'Chọn mục điểm rèn luyện'}
                    </Button>
                    {!semesterId && (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <p
                          id="event-points-semester-hint"
                          className="text-xs text-muted-foreground"
                        >
                          {selectedAcademicYear
                            ? 'Chọn học kỳ để tải danh mục ĐRL.'
                            : 'Chọn năm học và học kỳ để tải danh mục ĐRL.'}
                        </p>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-8 px-2 text-xs text-primary"
                          onClick={() => {
                            const field = formRef.current?.querySelector<HTMLElement>(
                              selectedAcademicYear ? '#event-semester' : '#event-academic-year'
                            )
                            field?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
                            field?.focus()
                          }}
                        >
                          {selectedAcademicYear ? 'Chọn học kỳ' : 'Chọn năm học'}
                        </Button>
                      </div>
                    )}
                    {selectedPointCategories.length > 0 && (
                      <p className="text-xs text-muted-foreground">
                        Tổng điểm cộng:{' '}
                        <span className="font-medium text-primary">+{totalTrainingPoints} ĐRL</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Tiêu chí SV5T */}
                <div className="flex flex-col gap-4">
                  <div className="border-b border-border/60 pb-2">
                    <h4 className="text-sm font-semibold text-foreground">Tiêu chí SV5T</h4>
                  </div>

                  {fieldError('criteriaId')}
                  {/* Tiêu chí Sinh viên 5 Tốt (Mở bảng danh mục giống Điểm rèn luyện) */}
                  <div className="flex flex-col gap-3">
                    {selectedSv5tCriteria.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start justify-between gap-3 rounded-lg border border-border bg-brand-subtle p-3"
                      >
                        <div className="flex min-w-0 flex-col gap-1">
                          <p className="text-xs font-medium text-primary">
                            {SCOPE_LABELS[item.scope || ''] || item.scope} · {item.standardName}
                          </p>
                          <p className="text-sm text-foreground">
                            {item.code && `${item.code}. `}
                            {item.name}
                          </p>
                          {(item.requiredOccurrences || 1) > 1 && (
                            <p className="text-xs text-muted-foreground">
                              Ghi nhận 1 lần/sự kiện · Đủ {item.requiredOccurrences} lần trong năm
                              học mới đạt
                            </p>
                          )}
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Bỏ chọn ${item.name}`}
                          onClick={() => {
                            setHasChanges(true)
                            criteriaEdited.current = true
                            setSelectedSv5tCriteria((current) =>
                              current.filter((criterion) => criterion.id !== item.id)
                            )
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      className="h-10 justify-start gap-2"
                      {...errorProps('criteriaId')}
                      onClick={() => setIsSv5tModalOpen(true)}
                    >
                      <Plus className="h-4 w-4" />
                      {selectedSv5tCriteria.length
                        ? 'Thay đổi tiêu chí'
                        : 'Chọn tiêu chí Sinh viên 5 tốt'}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </MobileDisclosure>
        </section>

        {/* Section 3: Cấu hình hình thức điểm danh */}
        <MobileDisclosure
          title="Điểm danh"
          summary={
            isMobile
              ? `Tự điểm danh: ${attendanceMethod === 'STUDENT_PROOF' ? 'Bật' : 'Tắt'}`
              : undefined
          }
        >
          <div className="p-5 sm:p-6 rounded-xl bg-white dark:bg-card border border-border flex flex-col gap-4 shadow-2xs">
            {!isMobile && (
              <div className="border-b border-border pb-3">
                <h3 className="font-semibold text-base text-foreground font-heading">Điểm danh</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {attendanceMethod === 'STUDENT_PROOF'
                    ? 'Sinh viên tự điểm danh'
                    : 'Ban tổ chức điểm danh'}
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Phương thức điểm danh */}
              <div className="md:col-span-2 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="attendance-method" className="leading-relaxed">
                    Cho phép sinh viên tự điểm danh
                  </Label>
                  <Switch
                    id="attendance-method"
                    checked={attendanceMethod === 'STUDENT_PROOF'}
                    onCheckedChange={(checked) => {
                      setHasChanges(true)
                      setAttendanceMethod(checked ? 'STUDENT_PROOF' : 'MANUAL')
                    }}
                    disabled={isSubmitting}
                    {...errorProps('allowSelfCheck')}
                  />
                </div>
                {fieldError('allowSelfCheck')}
                <p className="text-xs text-muted-foreground">
                  {attendanceMethod === 'STUDENT_PROOF'
                    ? 'Sinh viên gửi ảnh minh chứng khi vào và ra; ban tổ chức xác nhận sau.'
                    : 'Ban tổ chức điểm danh trực tiếp cho sinh viên.'}
                </p>
              </div>
            </div>
          </div>
        </MobileDisclosure>
      </fieldset>

      {/* 3. Bottom Action Bar */}
      <div className="event-create-actions sticky bottom-0 z-20 flex items-center justify-end gap-2 rounded-xl border border-border bg-background/95 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-lg backdrop-blur-sm md:bottom-4 md:gap-2.5 md:p-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={requestBack}
          disabled={isSubmitting || isUploadingImage}
          className="hidden md:inline-flex h-10 px-4 text-sm font-medium cursor-pointer"
        >
          Hủy bỏ
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => handleSubmit(false)}
          disabled={isSubmitting || isUploadingImage}
          className="h-11 md:h-10 px-3 md:px-4 text-sm font-medium cursor-pointer shrink-0"
        >
          Lưu bản nháp
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={() => handleSubmit(true)}
          disabled={isSubmitting || isUploadingImage}
          className="h-11 md:h-10 min-w-0 px-3 text-sm font-semibold bg-primary hover:bg-primary/95 text-white flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs flex-1 md:flex-initial whitespace-normal"
        >
          {isSubmitting || isUploadingImage ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{isUploadingImage ? 'Đang tải ảnh...' : 'Đang xử lý...'}</span>
            </>
          ) : (
            <>
              <Check className="h-4 w-4" />
              <span>{isEditMode ? 'Cập nhật sự kiện' : 'Xuất bản sự kiện'}</span>
            </>
          )}
        </Button>
      </div>

      {/* Modal chọn nhiều mục Điểm rèn luyện */}
      <EventFormDialog
        open={leaveOpen}
        title="Rời trang tạo sự kiện?"
        description="Các thay đổi chưa được lưu lên hệ thống."
        onClose={() => setLeaveOpen(false)}
      >
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-10"
            onClick={() => setLeaveOpen(false)}
          >
            Tiếp tục nhập
          </Button>
          <Button type="button" className="h-10" onClick={onBack}>
            Rời trang
          </Button>
        </div>
      </EventFormDialog>
      <EventFormDialog
        open={Boolean(pendingPeriod)}
        title="Thay đổi học kỳ áp dụng?"
        description="Các mục điểm rèn luyện đã chọn sẽ được bỏ vì danh mục phụ thuộc học kỳ."
        onClose={() => setPendingPeriod(null)}
      >
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-10"
            onClick={() => setPendingPeriod(null)}
          >
            Giữ nguyên
          </Button>
          <Button
            type="button"
            className="h-10"
            onClick={() => pendingPeriod && applyPeriod(pendingPeriod)}
          >
            Đổi và bỏ các mục ĐRL
          </Button>
        </div>
      </EventFormDialog>
      <EventFormDialog
        open={previewOpen}
        title="Xem trước sự kiện"
        description="Kiểm tra nội dung hiển thị trước khi xuất bản."
        contentClassName="max-w-[728px]"
        onClose={() => setPreviewOpen(false)}
      >
        {previewOpen && (
          <div
            onClickCapture={preventPreviewAction}
            onAuxClickCapture={preventPreviewAction}
            onContextMenuCapture={preventPreviewAction}
          >
            <EventFeedCard event={previewEvent} />
          </div>
        )}
      </EventFormDialog>
      <SelectPointCategoriesModal
        isOpen={isPointModalOpen}
        onClose={() => setIsPointModalOpen(false)}
        onConfirm={(list) => {
          setHasChanges(true)
          setSelectedPointCategories(list)
        }}
        initialSelected={selectedPointCategories}
        pointCategories={pointCategories}
      />

      {/* Modal chọn Tiêu chuẩn & Tiêu chí Sinh viên 5 Tốt */}
      <SelectSv5tCriteriaModal
        selectionMode="single"
        isOpen={isSv5tModalOpen}
        onClose={() => setIsSv5tModalOpen(false)}
        onConfirm={(selected) => {
          setHasChanges(true)
          criteriaEdited.current = true
          setSelectedSv5tCriteria(selected)
        }}
        initialSelected={selectedSv5tCriteria}
        criterias={sv5tCriterias}
      />
    </div>
  )
}
