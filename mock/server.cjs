const path = require('path')
const express = require('express')
const jsonServer = require('json-server')

const server = jsonServer.create()
const router = jsonServer.router(path.join(__dirname, 'db.json'))
const middlewares = jsonServer.defaults({ cors: true })

server.use(middlewares)
server.use(jsonServer.bodyParser)

const apiRouter = express.Router()

// -------------------------------------------------------------
// Envelope Helpers
// -------------------------------------------------------------
function successEnvelope(data, message = 'Success') {
  return {
    data,
    message,
    exceptionCode: null,
  }
}

function errorEnvelope(message, exceptionCode = 'VALIDATION_ERROR', data = null) {
  return {
    data,
    message,
    exceptionCode,
  }
}

function makePageResponse(items, page = 0, size = 10) {
  const p = Number(page) || 0
  const s = Number(size) || 10
  const totalElements = items.length
  const totalPages = Math.ceil(totalElements / s) || 1
  const startIndex = p * s
  const content = items.slice(startIndex, startIndex + s)

  return {
    content,
    pageable: {
      pageNumber: p,
      pageSize: s,
      sort: { sorted: true, empty: false, unsorted: false },
      offset: startIndex,
      paged: true,
      unpaged: false,
    },
    totalElements,
    totalPages,
    last: p >= totalPages - 1,
    size: s,
    number: p,
    numberOfElements: content.length,
    first: p === 0,
    empty: content.length === 0,
  }
}

// -------------------------------------------------------------
// Model DTO Builders
// -------------------------------------------------------------
function getDb() {
  return router.db
}

function resolveUserRole(userId) {
  const db = getDb()
  const userRole = db.get('user_roles').find({ userId: Number(userId) }).value()
  if (!userRole) return 'STUDENT'
  const role = db.get('roles').find({ id: userRole.roleId }).value()
  return role ? role.name : 'STUDENT'
}

function getCurrentUserIdFromRequest(req) {
  // 1. Check Authorization Bearer header (format: Bearer mock-jwt-token-{userId}-{timestamp})
  const authHeader = req.headers.authorization || ''
  if (authHeader.startsWith('Bearer mock-jwt-token-')) {
    const parts = authHeader.replace('Bearer mock-jwt-token-', '').split('-')
    const uid = Number(parts[0])
    if (!isNaN(uid) && uid > 0) return uid
    return 999999
  }
  // 2. Check Cookie ddd_jwt
  const cookieHeader = req.headers.cookie || ''
  const cookies = cookieHeader.split(';').reduce((acc, c) => {
    const [k, v] = c.trim().split('=')
    if (k) acc[k] = v
    return acc
  }, {})
  if (cookies.ddd_jwt && cookies.ddd_jwt.startsWith('mock-jwt-token-')) {
    const parts = cookies.ddd_jwt.replace('mock-jwt-token-', '').split('-')
    const uid = Number(parts[0])
    if (!isNaN(uid) && uid > 0) return uid
    return 999999
  }
  return 1
}

function buildUserProfileDto(userId) {
  const db = getDb()
  const user = db.get('users').find({ id: Number(userId) }).value()
  if (!user) return null

  const studentProfile = db.get('student_profiles').find({ userId: user.id }).value()
  const staffProfile = db.get('fanpage_admin_profiles').find({ userId: user.id }).value()
  const roleName = resolveUserRole(user.id)

  const fullName = `${user.lastName} ${user.firstName}`.trim()

  // 1. Student Persona
  if (studentProfile) {
    const major = db.get('majors').find({ id: studentProfile.majorId }).value()
    const school = major ? db.get('schools').find({ id: major.schoolId }).value() : null
    const association = db.get('associations').find({ id: studentProfile.associationId }).value()
    const kNum = String(studentProfile.kNumber || 49)
    const majorName = major ? major.name : 'Kỹ thuật phần mềm'
    const majorCode = major ? major.code : '7480103'
    const schoolName = school ? school.name : 'Trường Công nghệ Thông tin và Truyền thông'
    const assocName = association ? association.name : 'Đoàn Trường Đại học Cần Thơ'

    return {
      // Backend canonical fields
      id: String(user.id),
      email: user.email,
      role: roleName,
      isActive: user.isActive,
      firstName: user.firstName,
      lastName: user.lastName,
      name: fullName,
      studentId: studentProfile.studentId || null,
      majorId: major ? major.id : null,
      schoolId: school ? school.id : null,
      gender: user.gender,
      kNumber: kNum,
      avatarUrl: user.avatarUrl,
      associationName: assocName,
      majorName,
      majorCode,
      schoolName,
      isProfileComplete: true,
      // UI alias fields
      fullName,
      status: studentProfile.status || 'Đang học',
      classId: studentProfile.classId || null,
      cohort: `K${kNum} (2023 - 2027)`,
      dateOfBirth: user.dateOfBirth || null,
      bio: studentProfile.bio || '',
      phoneNumber: user.phoneNumber || '',
      faculty: schoolName,
      major: majorName,
      academicProgram: studentProfile.academicProgram || 'Đại trà (Chương trình chuẩn)',
      youthUnionBranch: assocName,
    }
  }

  // 2. Staff / Fanpage Admin / System Admin Persona (Clean, no student hardcoding)
  return {
    id: String(user.id),
    email: user.email,
    role: roleName,
    isActive: user.isActive,
    firstName: user.firstName,
    lastName: user.lastName,
    name: fullName,
    studentId: null,
    staffId: staffProfile ? staffProfile.staffId : (user.id === 3 ? 'ADMIN-01' : null),
    gender: user.gender,
    kNumber: null,
    avatarUrl: user.avatarUrl,
    associationName: staffProfile ? staffProfile.orgName : 'Trường Đại học Cần Thơ',
    majorName: null,
    majorCode: null,
    schoolName: 'Trường Đại học Cần Thơ',
    isProfileComplete: true,
    fullName,
    status: 'Cán bộ đang công tác',
    classId: null,
    cohort: null,
    dateOfBirth: (staffProfile && staffProfile.dob) || user.dateOfBirth || null,
    bio: staffProfile ? `${staffProfile.title} - ${staffProfile.orgName}` : 'Quản trị viên hệ thống',
    phoneNumber: (staffProfile && staffProfile.phoneNumber) || user.phoneNumber || '',
    faculty: staffProfile ? staffProfile.orgName : 'Ban Giám hiệu / Quản trị hệ thống',
    major: null,
    academicProgram: null,
    youthUnionBranch: staffProfile ? staffProfile.orgName : 'Đoàn Trường Đại học Cần Thơ',
  }
}

function buildStudentProfileDto(userId) {
  return buildUserProfileDto(userId)
}

function buildEventResponseDto(event, currentUserId = 1) {
  const db = getDb()
  const eventType = db.get('event_types').find({ id: event.eventTypeId }).value()
  const criteria = db.get('criterias').find({ id: event.criteriaId }).value()
  const fanpage = db.get('fanpages').find({ id: event.fanpageId }).value()
  const semester = db.get('semesters').find({ id: event.semesterId }).value()
  const eventPoints = db.get('event_points').filter({ eventId: event.id }).value() || []
  const pointCategories = db.get('point_categories').value() || []
  const allRegs = db.get('registrations').value() || []
  const registrations = allRegs.filter((r) => String(r.eventId) === String(event.id) && r.status !== 'CANCELLED')
  const countGender = (gender) => registrations.filter((r) =>
    String(db.get('users').find({ id: Number(r.userId) }).value()?.gender || '').trim().toUpperCase() === gender
  ).length
  const isRegistered = registrations.some(
    (r) => String(r.userId) === String(currentUserId) && r.status !== 'CANCELLED'
  )

  const mappedPoints = eventPoints.map((ep) => {
    const pc = pointCategories.find((cat) => cat.id === ep.pointCategoryId)
    const code = pc && pc.note ? pc.note.replace(/^Mã tiêu chí:\s*/i, '').trim() : ''
    return {
      pointCategoryId: ep.pointCategoryId,
      pointCategoryName: pc ? pc.name : 'Điểm rèn luyện',
      pointCategoryCode: code,
      point: ep.point,
    }
  })

  return {
    id: event.id,
    name: event.name,
    title: event.name, // Frontend UI alias
    description: event.description,
    location: {
      type: 'OFFLINE',
      address: event.location,
      city: 'Đại học Cần Thơ',
    },
    dateOpen: event.dateOpen,
    dateClose: event.dateClose,
    dateHappen: event.dateHappen,
    startTime: event.dateHappen, // Frontend UI alias
    endTime: event.dateHappen,   // Frontend UI alias
    capacity: event.capacity,
    registeredCount: registrations.length,
    maleRegisteredCount: countGender('MALE'),
    femaleRegisteredCount: countGender('FEMALE'),
    genderConstraint: Boolean(event.genderConstraint),
    maleQuantity: event.maleQuantity ?? null,
    femaleQuantity: event.femaleQuantity ?? null,
    bannerUrl: event.bannerUrl,
    status: event.status,
    eventTypeName: eventType ? eventType.name : 'General',
    category: (eventType ? eventType.name : 'OTHER').toUpperCase(), // Frontend UI alias
    criteriaName: criteria ? criteria.name : '',
    fanpageName: fanpage ? fanpage.name : '',
    fanpageId: event.fanpageId,
    organizerId: String(event.fanpageId), // Frontend UI alias
    organizerName: fanpage ? fanpage.name : '', // Frontend UI alias
    organizerAvatarUrl: fanpage ? fanpage.avatarUrl : '', // Frontend UI alias
    isActive: event.isActive,
    isModerationRequired: event.capacity < 400,
    attendanceMethod: event.attendanceMethod || 'MANUAL',
    attendanceSessionType: event.attendanceSessionType || 'BOTH',
    semester: semester
      ? {
          id: semester.id,
          number: semester.number,
          academicYear: semester.academicYear,
          startDate: semester.startDate,
          endDate: semester.endDate,
          status: semester.status,
        }
      : null,
    eventPoints: mappedPoints,
    trainingPoints: mappedPoints.reduce((sum, ep) => sum + (ep.point || 0), 0),
    trainingPointCategoryId: mappedPoints[0]?.pointCategoryId || null,
    trainingPointCategoryName: mappedPoints.map((ep) => ep.pointCategoryName).join('; '),
    trainingPointCategoryCode: mappedPoints.map((ep) => ep.pointCategoryCode).filter(Boolean).join(', '),
    pointsReward: (() => {
      const parts = []
      mappedPoints.forEach((ep) => {
        const catCode = ep.pointCategoryCode ? `mục ${ep.pointCategoryCode}` : ''
        parts.push(`+${ep.point} ĐRL ${catCode}`.trim())
      })
      if (criteria && criteria.name) {
        parts.push(`SV5T: ${criteria.name.replace(/^Tiêu chuẩn\s+/i, '')}`)
      }
      return parts.join(' · ') || 'Cộng điểm rèn luyện'
    })(),
    quotaText: `${event.capacity} sinh viên`,
    timeAgo: '1 ngày trước',
    isFollowed: true,
    isSaved: false,
    isRegistered,
    updatedAt: event.updatedAt || new Date().toISOString(),
    createdAt: event.updatedAt || new Date().toISOString(),
  }
}

