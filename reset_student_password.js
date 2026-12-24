const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function resetStudentPassword() {
  try {
    // Hash the new password
    const hashedPassword = await bcrypt.hash('testpassword123', 10);
    
    // Update the student with code FCIT/25/M001
    const updatedStudent = await prisma.student.update({
      where: { studentCode: 'FCIT/25/M001' },
      data: { 
        password: hashedPassword,
        mustChangePassword: false
      }
    });
    
    console.log('✅ Student password reset successfully!');
    console.log('Student Code:', updatedStudent.studentCode);
    console.log('New Password: testpassword123');
    console.log('Must Change Password:', updatedStudent.mustChangePassword);
    
  } catch (error) {
    console.error('❌ Error resetting password:', error);
  } finally {
    await prisma.$disconnect();
  }
}

resetStudentPassword();