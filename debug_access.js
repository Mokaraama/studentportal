const axios = require('axios');

async function debugAccess() {
  try {
    console.log('Testing admin login...');
    
    // Test login
    const loginResponse = await axios.post('http://localhost:3000/api/auth/admin-login', {
      email: 'muhanad@gmail.com',
      password: 'admin123'
    });
    
    console.log('Login response:', {
      success: loginResponse.data.success,
      user: loginResponse.data.data?.user
    });
    
    if (loginResponse.data.success) {
      const token = loginResponse.data.data.accessToken;
      
      // Test auth/me to see user details
      console.log('\nTesting auth/me...');
      const meResponse = await axios.get('http://localhost:3000/api/auth/me', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      console.log('Auth/me response:', {
        success: meResponse.data.success,
        user: meResponse.data.data?.user,
        profile: meResponse.data.data?.profile
      });
      
      // Test faculty access with detailed debugging
      console.log('\nTesting faculty access...');
      console.log('Token:', token.substring(0, 20) + '...');
      
      const facultyResponse = await axios.get('http://localhost:3000/api/admin/faculties?includeDepartments=true', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      console.log('Faculty access:', {
        success: facultyResponse.data.success,
        error: facultyResponse.data.error
      });
      
    }
    
  } catch (error) {
    console.error('Error:', error.response?.data || error.message);
    if (error.response?.status === 403) {
      console.log('403 Forbidden - Detailed error:', error.response.data);
    }
  }
}

debugAccess();