// -------------------------------------------------------------
// 1. Authentication Endpoints (/api/auth)
// -------------------------------------------------------------
apiRouter.post('/auth/login', (req, res) => {
  const { email, password } = req.body || {}
  const db = getDb()
  const users = db.get('users').value() || []
  const normalizedEmail = (email || '').trim().toLowerCase()

  // 1. Exact match by email
  let user = users.find((u) => (u.email || '').toLowerCase() === normalizedEmail)

  // 2. Convenience aliases for dev demo accounts if typed without full domain
  if (!user) {
    if (
      normalizedEmail === 'admin' ||
      normalizedEmail === 'admin@ctu.edu.vn' ||
      normalizedEmail === 'superadmin' ||
      normalizedEmail === 'superadmin@gmail.com' ||
      normalizedEmail === 'superadmin@ctu.edu.vn' ||
      normalizedEmail === 'admin@gmail.com'
    ) {
      user = users.find((u) => u.id === 3 || u.email === 'superadmin@gmail.com' || u.email === 'admin@ctu.edu.vn')
    } else if (
      normalizedEmail === 'organizer' ||
      normalizedEmail === 'staff' ||
      normalizedEmail === 'canbo' ||
      normalizedEmail === 'organizer@ctu.edu.vn'
    ) {
      user = users.find((u) => u.id === 2)
    } else if (
      normalizedEmail === 'student' ||
      normalizedEmail === 'loc' ||
      normalizedEmail === 'loc@student.ctu.edu.vn'
    ) {
      user = users.find((u) => u.id === 1)
    }
  }

  // If user does not exist in db, reject with 401
  if (!user) {
    return res
      .status(401)
      .json(
        errorEnvelope(
          'Email hoặc tài khoản không tồn tại trên hệ thống. Vui lòng kiểm tra lại hoặc đăng ký tài khoản mới.',
          'AUTH_USER_NOT_FOUND'
        )
      )
  }

  // Validate password: must match user.password or '123123'
  if (password && password !== '123123' && user.password !== password) {
    return res
      .status(401)
      .json(
        errorEnvelope(
          'Mật khẩu không chính xác. Mật khẩu mặc định là 123123.',
          'AUTH_INVALID_CREDENTIALS'
        )
      )
  }

  const roleName = resolveUserRole(user.id)
  const token = `mock-jwt-token-${user.id}-${Date.now()}`

  res.cookie('ddd_jwt', token, {
    httpOnly: true,
    maxAge: 86400000,
    sameSite: 'lax',
    path: '/',
  })
  res.cookie('ddd_refresh', `mock-refresh-${user.id}-${Date.now()}`, {
    httpOnly: true,
    maxAge: 604800000,
    sameSite: 'lax',
    path: '/',
  })

  const fullUserProfile = buildUserProfileDto(user.id)
  const springRole = `ROLE_${roleName}`

  return res.json(
    successEnvelope(
      {
        userId: user.id,
        email: user.email,
        roles: [springRole],
        role: springRole,
        user: fullUserProfile,
        tokens: { accessToken: token },
      },
      'Đăng nhập thành công'
    )
  )
})

apiRouter.post('/auth/register', (req, res) => {
  const { email, password } = req.body || {}
  const db = getDb()
  const users = db.get('users').value() || []
  const normalizedEmail = (email || '').trim().toLowerCase()

  if (!normalizedEmail) {
    return res.status(400).json(errorEnvelope('Email không được để trống.', 'VALIDATION_ERROR'))
  }

  const existing = users.find((u) => (u.email || '').toLowerCase() === normalizedEmail)
  if (existing) {
    return res.status(400).json(errorEnvelope('Email này đã được đăng ký trên hệ thống.', 'AUTH_EMAIL_EXISTS'))
  }

  const isStaff = normalizedEmail.includes('@ctu.edu.vn') && !normalizedEmail.includes('@student.ctu.edu.vn')
  const nextId = (users.map((u) => u.id).sort((a, b) => b - a)[0] || 0) + 1
  const username = normalizedEmail.split('@')[0]

  const newUser = {
    id: nextId,
    email: normalizedEmail,
    password: password || '123123',
    firstName: isStaff ? 'Cán bộ' : 'Sinh viên',
    lastName: username.charAt(0).toUpperCase() + username.slice(1),
    gender: 'OTHER',
    isActive: true,
    avatarUrl: null,
    createdAt: new Date().toISOString(),
  }

  db.get('users').push(newUser).write()

  // Assign role: 3 for staff/fanpage-admin, 2 for student
  const roleId = isStaff ? 3 : 2
  db.get('user_roles').push({
    userId: nextId,
    roleId,
    isActive: true,
  }).write()

  return res.json(
    successEnvelope(
      { success: true, email: normalizedEmail, userId: nextId },
      'Đăng ký tài khoản thành công. Mã OTP đã được gửi đến email.'
    )
  )
})

apiRouter.post('/auth/register/fanpage-admin', (req, res) => {
  const { email, password } = req.body || {}
  const db = getDb()
  const users = db.get('users').value() || []
  const normalizedEmail = (email || '').trim().toLowerCase()

  if (!normalizedEmail) {
    return res.status(400).json(errorEnvelope('Email không được để trống.', 'VALIDATION_ERROR'))
  }

  const existing = users.find((u) => (u.email || '').toLowerCase() === normalizedEmail)
  if (existing) {
    return res.status(400).json(errorEnvelope('Email này đã được đăng ký trên hệ thống.', 'AUTH_EMAIL_EXISTS'))
  }

  const nextId = (users.map((u) => u.id).sort((a, b) => b - a)[0] || 0) + 1
  const username = normalizedEmail.split('@')[0]

  const newUser = {
    id: nextId,
    email: normalizedEmail,
    password: password || '123123',
    firstName: 'Cán bộ',
    lastName: username.charAt(0).toUpperCase() + username.slice(1),
    gender: 'OTHER',
    isActive: true,
    avatarUrl: null,
    createdAt: new Date().toISOString(),
  }

  db.get('users').push(newUser).write()
  db.get('user_roles').push({
    userId: nextId,
    roleId: 3,
    isActive: true,
  }).write()

  return res.json(
    successEnvelope(
      { success: true, email: normalizedEmail, userId: nextId },
      'Đăng ký quản trị viên fanpage thành công. Mã OTP đã được gửi đến email.'
    )
  )
})

apiRouter.post('/auth/refresh-token', (_req, res) => {
  return res.json(successEnvelope(null, 'Làm mới token thành công'))
})

apiRouter.post('/auth/logout', (_req, res) => {
  res.clearCookie('ddd_jwt', { path: '/' })
  res.clearCookie('ddd_refresh', { path: '/' })
  return res.json(successEnvelope(null, 'Đăng xuất thành công'))
})

apiRouter.post('/auth/login/google', (req, res) => {
  const { idToken } = req.body || {}
  if (typeof idToken !== 'string' || !idToken.startsWith('mock-google-token-')) {
    return res.status(400).json(errorEnvelope('Invalid Google credential', 'AUTH.005'))
  }

  const user = getDb().get('users').find({ id: 1 }).value()
  if (!user) {
    return res.status(500).json(errorEnvelope('Mock Google account is unavailable', '004'))
  }

  const token = `mock-jwt-token-${user.id}-${Date.now()}`
  res.cookie('ddd_jwt', token, { httpOnly: true, maxAge: 86400000, sameSite: 'lax', path: '/' })
  res.cookie('ddd_refresh', `mock-refresh-${user.id}-${Date.now()}`, {
    httpOnly: true,
    maxAge: 604800000,
    sameSite: 'lax',
    path: '/',
  })

  const role = `ROLE_${resolveUserRole(user.id)}`
  return res.json(successEnvelope({
    userId: user.id,
    email: user.email,
    role,
    roles: [role],
    user: buildUserProfileDto(user.id),
    tokens: { accessToken: token },
  }, 'Google auth success'))
})

apiRouter.post('/auth/google', (req, res) => {
  const token = 'mock-google-jwt-' + Date.now()
  res.cookie('ddd_jwt', token, { httpOnly: true, maxAge: 86400000, sameSite: 'lax', path: '/' })
  const user = buildStudentProfileDto(1)
  return res.json(successEnvelope({ user, tokens: { accessToken: token } }, 'Google auth success'))
})

