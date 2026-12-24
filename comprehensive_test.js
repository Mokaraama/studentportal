const axios = require('axios');

async function testEnhancedFeatures() {
  try {
    console.log('🔄 Testing Enhanced Faculty & Department Features\n');
    
    // Step 1: Login as admin
    console.log('1. Testing admin login...');
    const loginResponse = await axios.post('http://localhost:3000/api/auth/admin-login', {
      email: 'muhanad@gmail.com',
      password: 'admin123'
    });
    
    if (!loginResponse.data.success) {
      console.error('❌ Login failed:', loginResponse.data.error);
      return;
    }
    
    const token = loginResponse.data.data.accessToken;
    console.log('✅ Login successful\n');
    
    // Step 2: Test faculty access
    console.log('2. Testing faculty access...');
    try {
      const facultyResponse = await axios.get('http://localhost:3000/api/admin/faculties?includeDepartments=true', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (facultyResponse.data.success) {
        console.log('✅ Faculty access successful');
        console.log(`📊 Found ${facultyResponse.data.data?.length || 0} faculties`);
        
        if (facultyResponse.data.data && facultyResponse.data.data.length > 0) {
          console.log('📋 Existing faculties:');
          facultyResponse.data.data.forEach(faculty => {
            console.log(`   - ${faculty.name} (${faculty.degreeType}) - ${faculty._count?.departments || 0} departments`);
          });
        }
      } else {
        console.log('❌ Faculty access failed:', facultyResponse.data.error);
      }
    } catch (error) {
      console.log('❌ Faculty access error:', error.response?.data?.error || error.message);
    }
    
    console.log('');
    
    // Step 3: Test department access
    console.log('3. Testing department access...');
    try {
      const deptResponse = await axios.get('http://localhost:3000/api/admin/departments', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (deptResponse.data.success) {
        console.log('✅ Department access successful');
        console.log(`📊 Found ${deptResponse.data.data?.length || 0} departments`);
        
        if (deptResponse.data.data && deptResponse.data.data.length > 0) {
          console.log('📋 Existing departments:');
          deptResponse.data.data.slice(0, 5).forEach(dept => {
            console.log(`   - ${dept.name} - Faculty: ${dept.faculty?.name || 'Unknown'}`);
          });
        }
      } else {
        console.log('❌ Department access failed:', deptResponse.data.error);
      }
    } catch (error) {
      console.log('❌ Department access error:', error.response?.data?.error || error.message);
    }
    
    console.log('');
    
    // Step 4: Test creating a new faculty
    console.log('4. Testing faculty creation...');
    const newFacultyData = {
      name: 'Computer Science Faculty',
      displayName: 'Faculty of Computer Science',
      degreeType: 'BACHELOR'
    };
    
    try {
      const createFacultyResponse = await axios.post('http://localhost:3000/api/admin/faculties', newFacultyData, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (createFacultyResponse.data.success) {
        console.log('✅ Faculty creation successful');
        console.log('📋 Created faculty:', createFacultyResponse.data.data);
      } else {
        console.log('❌ Faculty creation failed:', createFacultyResponse.data.error);
      }
    } catch (error) {
      console.log('❌ Faculty creation error:', error.response?.data?.error || error.message);
    }
    
    console.log('');
    
    // Step 5: Test creating a new department
    console.log('5. Testing department creation...');
    
    // First get the faculties to find a valid faculty ID
    let facultyId = null;
    try {
      const facultiesResponse = await axios.get('http://localhost:3000/api/admin/faculties', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (facultiesResponse.data.success && facultiesResponse.data.data?.length > 0) {
        facultyId = facultiesResponse.data.data[0].id;
        console.log(`📋 Using faculty: ${facultiesResponse.data.data[0].name} (ID: ${facultyId})`);
      }
    } catch (error) {
      console.log('❌ Could not fetch faculties for department creation');
    }
    
    if (facultyId) {
      const newDeptData = {
        name: 'Software Engineering Department',
        facultyId: facultyId,
        degreeType: 'BACHELOR'
      };
      
      try {
        const createDeptResponse = await axios.post('http://localhost:3000/api/admin/departments', newDeptData, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });
        
        if (createDeptResponse.data.success) {
          console.log('✅ Department creation successful');
          console.log('📋 Created department:', createDeptResponse.data.data);
        } else {
          console.log('❌ Department creation failed:', createDeptResponse.data.error);
        }
      } catch (error) {
        console.log('❌ Department creation error:', error.response?.data?.error || error.message);
      }
    }
    
    console.log('\n🎉 Testing completed!');
    
  } catch (error) {
    console.error('❌ Test failed:', error.response?.data || error.message);
  }
}

testEnhancedFeatures();