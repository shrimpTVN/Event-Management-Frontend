import { describe, expect, it } from 'vitest'
import { capTrainingPoints, getManualPointsByCategory } from '../scoreCalculator'
import type { StudentSemesterPointGroupedTree } from '../../types/trainingPoints.types'

it.each([
  [15, 10, 10],
  [5, 10, 5],
  [0, 10, 0],
  [5, 0, 0],
])('caps the server total %s at %s', (total, maximum, expected) => {
  expect(capTrainingPoints(total, maximum)).toBe(expected)
})

describe('getManualPointsByCategory', () => {
  it('caps leaf over-cap manual points and rolls capped values into parent and section subtotals', () => {
    const section: StudentSemesterPointGroupedTree = {
      id: 4,
      name: 'IV',
      note: null,
      maximum: 15,
      level: 0,
      parentCategoryId: null,
      isActive: true,
      childrenOrder: 4,
      totalPoint: 15,
      systemPointRecord: 14,
      manualPointRecord: 11,
      items: [
        {
          id: 40,
          name: 'IV.a',
          note: null,
          maximum: 8,
          level: 1,
          parentCategoryId: 4,
          isActive: true,
          childrenOrder: 1,
          isLeaf: false,
          totalPoint: 8,
          systemPointRecord: 4,
          manualPointRecord: 11,
        },
        {
          id: 401,
          name: 'IV.a.1',
          note: null,
          maximum: 8,
          level: 2,
          parentCategoryId: 40,
          isActive: true,
          childrenOrder: 1,
          isLeaf: true,
          totalPoint: 8,
          systemPointRecord: 4,
          manualPointRecord: 11,
        },
        {
          id: 41,
          name: 'IV.b',
          note: null,
          maximum: 10,
          level: 1,
          parentCategoryId: 4,
          isActive: true,
          childrenOrder: 2,
          isLeaf: true,
          totalPoint: 10,
          systemPointRecord: 10,
          manualPointRecord: 0,
        },
      ],
    }

    const manualPoints = getManualPointsByCategory(section, section.items)
    expect(manualPoints.get(401)).toBe(8)
    expect(manualPoints.get(40)).toBe(8)
    expect(manualPoints.get(4)).toBe(8)
  })

  it('caps rolled-up manual points at section maximum when children exceed section cap', () => {
    const section: StudentSemesterPointGroupedTree = {
      id: 4,
      name: 'IV',
      note: null,
      maximum: 15,
      level: 0,
      parentCategoryId: null,
      isActive: true,
      childrenOrder: 4,
      totalPoint: 15,
      systemPointRecord: 0,
      manualPointRecord: 18,
      items: [
        {
          id: 401,
          name: 'IV.a',
          note: null,
          maximum: 8,
          level: 1,
          parentCategoryId: 4,
          isActive: true,
          childrenOrder: 1,
          isLeaf: true,
          totalPoint: 8,
          systemPointRecord: 0,
          manualPointRecord: 11,
        },
        {
          id: 41,
          name: 'IV.b',
          note: null,
          maximum: 10,
          level: 1,
          parentCategoryId: 4,
          isActive: true,
          childrenOrder: 2,
          isLeaf: true,
          totalPoint: 10,
          systemPointRecord: 0,
          manualPointRecord: 10,
        },
      ],
    }

    const manualPoints = getManualPointsByCategory(section, section.items)
    expect(manualPoints.get(401)).toBe(8)
    expect(manualPoints.get(41)).toBe(10)
    expect(manualPoints.get(4)).toBe(15)
  })
})