apiRouter.post('/auth/verify-otp', (req, res) => {
  const { email } = req.body || {}
  const db = getDb()
  const users = db.get('users').value() || []
  const normalizedEmail = (email || '').trim().toLowerCase()
  let user = users.find((u) => (u.email || '').toLowerCase() === normalizedEmail)

  if (!user && normalizedEmail) {
    const isStaff = normalizedEmail.includes('@ctu.edu.vn') && !normalizedEmail.includes('@student.ctu.edu.vn')
    const nextId = (users.map((u) => u.id).sort((a, b) => b - a)[0] || 0) + 1
    const username = normalizedEmail.split('@')[0]
    user = {
      id: nextId,
      email: normalizedEmail,
      password: '123123',
      firstName: isStaff ? 'Cán bộ' : 'Sinh viên',
      lastName: username.charAt(0).toUpperCase() + username.slice(1),
      gender: 'OTHER',
      isActive: true,
      avatarUrl: null,
      createdAt: new Date().toISOString(),
    }
    db.get('users').push(user).write()
    db.get('user_roles').push({
      userId: nextId,
      roleId: isStaff ? 3 : 2,
      isActive: true,
    }).write()
  }

  const userId = user ? user.id : 999999
  const token = `mock-jwt-token-${userId}-${Date.now()}`

  res.cookie('ddd_jwt', token, {
    httpOnly: true,
    maxAge: 86400000,
    sameSite: 'lax',
    path: '/',
  })

  const fullUserProfile = user ? buildUserProfileDto(user.id) : null

  return res.json(
    successEnvelope(
      {
        success: true,
        user: fullUserProfile,
        tokens: { accessToken: token },
      },
      'Xác thực OTP thành công'
    )
  )
})

apiRouter.post('/auth/send-otp', (_req, res) => {
  return res.json(successEnvelope({ success: true }, 'Mã OTP đã được gửi'))
})

apiRouter.post('/auth/resend-otp', (_req, res) => {
  return res.json(successEnvelope({ success: true }, 'Mã OTP đã được gửi lại'))
})

apiRouter.get('/auth/me', (req, res) => {
  const userId = getCurrentUserIdFromRequest(req)
  const profile = buildUserProfileDto(userId)
  return res.json(successEnvelope(profile))
})

apiRouter.post('/auth/student-profile', (req, res) => {
  const userId = getCurrentUserIdFromRequest(req)
  const db = getDb()
  const { firstName, lastName, studentId, gender, kNumber, majorId, associationId, dateOfBirth, phoneNumber } = req.body || {}

  db.get('users').find({ id: Number(userId) }).assign({
    firstName: firstName || '',
    lastName: lastName || '',
    gender: gender || 'OTHER',
    dateOfBirth: dateOfBirth || null,
    phoneNumber: phoneNumber || '',
  }).write()

  const existingProfile = db.get('student_profiles').find({ userId: Number(userId) }).value()
  if (existingProfile) {
    db.get('student_profiles').find({ userId: Number(userId) }).assign({
      studentId: studentId || existingProfile.studentId,
      kNumber: kNumber || existingProfile.kNumber,
      majorId: majorId || existingProfile.majorId,
      associationId: associationId || existingProfile.associationId,
    }).write()
  } else {
    db.get('student_profiles').push({
      id: Date.now(),
      userId: Number(userId),
      studentId: studentId || '',
      kNumber: kNumber || 49,
      majorId: majorId || 1,
      associationId: associationId || 1,
      academicProgram: 'Đại trà (Chương trình chuẩn)',
      status: 'Đang học',
    }).write()
  }

  const profile = buildUserProfileDto(userId)
  return res.json(successEnvelope(profile, 'Cập nhật hồ sơ sinh viên thành công'))
})

apiRouter.post('/auth/staff-profile', (req, res) => {
  const userId = getCurrentUserIdFromRequest(req)
  const db = getDb()
  const { firstName, lastName, phoneNumber, gender, staffCode, position, department } = req.body || {}

  db.get('users').find({ id: Number(userId) }).assign({
    firstName: firstName || '',
    lastName: lastName || '',
    phoneNumber: phoneNumber || '',
    gender: gender || 'OTHER',
  }).write()

  const existingProfile = db.get('fanpage_admin_profiles').find({ userId: Number(userId) }).value()
  if (existingProfile) {
    db.get('fanpage_admin_profiles').find({ userId: Number(userId) }).assign({
      staffId: staffCode || existingProfile.staffId,
      title: position || existingProfile.title,
      orgName: department || existingProfile.orgName,
      phoneNumber: phoneNumber || existingProfile.phoneNumber,
    }).write()
  } else {
    db.get('fanpage_admin_profiles').push({
      id: Date.now(),
      userId: Number(userId),
      staffId: staffCode || `CB-${userId}`,
      title: position || 'Cán bộ',
      orgName: department || 'Trường Đại học Cần Thơ',
      phoneNumber: phoneNumber || '',
      isActive: true,
    }).write()
  }

  const profile = buildUserProfileDto(userId)
  return res.json(successEnvelope(profile, 'Cập nhật hồ sơ cán bộ thành công'))
})

// -------------------------------------------------------------
// 2. Users & Profiles Endpoints (/api/users)
// -------------------------------------------------------------
apiRouter.get('/users/me/profile', (req, res) => {
  const userId = getCurrentUserIdFromRequest(req)
  const profile = buildUserProfileDto(userId)
  return res.json(successEnvelope(profile))
})

apiRouter.put('/users/me/profile', (req, res) => {
  const userId = getCurrentUserIdFromRequest(req)
  const db = getDb()
  const { firstName, lastName, gender, avatarUrl, kNumber, majorId, schoolId } = req.body || {}
  const major = db.get('majors').find({ id: Number(majorId) }).value()
  if (!major || (schoolId != null && major.schoolId !== Number(schoolId))) {
    return res.status(400).json(errorEnvelope('Ngành học không thuộc khoa/trường đã chọn.'))
  }
  const existing = db.get('student_profiles').find({ userId: Number(userId) }).value()
  if (!existing) return res.status(404).json(errorEnvelope('Chưa có hồ sơ sinh viên.', 'USER.001'))
  db.get('users').find({ id: Number(userId) }).assign({ firstName, lastName, gender, avatarUrl }).write()
  db.get('student_profiles').find({ userId: Number(userId) }).assign({ kNumber, majorId: major.id }).write()
  const profile = buildUserProfileDto(userId)
  return res.json(successEnvelope(profile, 'Cập nhật thành công'))
})

apiRouter.post('/users/me/student-profile', (req, res) => {
  const userId = getCurrentUserIdFromRequest(req)
  const db = getDb()
  if (!['STUDENT', 'ROLE_STUDENT'].includes(resolveUserRole(userId))) {
    return res.status(403).json(errorEnvelope('Chỉ sinh viên được tạo hồ sơ.'))
  }
  if (db.get('student_profiles').find({ userId: Number(userId) }).value()) {
    return res.status(409).json(errorEnvelope('Hồ sơ đã tồn tại.', 'STUDENT.003'))
  }
  const { firstName, lastName, gender, avatarUrl, kNumber, majorId, schoolId } = req.body || {}
  const studentId = String(req.body?.studentId || '').trim().toUpperCase()
  const major = db.get('majors').find({ id: Number(majorId) }).value()
  const school = major && db.get('schools').find({ id: major.schoolId }).value()
  if (!studentId || studentId.length > 50 || !firstName?.trim() || !lastName?.trim() ||
      !['MALE', 'FEMALE', 'OTHER'].includes(gender) || !Number.isInteger(kNumber) || kNumber < 1 || kNumber > 100 ||
      !major || major.isActive === false || !school || school.isActive === false ||
      (schoolId != null && major.schoolId !== Number(schoolId))) {
    return res.status(400).json(errorEnvelope('Thông tin hồ sơ không hợp lệ.'))
  }
  if (db.get('student_profiles').value().some((p) => String(p.studentId || '').toUpperCase() === studentId)) {
    return res.status(409).json(errorEnvelope('Mã số sinh viên đã tồn tại.', 'STUDENT.002'))
  }
  db.get('users').find({ id: Number(userId) }).assign({ firstName, lastName, gender, avatarUrl }).write()
  db.get('student_profiles').push({ id: Date.now(), userId: Number(userId), studentId, kNumber, majorId: major.id, isActive: true }).write()
  return res.status(201).json(successEnvelope(buildUserProfileDto(userId)))
})

apiRouter.patch('/users/me/profile/change-avatar', (req, res) => {
  return res.json(successEnvelope({ avatarUrl: req.body.avatarUrl }, 'Đổi ảnh đại diện thành công'))
})

apiRouter.get('/users/admin/profiles', (req, res) => {
  const { page = 0, size = 10 } = req.query
  const profiles = [buildStudentProfileDto(1)]
  return res.json(successEnvelope(makePageResponse(profiles, page, size)))
})

apiRouter.get('/users/admin', (req, res) => {
  const { page = 0, size = 10 } = req.query
  const users = getDb().get('users').value() || []
  const dtos = users.map((u) => ({
    id: u.id,
    email: u.email,
    role: resolveUserRole(u.id),
    isActive: u.isActive,
  }))
  return res.json(successEnvelope(makePageResponse(dtos, page, size)))
})

// -------------------------------------------------------------
// 3. Events Endpoints (/api/events)
// -------------------------------------------------------------
apiRouter.get('/events', (req, res) => {
  const { keyword, eventTypeId, fanpageId, status, page = 0, size = 10 } = req.query
  let events = getDb().get('events').value() || []

  if (keyword) {
    const kw = String(keyword).toLowerCase()
    events = events.filter(
      (e) =>
        e.name.toLowerCase().includes(kw) ||
        e.description.toLowerCase().includes(kw) ||
        e.location.toLowerCase().includes(kw)
    )
  }
  if (eventTypeId) {
    events = events.filter((e) => e.eventTypeId === Number(eventTypeId))
  }
  if (fanpageId) {
    events = events.filter((e) => e.fanpageId === Number(fanpageId))
  }
  if (status) {
    events = events.filter((e) => e.status === status)
  }

  const currentUserId = getCurrentUserIdFromRequest(req) || 1
  const dtos = events.map((e) => buildEventResponseDto(e, currentUserId))
  return res.json(successEnvelope(makePageResponse(dtos, page, size)))
})

apiRouter.get('/events/fanpage/:fanpageId', (req, res) => {
  const { fanpageId } = req.params
  const { page = 0, size = 10 } = req.query
  const currentUserId = getCurrentUserIdFromRequest(req) || 1
  const events = getDb().get('events').filter({ fanpageId: Number(fanpageId) }).value() || []
  const dtos = events.map((e) => buildEventResponseDto(e, currentUserId))
  return res.json(successEnvelope(makePageResponse(dtos, page, size)))
})

