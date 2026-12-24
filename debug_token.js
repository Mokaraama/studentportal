const jwt = require('jsonwebtoken');

const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6ImNtaG9yM3U2ZzAwMWtpYndjeDR2dmdoZnciLCJ1c2VySWQiOiJjbWhvcjN1MTIwMDFpaWJ3Y3k3NGQyOWhtIiwicm9sZSI6IlNUVURFTlQiLCJzdHVkZW50Q29kZSI6IkZDSVQvMjUvTTAwMSIsIm11c3RDaGFuZ2VQYXNzd29yZCI6ZmFsc2UsImlhdCI6MTc2MjU4NDkwMywiZXhwIjoxNzYyNTg1NTAzfQ.A-oifqNUVqgk-eDuAINk7TsXcypWUI02PchS7_CKmEo";
const JWT_SECRET = "your-super-secret-jwt-key";

try {
  const decoded = jwt.verify(token, JWT_SECRET);
  console.log('Token verified successfully:');
  console.log(JSON.stringify(decoded, null, 2));
  
  // Check the role
  console.log('\nRole check:', decoded.role === "STUDENT" ? 'PASS' : 'FAIL');
  console.log('Student code check:', decoded.studentCode);
  
} catch (error) {
  console.error('Token verification failed:', error.message);
}