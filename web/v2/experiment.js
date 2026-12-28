const $=x=>document.getElementById(x);let busy=false;
$('send').onclick=async()=>{if(busy||!$('consent').checked){$('state').textContent='Confirm synthetic operation first.';return}
 let requests;try{const v=JSON.parse($('request').value);requests=Array.isArray(v)?v:[v];if(!requests.length||requests.length>4||requests.some(x=>!x?.action))throw Error('Use one to four explicit requests');}catch(e){$('state').textContent=e.message;return}
 busy=true;$('send').disabled=true;$('state').textContent='Sending once; responses append as they return.';$('result').textContent='';let results=[];
 for(let i=0;i<requests.length;i+=2){const part=await Promise.all(requests.slice(i,i+2).map(async x=>{try{const r=await fetch('/api/workflow',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...x,consent:true})});let data=await r.json();return {request:x.requestId??null,fixture:x.fixtureId??null,action:x.action,http:r.status,data};}catch{return {request:x.requestId??null,action:x.action,error:'Outcome unknown; recover original request ID, never blindly retry'}}}));results.push(...part);$('result').textContent=JSON.stringify(results,null,2)}
 busy=false;$('send').disabled=false;$('state').textContent='Batch completed. Inspect any unresolved responses before continuing.';$('consent').checked=false;
};$('clear').onclick=()=>{if(!busy)$('result').textContent=''};

$('download').onclick=()=>{if(!$('result').textContent)return;const a=document.createElement('a');a.download='cotext-native-'+Date.now()+'.json';a.href=URL.createObjectURL(new Blob([$('result').textContent],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