apiRouter.get('/fanpages/:fanpageId/events', (req, res) => {
  const { fanpageId } = req.params
  const { page = 0, size = 10 } = req.query
  const currentUserId = getCurrentUserIdFromRequest(req) || 1
  const events = getDb().get('events').filter({ fanpageId: Number(fanpageId) }).value() || []
  const dtos = events.map((e) => buildEventResponseDto(e, currentUserId))
  return res.json(successEnvelope(makePageResponse(dtos, page, size)))
})

function buildRegistrationCounts(event) {
  const dto = buildEventResponseDto(event)
  return {
    eventId: event.id,
    capacity: event.capacity ?? null,
    maleQuantity: event.maleQuantity ?? null,
    femaleQuantity: event.femaleQuantity ?? null,
    genderConstraint: Boolean(event.genderConstraint),
    registeredCount: dto.registeredCount,
    maleRegisteredCount: dto.maleRegisteredCount,
    femaleRegisteredCount: dto.femaleRegisteredCount,
    isFull: event.capacity != null && dto.registeredCount >= event.capacity,
    isMaleFull: Boolean(event.genderConstraint && event.maleQuantity != null && dto.maleRegisteredCount >= event.maleQuantity),
    isFemaleFull: Boolean(event.genderConstraint && event.femaleQuantity != null && dto.femaleRegisteredCount >= event.femaleQuantity),
    registrationClosed: Boolean(event.dateClose && Date.now() >= new Date(event.dateClose).getTime()),
  }
}
apiRouter.get('/events/registration-counts', (req, res) => {
  const ids = [...new Set(String(req.query.ids || '').split(',').map(Number))]
  if (!ids.length || ids.length > 100 || ids.some((id) => !Number.isSafeInteger(id) || id <= 0)) {
    return res.status(400).json(errorEnvelope('Danh sách mã sự kiện không hợp lệ.'))
  }
  const events = getDb().get('events').value() || []
  return res.json(successEnvelope(ids.map((id) => events.find((e) => e.id === id && e.isActive !== false))
    .filter(Boolean).map(buildRegistrationCounts)))
})
apiRouter.get('/events/:id/registration-counts', (req, res) => {
  const event = getDb().get('events').find({ id: Number(req.params.id) }).value()
  if (!event || event.isActive === false) return res.status(404).json(errorEnvelope('Không tìm thấy sự kiện.', 'EVENT.001'))
  return res.json(successEnvelope(buildRegistrationCounts(event)))
})
apiRouter.get('/events/:id', (req, res) => {
  const { id } = req.params
  const currentUserId = getCurrentUserIdFromRequest(req) || 1
  const event = getDb().get('events').find({ id: Number(id) }).value()
  if (!event) {
    return res.status(404).json(errorEnvelope('Không tìm thấy sự kiện', 'RESOURCE_NOT_FOUND'))
  }
  return res.json(successEnvelope(buildEventResponseDto(event, currentUserId)))
})

apiRouter.post('/events/fanpage-member', (req, res) => {
  const db = getDb()
  const events = db.get('events').value() || []
  const nextId = events.length > 0 ? Math.max(...events.map((e) => e.id)) + 1 : 1

  const newEvent = {
    id: nextId,
    name: req.body.name || 'Sự kiện mới',
    description: req.body.description || '',
    location: req.body.location || 'Khu II, ĐHCT',
    dateOpen: req.body.dateOpen || new Date().toISOString(),
    dateClose: req.body.dateClose || new Date().toISOString(),
    dateHappen: req.body.dateHappen || new Date().toISOString(),
    capacity: Number(req.body.capacity) || 100,
    maleQuantity: req.body.maleQuantity !== undefined && req.body.maleQuantity !== '' ? Number(req.body.maleQuantity) : null,
    femaleQuantity: req.body.femaleQuantity !== undefined && req.body.femaleQuantity !== '' ? Number(req.body.femaleQuantity) : null,
    bannerUrl: req.body.bannerUrl || 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200',
    status: 'PUBLISHED',
    eventTypeId: Number(req.body.eventTypeId) || 1,
    criteriaId: Number(req.body.criteriaId) || 10,
    fanpageId: Number(req.body.fanpageId) || 1,
    semesterId: Number(req.body.semesterId) || 1,
    attendanceMethod: req.body.attendanceMethod || 'MANUAL',
    attendanceSessionType: req.body.attendanceSessionType || 'BOTH',
    isActive: true,
    updatedAt: new Date().toISOString(),
  }

  db.get('events').push(newEvent).write()

  // Save event points if provided
  if (Array.isArray(req.body.eventPoints) && req.body.eventPoints.length > 0) {
    const epList = db.get('event_points').value() || []
    let nextEpId = epList.length > 0 ? Math.max(...epList.map((ep) => ep.id)) + 1 : 1
    req.body.eventPoints.forEach((ep) => {
      db.get('event_points').push({
        id: nextEpId++,
        eventId: newEvent.id,
        pointCategoryId: Number(ep.pointCategoryId),
        point: Number(ep.point) || 5,
      }).write()
    })
  }

  return res.json(successEnvelope(buildEventResponseDto(newEvent), 'Tạo sự kiện thành công'))
})

apiRouter.put('/events/fanpage-member/:id', (req, res) => {
  const { id } = req.params
  const db = getDb()
  const event = db.get('events').find({ id: Number(id) }).value()
  if (!event) {
    return res.status(404).json(errorEnvelope('Không tìm thấy sự kiện', 'RESOURCE_NOT_FOUND'))
  }
  const eventIdNum = Number(id)
  if (Array.isArray(req.body.eventPoints)) {
    db.get('event_points').remove({ eventId: eventIdNum }).write()
    const epList = db.get('event_points').value() || []
    let nextEpId = epList.length > 0 ? Math.max(...epList.map((ep) => ep.id)) + 1 : 1
    req.body.eventPoints.forEach((ep) => {
      db.get('event_points').push({
        id: nextEpId++,
        eventId: eventIdNum,
        pointCategoryId: Number(ep.pointCategoryId),
        point: Number(ep.point) || 5,
      }).write()
    })
  }

  const updated = db.get('events').find({ id: Number(id) }).assign({
    ...req.body,
    updatedAt: new Date().toISOString(),
  }).write()
  return res.json(successEnvelope(buildEventResponseDto(updated), 'Cập nhật sự kiện thành công'))
})

apiRouter.patch('/events/fanpage-member/:id/status', (req, res) => {
  const { id } = req.params
  const { status } = req.query
  const db = getDb()
  const event = db.get('events').find({ id: Number(id) }).assign({ status, updatedAt: new Date().toISOString() }).write()
  return res.json(successEnvelope(event, 'Đổi trạng thái sự kiện thành công'))
})

apiRouter.delete('/events/admin/:id', (req, res) => {
  getDb().get('events').remove({ id: Number(req.params.id) }).write()
  return res.json(successEnvelope(null, 'Xóa sự kiện thành công'))
})

apiRouter.delete('/events/fanpage-member/:id', (req, res) => {
  getDb().get('events').remove({ id: Number(req.params.id) }).write()
  return res.json(successEnvelope(null, 'Xóa sự kiện thành công'))
})

// -------------------------------------------------------------
// 4. Registrations & Attendance Endpoints (/api/registrations)
// -------------------------------------------------------------
// 4. Registrations & Attendance Endpoints (/api/registrations)
// -------------------------------------------------------------
function registerEventInDb(userId, eventId) {
  const db = getDb()
  const uid = Number(userId) || 1
  const eid = Number(eventId)
  const existing = db.get('registrations').find({ userId: uid, eventId: eid }).value()
  if (existing) {
    if (existing.status === 'CANCELLED') {
      db.get('registrations')
        .find({ userId: uid, eventId: eid })
        .assign({
          status: 'REGISTERED',
          regDate: new Date().toISOString(),
          reason: null,
        })
        .write()
    }
    return { isNew: false, registration: existing }
  }

  const newReg = {
    userId: uid,
    eventId: eid,
    regDate: new Date().toISOString(),
    checkInAt: null,
    checkInEvidenceUrl: null,
    checkOutAt: null,
    checkOutEvidenceUrl: null,
    status: 'REGISTERED',
    reason: null,
  }

  db.get('registrations').push(newReg).write()
  return { isNew: true, registration: newReg }
}

function cancelEventInDb(userId, eventId, reason = 'Hủy đăng ký từ giao diện') {
  const db = getDb()
  const uid = Number(userId) || 1
  const eid = Number(eventId)
  const existing = db.get('registrations').find({ userId: uid, eventId: eid }).value()
  if (existing) {
    db.get('registrations')
      .find({ userId: uid, eventId: eid })
      .assign({
        status: 'CANCELLED',
        reason,
      })
      .write()
    return true
  }
  return false
}

apiRouter.post('/registrations/me/events/:eventId', (req, res) => {
  const eventId = Number(req.params.eventId)
  const currentUserId = getCurrentUserIdFromRequest(req) || 1
  const result = registerEventInDb(currentUserId, eventId)
  return res.json(
    successEnvelope(
      {
        id: `reg-${eventId}`,
        eventId,
        registeredAt: result.registration.regDate,
        status: 'CONFIRMED',
      },
      'Đăng ký tham gia sự kiện thành công'
    )
  )
})

apiRouter.post('/registrations', (req, res) => {
  const eventId = Number(req.body?.eventId)
  const currentUserId = getCurrentUserIdFromRequest(req) || 1
  if (!eventId || isNaN(eventId)) {
    return res.status(400).json(errorEnvelope('Thiếu mã sự kiện (eventId)'))
  }
  const result = registerEventInDb(currentUserId, eventId)
  return res.json(
    successEnvelope(
      {
        id: `reg-${eventId}`,
        eventId,
        registeredAt: result.registration.regDate,
        status: 'CONFIRMED',
      },
      'Đăng ký tham gia sự kiện thành công'
    )
  )
})

