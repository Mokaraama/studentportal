const axios = require('axios');

async function comprehensiveLoginTest() {
  console.log('🔍 Comprehensive Admin Login Test');
  console.log('='.repeat(50));
  
  const testCases = [
    {
      name: 'Test Admin User',
      email: 'masoudabdikarim1@gmail.com',
      password: '123456'
    },
    {
      name: 'Seed Superadmin User',
      email: 'alymaama@gmail.com',
      password: 'superadmin123'
    }
  ];
  
  for (const testCase of testCases) {
    console.log(`\n🧪 Testing: ${testCase.name}`);
    console.log(`📧 Email: ${testCase.email}`);
    
    try {
      const response = await axios.post('http://localhost:3000/api/auth/admin-login', {
        email: testCase.email,
        password: testCase.password
      }, {
        timeout: 15000,
        headers: {
          'Content-Type': 'application/json'
        },
        validateStatus: function (status) {
          return status < 500; // Accept any status code < 500
        }
      });
      
      console.log(`📊 Response Status: ${response.status}`);
      
      if (response.status === 200 && response.data.success) {
        console.log('✅ Login Successful!');
        console.log('🔑 Token received:', response.data.data.token.substring(0, 30) + '...');
        console.log('👤 User Role:', response.data.data.user.role);
        console.log('🎯 Redirect should be to:', '/admin/dashboard');
        return { success: true, user: testCase.email, role: response.data.data.user.role };
      } else {
        console.log('❌ Login Failed!');
        console.log('📝 Error Message:', response.data.error?.message || response.data.error);
        console.log('🔍 Error Code:', response.data.error?.code);
        console.log('📦 Full Response:', JSON.stringify(response.data, null, 2));
      }
      
    } catch (error) {
      console.log('💥 Request Error:', error.message);
      console.log('🔍 Error Code:', error.code);
      
      if (error.code === 'ECONNREFUSED') {
        console.log('🚫 Server not running on localhost:3000');
        return { success: false, error: 'Server not running' };
      } else if (error.code === 'ETIMEDOUT') {
        console.log('⏰ Request timed out - server might be hanging or database connection issue');
        return { success: false, error: 'Timeout - possible database connection issue' };
      } else if (error.code === 'ECONNABORTED') {
        console.log('🔄 Request was aborted');
        return { success: false, error: 'Request aborted' };
      }
    }
  }
  
  return { success: false, error: 'All login attempts failed' };
}

// Test the browser login flow simulation
async function testBrowserLoginFlow() {
  console.log('\n🌐 Testing Browser Login Flow Simulation');
  console.log('='.repeat(50));
  
  // Test the login page
  try {
    const loginPageResponse = await axios.get('http://localhost:3000/login/admin', {
      timeout: 5000,
      validateStatus: function (status) {
        return status < 500;
      }
    });
    
    console.log('📄 Login Page Status:', loginPageResponse.status);
    if (loginPageResponse.status === 200) {
      console.log('✅ Login page is accessible');
    }
  } catch (error) {
    console.log('❌ Login page error:', error.message);
  }
  
  // Test admin dashboard access (should redirect if not authenticated)
  try {
    const dashboardResponse = await axios.get('http://localhost:3000/admin/dashboard', {
      timeout: 5000,
      validateStatus: function (status) {
        return status < 500;
      },
      maxRedirects: 0 // Don't follow redirects
    });
    
    console.log('📊 Dashboard Response Status:', dashboardResponse.status);
    if (dashboardResponse.status === 302 || dashboardResponse.status === 307) {
      console.log('🔄 Dashboard redirects to login (expected behavior)');
      console.log('📍 Redirect Location:', dashboardResponse.headers.location);
    }
  } catch (error) {
    if (error.response && error.response.status >= 300 && error.response.status < 400) {
      console.log('🔄 Dashboard redirects to:', error.response.headers.location);
    } else {
      console.log('❌ Dashboard access error:', error.message);
    }
  }
}

// Run all tests
async function runAllTests() {
  console.log('🚀 Starting Comprehensive Login Tests...\n');
  
  const loginResult = await comprehensiveLoginTest();
  await testBrowserLoginFlow();
  
  console.log('\n📋 Test Summary:');
  console.log('='.repeat(50));
  
  if (loginResult.success) {
    console.log('✅ Login functionality is working!');
    console.log(`👤 Valid credentials for: ${loginResult.user} (${loginResult.role})`);
  } else {
    console.log('❌ Login functionality has issues:');
    console.log(`🔍 Issue: ${loginResult.error}`);
    console.log('\n💡 Recommendations:');
    console.log('1. Check database connection configuration');
    console.log('2. Verify admin users exist in database');
    console.log('3. Check server logs for database errors');
    console.log('4. Ensure DATABASE_URL is properly configured');
  }
}

runAllTests().catch(console.error);