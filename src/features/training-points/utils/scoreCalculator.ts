import type {
  StudentSemesterPointFlattenedItem,
  StudentSemesterPointGroupedTree,
} from '../types/trainingPoints.types'

/** Displays a server-calculated node total using that node's own cap. */
export function capTrainingPoints(totalPoint: number, maximum: number): number {
  return Math.min(maximum, totalPoint)
}

/** Rolls up displayed system or manual points after applying each criterion's cap. */
function getCappedPointsByCategory(
  section: StudentSemesterPointGroupedTree,
  items: StudentSemesterPointFlattenedItem[],
  field: 'systemPointRecord' | 'manualPointRecord'
): Map<number, number> {
  const children = new Map<number, StudentSemesterPointFlattenedItem[]>()
  for (const item of items) {
    const parentId = item.parentCategoryId ?? section.id
    const siblings = children.get(parentId) ?? []
    siblings.push(item)
    children.set(parentId, siblings)
  }

  const pointsByCategory = new Map<number, number>()
  function sum(node: StudentSemesterPointGroupedTree | StudentSemesterPointFlattenedItem): number {
    const entries = children.get(node.id)
    let amount = node[field] ?? 0
    if (entries?.length) {
      amount = 0
      for (const child of entries) {
        const childPoints = sum(child)
        if (
          child.contributesToParent !== false &&
          (node.selectedChildId == null || node.selectedChildId === child.id)
        ) {
          amount += childPoints
        }
      }
    }
    const capped = capTrainingPoints(amount, node.maximum)
    pointsByCategory.set(node.id, capped)
    return capped
  }

  sum(section)
  return pointsByCategory
}

/** Rolls up displayed system points after applying each criterion's cap. */
export function getRecordedPointsByCategory(
  section: StudentSemesterPointGroupedTree,
  items: StudentSemesterPointFlattenedItem[]
): Map<number, number> {
  return getCappedPointsByCategory(section, items, 'systemPointRecord')
}

/** Rolls up displayed self-evaluation points after applying each criterion's cap. */
export function getManualPointsByCategory(
  section: StudentSemesterPointGroupedTree,
  items: StudentSemesterPointFlattenedItem[]
): Map<number, number> {
  return getCappedPointsByCategory(section, items, 'manualPointRecord')
}