apiRouter.patch('/registrations/me/events/:eventId/cancel', (req, res) => {
  const eventId = Number(req.params.eventId)
  const currentUserId = getCurrentUserIdFromRequest(req) || 1
  cancelEventInDb(currentUserId, eventId, req.body?.reason)
  return res.json(successEnvelope({ cancelled: true, eventId }, 'Hủy đăng ký thành công'))
})

apiRouter.get('/registrations/me/history', (req, res) => {
  const { page = 0, size = 10 } = req.query
  const db = getDb()
  const currentUserId = getCurrentUserIdFromRequest(req)
  const userProfile = buildUserProfileDto(currentUserId)
  const registrations = db.get('registrations').filter({ userId: currentUserId }).value() || []
  const events = db.get('events').value() || []
  const fanpages = db.get('fanpages').value() || []
  const eventPoints = db.get('event_points').value() || []
  const pointCategories = db.get('point_categories').value() || []
  const criterias = db.get('criterias').value() || []

  // Map backend status -> UI history status
  function mapStatus(backendStatus, ev) {
    if (backendStatus === 'COMPLETED') return 'COMPLETED'
    if (backendStatus === 'CANCELLED') return 'CANCELLED'
    if (backendStatus === 'REJECTED') return 'ABSENT'
    if (backendStatus === 'CHECKED_IN') return 'UPCOMING' // still at event
    // REGISTERED — check if event date is past
    if (ev && ev.dateHappen) {
      const happenDate = new Date(ev.dateHappen)
      if (happenDate < new Date()) return 'ABSENT' // past event, never checked in
    }
    return 'UPCOMING'
  }

  const historyDtos = registrations.map((r) => {
    const ev = events.find((e) => e.id === r.eventId) || {}
    const fp = fanpages.find((f) => f.id === ev.fanpageId)
    const criteria = criterias.find((c) => c.id === ev.criteriaId)

    // Build benefits from event_points
    const evPoints = eventPoints.filter((ep) => ep.eventId === r.eventId)
    const benefits = evPoints.map((ep) => {
      const pc = pointCategories.find((c) => c.id === ep.pointCategoryId)
      const shortName = pc ? pc.note || pc.name : 'ĐRL'
      return `${ep.point}đ ${shortName}`
    })
    if (criteria && criteria.name) {
      benefits.push(`SV5T: ${criteria.name.replace('Tiêu chuẩn ', '')}`)
    }

    // Format date strings for Vietnamese display
    const happenDate = ev.dateHappen ? new Date(ev.dateHappen) : new Date()
    const weekdays = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7']
    const timeHappen = `${String(happenDate.getHours()).padStart(2,'0')}h${String(happenDate.getMinutes()).padStart(2,'0')}, ${String(happenDate.getDate()).padStart(2,'0')}/${String(happenDate.getMonth()+1).padStart(2,'0')}/${happenDate.getFullYear()}`
    const dateHappen = `${weekdays[happenDate.getDay()]}, ${String(happenDate.getDate()).padStart(2,'0')}/${String(happenDate.getMonth()+1).padStart(2,'0')}/${happenDate.getFullYear()}`

    const uiStatus = mapStatus(r.status, ev)

    return {
      // Backend canonical fields
      eventId: r.eventId,
      regDate: r.regDate,
      checkInAt: r.checkInAt,
      checkOutAt: r.checkOutAt,
      evidenceUrl: r.checkInEvidenceUrl,
      reason: r.reason,
      eventName: ev.name || 'Sự kiện CTU',
      location: ev.location || 'Hội trường Rùa',
      dateOpen: ev.dateOpen,
      dateClose: ev.dateClose,
      bannerUrl: ev.bannerUrl || '',
      // UI RegisteredEventItem fields
      id: `reg-${r.userId}-${r.eventId}`,
      title: ev.name || 'Sự kiện CTU',
      organizer: {
        name: fp ? fp.name : 'Đoàn Trường ĐHCT',
        avatarUrl: fp ? fp.avatarUrl : '',
        isVerified: fp ? fp.status === 'ACTIVE' : false,
      },
      timeHappen,
      dateHappen,
      status: uiStatus,
      attendanceMethod: ev.attendanceMethod || 'MANUAL',
      attendanceSessionType: ev.attendanceSessionType || 'BOTH',
      pointsCategory: benefits.length > 0 ? `ĐRL: +${benefits[0]}` : '',
      criteriaSv5t: criteria ? criteria.name : '',
      benefits,
      extraBenefitsCount: Math.max(0, benefits.length - 2),
      capacity: ev.capacity || 100,
      registeredCount: (db.get('registrations').filter({ eventId: r.eventId }).value() || []).length,
      registrationDate: r.regDate,
      attendanceSessions: r.checkInAt ? [
        {
          id: `session-${r.eventId}-1`,
          sessionName: 'Buổi chính',
          checkInTime: r.checkInAt,
          checkedBy: 'Hệ thống tự động',
          status: r.checkOutAt ? 'VALID' : (r.checkInAt ? 'VALID' : 'NOT_STARTED'),
        },
      ] : [
        {
          id: `session-${r.eventId}-1`,
          sessionName: 'Buổi chính',
          status: 'NOT_STARTED',
        },
      ],
      canCancel: uiStatus === 'UPCOMING',
      canRequestAbsence: uiStatus === 'UPCOMING',
      hasProof: Boolean(r.checkInEvidenceUrl),
      studentInfo: {
        mssv: userProfile ? (userProfile.studentId || '') : '',
        fullName: userProfile ? userProfile.name : (r.userId === 1 ? 'Đoàn Tài Lộc' : 'Thành viên'),
      },
    }
  })

  return res.json(successEnvelope(makePageResponse(historyDtos, page, size)))
})

apiRouter.get('/registrations/me/upcoming', (req, res) => {
  const db = getDb()
  const currentUserId = getCurrentUserIdFromRequest(req)
  const registrations = db.get('registrations').filter({ userId: currentUserId, status: 'REGISTERED' }).value() || []
  const events = db.get('events').value() || []

  const dtos = registrations.map((r) => {
    const ev = events.find((e) => e.id === r.eventId) || {}
    return {
      eventId: r.eventId,
      regDate: r.regDate,
      status: r.status,
      eventName: ev.name,
      location: ev.location,
      dateHappen: ev.dateHappen,
      bannerUrl: ev.bannerUrl,
    }
  })
  return res.json(successEnvelope(dtos))
})

apiRouter.patch('/registrations/me/events/:eventId/check-in', (req, res) => {
  const eventId = Number(req.params.eventId)
  const currentUserId = getCurrentUserIdFromRequest(req)
  getDb()
    .get('registrations')
    .find({ userId: currentUserId, eventId })
    .assign({
      status: 'CHECKED_IN',
      checkInAt: new Date().toISOString(),
      checkInEvidenceUrl: req.body.proofUrl || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200',
    })
    .write()
  return res.json(successEnvelope(null, 'Điểm danh vào thành công'))
})

apiRouter.patch('/registrations/me/events/:eventId/check-out', (req, res) => {
  const eventId = Number(req.params.eventId)
  const currentUserId = getCurrentUserIdFromRequest(req)
  getDb()
    .get('registrations')
    .find({ userId: currentUserId, eventId })
    .assign({
      status: 'COMPLETED',
      checkOutAt: new Date().toISOString(),
      checkOutEvidenceUrl: req.body.proofUrl || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200',
    })
    .write()
  return res.json(successEnvelope(null, 'Điểm danh ra thành công'))
})

apiRouter.get('/registrations/fanpage-member/fanpages/:fanpageId/events/:eventId/attendees', (req, res) => {
  const eventId = Number(req.params.eventId)
  const db = getDb()
  let registrations = db.get('registrations').filter({ eventId }).value() || []

  // If this event has no registrations yet in mock/db.json, fallback to event 2 registrations for demo display
  if (registrations.length === 0) {
    registrations = db.get('registrations').filter({ eventId: 2 }).value() || []
  }

  const users = db.get('users').value() || []
  const studentProfiles = db.get('student_profiles').value() || []
  const majors = db.get('majors').value() || []

  const attendees = registrations.map((r, idx) => {
    const user = users.find((u) => u.id === r.userId) || {}
    const profile = studentProfiles.find((sp) => sp.userId === r.userId) || {}
    const major = majors.find((m) => m.id === profile.majorId) || {}

    // Synchronize check-in status:
    let status = r.status || 'APPROVED'
    if (status === 'REGISTERED') {
      if (r.checkInAt && r.checkOutAt) {
        status = 'COMPLETED'
      } else if (r.checkInAt) {
        status = 'ENTRY_CHECKED'
      } else {
        status = 'APPROVED'
      }
    }

    const regDateFormatted = r.regDate ? r.regDate.replace('T', ' ').substring(0, 16) : '2026-10-02 09:15'
    const entryTime = r.checkInAt ? r.checkInAt.split('T')[1]?.substring(0, 5) : undefined
    const exitTime = r.checkOutAt ? r.checkOutAt.split('T')[1]?.substring(0, 5) : undefined

    return {
      id: `reg-${r.userId}-${eventId}`,
      userId: String(r.userId),
      studentId: profile.studentId || `B2${idx}00${r.userId}`,
      fullName: user.firstName && user.lastName ? `${user.lastName} ${user.firstName}` : (user.firstName || 'Sinh viên'),
      major: major.name || 'Công nghệ Thông tin',
      kNumber: profile.kNumber || 47,
      email: user.email || `student${r.userId}@ctu.edu.vn`,
      phone: user.phoneNumber || '0901 234 567',
      avatarUrl: user.avatarUrl,
      registeredAt: regDateFormatted,
      status: status,
      entryCheckInTime: entryTime,
      checkOutTime: exitTime,
      evidenceUrl: r.checkInEvidenceUrl || r.checkOutEvidenceUrl || undefined,
      startEvidenceUrl: r.checkInEvidenceUrl || undefined,
      endEvidenceUrl: r.checkOutEvidenceUrl || undefined,
    }
  })

  return res.json(successEnvelope(attendees))
})

