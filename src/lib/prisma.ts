// // import { PrismaClient } from "@prisma/client"

// //  const globalForPrisma = globalThis as unknown as {
// //   prisma: PrismaClient | undefined
// // }

// // export const prisma = globalForPrisma.prisma ?? new PrismaClient()

// // if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma


// import { PrismaClient } from "@prisma/client"

// // PrismaClient is attached to the `global` object in development to prevent
// // exhausting your database connection limit.
// // Learn more: https://pris.ly/d/help/next-js-best-practices

// const globalForPrisma = global as unknown as { prisma: PrismaClient }

// export const prisma =
//   globalForPrisma.prisma ||
//   new PrismaClient({
//     log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
//   })

// // Enable query logging in development
// if (process.env.NODE_ENV === 'development') {
//   prisma.$on('query', (e) => {
//     console.log(`Query: ${e.query}`)
//     console.log(`Params: ${e.params}`)
//     console.log(`Duration: ${e.duration}ms`)
//   })
// }

// // Properly handle process termination
// const handleShutdown = async () => {
//   if (process.env.NODE_ENV === 'development') {
//     console.log('Shutting down Prisma Client...')
//   }
//   await prisma.$disconnect()
//   process.exit(0)
// }

// process.on('SIGTERM', handleShutdown)
// process.on('SIGINT', handleShutdown)

// if (process.env.NODE_ENV !== 'production') {
//   globalForPrisma.prisma = prisma
// }



// import { PrismaClient } from "@prisma/client"

//  const globalForPrisma = globalThis as unknown as {
//   prisma: PrismaClient | undefined
// }

// export const prisma = globalForPrisma.prisma ?? new PrismaClient()

// if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma

import { PrismaClient } from "@prisma/client"

const globalForPrisma = global as unknown as { prisma: PrismaClient }

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  })

// Properly handle process termination
const handleShutdown = async () => {
  await prisma.$disconnect()
  process.exit(0)
}

process.on("SIGTERM", handleShutdown)
process.on("SIGINT", handleShutdown)

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma
}