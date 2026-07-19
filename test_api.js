const url = 'https://script.google.com/macros/s/AKfycbxqPyKlt9aDUyA_cGjb7as_gOvr6UI5u5FxwUNP_RTyDGLl8_wPGUKSCUJVN0Mq-0Nh/exec';

async function testApi() {
  console.log("Trying to add a material...");
  const res2 = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ 
      action: 'add_material', 
      payload: { id: 'test' + Date.now(), part_number: 'TEST-NEW', model: 'TEST-NEW' } 
    })
  });
  const result2 = await res2.json();
  console.log("Add result:", result2);
  
  console.log("Fetching all data again...");
  const res3 = await fetch(`${url}?action=get_all`);
  const data3 = await res3.json();
  console.log("Materials count after add:", data3.materials.length);
  const found = data3.materials.find(m => m.part_number === 'TEST-NEW');
  console.log("Found added material?", !!found);
}

testApi().catch(console.error);