apiRouter.post('/registrations/fanpage-member/fanpages/:fanpageId/events/:eventId/finalize', (req, res) => {
  const eventId = Number(req.params.eventId)
  const { attendees } = req.body || {}
  const db = getDb()

  // Update registrations in db if attendees array is provided
  if (Array.isArray(attendees)) {
    attendees.forEach((att) => {
      const uId = Number(att.userId)
      const existing = db.get('registrations').find({ eventId, userId: uId }).value()
      if (existing) {
        db.get('registrations')
          .find({ eventId, userId: uId })
          .assign({
            status: att.status === 'COMPLETED' ? 'COMPLETED' : 'ABSENTED',
            checkInAt: att.entryCheckInTime ? `2026-10-12T${att.entryCheckInTime}:00Z` : existing.checkInAt,
            checkOutAt: att.checkOutTime ? `2026-10-12T${att.checkOutTime}:00Z` : existing.checkOutAt,
          })
          .write()
      }
    })
  }

  // Update event status to CLOSED in db
  const event = db.get('events').find({ id: eventId }).value()
  if (event) {
    db.get('events').find({ id: eventId }).assign({ status: 'CLOSED' }).write()
  }

  return res.json(
    successEnvelope(
      { eventId, status: 'CLOSED' },
      'Cập nhật danh sách điểm danh và hoàn thành sự kiện thành công'
    )
  )
})


// -------------------------------------------------------------
// 5. Fanpages Endpoints (/api/fanpages)
// -------------------------------------------------------------
apiRouter.get('/fanpages/following', (req, res) => {
  const currentUserId = getCurrentUserIdFromRequest(req) || 1
  const { page = 0, size = 10 } = req.query
  const db = getDb()
  const followings = db.get('followings').filter({ userId: Number(currentUserId) }).value() || []
  const fanpageIds = new Set(followings.map((f) => f.fanpageId))
  const fanpages = db.get('fanpages').filter((fp) => fanpageIds.has(fp.id) && fp.status === 'ACTIVE').value() || []
  return res.json(successEnvelope(makePageResponse(fanpages, page, size)))
})

apiRouter.get('/fanpages', (req, res) => {
  const { page = 0, size = 10, keyword } = req.query
  let fanpages = getDb().get('fanpages').filter({ status: 'ACTIVE' }).value() || []

  if (keyword) {
    const kw = String(keyword).toLowerCase()
    fanpages = fanpages.filter((f) => f.name.toLowerCase().includes(kw) || f.orgName.toLowerCase().includes(kw))
  }

  return res.json(successEnvelope(makePageResponse(fanpages, page, size)))
})

apiRouter.get('/fanpages/fanpage-admin/my-fanpages', (req, res) => {
  const currentUserId = getCurrentUserIdFromRequest(req)
  const db = getDb()
  const memberEntries = db.get('fanpage_members').filter({ userId: Number(currentUserId), isActive: true }).value() || []
  const myFanpageIds = memberEntries.map((m) => m.fanpageId)
  const allFanpages = db.get('fanpages').value() || []
  const myFanpages = allFanpages.filter((fp) => myFanpageIds.includes(fp.id))
  return res.json(successEnvelope(myFanpages))
})

apiRouter.get('/fanpages/fanpage-admin/invitations', (req, res) => {
  const currentUserId = getCurrentUserIdFromRequest(req)
  const db = getDb()
  const invitations = db.get('fanpage_invitations').filter({ userId: Number(currentUserId) }).value() || []
  const fanpages = db.get('fanpages').value() || []
  const enriched = invitations.map((inv) => {
    const fp = fanpages.find((f) => f.id === inv.fanpageId)
    return {
      ...inv,
      avatarUrl: inv.avatarUrl || fp?.avatarUrl || null,
    }
  })
  return res.json(successEnvelope(enriched))
})

apiRouter.patch('/fanpages/fanpage-admin/invitations/:id', (req, res) => {
  const { id } = req.params
  const { status } = req.body || {}
  const invitation = getDb().get('fanpage_invitations').find({ id }).value()
  if (!invitation) {
    return res.status(404).json(errorEnvelope('Không tìm thấy lời mời', 'RESOURCE_NOT_FOUND'))
  }
  getDb().get('fanpage_invitations').find({ id }).assign({ status: status || 'ACCEPTED' }).write()
  return res.json(successEnvelope({ success: true, id, status: status || 'ACCEPTED' }, 'Cập nhật lời mời thành công'))
})

apiRouter.post('/fanpages/fanpage-admin/register', (req, res) => {
  const { name, description, avatarUrl, orgType, orgName, parentOrg, helpContact, helpPhone } = req.body || {}
  const db = getDb()
  const nextId = (db.get('fanpages').map('id').value().sort((a, b) => b - a)[0] || 0) + 1
  const newFanpage = {
    id: nextId,
    name: name || 'Fanpage mới',
    description: description || '',
    avatarUrl: avatarUrl || 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=120&auto=format&fit=crop&q=60',
    status: 'PENDING',
    orgType: orgType || 'CLUB',
    orgName: orgName || name,
    parentOrg: parentOrg || 'Trường Đại học Cần Thơ',
    helpContact: helpContact || '',
    helpPhone: helpPhone || '',
    followersCount: 0,
    eventsCount: 0,
    isActive: true,
    createdAt: new Date().toISOString(),
  }
  db.get('fanpages').push(newFanpage).write()
  const currentUserId = getCurrentUserIdFromRequest(req)
  db.get('fanpage_members').push({
    fanpageId: nextId,
    userId: currentUserId,
    role: 'ADMIN',
    isActive: true,
    createdAt: new Date().toISOString(),
  }).write()
  return res.json(successEnvelope(newFanpage, 'Gửi yêu cầu đăng ký fanpage thành công. Hồ sơ đang chờ phê duyệt.'))
})


apiRouter.get('/fanpages/:fanpageId', (req, res) => {
  const { fanpageId } = req.params
  const fanpage = getDb().get('fanpages').find({ id: Number(fanpageId) }).value()
  if (!fanpage) {
    return res.status(404).json(errorEnvelope('Không tìm thấy fanpage', 'RESOURCE_NOT_FOUND'))
  }
  const realEventsCount = (getDb().get('events').filter({ fanpageId: Number(fanpageId) }).value() || []).length
  const dto = {
    ...fanpage,
    followerCount: fanpage.followersCount ?? fanpage.followerCount ?? 0,
    eventCount: realEventsCount,
    email: fanpage.helpContact ?? fanpage.email ?? '',
    phone: fanpage.helpPhone ?? fanpage.phone ?? '',
    description: fanpage.description ?? '',
    isFollowing: true,
  }
  return res.json(successEnvelope(dto))
})

apiRouter.get('/fanpages/:fanpageId/events', (req, res) => {
  const { fanpageId } = req.params
  const { page = 0, size = 10 } = req.query
  const currentUserId = getCurrentUserIdFromRequest(req) || 1
  const events = getDb().get('events').filter({ fanpageId: Number(fanpageId) }).value() || []
  const fanpage = getDb().get('fanpages').find({ id: Number(fanpageId) }).value()
  const dtos = events.map((ev) => {
    const base = buildEventResponseDto(ev, currentUserId)
    return {
      ...base,
      eventId: String(ev.id),
      title: ev.name,
      location: typeof ev.location === 'string' ? ev.location : (ev.location?.address || 'Đại học Cần Thơ'),
      authorName: fanpage ? fanpage.name : 'Ban Tổ Chức',
      authorAvatarUrl: fanpage ? fanpage.avatarUrl : 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=120',
      timeAgo: '1 ngày trước',
      benefits: base.pointsReward || 'Cộng điểm rèn luyện',
      capacityText: `${ev.capacity || 100} sinh viên`,
      commentsCount: 12,
      sharesCount: 5,
    }
  })
  return res.json(successEnvelope(makePageResponse(dtos, page, size)))
})

apiRouter.get('/fanpages/:fanpageId/members', (req, res) => {
  const { fanpageId } = req.params
  const db = getDb()
  const members = db.get('fanpage_members').filter({ fanpageId: Number(fanpageId), isActive: true }).value() || []
  const dtos = members.map((m) => {
    const user = db.get('users').find({ id: Number(m.userId) }).value() || {}
    const studentProfile = db.get('student_profiles').find({ userId: Number(m.userId) }).value()
    const staffProfile = db.get('fanpage_admin_profiles').find({ userId: Number(m.userId) }).value()
    const fullName = `${user.lastName || ''} ${user.firstName || ''}`.trim() || 'Thành viên'
    return {
      id: `mem-${m.userId}`,
      userId: String(m.userId),
      staffId: studentProfile ? studentProfile.studentCode : (staffProfile ? staffProfile.staffId : `TV-${m.userId}`),
      fullName,
      email: user.email || '',
      avatarText: fullName.substring(0, 2).toUpperCase(),
      avatarUrl: user.avatarUrl || '',
      role: m.role || 'COLLABORATOR',
      title: m.role === 'ADMIN' ? 'Quản trị viên (Trưởng ban)' : 'Cộng tác viên ban tổ chức',
      phone: user.phoneNumber || '0901234567',
      joinedAt: m.createdAt ? m.createdAt.split('T')[0] : '2026-09-01',
      isActive: m.isActive !== false,
    }
  })
  return res.json(successEnvelope(dtos))
})

apiRouter.post('/fanpages/fanpage-admin/:fanpageId/add-member/:userId', (req, res) => {
  const { fanpageId, userId } = req.params
  const role = req.body?.role || 'COLLABORATOR'
  const db = getDb()
  const existing = db.get('fanpage_members').find({ fanpageId: Number(fanpageId), userId: Number(userId) }).value()
  if (existing) {
    db.get('fanpage_members').find({ fanpageId: Number(fanpageId), userId: Number(userId) }).assign({ isActive: true, role }).write()
  } else {
    db.get('fanpage_members').push({
      fanpageId: Number(fanpageId),
      userId: Number(userId),
      role,
      isActive: true,
      createdAt: new Date().toISOString(),
    }).write()
  }
  return res.json(successEnvelope(null, 'Thêm thành viên thành công'))
})

