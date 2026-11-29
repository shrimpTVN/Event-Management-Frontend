import { describe, expect, it } from 'vitest'
import {
  formatEventQuota,
  formatEventQuotaBase,
  formatGenderQuota,
  getGenderQuota,
} from '../eventQuota'

describe('eventQuota', () => {
  it('formats gender quota only when genderConstraint is true', () => {
    expect(
      formatGenderQuota({
        genderConstraint: false,
        maleQuantity: 40,
        femaleQuantity: 60,
        registeredMaleCount: 12,
        registeredFemaleCount: 18,
      })
    ).toBeNull()

    expect(
      formatGenderQuota({
        genderConstraint: true,
        maleQuantity: 40,
        femaleQuantity: 60,
        registeredMaleCount: 12,
        registeredFemaleCount: 18,
      })
    ).toBe('12/40 nam, 18/60 nữ')

    expect(
      formatGenderQuota({
        genderConstraint: true,
        maleQuantity: 100,
        femaleQuantity: 0,
      })
    ).toBe('100 nam, 0 nữ')

    expect(
      formatGenderQuota({
        genderConstraint: true,
        maleQuantity: 0,
        femaleQuantity: 0,
      })
    ).toBeNull()
  })

  it('formats full, compact, and fallback quota strings with gender constraints', () => {
    expect(
      formatEventQuota({
        capacity: 200,
        registeredCount: 30,
        registeredMaleCount: 12,
        registeredFemaleCount: 18,
        genderConstraint: true,
        maleQuantity: 100,
        femaleQuantity: 100,
      })
    ).toBe('30/200 sinh viên (12/100 nam, 18/100 nữ)')

    expect(
      formatEventQuota(
        {
          capacity: 200,
          registeredCount: 15,
          genderConstraint: true,
          maleQuantity: 100,
          femaleQuantity: 100,
        },
        { compact: true }
      )
    ).toBe('15/200 (100 nam, 100 nữ)')

    expect(
      formatEventQuota({
        capacity: 0,
        registeredCount: 0,
        quotaText: 'Không giới hạn',
        genderConstraint: false,
      })
    ).toBe('Không giới hạn')
  })

  it('extracts structured gender quota counts and base quota text without suffix', () => {
    expect(
      getGenderQuota({
        genderConstraint: true,
        maleQuantity: 40,
        femaleQuantity: 60,
        registeredMaleCount: 12,
        registeredFemaleCount: 18,
      })
    ).toEqual({ male: 40, female: 60, registeredMale: 12, registeredFemale: 18 })

    expect(
      getGenderQuota({
        genderConstraint: false,
        maleQuantity: 40,
        femaleQuantity: 60,
      })
    ).toBeNull()

    expect(
      getGenderQuota({
        genderConstraint: true,
        maleQuantity: 0,
        femaleQuantity: 0,
      })
    ).toBeNull()

    expect(
      getGenderQuota({
        genderConstraint: true,
        maleQuantity: 100,
        femaleQuantity: 0,
      })
    ).toEqual({ male: 100, female: 0, registeredMale: null, registeredFemale: null })

    expect(
      formatEventQuotaBase({
        capacity: 200,
        registeredCount: 15,
        genderConstraint: true,
        maleQuantity: 100,
        femaleQuantity: 100,
      })
    ).toBe('15/200 sinh viên')
  })
})
