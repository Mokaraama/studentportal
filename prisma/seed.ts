import { PrismaClient, Role, Shift } from "@prisma/client"
import bcrypt from "bcryptjs"

const prisma = new PrismaClient()

async function main() {
  console.log(" Starting database seed...")

  // Create SUPERADMIN user
  const superadminPassword = await bcrypt.hash("superadmin123", 10)
  const superadmin = await prisma.user.upsert({
    where: { email: "alymaama@gmail.com" },
    update: {
      passwordHash: superadminPassword,
    },
    create: {
      email: "alymaama@gmail.com",
      phone: "+1234567890",
      passwordHash: superadminPassword,
      role: Role.SUPERADMIN,
      isActive: true,
    },
  })
  console.log(" Created SUPERADMIN user")

  // Create Bachelor's Faculties
  const bachelorFaculties = [
    { name: "FBM", displayName: "Faculty of Business and Management", degreeType: "BACHELOR" as const },
    { name: "FHS", displayName: "Faculty of Health Science", degreeType: "BACHELOR" as const },
    { name: "FCIT", displayName: "Faculty of Computing and Information Technology", degreeType: "BACHELOR" as const },
    { name: "FSS", displayName: "Faculty of Social Sciences", degreeType: "BACHELOR" as const },
    { name: "FL", displayName: "Faculty of Law", degreeType: "BACHELOR" as const },
  ]

  // Create Master's Faculties based on your provided data
  const masterFaculties = [
    { name: "FSS-MASTER", displayName: "Faculty of Social Sciences", degreeType: "MASTER" as const },
    { name: "FBM-MASTER", displayName: "Faculty of Business and Management", degreeType: "MASTER" as const },
    { name: "FAHS-MASTER", displayName: "Faculty of Allied Health Sciences", degreeType: "MASTER" as const },
    { name: "FE-MASTER", displayName: "Faculty of Education", degreeType: "MASTER" as const },
    { name: "FCIT-MASTER", displayName: "Faculty of Computing and Information Technology", degreeType: "MASTER" as const },
  ]

  const allFaculties = [...bachelorFaculties, ...masterFaculties]

  const createdFaculties = []
  for (const faculty of allFaculties) {
    const created = await prisma.faculty.upsert({
      where: { name: faculty.name },
      update: {},
      create: faculty,
    })
    createdFaculties.push(created)
  }
  console.log(" Created Faculties")

  // Create Departments for FBM (Bachelor's)
  const fbm = await prisma.faculty.findUnique({ where: { name: "FBM" } })
  if (fbm) {
    const departments = [
      { name: "Bachelor of Business Administration", facultyId: fbm.id },
      { name: "Bachelor Accounting and Finance", facultyId: fbm.id },
      { name: "Bachelor of Banking and Finance", facultyId: fbm.id },
      { name: "Bachelor of Procurement, Logistics and Supplies Chain Management", facultyId: fbm.id },
      { name: "Bachelor of Human Resource Management", facultyId: fbm.id },
      { name: "Bachelor of Marketing Management", facultyId: fbm.id },
    ]
    for (const dept of departments) {
      await prisma.department.upsert({
        where: { 
          name_facultyId: { 
            name: dept.name, 
            facultyId: dept.facultyId 
          } 
        },
        update: {},
        create: dept,
      })
    }
    console.log(" Created Bachelor's Departments for FBM")
  }

  // Create Master's Departments for FBM-MASTER
  const fbmMaster = await prisma.faculty.findUnique({ where: { name: "FBM-MASTER" } })
  if (fbmMaster) {
    const masterDepartments = [
      { name: "Master of Business Administration", facultyId: fbmMaster.id },
      { name: "Master of Accounting & Finance", facultyId: fbmMaster.id },
      { name: "Master of Human Resources Management", facultyId: fbmMaster.id },
      { name: "Master of Project Planning and Management", facultyId: fbmMaster.id },
      { name: "Master of Marketing Management", facultyId: fbmMaster.id },
      { name: "Master of Procurement, Logistics and Supplies Chain Management", facultyId: fbmMaster.id },
    ]
    for (const dept of masterDepartments) {
      await prisma.department.upsert({
        where: { 
          name_facultyId: { 
            name: dept.name, 
            facultyId: dept.facultyId 
          } 
        },
        update: {},
        create: dept,
      })
    }
    console.log(" Created Master's Departments for FBM-MASTER")
  }

  // Create Departments for FHS (Bachelor's)
  const fhs = await prisma.faculty.findUnique({ where: { name: "FHS" } })
  if (fhs) {
    const departments = [
      { name: "Bachelor of Nutrition and Food Science", facultyId: fhs.id },
      { name: "Bachelor of Public Health", facultyId: fhs.id },
      { name: "Bachelor of Science in Health Service & Management", facultyId: fhs.id },
      { name: "Bachelor of Science in Nursing", facultyId: fhs.id },
    ]
    for (const dept of departments) {
      await prisma.department.upsert({
        where: { 
          name_facultyId: { 
            name: dept.name, 
            facultyId: dept.facultyId 
          } 
        },
        update: {},
        create: dept,
      })
    }
    console.log(" Created Bachelor's Departments for FHS")
  }

  // Create Master's Departments for FAHS-MASTER
  const fahsMaster = await prisma.faculty.findUnique({ where: { name: "FAHS-MASTER" } })
  if (fahsMaster) {
    const masterDepartments = [
      { name: "Master of Public Health", facultyId: fahsMaster.id },
      { name: "Master of Nutrition and Food Science", facultyId: fahsMaster.id },
      { name: "Master of Science in Health Service Management", facultyId: fahsMaster.id },
      { name: "Master of Science in Public Health (Epidemiology & Disease Control)", facultyId: fahsMaster.id },
    ]
    for (const dept of masterDepartments) {
      await prisma.department.upsert({
        where: { 
          name_facultyId: { 
            name: dept.name, 
            facultyId: dept.facultyId 
          } 
        },
        update: {},
        create: dept,
      })
    }
    console.log(" Created Master's Departments for FAHS-MASTER")
  }

  // Create Departments for FCIT (Bachelor's)
  const fcit = await prisma.faculty.findUnique({ where: { name: "FCIT" } })
  if (fcit) {
    const departments = [
      { name: "Bachelor of science in computer science", facultyId: fcit.id },
      { name: "Bachelor of science in information technology", facultyId: fcit.id },
      { name: "Bachelor of Science in Software Engineering", facultyId: fcit.id },
    ]
    for (const dept of departments) {
      await prisma.department.upsert({
        where: { 
          name_facultyId: { 
            name: dept.name, 
            facultyId: dept.facultyId 
          } 
        },
        update: {},
        create: dept,
      })
    }
    console.log(" Created Bachelor's Departments for FCIT")
  }

  // Create Master's Departments for FCIT-MASTER
  const fcitMaster = await prisma.faculty.findUnique({ where: { name: "FCIT-MASTER" } })
  if (fcitMaster) {
    const masterDepartments = [
      { name: "Master of Science in Information Technology", facultyId: fcitMaster.id },
    ]
    for (const dept of masterDepartments) {
      await prisma.department.upsert({
        where: { 
          name_facultyId: { 
            name: dept.name, 
            facultyId: dept.facultyId 
          } 
        },
        update: {},
        create: dept,
      })
    }
    console.log(" Created Master's Departments for FCIT-MASTER")
  }

  // Create Departments for FSS (Bachelor's)
  const fss = await prisma.faculty.findUnique({ where: { name: "FSS" } })
  if (fss) {
    const departments = [
      { name: "Bachelor of Arts in Public Administration and Management", facultyId: fss.id },
      { name: "Bachelor of International Relations and Diplomatic Studies", facultyId: fss.id },
      { name: "Bachelor of Arts in Development Studies", facultyId: fss.id },
      { name: "Bachelor of Arts in Social Works and Social Administration", facultyId: fss.id },
      { name: "Bachelor of Arts in Public Relations and Media Management", facultyId: fss.id },
      { name: "Bachelor of Project Planning and Management", facultyId: fss.id },
      { name: "Bachelor of Political Science and Public Administration", facultyId: fss.id },
    ]
    for (const dept of departments) {
      await prisma.department.upsert({
        where: { 
          name_facultyId: { 
            name: dept.name, 
            facultyId: dept.facultyId 
          } 
        },
        update: {},
        create: dept,
      })
    }
    console.log(" Created Bachelor's Departments for FSS")
  }

  // Create Master's Departments for FSS-MASTER
  const fssMaster = await prisma.faculty.findUnique({ where: { name: "FSS-MASTER" } })
  if (fssMaster) {
    const masterDepartments = [
      { name: "Master of Arts in International Relations and Diplomatic Studies", facultyId: fssMaster.id },
      { name: "Master of Arts in Public Administration and Political Science", facultyId: fssMaster.id },
      { name: "Master of Arts in Development Studies", facultyId: fssMaster.id },
      { name: "Master of Security Studies", facultyId: fssMaster.id },
      { name: "Master of International Law", facultyId: fssMaster.id },
      { name: "Master of Arts in Social Work and Social Administration", facultyId: fssMaster.id },
      { name: "Master of Research and Data Analysis", facultyId: fssMaster.id },
    ]
    for (const dept of masterDepartments) {
      await prisma.department.upsert({
        where: { 
          name_facultyId: { 
            name: dept.name, 
            facultyId: dept.facultyId 
          } 
        },
        update: {},
        create: dept,
      })
    }
    console.log(" Created Master's Departments for FSS-MASTER")
  }

  // Create Departments for FL (Faculty of Law) - Bachelor's
  const fl = await prisma.faculty.findUnique({ where: { name: "FL" } })
  if (fl) {
    const departments = [
      { name: "Bachelor of Sharia and Law", facultyId: fl.id },
      { name: "Bachelor of Law", facultyId: fl.id },
    ]
    for (const dept of departments) {
      await prisma.department.upsert({
        where: { 
          name_facultyId: { 
            name: dept.name, 
            facultyId: dept.facultyId 
          } 
        },
        update: {},
        create: dept,
      })
    }
    console.log(" Created Bachelor's Departments for FL")
  }

  // Create Master's Departments for FE-MASTER (Faculty of Education)
  const feMaster = await prisma.faculty.findUnique({ where: { name: "FE-MASTER" } })
  if (feMaster) {
    const masterDepartments = [
      { name: "Master of Education in Policy, Planning & Management", facultyId: feMaster.id },
      { name: "Master of Education in Leadership and Management", facultyId: feMaster.id },
    ]
    for (const dept of masterDepartments) {
      await prisma.department.upsert({
        where: { 
          name_facultyId: { 
            name: dept.name, 
            facultyId: dept.facultyId 
          } 
        },
        update: {},
        create: dept,
      })
    }
    console.log(" Created Master's Departments for FE-MASTER")
  }

  // Create sample courses for FCIT (Bachelor's)
  if (fcit) {
    const courses = [
      { courseCode: "CS101", name: "Introduction to Programming", credits: 3, semesterOffered: 1, facultyId: fcit.id },
      { courseCode: "CS102", name: "Data Structures", credits: 4, semesterOffered: 2, facultyId: fcit.id },
      { courseCode: "CS201", name: "Algorithms", credits: 4, semesterOffered: 3, facultyId: fcit.id },
      { courseCode: "CS301", name: "Database Systems", credits: 3, semesterOffered: 5, facultyId: fcit.id },
      { courseCode: "CS401", name: "Software Engineering", credits: 4, semesterOffered: 7, facultyId: fcit.id },
      { courseCode: "IT101", name: "Introduction to Information Technology", credits: 3, semesterOffered: 1, facultyId: fcit.id },
      { courseCode: "SE101", name: "Software Development Fundamentals", credits: 3, semesterOffered: 1, facultyId: fcit.id },
    ]
    for (const course of courses) {
      await prisma.course.upsert({
        where: { courseCode: course.courseCode },
        update: {},
        create: course,
      })
    }
    console.log(" Created sample courses for FCIT")
  }

  // Create a sample ADMIN user
  const adminPassword = await bcrypt.hash("admin123", 10)
  const adminUser = await prisma.user.upsert({
    where: { email: "muhanad@gmail.com" },
    update: {
      passwordHash: adminPassword,
    },
    create: {
      email: "muhanad@gmail.com",
      phone: "+1234567891",
      passwordHash: adminPassword,
      role: Role.ADMIN,
      isActive: true,
    },
  })

  await prisma.admin.upsert({
    where: { userId: adminUser.id },
    update: {},
    create: {
      userId: adminUser.id,
      name: "Admin User",
      facultyId: fcit?.id,
    },
  })
  console.log(" Created sample ADMIN user")

  // Seed official payment numbers (admin-configured)
  await prisma.studentPaymentMethod.upsert({
    where: { type_number: { type: "ZAAD", number: "063445566" } },
    update: { displayName: "University Treasury - Zaad", receiverName: "The Unity University", isActive: true },
    create: { type: "ZAAD", number: "063445566", displayName: "University Treasury - Zaad", receiverName: "The Unity University" },
  })
  await prisma.studentPaymentMethod.upsert({
    where: { type_number: { type: "E_DAHAB", number: "078998877" } },
    update: { displayName: "University Treasury - eDahab", receiverName: "The Unity University", isActive: true },
    create: { type: "E_DAHAB", number: "078998877", displayName: "University Treasury - eDahab", receiverName: "The Unity University" },
  })
  await prisma.studentPaymentMethod.upsert({
    where: { type_number: { type: "ACCOUNT", number: "0123456789" } },
    update: { displayName: "University Bank Account", receiverName: "The Unity University", isActive: true, description: "Bank deposit / transfer" },
    create: { type: "ACCOUNT", number: "0123456789", displayName: "University Bank Account", receiverName: "The Unity University", description: "Bank deposit / transfer" },
  })
  console.log(" Seeded official payment numbers (Zaad, eDahab, Account)")

  // Create sample courses for FCIT-MASTER (Master's)
  if (fcitMaster) {
    const masterCourses = [
      { courseCode: "MIT501", name: "Advanced Database Systems", credits: 4, semesterOffered: 1, facultyId: fcitMaster.id },
      { courseCode: "MIT502", name: "Software Architecture", credits: 3, semesterOffered: 1, facultyId: fcitMaster.id },
      { courseCode: "MIT601", name: "Research Methodology", credits: 3, semesterOffered: 2, facultyId: fcitMaster.id },
      { courseCode: "MIT602", name: "Thesis Project", credits: 6, semesterOffered: 3, facultyId: fcitMaster.id },
    ]
    for (const course of masterCourses) {
      await prisma.course.upsert({
        where: { courseCode: course.courseCode },
        update: {},
        create: course,
      })
    }
    console.log(" Created sample courses for FCIT-MASTER")
  }

  // Create a sample STUDENT
  const studentPassword = await bcrypt.hash("student123", 10)
  const studentUser = await prisma.user.upsert({
    where: { email: "masoud@gmail.com" },
    update: {
      passwordHash: studentPassword,
    },
    create: {
      email: "masoud@gmail.com",
      phone: "0634705869",
      passwordHash: studentPassword,
      role: Role.STUDENT,
      isActive: true,
    },
  })

  // Ensure fcit exists before creating student
  if (fcit) {
    await prisma.student.upsert({
      where: { studentCode: "FCIT/25/M001" },
      update: {},
      create: {
        studentCode: "FCIT/25/M001",
        userId: studentUser.id,
        name: "Masoud",
        facultyId: fcit.id,
        year: 25,
        shift: Shift.M,
        entryYear: 2025,
        currentSemester: 1,
        mustChangePassword: true,
      },
    })
    console.log(" Created sample STUDENT")

    // Initialize student balance with phone number
    await prisma.studentBalance.upsert({
      where: { studentCode: "FCIT/25/M001" },
      update: { phoneNumber: "0634705869" },
      create: { studentCode: "FCIT/25/M001", balance: 950, phoneNumber: "0634705869" },
    })
    console.log(" Initialized sample student balance")
  }

  // Seed sample timetable entries
  if (fcit) {
    const cs101 = await prisma.course.findUnique({ where: { courseCode: "CS101" } })
    const it101 = await prisma.course.findUnique({ where: { courseCode: "IT101" } })
    const se101 = await prisma.course.findUnique({ where: { courseCode: "SE101" } })

    if (cs101 && it101 && se101) {
      await prisma.timetableEntry.createMany({
        data: [
          {
            degreeType: "BACHELOR",
            semester: 1,
            facultyId: fcit.id,
            courseId: cs101.id,
            days: ["Mon"],
            session: 1,
            shift: "M",
            lectureHall: "H1",
            startTime: "09:00",
            endTime: "10:30",
            notes: "Intro block",
          },
          {
            degreeType: "BACHELOR",
            semester: 1,
            facultyId: fcit.id,
            courseId: it101.id,
            days: ["Tue"],
            session: 2,
            shift: "M",
            lectureHall: "H2",
            startTime: "11:00",
            endTime: "12:30",
          },
          {
            degreeType: "BACHELOR",
            semester: 1,
            facultyId: fcit.id,
            courseId: se101.id,
            days: ["Fri"],
            session: 1,
            shift: "M",
            lectureHall: "H3",
            startTime: "08:00",
            endTime: "10:00",
          },
        ],
        skipDuplicates: true,
      })
      console.log(" Seeded sample timetable entries for FCIT")
    }
  }

  console.log("🎉 Database seeded successfully!")
}

main()
  .catch((e) => {
    console.error("❌ Error seeding database:", e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