apiRouter.post('/fanpages/fanpage-admin/:fanpageId/remove-member/:userId', (req, res) => {
  const { fanpageId, userId } = req.params
  const db = getDb()
  db.get('fanpage_members').remove({ fanpageId: Number(fanpageId), userId: Number(userId) }).write()
  return res.json(successEnvelope(null, 'Xóa thành viên khỏi fanpage thành công'))
})

apiRouter.put('/fanpages/fanpage-admin/:fanpageId', (req, res) => {
  const { fanpageId } = req.params
  const db = getDb()
  const fanpage = db.get('fanpages').find({ id: Number(fanpageId) }).value()
  if (!fanpage) {
    return res.status(404).json(errorEnvelope('Không tìm thấy fanpage', 'RESOURCE_NOT_FOUND'))
  }
  const updates = req.body || {}
  const updatedFanpage = {
    ...fanpage,
    ...(updates.name && { name: updates.name }),
    ...(updates.fullName && { orgName: updates.fullName }),
    ...(updates.code && { code: updates.code }),
    ...(updates.description !== undefined && { description: updates.description }),
    ...(updates.avatarUrl !== undefined && { avatarUrl: updates.avatarUrl }),
    ...(updates.helpContact !== undefined && { helpContact: updates.helpContact }),
    ...(updates.email !== undefined && { helpContact: updates.email, email: updates.email }),
    ...(updates.helpPhone !== undefined && { helpPhone: updates.helpPhone }),
    ...(updates.phone !== undefined && { helpPhone: updates.phone, phone: updates.phone }),
    ...(updates.address !== undefined && { address: updates.address }),
    ...(updates.parentOrg !== undefined && { parentOrg: updates.parentOrg }),
    ...(updates.orgType !== undefined && { orgType: updates.orgType }),
    updatedAt: new Date().toISOString(),
  }
  db.get('fanpages').find({ id: Number(fanpageId) }).assign(updatedFanpage).write()
  return res.json(successEnvelope(updatedFanpage, 'Cập nhật thông tin fanpage thành công'))
})

apiRouter.get('/fanpages/:fanpageId/activity-stats', (req, res) => {
  const { fanpageId } = req.params
  const stats = getDb().get('fanpage_statistics').find({ fanpageId: Number(fanpageId) }).value()
  if (stats) {
    return res.json(successEnvelope(stats))
  }
  const events = getDb().get('events').filter({ fanpageId: Number(fanpageId) }).value() || []
  return res.json(successEnvelope({
    periodLabel: '7 ngày gần nhất',
    eventsCount: events.length,
    interactionsCount: 120,
    newFollowersCount: 15,
    responseRatePercent: 95,
    pendingCommentsCount: 0,
  }))
})

apiRouter.get('/fanpages/:fanpageId/upcoming-reminder', (req, res) => {
  const { fanpageId } = req.params
  const events = getDb().get('events').filter({ fanpageId: Number(fanpageId) }).value() || []
  const now = new Date().toISOString()
  const upcoming = events.find((e) => e.dateHappen >= now) || events[0]
  if (!upcoming) {
    return res.json(successEnvelope(null))
  }
  const happen = new Date(upcoming.dateHappen)
  const monthText = `TH${happen.getMonth() + 1}`
  const dayText = String(happen.getDate()).padStart(2, '0')
  const dateText = `${dayText}/${String(happen.getMonth() + 1).padStart(2, '0')}/${happen.getFullYear()}`
  const registrations = (getDb().get('registrations').filter({ eventId: upcoming.id }).value() || []).length
  return res.json(successEnvelope({
    id: String(upcoming.id),
    title: upcoming.name,
    monthText,
    dayText,
    registrationsCount: registrations || upcoming.capacity || 100,
    dateText,
  }))
})

// -------------------------------------------------------------
// 6. Semesters & Academic Years (/api/semesters & /api/academic-years)
// -------------------------------------------------------------
apiRouter.get('/semesters', (_req, res) => {
  const semesters = getDb().get('semesters').value() || []
  return res.json(successEnvelope(semesters))
})

apiRouter.get('/semesters/current', (_req, res) => {
  const semester = getDb().get('semesters').find({ status: 'ACTIVE' }).value()
  return res.json(successEnvelope(semester))
})

apiRouter.get('/semesters/:id', (req, res) => {
  const semester = getDb().get('semesters').find({ id: Number(req.params.id) }).value()
  return res.json(successEnvelope(semester))
})

apiRouter.get('/academic-years', (_req, res) => {
  const years = getDb().get('academic_years').value() || []
  return res.json(successEnvelope(years))
})

apiRouter.get('/academic-years/current', (_req, res) => {
  const year = getDb().get('academic_years').find({ id: 2 }).value()
  return res.json(successEnvelope(year))
})

// -------------------------------------------------------------
// 7. Training Point Categories & Criteria (/api/point-categories & /api/criterias)
// -------------------------------------------------------------
apiRouter.get('/point-categories', (_req, res) => {
  const categories = getDb().get('point_categories').value() || []
  return res.json(successEnvelope(categories))
})
apiRouter.get('/point_categories', (_req, res) => {
  const categories = getDb().get('point_categories').value() || []
  return res.json(successEnvelope(categories))
})

apiRouter.get('/point-categories/:id', (req, res) => {
  const category = getDb().get('point_categories').find({ id: Number(req.params.id) }).value()
  return res.json(successEnvelope(category))
})

apiRouter.get('/criterias', (_req, res) => {
  const criterias = getDb().get('criterias').value() || []
  return res.json(successEnvelope(criterias))
})

apiRouter.get('/criterias/:id', (req, res) => {
  const criteria = getDb().get('criterias').find({ id: Number(req.params.id) }).value()
  return res.json(successEnvelope(criteria))
})

// -------------------------------------------------------------
// 8. Student Progress & Point Aggregates (/api/student & /api/student-semester-points)
// -------------------------------------------------------------
apiRouter.get('/student/criteria-progress', (req, res) => {
  const currentUserId = getCurrentUserIdFromRequest(req)
  const academicYearId = Number(req.query.academicYearId) || 2
  const allCriterias = getDb().get('criterias').value() || []
  const allProgress = getDb().get('student_criteria_progress').value() || []
  const progressList = allProgress.filter(
    (p) => (p.userId === currentUserId || p.userId === 1) && (p.academicYearId === academicYearId || !p.academicYearId)
  )

  const progressMap = new Map()
  progressList.forEach((p) => {
    progressMap.set(p.criteriaId, p)
  })

  // Build recursive node
  function buildNode(c) {
    const directChildren = allCriterias
      .filter((child) => child.parentId === c.id)
      .sort((a, b) => a.childrenOrder - b.childrenOrder)
      .map(buildNode)

    const isLeaf = directChildren.length === 0
    let isCompleted = false
    let completionSource = null
    let completedAt = null
    let note = c.note || null

    if (isLeaf) {
      const p = progressMap.get(c.id)
      if (p) {
        isCompleted = true
        completionSource = p.completionSource || 'MANUAL'
        completedAt = p.createdAt || '2026-08-15T14:00:00Z'
        if (p.note) note = p.note
      }
    } else {
      // Group evaluation logic
      if (c.id === 103) {
        // 1.3 requires at least 1 of 5
        const doneCount = directChildren.filter((ch) => ch.isCompleted).length
        isCompleted = doneCount >= 1
      } else if (c.id === 10) {
        // Standard 1 requires 101, 102, 103 (all 3)
        isCompleted = directChildren.length > 0 && directChildren.every((ch) => ch.isCompleted)
      } else if (c.id === 20) {
        // Standard 2 requires 201, 202
        isCompleted = directChildren.length > 0 && directChildren.every((ch) => ch.isCompleted)
      } else if (c.id === 30 || c.id === 40) {
        // Standard 3 & 4 require at least 1
        isCompleted = directChildren.some((ch) => ch.isCompleted)
      } else if (c.id === 50) {
        // Standard 5 requires at least 2 of 3 (501, 502, 503)
        const done = directChildren.filter((ch) => ch.isCompleted).length
        isCompleted = done >= 2
      } else if (c.id === 501 || c.id === 502 || c.id === 503) {
        // Sub standards in 5 require at least 1 child
        isCompleted = directChildren.some((ch) => ch.isCompleted)
      } else {
        isCompleted = directChildren.length > 0 && directChildren.every((ch) => ch.isCompleted)
      }
    }

    const completedChildren = directChildren.filter((ch) => ch.isCompleted).length
    let requiredChildren = null
    if (c.id === 10) requiredChildren = 3
    else if (c.id === 20) requiredChildren = 2
    else if (c.id === 30) requiredChildren = 1
    else if (c.id === 40) requiredChildren = 1
    else if (c.id === 50) requiredChildren = 2
    else if (c.id === 103) requiredChildren = 1
    else if (c.id === 501 || c.id === 502 || c.id === 503) requiredChildren = 1
    else if (directChildren.length > 0) requiredChildren = directChildren.length

    return {
      criteriaId: c.id,
      name: c.name,
      note,
      scope: c.scope,
      level: c.level,
      childrenOrder: c.childrenOrder,
      requiredChildren,
      isCompleted,
      completedChildren,
      totalChildren: directChildren.length,
      completionSource,
      completedAt,
      children: directChildren,
    }
  }

  // Level 1 main standards (10, 20, 30, 40, 50)
  const rootStandards = allCriterias
    .filter((c) => c.level === 1)
    .sort((a, b) => a.childrenOrder - b.childrenOrder)
    .map(buildNode)

  const completedMain = rootStandards.filter((s) => s.isCompleted).length

  // Count total and completed leaves
  let totalLeaves = 0
  let completedLeaves = 0
  function countLeaves(node) {
    if (node.children.length === 0) {
      totalLeaves++
      if (node.isCompleted) completedLeaves++
      return
    }
    node.children.forEach(countLeaves)
  }
  rootStandards.forEach(countLeaves)

  const academicYearObj = getDb().get('academic_years').find({ id: academicYearId }).value()
  const academicYearLabel = academicYearObj ? academicYearObj.code : '2026 - 2027'

  const progressDto = {
    academicYearId,
    academicYear: academicYearLabel,
    completedLeafCriteria: completedLeaves,
    totalLeafCriteria: totalLeaves,
    completedMainCriteria: completedMain,
    totalMainCriteria: rootStandards.length,
    criteria: rootStandards,
  }

  return res.json(successEnvelope(progressDto))
})

apiRouter.patch('/student/criteria/:criteriaId/progress', (req, res) => {
  const currentUserId = getCurrentUserIdFromRequest(req)
  const criteriaId = Number(req.params.criteriaId)
  const { academicYearId, completed, note } = req.body

  const db = getDb()
  const existing = db.get('student_criteria_progress').find({
    userId: currentUserId,
    criteriaId,
    academicYearId: Number(academicYearId) || 2,
  }).value()

  if (completed) {
    if (existing) {
      db.get('student_criteria_progress')
        .find({ id: existing.id })
        .assign({
          completionSource: 'MANUAL',
          note: note !== undefined ? note : existing.note,
          updatedAt: new Date().toISOString(),
        })
        .write()
    } else {
      const nextId = (db.get('student_criteria_progress').map('id').value().sort((a, b) => b - a)[0] || 0) + 1
      db.get('student_criteria_progress').push({
        id: nextId,
        userId: currentUserId,
        criteriaId,
        academicYearId: Number(academicYearId) || 2,
        eventId: null,
        completionSource: 'MANUAL',
        note: note || 'Sinh viên tự đánh giá đạt tiêu chuẩn',
        isActive: true,
        createdAt: new Date().toISOString(),
      }).write()
    }
  } else {
    if (existing) {
      db.get('student_criteria_progress').remove({ id: existing.id }).write()
    }
  }

  return res.json(successEnvelope(null, 'Cập nhật tiến độ tiêu chí thành công'))
})

apiRouter.get('/student-semester-points/me/semesters/:semesterId', (req, res) => {
  const currentUserId = getCurrentUserIdFromRequest(req)
  const semId = Number(req.params.semesterId) || 1
  const allPts = getDb().get('student_semester_points').value() || []
  let points = allPts.filter((p) => (p.userId === currentUserId || p.userId === 1) && (p.semesterId === semId || !p.semesterId))
  if (points.length === 0) {
    points = allPts.filter((p) => p.semesterId === semId || !p.semesterId)
  }
  return res.json(successEnvelope(points))
})

apiRouter.get('/point-transactions/me/semesters/:semesterId/point-categories/:pointCategoryId', (req, res) => {
  const currentUserId = getCurrentUserIdFromRequest(req)
  const semId = Number(req.params.semesterId) || 1
  const catId = Number(req.params.pointCategoryId)
  const allTx = getDb().get('point_transactions').value() || []
  const tx = allTx.filter((t) =>
    (t.userId === currentUserId || t.userId === 1) &&
    (t.semesterId === semId || !t.semesterId) &&
    t.pointCategoryId === catId
  )
  return res.json(successEnvelope(tx))
})

apiRouter.get('/point-transactions/me/semesters/:semesterId', (req, res) => {
  const currentUserId = getCurrentUserIdFromRequest(req)
  const semId = Number(req.params.semesterId) || 1
  const allTx = getDb().get('point_transactions').value() || []
  const semTx = allTx.filter((t) => t.semesterId === semId || !t.semesterId)

  if (currentUserId === 1) {
    const tx = semTx.filter((t) => t.userId === 1)
    return res.json(successEnvelope(tx))
  }

  // Overlay user's personal manual changes on top of default seed records
  const userTx = semTx.filter((t) => t.userId === currentUserId)
  const userCatKeys = new Set(userTx.map((t) => `${t.pointCategoryId}-${t.type}`))
  const defaultTx = semTx.filter((t) => t.userId === 1 && !userCatKeys.has(`${t.pointCategoryId}-${t.type}`))

  return res.json(successEnvelope([...defaultTx, ...userTx]))
})

apiRouter.post('/point-transactions/me', (req, res) => {
  const currentUserId = getCurrentUserIdFromRequest(req)
  const { semesterId, pointCategoryId, points, description } = req.body

  const db = getDb()
  const existing = db.get('point_transactions').find({
    userId: currentUserId,
    semesterId: Number(semesterId),
    pointCategoryId: Number(pointCategoryId),
    type: 'MANUAL',
  }).value()

  if (existing) {
    db.get('point_transactions')
      .find({ id: existing.id })
      .assign({ points: Number(points), description: description || existing.description, updatedAt: new Date().toISOString() })
      .write()
  } else {
    const nextId = (db.get('point_transactions').map('id').value().sort((a, b) => b - a)[0] || 0) + 1
    db.get('point_transactions').push({
      id: nextId,
      userId: currentUserId,
      semesterId: Number(semesterId),
      pointCategoryId: Number(pointCategoryId),
      eventId: null,
      points: Number(points),
      type: 'MANUAL',
      status: 'CONFIRMED',
      description: description || 'Sinh viên tự đánh giá',
      createdAt: new Date().toISOString(),
    }).write()
  }

  return res.json(successEnvelope(null, 'Lưu điểm tự đánh giá thành công'))
})

// -------------------------------------------------------------
// 9. Master Data Taxonomy (/api/schools, /api/majors, /api/associations, /api/event-types)
// -------------------------------------------------------------
apiRouter.get('/schools', (_req, res) => res.json(successEnvelope(getDb().get('schools').value() || [])))
apiRouter.get('/majors', (_req, res) => res.json(successEnvelope(getDb().get('majors').value() || [])))
apiRouter.get('/associations', (_req, res) => res.json(successEnvelope(getDb().get('associations').value() || [])))
apiRouter.get('/event-types', (_req, res) => res.json(successEnvelope(getDb().get('event_types').value() || [])))

// -------------------------------------------------------------
// 10. Backward Compatibility Aliases for Frontend Prototype Components
// -------------------------------------------------------------
apiRouter.post('/events/:id/register', (req, res) => {
  const eventId = Number(req.params.id) || 1
  const newReg = {
    userId: 1,
    eventId,
    regDate: new Date().toISOString(),
    status: 'REGISTERED',
  }
  getDb().get('registrations').push(newReg).write()
  return res.json(successEnvelope(newReg, 'Đăng ký sự kiện thành công'))
})

apiRouter.post('/checkin/photo-verify', (req, res) => {
  return res.json(
    successEnvelope({
      registrationId: req.body.registrationId || 'reg-2',
      status: 'CHECKED_IN',
      verifiedAt: new Date().toISOString(),
      confidenceScore: 0.98,
      message: 'Xác thực khuôn mặt thành công (độ chính xác 98%).',
    }, 'Điểm danh thành công')
  )
})

apiRouter.get('/certificates/:registrationId', (req, res) => {
  const { registrationId } = req.params
  const db = getDb()
  // registrationId can be "reg-1-1" or "1" or numeric
  const parts = String(registrationId).split('-')
  const eventId = parts.length >= 3 ? Number(parts[2]) : Number(registrationId) || 1
  const event = db.get('events').find({ id: eventId }).value() || db.get('events').find({ id: 1 }).value()

  return res.json(
    successEnvelope({
      id: `cert-${registrationId}`,
      registrationId: String(registrationId),
      eventId: String(event ? event.id : 1),
      attendeeName: 'Đoàn Tài Lộc',
      studentId: 'B2303827',
      eventTitle: event ? event.name : 'Hội thảo chuyên đề: Trí tuệ nhân tạo & Xu hướng mô hình ngôn ngữ lớn (LLM)',
      issueDate: event && event.dateHappen ? event.dateHappen.substring(0, 10) : '2026-08-16',
      verificationCode: `CTU-CERT-${eventId}-883921`,
      downloadUrl: `/api/certificates/cert-${registrationId}/download`,
    })
  )
})

apiRouter.get('/certificates/:id/download', (_req, res) => {
  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader('Content-Disposition', 'attachment; filename="certificate.pdf"')
  const pdfBuffer = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Title (Certificate) /Author (CTU) >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF')
  return res.send(pdfBuffer)
})

apiRouter.get('/moderation/queue', (_req, res) => {
  return res.json(
    successEnvelope([
      {
        id: '1',
        name: 'Đoàn Tài Lộc',
        email: 'student@ctu.edu.vn',
        eventTitle: 'Ngày hội việc làm và kết nối doanh nghiệp CNTT 2026',
        step: 'STAGE_1_REVIEW',
      },
    ])
  )
})

// Event registration endpoints
apiRouter.post('/events/:id/register', (req, res) => {
  const { id } = req.params
  if (id === 'fail' || id === '999999') {
    return res.status(400).json(errorEnvelope('Sự kiện đã hết số lượng đăng ký hoặc đã đóng lượt tham gia.'))
  }
  const eventId = Number(id)
  const currentUserId = getCurrentUserIdFromRequest(req) || 1
  const result = registerEventInDb(currentUserId, eventId)
  return res.json(
    successEnvelope({
      id: `reg-${id}`,
      eventId,
      registeredAt: result.registration.regDate,
      status: 'CONFIRMED',
    }, 'Đăng ký tham gia sự kiện thành công')
  )
})

apiRouter.patch('/registrations/me/events/:id/cancel', (req, res) => {
  const { id } = req.params
  const eventId = Number(id)
  const currentUserId = getCurrentUserIdFromRequest(req) || 1
  cancelEventInDb(currentUserId, eventId, req.body?.reason)
  return res.json(successEnvelope({ cancelled: true, eventId }, 'Hủy đăng ký thành công'))
})

// Mount apiRouter on /api
server.use('/api', apiRouter)

// Fallback to JSON Server router for raw collections
server.use('/api', router)

const PORT = process.env.PORT || 8088
server.listen(PORT, () => {
  console.info(`🚀 Mock API Server running at http://localhost:${PORT}/api`)
})
